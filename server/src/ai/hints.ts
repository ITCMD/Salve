import type { Profile } from '../types.js';

/**
 * Neutralized hints (D5, §8.4): convert a user's private triggers/helpfuls
 * into 3-6 GENERIC, non-attributable phrasing guidelines. These are the ONLY
 * profile-derived signal that ever crosses the user boundary, and they are
 * injected into the *counterpart's* coaching prompt — never shown in any UI
 * on the other side, never attributed ("B dislikes X" is forbidden).
 */
const TRIGGER_HINTS: Record<string, string> = {
  name_calling: 'Keep language respectful — no labels or name-calling, even in jest',
  raised_voice: 'Keep the tone level and calm; intensity tends to backfire here',
  passive_aggressive: 'Say things directly and sincerely rather than hinting or implying',
  stonewalling: 'Stay engaged — acknowledge what was said instead of going quiet',
  walking_away: 'Signal commitment to finishing the conversation, even if a break is needed',
  inconsistent_emotions: 'Be steady and predictable in tone from message to message',
  sarcasm: 'Avoid sarcasm and irony — sincerity lands much better',
  interrupting: 'Let their full point land before responding to part of it',
  ultimatums: 'Avoid ultimatums or all-or-nothing framing; leave room to work together',
  bringing_up_past: 'Stay with the current issue rather than reaching back to old ones',
};

const HELPFUL_HINTS: Record<string, string> = {
  affirmations: 'A little genuine warmth or affirmation goes a long way',
  acknowledgement: 'Explicitly acknowledge their point before adding your own',
  validation: 'Name and validate the feeling you’re hearing before problem-solving',
  visible_listening: 'Show you’re listening — reflect back what you heard',
  calm_tone: 'A calm, unhurried tone helps this conversation go well',
  taking_breaks: 'Offering a short pause when things get intense is welcome here',
  i_statements: 'Use "I" statements ("I feel…") rather than "you always…"',
};

export function generateNeutralizedHints(profile: Profile): string[] {
  const hints = new Set<string>();
  for (const t of profile.triggers ?? []) {
    const h = TRIGGER_HINTS[t.key];
    if (h) hints.add(h);
    else if (t.key.startsWith('custom:')) {
      // Custom triggers are neutralized to a generic softness hint rather than
      // leaking their content.
      hints.add('Approach sensitive subjects gently and check in before pressing');
    }
  }
  for (const h of profile.helpfuls ?? []) {
    const hint = HELPFUL_HINTS[h.key];
    if (hint) hints.add(hint);
  }
  const list = [...hints];
  // Keep it compact and non-fingerprintable: 3-6 hints max.
  if (list.length > 6) list.length = 6;
  if (list.length === 0) {
    list.push('Lead with curiosity and acknowledge their perspective before disagreeing');
  }
  return list;
}
