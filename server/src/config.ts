import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..', '..');

export const config = {
  port: Number(process.env.PORT || 8787),
  dataDir: resolve(rootDir, process.env.DATA_DIR || './data'),
  isProd: process.env.NODE_ENV === 'production',
  clientDist: resolve(rootDir, 'client', 'dist'),
};

mkdirSync(config.dataDir, { recursive: true });

/**
 * The master key lives OUTSIDE the database (threat model D3): env var first,
 * generated key file in DATA_DIR as a self-host convenience fallback.
 */
function loadMasterKey(): Buffer {
  const fromEnv = process.env.MASTER_KEY?.trim();
  if (fromEnv) {
    const key = Buffer.from(fromEnv, 'hex');
    if (key.length !== 32) throw new Error('MASTER_KEY must be 64 hex characters (256 bits)');
    return key;
  }
  const keyFile = join(config.dataDir, 'master.key');
  if (existsSync(keyFile)) {
    return Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'hex');
  }
  const key = randomBytes(32);
  writeFileSync(keyFile, key.toString('hex'), { mode: 0o600 });
  console.warn(
    `[salve] Generated a new master key at ${keyFile}.\n` +
      `[salve] Back it up! For production, move it to the MASTER_KEY env var.`
  );
  return key;
}

export const masterKey = loadMasterKey();
