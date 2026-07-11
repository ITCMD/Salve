import { loadSettings } from '../settings.js';
import type { AiProvider, ChatMode } from '../types.js';
import {
  getConvMeta, getConversation, getHints, getMemory, getParticipants, getProfile, getSafeInfo,
  getTopicMemory, listMessages, setConvMeta,
} from '../store.js';
import { db } from '../db.js';
import { BASE_GUARDRAILS, BIBLICAL_WISDOM_FRAME, counterpartBlock, languageFrame, modeFrame, profileGuidance } from './prompts.js';
import { providerChat, type ChatMessage, type ChatOptions } from './providers.js';

export function getProvider(id?: string): AiProvider {
  const settings = loadSettings();
  return (
    settings.providers.find((p) => p.id === (id ?? settings.defaultProviderId)) ??
    settings.providers.find((p) => p.type === 'demo') ??
    settings.providers[0]
  );
}

/** Pick the provider for a conversation, honoring tier escalation (§6.3). */
export function pickProvider(conversationId?: string): { provider: AiProvider; escalated: boolean } {
  const settings = loadSettings();
  const base = getProvider();
  if (!settings.tieringEnabled || !conversationId) return { provider: base, escalated: false };
  const meta = getConvMeta(conversationId);
  if (!meta.escalated) return { provider: base, escalated: false };
  const stronger = [...settings.providers]
    .filter((p) => p.tier > base.tier)
    .sort((a, b) => a.tier - b.tier)[0];
  return stronger ? { provider: stronger, escalated: true } : { provider: base, escalated: false };
}

/**
 * Roadblock / escalation classifier (§6.3): cheap heuristics over the recent
 * window — repetition without progress, rising hostility, explicit loops.
 */
const HOSTILE_WORDS = /\b(hate|stupid|idiot|shut up|screw you|whatever|useless|pathetic|liar|always|never)\b/i;

export function updateEscalation(conversationId: string, accessUserId: string): boolean {
  const recent = listMessages(conversationId, accessUserId, 12).filter((m) => m.role === 'user');
  if (recent.length < 4) return false;
  let score = 0;
  const bodies = recent.map((m) => m.body);
  for (const b of bodies) {
    if (HOSTILE_WORDS.test(b)) score += 1;
    if (b.length > 12 && b === b.toUpperCase()) score += 2;
    if (/!{2,}/.test(b)) score += 1;
  }
  // Same point restated: crude similarity between consecutive messages.
  for (let i = 1; i < bodies.length; i++) {
    if (similarity(bodies[i - 1], bodies[i]) > 0.7) score += 2;
  }
  const escalated = score >= 4;
  const meta = getConvMeta(conversationId);
  if (escalated && !meta.escalated) {
    setConvMeta(conversationId, { ...meta, escalated: true, escalatedAt: new Date().toISOString() });
  }
  return escalated;
}

export function similarity(a: string, b: string): number {
  const ta = new Set(a.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
  const tb = new Set(b.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
  if (!ta.size || !tb.size) return 0;
  let common = 0;
  for (const w of ta) if (tb.has(w)) common++;
  return common / Math.min(ta.size, tb.size);
}

/**
 * Assemble the full system prompt for a call (§6.4): guardrails + mode frame
 * + the caller's own profile guidance + memory + topic memory + counterpart
 * safe info and neutralized hints (cross-user only, boundary per §9.2).
 */
export function buildSystemPrompt(userId: string, mode: ChatMode | 'improve', conversationId?: string): string {
  const blocks = [BASE_GUARDRAILS, modeFrame(mode)];
  const profile = getProfile(userId);
  const langBlock = languageFrame(profile?.language);
  if (langBlock) blocks.push(langBlock);
  if (profile?.biblicalWisdom) {
    blocks.push(BIBLICAL_WISDOM_FRAME);
    if (profile.bibleTranslation) {
      blocks.push(
        `When quoting Scripture, use the ${profile.bibleTranslation} translation (the user's preference).`
      );
    }
  }
  const guidance = profileGuidance(profile);
  if (guidance) blocks.push(guidance);
  const memory = getMemory(userId);
  if (memory) blocks.push(`Running notes about this user (their editable memory):\n${memory}`);

  if (conversationId) {
    const conv = getConversation(conversationId);
    if (conv?.topicId) {
      const topic = db.prepare('SELECT ownerUserId, hasFullMemory FROM topics WHERE id = ?')
        .get(conv.topicId) as { ownerUserId: string; hasFullMemory: number } | undefined;
      if (topic && topic.ownerUserId === userId && topic.hasFullMemory) {
        const tm = getTopicMemory(conv.topicId, userId);
        if (tm) blocks.push(`Notes on this recurring topic:\n${tm}`);
      }
    }
    if (conv?.type === 'cross_user') {
      const other = getParticipants(conversationId).find((p) => p !== userId);
      if (other) {
        const block = counterpartBlock(getSafeInfo(other), getHints(other));
        if (block) blocks.push(block);
      }
    }
  }
  return blocks.join('\n\n');
}

export interface CoachCallResult {
  text: string;
  provider: AiProvider;
  escalated: boolean;
}

/** One coaching call through the proxy, with tiering + streaming. */
export async function coachCall(
  userId: string,
  mode: ChatMode | 'improve',
  history: ChatMessage[],
  opts: ChatOptions & { conversationId?: string } = {}
): Promise<CoachCallResult> {
  const { provider, escalated } = pickProvider(opts.conversationId);
  const system = buildSystemPrompt(userId, mode, opts.conversationId);
  const messages: ChatMessage[] = [{ role: 'system', content: system }, ...history];
  const text = await providerChat(provider, messages, opts);
  return { text, provider, escalated };
}
