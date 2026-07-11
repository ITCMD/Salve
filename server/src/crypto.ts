/**
 * Envelope encryption (spec §5):
 *   MASTER_KEY (outside DB) wraps per-user data keys; user keys wrap
 *   per-conversation keys; all [ENC] fields are AES-256-GCM under the
 *   relevant data key. The recovery code provides a second, admin-free
 *   wrap of the user key (§5.5).
 */
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto';

function scrypt(secret: string, salt: Buffer, keylen: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(secret, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

// ── AES-256-GCM primitives ─────────────────────────────────────────────────

export function encrypt(key: Buffer, plaintext: string | Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${ct.toString('base64')}`;
}

export function decrypt(key: Buffer, blob: string): Buffer {
  const [v, iv, tag, ct] = blob.split('.');
  if (v !== 'v1') throw new Error('unknown ciphertext version');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64')), decipher.final()]);
}

export const decryptText = (key: Buffer, blob: string) => decrypt(key, blob).toString('utf8');

export const newDataKey = () => randomBytes(32);
export const wrapKey = (wrapping: Buffer, key: Buffer) => encrypt(wrapping, key);
export const unwrapKey = (wrapping: Buffer, blob: string) => decrypt(wrapping, blob);

/** Encrypt/decrypt JSON values under a data key. */
export const encryptJson = (key: Buffer, value: unknown) => encrypt(key, JSON.stringify(value));
export const decryptJson = <T>(key: Buffer, blob: string): T => JSON.parse(decryptText(key, blob)) as T;

// ── Password hashing: Argon2id preferred, scrypt fallback ─────────────────

type Argon2Module = typeof import('argon2');
let argon2: Argon2Module | null = null;
try {
  argon2 = (await import('argon2')).default as unknown as Argon2Module;
} catch {
  console.warn('[salve] argon2 native module unavailable — falling back to scrypt for password hashing.');
}

const SCRYPT_PARAMS = { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

async function scryptHash(secret: string, salt: Buffer): Promise<Buffer> {
  return scrypt(secret, salt, 32, SCRYPT_PARAMS);
}

export async function hashPassword(password: string): Promise<string> {
  if (argon2) return argon2.hash(password, { type: 2 /* argon2id */ });
  const salt = randomBytes(16);
  const hash = await scryptHash(password, salt);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    if (stored.startsWith('scrypt$')) {
      const [, salt, hash] = stored.split('$');
      const check = await scryptHash(password, Buffer.from(salt, 'base64'));
      return timingSafeEqual(check, Buffer.from(hash, 'base64'));
    }
    if (!argon2) return false;
    return await argon2.verify(stored, password);
  } catch {
    return false;
  }
}

// ── Recovery codes (§5.5) ──────────────────────────────────────────────────

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** e.g. SALVE-7Q2M-K9PX-4TVH-W3RD (~80 bits of entropy) */
export function generateRecoveryCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < 4; g++) {
    let s = '';
    const bytes = randomBytes(4);
    for (let i = 0; i < 4; i++) s += CROCKFORD[bytes[i] % 32];
    groups.push(s);
  }
  return `SALVE-${groups.join('-')}`;
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^SALVE/, '')
    .replace(/O/g, '0').replace(/[IL]/g, '1');
}

/** Derive a wrapping key from the recovery code (Argon2id if available, else scrypt). */
export async function recoveryKey(code: string, salt: Buffer): Promise<Buffer> {
  const normalized = normalizeRecoveryCode(code);
  if (argon2) {
    return argon2.hash(normalized, {
      type: 2, raw: true, salt, hashLength: 32, memoryCost: 1 << 16, timeCost: 3, parallelism: 1,
    }) as Promise<Buffer>;
  }
  return scryptHash(normalized, salt);
}

// ── Same-server hashed lookup (§9.1) + misc ───────────────────────────────

export function lookupHash(serverSalt: string, value: string): string {
  return createHmac('sha256', serverSalt).update(value).digest('hex');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export const newToken = () => randomBytes(32).toString('base64url');
export const sha256hex = (s: string) =>
  createHmac('sha256', 'salve-session').update(s).digest('hex');

/** Password-derived key for portable encrypted exports (§12). */
export async function exportKey(password: string, salt: Buffer): Promise<Buffer> {
  return scryptHash(`export:${password}`, salt);
}
