import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { getUserRow, requireUser } from '../auth.js';
import { db, now } from '../db.js';
import { decryptText, encrypt, lookupHash, normalizeEmail, normalizePhone } from '../crypto.js';
import { getUserKey } from '../keys.js';
import { loadSettings } from '../settings.js';
import {
  createConversation, getConversation, getParticipants, getSafeInfo, isParticipant, listMessages,
} from '../store.js';
import { notifyUser } from '../ws.js';

function displayNameOf(userId: string): string {
  const row = getUserRow(userId);
  if (!row?.displayNameEnc) return 'Someone';
  try {
    return decryptText(getUserKey(userId), row.displayNameEnc);
  } catch {
    return 'Someone';
  }
}

export function registerChatRoutes(app: FastifyInstance): void {
  // ── Same-server hashed discovery (D8, §9.1) ─────────────────────────────
  app.post('/api/discovery', { preHandler: requireUser }, async (req) => {
    const { value } = req.body as { value: string };
    const settings = loadSettings();
    const v = (value ?? '').trim();
    const hashes = [
      lookupHash(settings.serverSalt, normalizeEmail(v)),
      lookupHash(settings.serverSalt, normalizePhone(v)),
    ];
    const row = db
      .prepare('SELECT id FROM users WHERE emailHash IN (?, ?) OR phoneHash IN (?, ?)')
      .get(hashes[0], hashes[1], hashes[0], hashes[1]) as { id: string } | undefined;
    // Yes/no + opaque handle only — never a browsable directory.
    if (!row || row.id === req.user.id) return { found: false };
    return { found: true, handle: row.id };
  });

  // ── Chat requests ────────────────────────────────────────────────────────
  app.post('/api/chat-requests', { preHandler: requireUser }, async (req, reply) => {
    const { handle } = req.body as { handle: string };
    const target = getUserRow(handle);
    if (!target) return reply.code(404).send({ error: 'No such person on this server' });
    if (target.id === req.user.id) return reply.code(400).send({ error: 'That’s you' });
    const existing = db
      .prepare(
        `SELECT id, status FROM chat_requests
         WHERE ((fromUserId = ? AND toUserId = ?) OR (fromUserId = ? AND toUserId = ?))
           AND status = 'pending'`
      )
      .get(req.user.id, target.id, target.id, req.user.id) as any;
    if (existing) return reply.code(409).send({ error: 'A request between you two is already pending' });

    // Already connected?
    const shared = db.prepare(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants p1 ON p1.conversationId = c.id AND p1.userId = ?
       JOIN conversation_participants p2 ON p2.conversationId = c.id AND p2.userId = ?
       WHERE c.type = 'cross_user'`
    ).get(req.user.id, target.id) as any;
    if (shared) return reply.code(409).send({ error: 'You already have a conversation together', conversationId: shared.id });

    const id = randomUUID();
    db.prepare('INSERT INTO chat_requests (id, fromUserId, toUserId, createdAt) VALUES (?, ?, ?, ?)')
      .run(id, req.user.id, target.id, now());
    notifyUser(target.id, {
      type: 'chat_request',
      request: { id, fromName: displayNameOf(req.user.id), createdAt: now() },
    });
    return { id };
  });

  app.get('/api/chat-requests', { preHandler: requireUser }, async (req) => {
    const incoming = (db
      .prepare("SELECT * FROM chat_requests WHERE toUserId = ? AND status = 'pending' ORDER BY createdAt DESC")
      .all(req.user.id) as any[]).map((r) => ({
      id: r.id, direction: 'incoming', fromName: displayNameOf(r.fromUserId), createdAt: r.createdAt,
    }));
    const outgoing = (db
      .prepare("SELECT * FROM chat_requests WHERE fromUserId = ? AND status = 'pending' ORDER BY createdAt DESC")
      .all(req.user.id) as any[]).map((r) => ({
      id: r.id, direction: 'outgoing', toName: displayNameOf(r.toUserId), createdAt: r.createdAt,
    }));
    return { requests: [...incoming, ...outgoing] };
  });

  app.post('/api/chat-requests/:id/respond', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { accept } = req.body as { accept: boolean };
    const request = db
      .prepare("SELECT * FROM chat_requests WHERE id = ? AND toUserId = ? AND status = 'pending'")
      .get(id, req.user.id) as any;
    if (!request) return reply.code(404).send({ error: 'Request not found' });
    db.prepare('UPDATE chat_requests SET status = ? WHERE id = ?')
      .run(accept ? 'accepted' : 'declined', id);
    if (!accept) {
      notifyUser(request.fromUserId, { type: 'chat_request_declined' });
      return { ok: true };
    }
    // On accept: conversation with a per-conversation key wrapped for BOTH
    // participants (§9.1), plus a relationship row for each side.
    const conv = createConversation('cross_user', [request.fromUserId, request.toUserId]);
    for (const [owner, other] of [
      [request.fromUserId, request.toUserId],
      [request.toUserId, request.fromUserId],
    ] as const) {
      db.prepare(
        'INSERT INTO relationships (id, ownerUserId, kind, counterpartUserId, counterpartLabelEnc, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(randomUUID(), owner, 'friend', other,
        encrypt(getUserKey(owner), displayNameOf(other)), now());
    }
    notifyUser(request.fromUserId, {
      type: 'chat_request_accepted',
      conversationId: conv.id,
      byName: displayNameOf(req.user.id),
    });
    return { ok: true, conversationId: conv.id };
  });

  // ── Conversations ────────────────────────────────────────────────────────
  app.get('/api/conversations', { preHandler: requireUser }, async (req) => {
    const rows = db
      .prepare(
        `SELECT c.* FROM conversations c
         JOIN conversation_participants p ON p.conversationId = c.id
         WHERE p.userId = ? AND p.archived = 0
         ORDER BY (SELECT MAX(createdAt) FROM messages m WHERE m.conversationId = c.id) DESC NULLS LAST`
      )
      .all(req.user.id) as any[];
    const conversations = rows.map((c) => {
      const participants = getParticipants(c.id)
        .filter((p) => p !== req.user.id)
        .map((p) => ({ id: p, name: displayNameOf(p), safeInfo: undefined }));
      const last = listMessages(c.id, req.user.id, 1)[0];
      return {
        id: c.id,
        type: c.type,
        topicId: c.topicId,
        relationshipId: c.relationshipId,
        participants,
        lastMessage: last ? { body: last.body.slice(0, 120), role: last.role, senderId: last.senderId, createdAt: last.createdAt } : null,
        meta: JSON.parse(c.meta || '{}'),
        createdAt: c.createdAt,
      };
    });
    return { conversations };
  });

  app.post('/api/conversations', { preHandler: requireUser }, async (req, reply) => {
    const { type, relationshipId, topicId } = req.body as {
      type: 'self' | 'prechat' | 'copy_paste'; relationshipId?: string; topicId?: string;
    };
    if (!['self', 'prechat', 'copy_paste'].includes(type)) {
      return reply.code(400).send({ error: 'Cross-user conversations start from an accepted chat request' });
    }
    // One self-space per user: reuse if it exists.
    if (type === 'self') {
      const existing = db.prepare(
        `SELECT c.id FROM conversations c
         JOIN conversation_participants p ON p.conversationId = c.id
         WHERE c.type = 'self' AND p.userId = ?`
      ).get(req.user.id) as any;
      if (existing) return { conversationId: existing.id };
    }
    const conv = createConversation(type, [req.user.id], { relationshipId, topicId });
    return { conversationId: conv.id };
  });

  app.get('/api/conversations/:id/messages', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { before } = req.query as { before?: string };
    if (!isParticipant(id, req.user.id)) return reply.code(403).send({ error: 'Not your conversation' });
    const conv = getConversation(id)!;
    const others = getParticipants(id).filter((p) => p !== req.user.id);
    return {
      conversation: {
        id: conv.id,
        type: conv.type,
        topicId: conv.topicId,
        meta: JSON.parse(conv.meta || '{}'),
        participants: others.map((p) => {
          const safe = getSafeInfo(p);
          const part = db
            .prepare('SELECT lastReadAt FROM conversation_participants WHERE conversationId = ? AND userId = ?')
            .get(id, p) as { lastReadAt: string | null } | undefined;
          // Only spec-safe fields cross the boundary (§9.2).
          return { id: p, name: displayNameOf(p), isParent: safe?.isParent, lastReadAt: part?.lastReadAt ?? null };
        }),
      },
      messages: listMessages(id, req.user.id, 60, before),
    };
  });

  app.patch('/api/conversations/:id', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!isParticipant(id, req.user.id)) return reply.code(403).send({ error: 'Not your conversation' });
    const { topicId, archived } = req.body as { topicId?: string; archived?: boolean };
    if (topicId !== undefined) {
      db.prepare('UPDATE conversations SET topicId = ? WHERE id = ?').run(topicId || null, id);
    }
    if (archived !== undefined) {
      db.prepare('UPDATE conversation_participants SET archived = ? WHERE conversationId = ? AND userId = ?')
        .run(archived ? 1 : 0, id, req.user.id);
    }
    return { ok: true };
  });
}
