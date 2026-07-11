import { db } from './db.js';
import { masterKey } from './config.js';
import { unwrapKey } from './crypto.js';

/**
 * Key service: unwraps per-user and per-conversation data keys on demand
 * (server-held model per D3 — the server can decrypt in-session to run AI
 * features; at rest everything is ciphertext under wrapped keys).
 */
const userKeyCache = new Map<string, Buffer>();
const convKeyCache = new Map<string, Buffer>();

export function getUserKey(userId: string): Buffer {
  const cached = userKeyCache.get(userId);
  if (cached) return cached;
  const row = db.prepare('SELECT wrappedUserKey FROM users WHERE id = ?').get(userId) as
    | { wrappedUserKey: string }
    | undefined;
  if (!row) throw new Error('user not found');
  const key = unwrapKey(masterKey, row.wrappedUserKey);
  userKeyCache.set(userId, key);
  return key;
}

export function getConversationKey(conversationId: string, participantUserId: string): Buffer {
  const cacheKey = conversationId;
  const cached = convKeyCache.get(cacheKey);
  if (cached) return cached;
  const row = db
    .prepare(
      'SELECT wrappedConvKey FROM conversation_participants WHERE conversationId = ? AND userId = ?'
    )
    .get(conversationId, participantUserId) as { wrappedConvKey: string } | undefined;
  if (!row) throw new Error('not a participant');
  const key = unwrapKey(getUserKey(participantUserId), row.wrappedConvKey);
  convKeyCache.set(cacheKey, key);
  return key;
}

export function evictUserKeys(userId: string): void {
  userKeyCache.delete(userId);
  convKeyCache.clear();
}
