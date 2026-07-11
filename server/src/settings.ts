import { randomBytes } from 'node:crypto';
import { getSetting, setSetting } from './db.js';
import { masterKey } from './config.js';
import { encrypt } from './crypto.js';
import type { AiProvider, ServerSettings } from './types.js';

export const DEFAULT_CRISIS_RESOURCES = [
  { country: 'default', label: 'International Association for Suicide Prevention — find a crisis centre', url: 'https://www.iasp.info/resources/Crisis_Centres/' },
  { country: 'US', label: 'Suicide & Crisis Lifeline (call or text, 24/7)', number: '988', url: 'https://988lifeline.org' },
  { country: 'US', label: 'Crisis Text Line — text HOME', number: '741741', url: 'https://www.crisistextline.org' },
  { country: 'US', label: 'Domestic Violence Hotline', number: '1-800-799-7233', url: 'https://www.thehotline.org' },
  { country: 'CA', label: 'Suicide Crisis Helpline (call or text, 24/7)', number: '988', url: 'https://988.ca' },
  { country: 'GB', label: 'Samaritans (24/7)', number: '116 123', url: 'https://www.samaritans.org' },
  { country: 'AU', label: 'Lifeline Australia', number: '13 11 14', url: 'https://www.lifeline.org.au' },
  { country: 'default', label: 'If you are in immediate danger, contact your local emergency number', number: '112 / 911' },
];

const DEMO_PROVIDER: AiProvider = {
  id: 'demo',
  type: 'demo',
  label: 'Built-in demo coach (no API key — add a real provider in Admin)',
  model: 'salve-demo',
  tier: 1,
};

export function loadSettings(): ServerSettings {
  let s = getSetting<ServerSettings | null>('server', null);
  if (!s) {
    s = {
      serverSalt: randomBytes(16).toString('hex'),
      registrationOpen: true,
      maxUsers: Math.max(0, Number(process.env.MAX_USERS || 0)),
      allowUserInviteDefault: false,
      defaultProviderId: 'demo',
      tieringEnabled: true,
      interventionSensitivity: 'gentle',
      providers: [DEMO_PROVIDER],
      crisisResources: DEFAULT_CRISIS_RESOURCES,
    };
    // Optional env-seeded provider for first boot (see .env.example).
    const t = process.env.AI_PROVIDER_TYPE as AiProvider['type'] | undefined;
    if (t && process.env.AI_PROVIDER_MODEL) {
      const p: AiProvider = {
        id: 'env-seeded',
        type: t,
        label: `${t} (${process.env.AI_PROVIDER_MODEL})`,
        model: process.env.AI_PROVIDER_MODEL,
        baseUrl: process.env.AI_PROVIDER_BASE_URL || undefined,
        apiKeyEnc: process.env.AI_PROVIDER_API_KEY
          ? encrypt(masterKey, process.env.AI_PROVIDER_API_KEY)
          : undefined,
        tier: 2,
      };
      s.providers.push(p);
      s.defaultProviderId = p.id;
    }
    setSetting('server', s);
  }
  return s;
}

export function saveSettings(s: ServerSettings): void {
  setSetting('server', s);
}
