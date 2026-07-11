import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { userFromToken } from './auth.js';
import { db, now } from './db.js';
import { preSendCheck, resetSuggestion } from './ai/intervention.js';
import { updateEscalation } from './ai/proxy.js';
import { addMessage, getConvMeta, getConversation, getParticipants, isParticipant, setConvMeta } from './store.js';

/**
 * Realtime gateway (§9.4): WebSocket rooms per conversation, typing
 * indicators, read receipts, private intervention + escalation events.
 * All coaching events are PRIVATE to their recipient (§8.5).
 */

const socketsByUser = new Map<string, Set<WebSocket>>();

export function notifyUser(userId: string, payload: unknown): void {
  const set = socketsByUser.get(userId);
  if (!set) return;
  const data = JSON.stringify(payload);
  for (const ws of set) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}

function cookieToken(req: IncomingMessage): string | undefined {
  const cookie = req.headers.cookie ?? '';
  const match = cookie.match(/(?:^|;\s*)salve_session=([^;]+)/);
  return match?.[1];
}

export function attachWebSocket(server: HttpServer): void {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const user = userFromToken(cookieToken(req));
    if (!user) {
      ws.close(4001, 'unauthorized');
      return;
    }
    const userId = user.id;
    if (!socketsByUser.has(userId)) socketsByUser.set(userId, new Set());
    socketsByUser.get(userId)!.add(ws);

    ws.on('close', () => {
      socketsByUser.get(userId)?.delete(ws);
    });

    ws.on('message', (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      try {
        handleClientMessage(userId, msg);
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : 'failed' }));
      }
    });

    ws.send(JSON.stringify({ type: 'hello', userId }));
  });
}

function handleClientMessage(userId: string, msg: any): void {
  const { conversationId } = msg;
  if (typeof conversationId !== 'string' || !isParticipant(conversationId, userId)) return;

  switch (msg.type) {
    case 'typing': {
      for (const p of getParticipants(conversationId).filter((p) => p !== userId)) {
        notifyUser(p, { type: 'typing', conversationId, userId });
      }
      break;
    }
    case 'read': {
      db.prepare(
        'UPDATE conversation_participants SET lastReadAt = ? WHERE conversationId = ? AND userId = ?'
      ).run(now(), conversationId, userId);
      for (const p of getParticipants(conversationId).filter((p) => p !== userId)) {
        notifyUser(p, { type: 'read', conversationId, userId, at: now() });
      }
      break;
    }
    case 'message': {
      const body = String(msg.body ?? '').slice(0, 8000);
      if (!body.trim()) return;
      const conv = getConversation(conversationId);
      if (!conv) return;

      // Pre-send intervention check (§8.5a, §9.3 step 2) — sender-private,
      // never blocks: "send anyway" arrives with skipCheck.
      if (conv.type === 'cross_user' && !msg.skipCheck) {
        const check = preSendCheck(conversationId, userId, body);
        if (check.intervene) {
          notifyUser(userId, {
            type: 'intervention',
            conversationId,
            clientId: msg.clientId,
            draft: body,
            reason: check.reason,
            suggestion: check.suggestion,
          });
          return; // held — the client decides what happens next
        }
      }

      const message = addMessage(conversationId, userId, userId, 'user', body, {
        improved: !!msg.improved,
      });
      for (const p of getParticipants(conversationId)) {
        notifyUser(p, { type: 'message', conversationId, message, clientId: p === userId ? msg.clientId : undefined });
      }

      // Escalation watch (§8.5b): on threshold crossing, offer each side a
      // private reset drawn from their OWN calming strategies + tier note.
      if (conv.type === 'cross_user') {
        const meta = getConvMeta(conversationId);
        const wasEscalated = !!meta.escalated;
        const escalated = updateEscalation(conversationId, userId);
        if (escalated && !wasEscalated) {
          for (const p of getParticipants(conversationId)) {
            notifyUser(p, {
              type: 'escalation',
              conversationId,
              note: resetSuggestion(p),
            });
          }
        }
      }
      break;
    }
  }
}
