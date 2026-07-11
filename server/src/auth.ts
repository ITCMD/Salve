import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { db, now } from './db.js';
import { masterKey, config } from './config.js';
import {
  decryptText, encrypt, encryptJson, generateRecoveryCode, hashPassword, lookupHash, newDataKey,
  newToken, normalizeEmail, normalizePhone, recoveryKey, sha256hex, unwrapKey, verifyPassword, wrapKey,
} from './crypto.js';
import { getUserKey, evictUserKeys } from './keys.js';
import { loadSettings } from './settings.js';
import type { PublicUser } from './types.js';

const SESSION_COOKIE = 'salve_session';
const SESSION_DAYS = 30;

export interface UserRow {
  id: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: string;
  canInvite: number;
  displayNameEnc: string | null;
  wrappedUserKey: string;
  recoveryWrappedUserKey: string | null;
  recoverySalt: string | null;
  onboarded: number;
  aiConsentAt: string | null;
  createdAt: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: UserRow;
  }
}

export function publicUser(u: UserRow): PublicUser {
  let displayName = '';
  try {
    if (u.displayNameEnc) displayName = decryptText(getUserKey(u.id), u.displayNameEnc);
  } catch { /* leave blank rather than fail the request */ }
  return {
    id: u.id,
    displayName,
    role: u.role,
    onboarded: !!u.onboarded,
    canInvite: !!u.canInvite,
    email: u.email,
  };
}

export function getUserRow(id: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}

function createSession(reply: FastifyReply, userId: string): void {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  db.prepare('INSERT INTO sessions (tokenHash, userId, createdAt, expiresAt) VALUES (?, ?, ?, ?)')
    .run(sha256hex(token), userId, now(), expires.toISOString());
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd ? 'auto' : false,
    expires,
  });
}

export function userFromToken(token: string | undefined): UserRow | null {
  if (!token) return null;
  const session = db
    .prepare('SELECT userId, expiresAt FROM sessions WHERE tokenHash = ?')
    .get(sha256hex(token)) as { userId: string; expiresAt: string } | undefined;
  if (!session || new Date(session.expiresAt) < new Date()) return null;
  return getUserRow(session.userId) ?? null;
}

/** preHandler that requires a logged-in user. */
export async function requireUser(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const user = userFromToken(req.cookies?.[SESSION_COOKIE]);
  if (!user) {
    reply.code(401).send({ error: 'Not signed in' });
    return reply;
  }
  req.user = user;
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  await requireUser(req, reply);
  if (reply.sent) return;
  if (req.user.role !== 'admin') {
    reply.code(403).send({ error: 'Admin only' });
    return reply;
  }
}

async function makeRecoveryWrap(userKey: Buffer): Promise<{ code: string; wrapped: string; salt: string }> {
  const code = generateRecoveryCode();
  const salt = newDataKey().subarray(0, 16);
  const rk = await recoveryKey(code, salt);
  return { code, wrapped: wrapKey(rk, userKey), salt: salt.toString('base64') };
}

export function registerAuthRoutes(app: FastifyInstance): void {
  app.post('/api/auth/signup', async (req, reply) => {
    const { email, phone, password, displayName, inviteCode } = (req.body ?? {}) as {
      email?: string; phone?: string; password?: string; displayName?: string; inviteCode?: string;
    };
    if (!email || !password || !displayName) {
      return reply.code(400).send({ error: 'Email, password, and name are required' });
    }
    if (password.length < 8) {
      return reply.code(400).send({ error: 'Password must be at least 8 characters' });
    }
    const settings = loadSettings();
    const emailNorm = normalizeEmail(email);
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(emailNorm);
    if (existing) return reply.code(409).send({ error: 'An account with this email already exists' });

    const userCount = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
    const isFirstUser = userCount === 0;

    let role = isFirstUser ? 'admin' : 'user';
    let usedInvite: { id: string; role: string } | null = null;
    if (!isFirstUser) {
      if (inviteCode) {
        const invite = db
          .prepare('SELECT id, role, expiresAt, usedByUserId FROM invites WHERE code = ?')
          .get(inviteCode.trim()) as { id: string; role: string; expiresAt: string; usedByUserId: string | null } | undefined;
        if (!invite || invite.usedByUserId || new Date(invite.expiresAt) < new Date()) {
          return reply.code(400).send({ error: 'This invite link is invalid or has expired' });
        }
        usedInvite = invite;
        role = invite.role;
      } else if (!settings.registrationOpen) {
        return reply.code(403).send({ error: 'Registration is closed on this server — ask for an invite' });
      }
      // Seat cap (managed hosting plans set MAX_USERS; 0 = unlimited).
      const maxUsers = settings.maxUsers ?? 0;
      if (maxUsers > 0 && userCount >= maxUsers) {
        return reply.code(403).send({
          error: 'This server has reached its member limit — ask the owner to free a seat or upgrade the plan',
        });
      }
    }

    const userKey = newDataKey();
    const recovery = await makeRecoveryWrap(userKey);
    const id = randomUUID();
    db.prepare(
      `INSERT INTO users (id, email, emailHash, phone, phoneHash, passwordHash, role, canInvite,
         displayNameEnc, wrappedUserKey, recoveryWrappedUserKey, recoverySalt, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      emailNorm,
      lookupHash(settings.serverSalt, emailNorm),
      phone ? normalizePhone(phone) : null,
      phone ? lookupHash(settings.serverSalt, normalizePhone(phone)) : null,
      await hashPassword(password),
      role,
      role === 'admin' || settings.allowUserInviteDefault ? 1 : 0,
      encrypt(userKey, displayName.trim()),
      wrapKey(masterKey, userKey),
      recovery.wrapped,
      recovery.salt,
      now()
    );
    if (usedInvite) {
      db.prepare('UPDATE invites SET usedByUserId = ? WHERE id = ?').run(id, usedInvite.id);
    }
    // Seed an empty memory so SysMem always has something to show/edit.
    db.prepare('INSERT INTO user_memory (userId, summaryEnc, updatedAt) VALUES (?, ?, ?)')
      .run(id, encryptJson(userKey, ''), now());

    createSession(reply, id);
    const u = getUserRow(id)!;
    return { user: publicUser(u), recoveryCode: recovery.code, isFirstUser };
  });

  app.post('/api/auth/login', async (req, reply) => {
    const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
    if (!email || !password) return reply.code(400).send({ error: 'Email and password are required' });
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email)) as UserRow | undefined;
    if (!u || !(await verifyPassword(u.passwordHash, password))) {
      return reply.code(401).send({ error: 'Wrong email or password' });
    }
    createSession(reply, u.id);
    return { user: publicUser(u) };
  });

  app.post('/api/auth/logout', { preHandler: requireUser }, async (req, reply) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE tokenHash = ?').run(sha256hex(token));
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (req) => {
    const user = userFromToken(req.cookies?.[SESSION_COOKIE]);
    return { user: user ? publicUser(user) : null };
  });

  // Forgot password → recovery code unwraps the user key, set a new password (§5.5).
  app.post('/api/auth/recover', async (req, reply) => {
    const { email, recoveryCode, newPassword } = (req.body ?? {}) as {
      email?: string; recoveryCode?: string; newPassword?: string;
    };
    if (!email || !recoveryCode || !newPassword) {
      return reply.code(400).send({ error: 'Email, recovery code, and new password are required' });
    }
    if (newPassword.length < 8) return reply.code(400).send({ error: 'Password must be at least 8 characters' });
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email)) as UserRow | undefined;
    if (!u || !u.recoveryWrappedUserKey || !u.recoverySalt) {
      return reply.code(400).send({ error: 'Recovery is not available for this account' });
    }
    let userKey: Buffer;
    try {
      const rk = await recoveryKey(recoveryCode, Buffer.from(u.recoverySalt, 'base64'));
      userKey = unwrapKey(rk, u.recoveryWrappedUserKey);
    } catch {
      return reply.code(401).send({ error: 'That recovery code does not match' });
    }
    // Re-wrap under master key (defensive: also refreshes the primary wrap).
    db.prepare('UPDATE users SET passwordHash = ?, wrappedUserKey = ? WHERE id = ?')
      .run(await hashPassword(newPassword), wrapKey(masterKey, userKey), u.id);
    db.prepare('DELETE FROM sessions WHERE userId = ?').run(u.id);
    evictUserKeys(u.id);
    createSession(reply, u.id);
    return { user: publicUser(getUserRow(u.id)!) };
  });

  app.post('/api/auth/regenerate-recovery', { preHandler: requireUser }, async (req, reply) => {
    const { password } = (req.body ?? {}) as { password?: string };
    if (!password || !(await verifyPassword(req.user.passwordHash, password))) {
      return reply.code(401).send({ error: 'Enter your current password to regenerate the code' });
    }
    const userKey = getUserKey(req.user.id);
    const recovery = await makeRecoveryWrap(userKey);
    db.prepare('UPDATE users SET recoveryWrappedUserKey = ?, recoverySalt = ? WHERE id = ?')
      .run(recovery.wrapped, recovery.salt, req.user.id);
    return { recoveryCode: recovery.code };
  });

  app.post('/api/auth/change-password', { preHandler: requireUser }, async (req, reply) => {
    const { currentPassword, newPassword } = (req.body ?? {}) as {
      currentPassword?: string; newPassword?: string;
    };
    if (!currentPassword || !newPassword) return reply.code(400).send({ error: 'Both passwords are required' });
    if (newPassword.length < 8) return reply.code(400).send({ error: 'Password must be at least 8 characters' });
    if (!(await verifyPassword(req.user.passwordHash, currentPassword))) {
      return reply.code(401).send({ error: 'Current password is wrong' });
    }
    db.prepare('UPDATE users SET passwordHash = ? WHERE id = ?')
      .run(await hashPassword(newPassword), req.user.id);
    return { ok: true };
  });

  app.post('/api/auth/consent', { preHandler: requireUser }, async (req) => {
    db.prepare('UPDATE users SET aiConsentAt = ? WHERE id = ?').run(now(), req.user.id);
    return { ok: true };
  });
}
