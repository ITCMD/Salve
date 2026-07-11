import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { requireUser } from '../auth.js';
import { db, now } from '../db.js';
import { decryptJson, decryptText, encrypt, encryptJson } from '../crypto.js';
import { getUserKey } from '../keys.js';
import { generateNeutralizedHints } from '../ai/hints.js';
import {
  getMemory, getProfile, getTopicMemory, saveHints, saveMemory, saveProfile, saveTopicMemory, getHints,
} from '../store.js';
import { loadSettings } from '../settings.js';
import type { ConversationCard, Profile } from '../types.js';

export function registerProfileRoutes(app: FastifyInstance): void {
  app.get('/api/profile', { preHandler: requireUser }, async (req) => {
    return { profile: getProfile(req.user.id) };
  });

  app.put('/api/profile', { preHandler: requireUser }, async (req) => {
    const profile = (req.body as { profile: Profile }).profile;
    saveProfile(req.user.id, profile);
    // Regenerate neutralized hints whenever the profile changes (§7.7, §8.4).
    saveHints(req.user.id, generateNeutralizedHints(profile));
    const finishedOnboarding = !req.user.onboarded;
    if (finishedOnboarding) {
      db.prepare('UPDATE users SET onboarded = 1 WHERE id = ?').run(req.user.id);
      // Seed the compact memory with a short profile summary (§7.7).
      const name = profile.personalInfo?.name || 'This user';
      const hard = (profile.commSkills ?? []).filter((s) => (s.severity ?? 5) <= 4).length;
      saveMemory(
        req.user.id,
        `${name} just joined Salve. ${hard > 0 ? `They flagged ${hard} communication skill${hard === 1 ? '' : 's'} as genuinely hard for them. ` : ''}No conversations yet.`
      );
    }
    return { ok: true, hints: getHints(req.user.id) };
  });

  app.get('/api/hints', { preHandler: requireUser }, async (req) => {
    return { hints: getHints(req.user.id) };
  });

  app.post('/api/hints/regenerate', { preHandler: requireUser }, async (req, reply) => {
    const profile = getProfile(req.user.id);
    if (!profile) return reply.code(400).send({ error: 'Finish onboarding first' });
    const hints = generateNeutralizedHints(profile);
    saveHints(req.user.id, hints);
    return { hints };
  });

  app.get('/api/memory', { preHandler: requireUser }, async (req) => {
    return { summary: getMemory(req.user.id) };
  });

  app.put('/api/memory', { preHandler: requireUser }, async (req) => {
    const { summary } = req.body as { summary: string };
    saveMemory(req.user.id, summary ?? '');
    return { ok: true };
  });

  // ── Relationships ────────────────────────────────────────────────────────

  app.get('/api/relationships', { preHandler: requireUser }, async (req) => {
    const rows = db
      .prepare('SELECT * FROM relationships WHERE ownerUserId = ? ORDER BY createdAt')
      .all(req.user.id) as any[];
    const key = getUserKey(req.user.id);
    return {
      relationships: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        counterpartUserId: r.counterpartUserId,
        label: r.counterpartLabelEnc ? decryptText(key, r.counterpartLabelEnc) : '',
        createdAt: r.createdAt,
      })),
    };
  });

  app.post('/api/relationships', { preHandler: requireUser }, async (req) => {
    const { kind, label, counterpartUserId } = req.body as {
      kind: string; label: string; counterpartUserId?: string;
    };
    const id = randomUUID();
    db.prepare(
      'INSERT INTO relationships (id, ownerUserId, kind, counterpartUserId, counterpartLabelEnc, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, req.user.id, kind || 'friend', counterpartUserId ?? null,
      encrypt(getUserKey(req.user.id), label || ''), now());
    return { id };
  });

  app.patch('/api/relationships/:id', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = db.prepare('SELECT * FROM relationships WHERE id = ? AND ownerUserId = ?').get(id, req.user.id);
    if (!row) return reply.code(404).send({ error: 'Not found' });
    const { kind, label } = req.body as { kind?: string; label?: string };
    if (kind) db.prepare('UPDATE relationships SET kind = ? WHERE id = ?').run(kind, id);
    if (label !== undefined) {
      db.prepare('UPDATE relationships SET counterpartLabelEnc = ? WHERE id = ?')
        .run(encrypt(getUserKey(req.user.id), label), id);
    }
    return { ok: true };
  });

  // ── Topics + topic memory (§8.3 topic awareness, §8.4 SysMem) ───────────

  app.get('/api/topics', { preHandler: requireUser }, async (req) => {
    const rows = db
      .prepare('SELECT * FROM topics WHERE ownerUserId = ? ORDER BY lastSeenAt DESC')
      .all(req.user.id) as any[];
    const key = getUserKey(req.user.id);
    return {
      topics: rows.map((t) => ({
        id: t.id,
        relationshipId: t.relationshipId,
        title: decryptText(key, t.titleEnc),
        status: t.status,
        hasFullMemory: !!t.hasFullMemory,
        firstSeenAt: t.firstSeenAt,
        lastSeenAt: t.lastSeenAt,
      })),
    };
  });

  app.post('/api/topics', { preHandler: requireUser }, async (req) => {
    const { title, relationshipId, recurring } = req.body as {
      title: string; relationshipId?: string; recurring?: boolean;
    };
    const id = randomUUID();
    db.prepare(
      'INSERT INTO topics (id, ownerUserId, relationshipId, titleEnc, status, hasFullMemory, firstSeenAt, lastSeenAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, req.user.id, relationshipId ?? null, encrypt(getUserKey(req.user.id), title),
      recurring ? 'recurring' : 'open', recurring ? 1 : 0, now(), now());
    if (recurring) saveTopicMemory(id, req.user.id, '');
    return { id };
  });

  app.patch('/api/topics/:id', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const topic = db.prepare('SELECT * FROM topics WHERE id = ? AND ownerUserId = ?').get(id, req.user.id) as any;
    if (!topic) return reply.code(404).send({ error: 'Not found' });
    const { status, title } = req.body as { status?: string; title?: string };
    if (status) {
      db.prepare('UPDATE topics SET status = ?, hasFullMemory = ?, lastSeenAt = ? WHERE id = ?')
        .run(status, status === 'recurring' ? 1 : topic.hasFullMemory, now(), id);
      if (status === 'recurring' && !topic.hasFullMemory) saveTopicMemory(id, req.user.id, '');
    }
    if (title) {
      db.prepare('UPDATE topics SET titleEnc = ? WHERE id = ?')
        .run(encrypt(getUserKey(req.user.id), title), id);
    }
    return { ok: true };
  });

  app.get('/api/topics/:id/memory', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const topic = db.prepare('SELECT ownerUserId FROM topics WHERE id = ?').get(id) as any;
    if (!topic || topic.ownerUserId !== req.user.id) return reply.code(404).send({ error: 'Not found' });
    return { body: getTopicMemory(id, req.user.id) };
  });

  app.put('/api/topics/:id/memory', { preHandler: requireUser }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const topic = db.prepare('SELECT ownerUserId FROM topics WHERE id = ?').get(id) as any;
    if (!topic || topic.ownerUserId !== req.user.id) return reply.code(404).send({ error: 'Not found' });
    saveTopicMemory(id, req.user.id, (req.body as { body: string }).body ?? '');
    return { ok: true };
  });

  // ── Conversation Cards (§8.2) ────────────────────────────────────────────

  app.get('/api/cards', { preHandler: requireUser }, async (req) => {
    const rows = db.prepare('SELECT * FROM cards WHERE ownerUserId = ? ORDER BY createdAt DESC')
      .all(req.user.id) as any[];
    const key = getUserKey(req.user.id);
    return {
      cards: rows.map((c) => ({
        id: c.id,
        createdAt: c.createdAt,
        ...decryptJson<ConversationCard>(key, c.dataEnc),
      })),
    };
  });

  app.post('/api/cards', { preHandler: requireUser }, async (req) => {
    const card = (req.body as { card: ConversationCard }).card;
    const id = randomUUID();
    db.prepare(
      'INSERT INTO cards (id, ownerUserId, relationshipId, topicId, dataEnc, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, req.user.id, card.relationshipId ?? null, card.topicId ?? null,
      encryptJson(getUserKey(req.user.id), card), now());
    return { id };
  });

  app.delete('/api/cards/:id', { preHandler: requireUser }, async (req) => {
    const { id } = req.params as { id: string };
    db.prepare('DELETE FROM cards WHERE id = ? AND ownerUserId = ?').run(id, req.user.id);
    return { ok: true };
  });

  // ── Crisis resources (§11.1) — public, localized client-side ────────────

  app.get('/api/crisis', async () => {
    return { resources: loadSettings().crisisResources };
  });
}
