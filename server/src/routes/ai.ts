import type { FastifyInstance } from 'fastify';
import { requireUser } from '../auth.js';
import { loadSettings } from '../settings.js';
import { coachCall, getProvider, pickProvider, updateEscalation } from '../ai/proxy.js';
import { preSendCheck } from '../ai/intervention.js';
import {
  addMessage, getConversation, getMemory, isParticipant, listMessages, saveMemory,
} from '../store.js';
import type { ChatMessage } from '../ai/providers.js';
import type { ChatMode } from '../types.js';

function historyFor(conversationId: string, userId: string, limit = 24): ChatMessage[] {
  return listMessages(conversationId, userId, limit)
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'ai' ? ('assistant' as const) : ('user' as const),
      content: m.senderId !== userId && m.role === 'user' ? `[Them]: ${m.body}` : m.body,
    }));
}

/** Conservative background memory maintenance (§9.3 step 6, P1). */
async function maintainMemory(userId: string, conversationId: string): Promise<void> {
  try {
    const msgs = listMessages(conversationId, userId, 200);
    if (msgs.length === 0 || msgs.length % 10 !== 0) return;
    const provider = getProvider();
    if (provider.type === 'demo') return; // demo coach doesn't summarize
    const memory = getMemory(userId);
    const recent = msgs.slice(-10).map((m) => `${m.role}: ${m.body}`).join('\n');
    const { text } = await coachCall(userId, 'self', [
      {
        role: 'user',
        content:
          `Update this compact running memory about the user. Keep it under 150 words, ` +
          `factual, kind, and useful for future coaching. Current memory:\n"""${memory}"""\n\n` +
          `Recent conversation:\n"""${recent}"""\n\nReply with ONLY the new memory text.`,
      },
    ]);
    if (text.trim()) saveMemory(userId, text.trim());
  } catch {
    /* memory maintenance must never break chat */
  }
}

export function registerAiRoutes(app: FastifyInstance): void {
  // Which provider/tier is active (consent + labeling, §6.5).
  app.get('/api/ai/info', { preHandler: requireUser }, async (req) => {
    const settings = loadSettings();
    const p = getProvider();
    return {
      provider: { id: p.id, label: p.label, type: p.type, model: p.model, tier: p.tier },
      external: p.type !== 'demo' && !(p.baseUrl ?? '').includes('ollama') && !(p.baseUrl ?? '').includes('localhost'),
      consented: !!req.user.aiConsentAt,
      sensitivity: settings.interventionSensitivity,
    };
  });

  /**
   * Coaching chat for self / prechat / copy_paste conversations, streamed as
   * SSE. The user message is stored first, then the AI reply.
   */
  app.post('/api/ai/chat', { preHandler: requireUser }, async (req, reply) => {
    const { conversationId, message } = req.body as { conversationId: string; message: string };
    if (!isParticipant(conversationId, req.user.id)) {
      return reply.code(403).send({ error: 'Not your conversation' });
    }
    const conv = getConversation(conversationId)!;
    const mode = conv.type as ChatMode;

    addMessage(conversationId, req.user.id, req.user.id, 'user', message);
    updateEscalation(conversationId, req.user.id);

    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    const send = (event: string, data: unknown) =>
      reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

    try {
      const history = historyFor(conversationId, req.user.id);
      const { provider, escalated } = pickProvider(conversationId);
      if (escalated) send('tier', { note: 'Switched to a stronger model to help here', tier: provider.tier });
      const { text } = await coachCall(req.user.id, mode, history, {
        conversationId,
        onChunk: (chunk) => send('chunk', { text: chunk }),
      });
      const aiMsg = addMessage(conversationId, req.user.id, 'ai', 'ai', text, {
        provider: provider.id, model: provider.model, tier: provider.tier, escalated,
      });
      send('done', { message: aiMsg });
      void maintainMemory(req.user.id, conversationId);
    } catch (err) {
      send('error', { error: err instanceof Error ? err.message : 'AI call failed' });
    }
    reply.raw.end();
    return reply;
  });

  /** Manual "Improve" (§8.5c): rewrite a draft, steered by counterpart hints. */
  app.post('/api/ai/improve', { preHandler: requireUser }, async (req, reply) => {
    const { conversationId, draft } = req.body as { conversationId?: string; draft: string };
    if (conversationId && !isParticipant(conversationId, req.user.id)) {
      return reply.code(403).send({ error: 'Not your conversation' });
    }
    if (!draft?.trim()) return reply.code(400).send({ error: 'Nothing to improve yet' });
    const context = conversationId
      ? historyFor(conversationId, req.user.id, 8)
          .map((m) => `${m.role === 'assistant' ? 'coach' : 'message'}: ${m.content}`)
          .join('\n')
      : '';
    const { text, provider } = await coachCall(req.user.id, 'improve', [
      {
        role: 'user',
        content: `${context ? `Recent context:\n"""${context}"""\n\n` : ''}Rewrite this draft message:\n"""${draft}"""`,
      },
    ], { conversationId });
    return { improved: text.trim(), provider: provider.label };
  });

  /**
   * Pre-send intervention check (§8.5a) for copy/paste + REST clients.
   * Cross-user chat runs the same check inside the WS gateway.
   */
  app.post('/api/ai/precheck', { preHandler: requireUser }, async (req, reply) => {
    const { conversationId, draft } = req.body as { conversationId: string; draft: string };
    if (!isParticipant(conversationId, req.user.id)) {
      return reply.code(403).send({ error: 'Not your conversation' });
    }
    return preSendCheck(conversationId, req.user.id, draft);
  });

  /** Step-specific helper for the Pre-Chat wizard (§8.2). */
  app.post('/api/ai/assist', { preHandler: requireUser }, async (req) => {
    const { step, input, cardSoFar } = req.body as {
      step: 'feelings' | 'causes' | 'needs' | 'their_side' | 'opener';
      input: string;
      cardSoFar?: Record<string, unknown>;
    };
    const stepPrompts: Record<string, string> = {
      feelings:
        'Help the user name 2-4 SPECIFIC feelings (beyond mad/sad) from what they wrote. Reply with a short empathetic line, then a bullet list of candidate feeling words.',
      causes:
        'Help the user find the root cause of these feelings. Reflect what you see and ask one sharp clarifying question, or propose the likely cause if it is clear.',
      needs:
        'Help the user articulate what they actually need from this conversation, in one or two plain sentences they could say out loud.',
      their_side:
        'Help the user genuinely imagine the other person’s perspective: what might they be feeling, needing, or afraid of? Be fair to the other person.',
      opener:
        'Draft a calm, honest opening message for this conversation in the user’s voice: an "I" statement, specific, no blame, under 80 words. Reply with ONLY the draft.',
    };
    const { text, provider } = await coachCall(req.user.id, 'prechat', [
      {
        role: 'user',
        content: `${stepPrompts[step] ?? stepPrompts.feelings}\n\n${
          cardSoFar ? `What they have so far: ${JSON.stringify(cardSoFar)}\n\n` : ''
        }User wrote:\n"""${input}"""`,
      },
    ]);
    return { text: text.trim(), provider: provider.label };
  });
}
