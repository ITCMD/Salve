import { randomUUID } from 'node:crypto';
import { db, now } from './db.js';
import { decryptJson, decryptText, encrypt, encryptJson, newDataKey, wrapKey } from './crypto.js';
import { getConversationKey, getUserKey } from './keys.js';
import type { ChatMode, MessageMeta, Profile } from './types.js';

// ── Profile / hints / memory ───────────────────────────────────────────────

export function getProfile(userId: string): Profile | null {
  const row = db.prepare('SELECT dataEnc FROM profiles WHERE userId = ?').get(userId) as
    | { dataEnc: string } | undefined;
  if (!row) return null;
  return decryptJson<Profile>(getUserKey(userId), row.dataEnc);
}

export function saveProfile(userId: string, profile: Profile): void {
  db.prepare(
    `INSERT INTO profiles (userId, dataEnc, updatedAt) VALUES (?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET dataEnc = excluded.dataEnc, updatedAt = excluded.updatedAt`
  ).run(userId, encryptJson(getUserKey(userId), profile), now());
}

export function getHints(userId: string): string[] {
  const row = db.prepare('SELECT hintsEnc FROM hints WHERE userId = ?').get(userId) as
    | { hintsEnc: string } | undefined;
  if (!row) return [];
  return decryptJson<string[]>(getUserKey(userId), row.hintsEnc);
}

export function saveHints(userId: string, hints: string[]): void {
  db.prepare(
    `INSERT INTO hints (userId, hintsEnc, updatedAt) VALUES (?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET hintsEnc = excluded.hintsEnc, updatedAt = excluded.updatedAt`
  ).run(userId, encryptJson(getUserKey(userId), hints), now());
}

export function getMemory(userId: string): string {
  const row = db.prepare('SELECT summaryEnc FROM user_memory WHERE userId = ?').get(userId) as
    | { summaryEnc: string } | undefined;
  if (!row) return '';
  return decryptJson<string>(getUserKey(userId), row.summaryEnc);
}

export function saveMemory(userId: string, summary: string): void {
  db.prepare(
    `INSERT INTO user_memory (userId, summaryEnc, updatedAt) VALUES (?, ?, ?)
     ON CONFLICT(userId) DO UPDATE SET summaryEnc = excluded.summaryEnc, updatedAt = excluded.updatedAt`
  ).run(userId, encryptJson(getUserKey(userId), summary), now());
}

export function getTopicMemory(topicId: string, ownerUserId: string): string {
  const row = db.prepare('SELECT bodyEnc FROM topic_memory WHERE topicId = ?').get(topicId) as
    | { bodyEnc: string } | undefined;
  if (!row) return '';
  return decryptJson<string>(getUserKey(ownerUserId), row.bodyEnc);
}

export function saveTopicMemory(topicId: string, ownerUserId: string, body: string): void {
  db.prepare(
    `INSERT INTO topic_memory (topicId, bodyEnc, updatedAt) VALUES (?, ?, ?)
     ON CONFLICT(topicId) DO UPDATE SET bodyEnc = excluded.bodyEnc, updatedAt = excluded.updatedAt`
  ).run(topicId, encryptJson(getUserKey(ownerUserId), body), now());
  db.prepare('UPDATE topics SET hasFullMemory = 1, lastSeenAt = ? WHERE id = ?').run(now(), topicId);
}

/** Safe cross-user personal info ONLY (§9.2): name, gender, isParent, childAges. */
export function getSafeInfo(userId: string): { name?: string; gender?: string; isParent?: boolean; childAges?: string } | null {
  const profile = getProfile(userId);
  if (!profile) return null;
  const { name, gender, isParent, childAges } = profile.personalInfo ?? {};
  return { name, gender, isParent, childAges };
}

// ── Conversations & messages ───────────────────────────────────────────────

export interface ConversationRow {
  id: string;
  type: ChatMode;
  relationshipId: string | null;
  topicId: string | null;
  meta: string;
  createdAt: string;
}

export function createConversation(
  type: ChatMode,
  participantIds: string[],
  extra: { relationshipId?: string; topicId?: string } = {}
): ConversationRow {
  const id = randomUUID();
  const convKey = newDataKey();
  db.prepare(
    'INSERT INTO conversations (id, type, relationshipId, topicId, createdAt) VALUES (?, ?, ?, ?, ?)'
  ).run(id, type, extra.relationshipId ?? null, extra.topicId ?? null, now());
  for (const userId of participantIds) {
    db.prepare(
      'INSERT INTO conversation_participants (conversationId, userId, wrappedConvKey) VALUES (?, ?, ?)'
    ).run(id, userId, wrapKey(getUserKey(userId), convKey));
  }
  return getConversation(id)!;
}

export function getConversation(id: string): ConversationRow | undefined {
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as ConversationRow | undefined;
}

export function getParticipants(conversationId: string): string[] {
  return (db
    .prepare('SELECT userId FROM conversation_participants WHERE conversationId = ?')
    .all(conversationId) as { userId: string }[]).map((r) => r.userId);
}

export function isParticipant(conversationId: string, userId: string): boolean {
  return getParticipants(conversationId).includes(userId);
}

export interface DecryptedMessage {
  id: string;
  conversationId: string;
  senderId: string;
  role: string;
  body: string;
  meta: MessageMeta;
  createdAt: string;
}

export function addMessage(
  conversationId: string,
  accessUserId: string,
  senderId: string,
  role: 'user' | 'ai' | 'system',
  body: string,
  meta: MessageMeta = {}
): DecryptedMessage {
  const key = getConversationKey(conversationId, accessUserId);
  const id = randomUUID();
  const createdAt = now();
  db.prepare(
    'INSERT INTO messages (id, conversationId, senderId, role, bodyEnc, meta, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, conversationId, senderId, role, encrypt(key, body), JSON.stringify(meta), createdAt);
  return { id, conversationId, senderId, role, body, meta, createdAt };
}

export function listMessages(
  conversationId: string,
  accessUserId: string,
  limit = 60,
  before?: string
): DecryptedMessage[] {
  const key = getConversationKey(conversationId, accessUserId);
  const rows = (before
    ? db.prepare(
        'SELECT * FROM messages WHERE conversationId = ? AND createdAt < ? ORDER BY createdAt DESC LIMIT ?'
      ).all(conversationId, before, limit)
    : db.prepare(
        'SELECT * FROM messages WHERE conversationId = ? ORDER BY createdAt DESC LIMIT ?'
      ).all(conversationId, limit)) as {
    id: string; conversationId: string; senderId: string; role: string;
    bodyEnc: string; meta: string; createdAt: string;
  }[];
  return rows.reverse().map((r) => ({
    id: r.id,
    conversationId: r.conversationId,
    senderId: r.senderId,
    role: r.role,
    body: decryptText(key, r.bodyEnc),
    meta: JSON.parse(r.meta) as MessageMeta,
    createdAt: r.createdAt,
  }));
}

export function getConvMeta(conversationId: string): Record<string, any> {
  const row = getConversation(conversationId);
  return row ? JSON.parse(row.meta || '{}') : {};
}

export function setConvMeta(conversationId: string, meta: Record<string, any>): void {
  db.prepare('UPDATE conversations SET meta = ? WHERE id = ?').run(JSON.stringify(meta), conversationId);
}
