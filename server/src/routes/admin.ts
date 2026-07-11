import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { requireAdmin, requireUser } from '../auth.js';
import { db, now } from '../db.js';
import { masterKey } from '../config.js';
import { encrypt, newToken } from '../crypto.js';
import { loadSettings, saveSettings } from '../settings.js';
import type { AiProvider, CrisisResource } from '../types.js';

/** Providers with keys masked — API keys never leave the server (D4). */
function maskedProviders(providers: AiProvider[]) {
  return providers.map(({ apiKeyEnc, ...p }) => ({ ...p, hasKey: !!apiKeyEnc }));
}

export function registerAdminRoutes(app: FastifyInstance): void {
  app.get('/api/admin/settings', { preHandler: requireAdmin }, async () => {
    const s = loadSettings();
    return {
      settings: {
        registrationOpen: s.registrationOpen,
        maxUsers: s.maxUsers ?? 0,
        allowUserInviteDefault: s.allowUserInviteDefault,
        defaultProviderId: s.defaultProviderId,
        tieringEnabled: s.tieringEnabled,
        interventionSensitivity: s.interventionSensitivity,
        providers: maskedProviders(s.providers),
        crisisResources: s.crisisResources,
      },
    };
  });

  app.put('/api/admin/settings', { preHandler: requireAdmin }, async (req) => {
    const s = loadSettings();
    const body = req.body as Partial<{
      registrationOpen: boolean;
      maxUsers: number;
      allowUserInviteDefault: boolean;
      defaultProviderId: string;
      tieringEnabled: boolean;
      interventionSensitivity: 'off' | 'gentle' | 'active';
      crisisResources: CrisisResource[];
    }>;
    Object.assign(s, {
      registrationOpen: body.registrationOpen ?? s.registrationOpen,
      maxUsers: body.maxUsers !== undefined ? Math.max(0, Math.floor(body.maxUsers)) : (s.maxUsers ?? 0),
      allowUserInviteDefault: body.allowUserInviteDefault ?? s.allowUserInviteDefault,
      defaultProviderId: body.defaultProviderId ?? s.defaultProviderId,
      tieringEnabled: body.tieringEnabled ?? s.tieringEnabled,
      interventionSensitivity: body.interventionSensitivity ?? s.interventionSensitivity,
      crisisResources: body.crisisResources ?? s.crisisResources,
    });
    saveSettings(s);
    return { ok: true };
  });

  app.post('/api/admin/providers', { preHandler: requireAdmin }, async (req, reply) => {
    const { type, label, model, baseUrl, apiKey, tier } = req.body as {
      type: AiProvider['type']; label?: string; model: string; baseUrl?: string; apiKey?: string; tier?: number;
    };
    if (!type || !model) return reply.code(400).send({ error: 'Provider type and model are required' });
    const s = loadSettings();
    const provider: AiProvider = {
      id: randomUUID().slice(0, 8),
      type,
      label: label || `${type} · ${model}`,
      model,
      baseUrl: baseUrl || undefined,
      apiKeyEnc: apiKey ? encrypt(masterKey, apiKey) : undefined,
      tier: tier ?? 1,
    };
    s.providers.push(provider);
    saveSettings(s);
    return { providers: maskedProviders(s.providers) };
  });

  app.patch('/api/admin/providers/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const s = loadSettings();
    const p = s.providers.find((x) => x.id === id);
    if (!p) return reply.code(404).send({ error: 'Provider not found' });
    const { label, model, baseUrl, apiKey, tier } = req.body as Partial<{
      label: string; model: string; baseUrl: string; apiKey: string; tier: number;
    }>;
    if (label !== undefined) p.label = label;
    if (model !== undefined) p.model = model;
    if (baseUrl !== undefined) p.baseUrl = baseUrl || undefined;
    if (apiKey) p.apiKeyEnc = encrypt(masterKey, apiKey);
    if (tier !== undefined) p.tier = tier;
    saveSettings(s);
    return { providers: maskedProviders(s.providers) };
  });

  app.delete('/api/admin/providers/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const s = loadSettings();
    if (id === 'demo') return reply.code(400).send({ error: 'The built-in demo coach cannot be removed' });
    s.providers = s.providers.filter((x) => x.id !== id);
    if (s.defaultProviderId === id) s.defaultProviderId = s.providers[0]?.id ?? 'demo';
    saveSettings(s);
    return { providers: maskedProviders(s.providers) };
  });

  // Admin sees account-level metadata ONLY — [ENC] fields stay ciphertext (§13).
  app.get('/api/admin/users', { preHandler: requireAdmin }, async () => {
    const rows = db
      .prepare('SELECT id, email, role, canInvite, onboarded, createdAt FROM users ORDER BY createdAt')
      .all() as any[];
    return { users: rows.map((u) => ({ ...u, canInvite: !!u.canInvite, onboarded: !!u.onboarded })) };
  });

  app.patch('/api/admin/users/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const { canInvite, role } = req.body as { canInvite?: boolean; role?: string };
    if (id === req.user.id && role === 'user') {
      return reply.code(400).send({ error: 'You can’t demote yourself' });
    }
    if (canInvite !== undefined) db.prepare('UPDATE users SET canInvite = ? WHERE id = ?').run(canInvite ? 1 : 0, id);
    if (role) db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    return { ok: true };
  });

  app.delete('/api/admin/users/:id', { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (id === req.user.id) return reply.code(400).send({ error: 'You can’t delete your own account here' });
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return { ok: true };
  });

  // ── Invites (§13): admins always; users with canInvite too ──────────────
  app.post('/api/invites', { preHandler: requireUser }, async (req, reply) => {
    if (req.user.role !== 'admin' && !req.user.canInvite) {
      return reply.code(403).send({ error: 'You don’t have invite permission — ask your admin' });
    }
    const { email, role } = (req.body ?? {}) as { email?: string; role?: string };
    const id = randomUUID();
    const code = newToken().slice(0, 20);
    const expiresAt = new Date(Date.now() + 14 * 86400_000).toISOString();
    db.prepare(
      'INSERT INTO invites (id, code, createdByUserId, email, role, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, code, req.user.id, email ?? null, req.user.role === 'admin' && role === 'admin' ? 'admin' : 'user', expiresAt, now());
    return { id, code, expiresAt };
  });

  app.get('/api/invites', { preHandler: requireUser }, async (req) => {
    const rows = (req.user.role === 'admin'
      ? db.prepare('SELECT * FROM invites ORDER BY createdAt DESC').all()
      : db.prepare('SELECT * FROM invites WHERE createdByUserId = ? ORDER BY createdAt DESC').all(req.user.id)) as any[];
    return {
      invites: rows.map((i) => ({
        id: i.id, code: i.code, email: i.email, role: i.role,
        expiresAt: i.expiresAt, used: !!i.usedByUserId, createdAt: i.createdAt,
      })),
    };
  });

  // Public: is this invite valid? (drives the invite landing page, §13)
  app.get('/api/invite-info', async (req) => {
    const { code } = req.query as { code?: string };
    if (!code) return { valid: false };
    const invite = db.prepare('SELECT email, expiresAt, usedByUserId FROM invites WHERE code = ?').get(code) as any;
    const valid = !!invite && !invite.usedByUserId && new Date(invite.expiresAt) >= new Date();
    return { valid, email: valid ? invite.email : undefined };
  });

  // Public server info for the auth screen.
  app.get('/api/server-info', async () => {
    const s = loadSettings();
    const userCount = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
    return { registrationOpen: s.registrationOpen, isFresh: userCount === 0 };
  });
}
