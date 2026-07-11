import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { config } from './config.js';

export const db = new DatabaseSync(join(config.dataDir, 'salve.db'));

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  emailHash TEXT UNIQUE,
  phone TEXT,
  phoneHash TEXT,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  canInvite INTEGER NOT NULL DEFAULT 0,
  displayNameEnc TEXT,
  profilePicEnc TEXT,
  wrappedUserKey TEXT NOT NULL,
  recoveryWrappedUserKey TEXT,
  recoverySalt TEXT,
  onboarded INTEGER NOT NULL DEFAULT 0,
  aiConsentAt TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  tokenHash TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  createdAt TEXT NOT NULL,
  expiresAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  dataEnc TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hints (
  userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  hintsEnc TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_memory (
  userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  summaryEnc TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS relationships (
  id TEXT PRIMARY KEY,
  ownerUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  counterpartUserId TEXT,
  counterpartLabelEnc TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  ownerUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationshipId TEXT REFERENCES relationships(id) ON DELETE SET NULL,
  titleEnc TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  hasFullMemory INTEGER NOT NULL DEFAULT 0,
  firstSeenAt TEXT NOT NULL,
  lastSeenAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS topic_memory (
  topicId TEXT PRIMARY KEY REFERENCES topics(id) ON DELETE CASCADE,
  bodyEnc TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- self | prechat | cross_user | copy_paste
  relationshipId TEXT,
  topicId TEXT,
  meta TEXT NOT NULL DEFAULT '{}', -- escalation state, tier, etc (non-sensitive)
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversationId TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wrappedConvKey TEXT NOT NULL,
  lastReadAt TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (conversationId, userId)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversationId TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  senderId TEXT NOT NULL, -- userId | 'ai' | 'system'
  role TEXT NOT NULL,     -- user | ai | system
  bodyEnc TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}',
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversationId, createdAt);

CREATE TABLE IF NOT EXISTS chat_requests (
  id TEXT PRIMARY KEY,
  fromUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  toUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | declined
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  createdByUserId TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  expiresAt TEXT NOT NULL,
  usedByUserId TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  ownerUserId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationshipId TEXT,
  topicId TEXT,
  dataEnc TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

export function getSetting<T>(key: string, fallback: T): T {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setSetting(key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, JSON.stringify(value));
}

export const now = () => new Date().toISOString();
