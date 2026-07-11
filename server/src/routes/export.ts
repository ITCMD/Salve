import type { FastifyInstance } from 'fastify';
import { randomBytes, randomUUID } from 'node:crypto';
import { requireUser } from '../auth.js';
import { db, now } from '../db.js';
import { decrypt, encrypt, exportKey, verifyPassword, decryptText, decryptJson, encryptJson } from '../crypto.js';
import { getUserKey } from '../keys.js';
import { getHints, getMemory, getProfile, getTopicMemory, listMessages, saveHints, saveMemory, saveProfile, saveTopicMemory, createConversation, addMessage } from '../store.js';
import type { ConversationCard, Profile } from '../types.js';

/**
 * Export/import (§12): a portable file of the user's OWN data, encrypted
 * with a key derived from their password — private even from this server.
 */
export function registerExportRoutes(app: FastifyInstance): void {
  app.post('/api/export', { preHandler: requireUser }, async (req, reply) => {
    const { password } = req.body as { password: string };
    if (!password || !(await verifyPassword(req.user.passwordHash, password))) {
      return reply.code(401).send({ error: 'Enter your password to export' });
    }
    const userId = req.user.id;
    const key = getUserKey(userId);

    const topics = (db.prepare('SELECT * FROM topics WHERE ownerUserId = ?').all(userId) as any[]).map((t) => ({
      id: t.id, relationshipId: t.relationshipId, title: decryptText(key, t.titleEnc),
      status: t.status, hasFullMemory: !!t.hasFullMemory, firstSeenAt: t.firstSeenAt, lastSeenAt: t.lastSeenAt,
      memory: t.hasFullMemory ? getTopicMemory(t.id, userId) : undefined,
    }));
    const relationships = (db.prepare('SELECT * FROM relationships WHERE ownerUserId = ?').all(userId) as any[]).map((r) => ({
      id: r.id, kind: r.kind, label: r.counterpartLabelEnc ? decryptText(key, r.counterpartLabelEnc) : '',
    }));
    const cards = (db.prepare('SELECT * FROM cards WHERE ownerUserId = ?').all(userId) as any[]).map((c) => ({
      createdAt: c.createdAt, ...decryptJson<ConversationCard>(key, c.dataEnc),
    }));
    const convRows = db.prepare(
      `SELECT c.id, c.type, c.createdAt FROM conversations c
       JOIN conversation_participants p ON p.conversationId = c.id WHERE p.userId = ?`
    ).all(userId) as any[];
    const conversations = convRows.map((c) => ({
      type: c.type,
      createdAt: c.createdAt,
      messages: listMessages(c.id, userId, 10_000).map((m) => ({
        senderId: m.senderId === userId ? 'me' : m.senderId, role: m.role, body: m.body, createdAt: m.createdAt,
      })),
    }));

    const payload = {
      salveExport: 2,
      exportedAt: now(),
      profile: getProfile(userId),
      memory: getMemory(userId),
      hints: getHints(userId),
      relationships,
      topics,
      cards,
      conversations,
    };

    const salt = randomBytes(16);
    const ek = await exportKey(password, salt);
    return {
      file: {
        format: 'salve-export-v2',
        salt: salt.toString('base64'),
        data: encrypt(ek, JSON.stringify(payload)),
      },
    };
  });

  app.post('/api/import', { preHandler: requireUser }, async (req, reply) => {
    const { file, password } = req.body as {
      file: { format: string; salt: string; data: string }; password: string;
    };
    if (!file?.data || !file.salt) return reply.code(400).send({ error: 'That doesn’t look like a Salve export file' });
    let payload: any;
    try {
      const ek = await exportKey(password, Buffer.from(file.salt, 'base64'));
      payload = JSON.parse(decrypt(ek, file.data).toString('utf8'));
    } catch {
      return reply.code(401).send({ error: 'Wrong password for this export file (it uses the password from when it was exported)' });
    }
    if (!payload?.salveExport) return reply.code(400).send({ error: 'Unrecognized export format' });

    const userId = req.user.id;
    if (payload.profile) saveProfile(userId, payload.profile as Profile);
    if (typeof payload.memory === 'string') saveMemory(userId, payload.memory);
    if (Array.isArray(payload.hints)) saveHints(userId, payload.hints);
    const key = getUserKey(userId);
    for (const r of payload.relationships ?? []) {
      db.prepare('INSERT INTO relationships (id, ownerUserId, kind, counterpartLabelEnc, createdAt) VALUES (?, ?, ?, ?, ?)')
        .run(randomUUID(), userId, r.kind ?? 'friend', encrypt(key, r.label ?? ''), now());
    }
    for (const t of payload.topics ?? []) {
      const id = randomUUID();
      db.prepare('INSERT INTO topics (id, ownerUserId, titleEnc, status, hasFullMemory, firstSeenAt, lastSeenAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(id, userId, encrypt(key, t.title ?? 'Imported topic'), t.status ?? 'open', t.memory ? 1 : 0,
          t.firstSeenAt ?? now(), t.lastSeenAt ?? now());
      if (t.memory) saveTopicMemory(id, userId, t.memory);
    }
    for (const c of payload.cards ?? []) {
      const { createdAt, ...card } = c;
      db.prepare('INSERT INTO cards (id, ownerUserId, dataEnc, createdAt) VALUES (?, ?, ?, ?)')
        .run(randomUUID(), userId, encryptJson(key, card), createdAt ?? now());
    }
    // Conversations import as personal archives (single-participant copies).
    for (const c of payload.conversations ?? []) {
      if (!Array.isArray(c.messages) || c.messages.length === 0) continue;
      const conv = createConversation(c.type === 'cross_user' ? 'copy_paste' : c.type, [userId]);
      for (const m of c.messages) {
        addMessage(conv.id, userId, m.senderId === 'me' ? userId : m.senderId, m.role, m.body, { imported: true });
      }
    }
    return { ok: true };
  });
}
