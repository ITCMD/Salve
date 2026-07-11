import { loadSettings } from '../settings.js';
import { getConvMeta, getHints, getParticipants, getProfile, listMessages, setConvMeta } from '../store.js';
import { similarity } from './proxy.js';
import { rewriteDraft } from './demo.js';

/**
 * Proactive intervention layer (D9, §8.5a): a lightweight pre-send check on
 * the SENDER's side. Never blocks, never auto-edits — it returns a private
 * coaching card the client shows to the sender only.
 */

export interface InterventionResult {
  intervene: boolean;
  reason?: string;
  suggestion?: string;
}

const HOSTILE = /\b(idiot|stupid|hate you|shut up|screw you|pathetic|useless|worthless|liar|crazy|insane|ridiculous)\b/i;
// Contemptuous dismissal — the classic escalation marker (standalone "whatever",
// "pointless", "forget it"), scoped tightly so benign uses don't trip it.
const CONTEMPT = /\b(pointless|waste of (my )?time|forget it|i don'?t even care)\b|(^|[.!?]\s*)whatever[.!\s]*$/i;
const ABSOLUTES = /\byou (always|never)\b/i;
const SARCASM_MARKERS = /(oh sure|yeah right|of course you|great job|nice one|as usual|so brave|wow[.!]* just wow)/i;
const ULTIMATUM = /\b(or else|last chance|i'm done|we're done|if you don't .* then)\b/i;

const RATE_LIMIT_MS = 2 * 60 * 1000;
const RATE_LIMIT_EVERY_N = 5;

export function preSendCheck(
  conversationId: string,
  senderId: string,
  draft: string
): InterventionResult {
  const settings = loadSettings();
  const sensitivity = settings.interventionSensitivity;
  if (sensitivity === 'off') return { intervene: false };

  const meta = getConvMeta(conversationId);
  const rate = meta.intervention?.[senderId] as { at?: number; sinceCount?: number } | undefined;
  const sinceCount = (rate?.sinceCount ?? RATE_LIMIT_EVERY_N) + 1;

  const reasons: string[] = [];
  let weight = 0;

  if (HOSTILE.test(draft)) { reasons.push('This wording is likely to wound rather than be heard'); weight += 3; }
  if (CONTEMPT.test(draft)) { reasons.push('Dismissive words tend to end conversations, not win them'); weight += 2; }
  if (draft.length > 12 && draft === draft.toUpperCase()) { reasons.push('All-caps tends to read as shouting'); weight += 2; }
  if (ABSOLUTES.test(draft)) { reasons.push('"Always/never" statements usually trigger defensiveness'); weight += 2; }
  if (ULTIMATUM.test(draft)) { reasons.push('Ultimatums close doors that a request could keep open'); weight += 2; }

  // Talks past the other side's clearly-stated concern: their last message
  // asked a question and the draft neither answers nor acknowledges it.
  const recent = listMessages(conversationId, senderId, 6);
  const lastOther = [...recent].reverse().find((m) => m.role === 'user' && m.senderId !== senderId);
  if (lastOther?.body.trim().endsWith('?') && draft.length > 0) {
    const overlaps = similarity(lastOther.body, draft) > 0.15;
    const acknowledges = /\b(yes|no|you're right|you are right|fair|i hear|i understand|good question|honestly)\b/i.test(draft);
    if (!overlaps && !acknowledges && draft.length > 40) {
      reasons.push('They asked you something directly — this reply may feel like it talks past their question');
      weight += 2;
    }
  }

  // Counterpart's neutralized hints (§9.2): tone-level check only, never
  // shown or attributed. E.g. sarcasm markers when sincerity is hinted.
  const other = getParticipants(conversationId).find((p) => p !== senderId);
  if (other) {
    const hints = getHints(other).join(' ').toLowerCase();
    if (hints.includes('sarcasm') && SARCASM_MARKERS.test(draft)) {
      reasons.push('A sincere version of this will probably land better than an ironic one');
      weight += 2;
    }
    if (hints.includes('calm') && /!{2,}/.test(draft)) {
      reasons.push('Dialing the intensity down a notch could help this be heard');
      weight += 1;
    }
  }

  const threshold = sensitivity === 'active' ? 2 : 3;
  const rateLimited =
    rate?.at != null && Date.now() - rate.at < RATE_LIMIT_MS && sinceCount < RATE_LIMIT_EVERY_N;

  if (weight >= threshold && !rateLimited) {
    setConvMeta(conversationId, {
      ...meta,
      intervention: { ...(meta.intervention ?? {}), [senderId]: { at: Date.now(), sinceCount: 0 } },
    });
    return {
      intervene: true,
      reason: reasons[0],
      suggestion: rewriteDraft(draft),
    };
  }

  setConvMeta(conversationId, {
    ...meta,
    intervention: {
      ...(meta.intervention ?? {}),
      [senderId]: { at: rate?.at ?? 0, sinceCount },
    },
  });
  return { intervene: false };
}

/**
 * Escalation watch (§8.5b): rising temperature → offer each user a private
 * reset drawn from their OWN calming strategies (in their own language, with
 * a prayer prompt when Biblical Wisdom is on — for the user alone).
 */
export function resetSuggestion(userId: string): string {
  const profile = getProfile(userId);
  const es = profile?.language === 'es';
  const strategies = (profile?.calmStrategies ?? [])
    .map((c) => c.key.replace('custom:', '').replace(/_/g, ' '))
    .slice(0, 3);

  let text: string;
  if (strategies.length === 0) {
    text = es
      ? 'Parece que la cosa se está calentando. Una pausa de 10 minutos — caminar, un poco de agua, unas respiraciones lentas — suele cambiar toda la conversación. ¿Quieres proponer una pausa?'
      : 'Things feel like they’re heating up. A 10-minute break — a walk, some water, a few slow breaths — often changes the whole conversation. Want to suggest a pause?';
  } else {
    text = es
      ? `Parece que la cosa se está calentando. Antes dijiste que esto te ayuda a recuperarte: ${strategies.join(', ')}. Incluso 10 minutos pueden cambiar toda la conversación — ¿quieres proponer una pausa?`
      : `Things feel like they’re heating up. Earlier you said these help you reset: ${strategies.join(', ')}. Even 10 minutes can change the whole conversation — want to suggest a pause?`;
  }
  if (profile?.biblicalWisdom) {
    text += es
      ? ' También podrías tomarte un momento en silencio para orar: pídele a Dios que te ayude a ver por qué esto te está tocando un nervio — ¿es de verdad sobre hoy, o algo más antiguo se está mezclando? (Salmo 139:23-24)'
      : ' You might also take a quiet moment to pray — ask God to help you see why this is hitting a nerve: is it really about today, or is something older getting mixed in? (Psalm 139:23-24)';
  }
  return text;
}
