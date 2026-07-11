import type { ChatMessage, ChatOptions } from './providers.js';

/**
 * Built-in demo coach: a small rule-based reflective-listening engine so a
 * fresh Salve install works end-to-end with NO API key. It is honest about
 * what it is — the UI labels it clearly and points admins to the provider
 * settings. It never leaves the server, so it is also the "fully private"
 * fallback until Ollama or a cloud provider is configured.
 * Speaks English and Spanish (LANG:es marker in the system prompt).
 */

const FEELING_WORDS = [
  'hurt', 'angry', 'mad', 'furious', 'sad', 'lonely', 'anxious', 'worried', 'scared', 'afraid',
  'frustrated', 'overwhelmed', 'ignored', 'dismissed', 'unheard', 'disrespected', 'embarrassed',
  'ashamed', 'guilty', 'resentful', 'exhausted', 'tired', 'stressed', 'disappointed', 'betrayed',
  'confused', 'stuck', 'hopeless', 'unappreciated', 'invisible', 'criticized', 'judged', 'annoyed',
  // Spanish
  'herido', 'herida', 'enojado', 'enojada', 'furioso', 'furiosa', 'triste', 'solo', 'sola',
  'ansioso', 'ansiosa', 'preocupado', 'preocupada', 'asustado', 'asustada', 'frustrado', 'frustrada',
  'abrumado', 'abrumada', 'ignorado', 'ignorada', 'agotado', 'agotada', 'estresado', 'estresada',
  'decepcionado', 'decepcionada', 'culpable', 'resentido', 'resentida', 'invisible', 'confundido', 'confundida',
];

interface Pack {
  reflectWithFeelings: (feelings: string[]) => string;
  reflectPlain: string;
  greet: string;
  specifics: string[];
  needs: string[];
  disclaimer: string;
  verses: string[];
  prechatBiblical: string;
}

const EN: Pack = {
  reflectWithFeelings: (f) =>
    `It sounds like there's some real ${f.slice(0, 2).join(' and ')} in this. That makes sense — this clearly matters to you.`,
  reflectPlain: `Thank you for putting that into words — let's slow it down together.`,
  greet: `I'm here. Tell me what's going on — even a rough version is a fine place to start.`,
  specifics: [
    'If you had to pick the single strongest feeling underneath that, what would it be — and where do you feel it show up first?',
    'When did you first notice this feeling today? What was happening right before it?',
    'Is this feeling more like "hurt", "unheard", or "worried"? Those each point to a different need.',
    'What would the other person see on your face if they were watching you right now?',
  ],
  needs: [
    'What do you actually need from them — to be heard, to get an apology, to change something concrete, or something else?',
    'If tomorrow went exactly the way you need it to, what would be different?',
    'Which matters more right now: being understood, or solving the practical problem?',
  ],
  disclaimer:
    `(I'm Salve's built-in demo coach — a simple offline helper. For real coaching, ask your server admin to connect an AI provider or self-hosted Ollama in Admin → AI providers.)`,
  verses: [
    '“A gentle answer turns away wrath, but a harsh word stirs up anger.” — Proverbs 15:1',
    '“Be quick to listen, slow to speak and slow to become angry.” — James 1:19',
    '“Speak the truth in love.” — Ephesians 4:15',
    '“Bear with each other and forgive one another… as the Lord forgave you.” — Colossians 3:13',
    '“Love is patient, love is kind… it keeps no record of wrongs.” — 1 Corinthians 13:4-5',
  ],
  prechatBiblical:
    'Before this conversation, consider stepping away to pray — ask God for wisdom and patience, and for a soft heart toward them (James 1:5). If feelings are running high, ask Him to help you see why this is hitting a nerve: is it really about today, or is something older getting mixed in?',
};

const ES: Pack = {
  reflectWithFeelings: (f) =>
    `Suena a que hay algo muy real de ${f.slice(0, 2).join(' y de ')} en esto. Tiene sentido — está claro que esto te importa.`,
  reflectPlain: `Gracias por ponerlo en palabras — vamos a bajarle la velocidad juntos.`,
  greet: `Aquí estoy. Cuéntame qué está pasando — aunque sea una versión a medias, es un buen punto de partida.`,
  specifics: [
    'Si tuvieras que elegir el sentimiento más fuerte debajo de todo esto, ¿cuál sería — y dónde lo notas primero?',
    '¿Cuándo notaste este sentimiento por primera vez hoy? ¿Qué estaba pasando justo antes?',
    '¿Se parece más a "dolor", a "no ser escuchado/a" o a "preocupación"? Cada uno apunta a una necesidad distinta.',
    'Si la otra persona te estuviera mirando ahora mismo, ¿qué vería en tu cara?',
  ],
  needs: [
    '¿Qué necesitas realmente de esa persona — que te escuche, una disculpa, un cambio concreto, u otra cosa?',
    'Si mañana saliera exactamente como lo necesitas, ¿qué sería diferente?',
    '¿Qué importa más ahora mismo: sentirte comprendido/a, o resolver el problema práctico?',
  ],
  disclaimer:
    `(Soy el entrenador de demostración integrado de Salve — un ayudante sencillo y sin conexión. Para un acompañamiento real, pide a tu administrador que conecte un proveedor de IA u Ollama autoalojado en Admin → AI providers.)`,
  verses: [
    '«La respuesta amable calma el enojo, pero la palabra hiriente aviva la ira.» — Proverbios 15:1',
    '«Todos deben estar listos para escuchar, y ser lentos para hablar y para enojarse.» — Santiago 1:19',
    '«Hablando la verdad en amor.» — Efesios 4:15',
    '«Sopórtense unos a otros y perdónense… como el Señor los perdonó.» — Colosenses 3:13',
    '«El amor es paciente, es bondadoso… no guarda rencor.» — 1 Corintios 13:4-5',
  ],
  prechatBiblical:
    'Antes de esta conversación, considera apartarte un momento para orar — pídele a Dios sabiduría y paciencia, y un corazón blando hacia esa persona (Santiago 1:5). Si las emociones están a flor de piel, pídele que te ayude a ver por qué esto te toca un nervio: ¿es de verdad sobre hoy, o algo más antiguo se está mezclando?',
};

function pick<T>(arr: T[], seed: string): T {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

function detectFeelings(text: string): string[] {
  const lower = text.toLowerCase();
  return FEELING_WORDS.filter((w) => new RegExp(`\\b${w}\\b`).test(lower));
}

function lastUserText(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      const content = messages[i].content;
      // Assist-style prompts embed the user's words after "wrote:" — only
      // react to those, not to our own instruction boilerplate.
      const quoted = content.match(/wrote:\s*"""([\s\S]*?)"""/);
      return quoted ? quoted[1] : content;
    }
  }
  return '';
}

export async function demoChat(messages: ChatMessage[], opts: ChatOptions): Promise<string> {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  const pack = system.includes('LANG:es') ? ES : EN;
  const input = lastUserText(messages);
  const feelings = detectFeelings(input);
  const parts: string[] = [];

  const isImprove = system.includes('MODE:improve');
  const isPrechat = system.includes('MODE:prechat');

  if (isImprove) {
    parts.push(rewriteDraft(input));
  } else {
    // Reflect
    if (feelings.length > 0) {
      parts.push(pack.reflectWithFeelings(feelings));
    } else if (input.trim().length > 0) {
      parts.push(pack.reflectPlain);
    } else {
      parts.push(pack.greet);
    }
    // Probe for specificity or needs, alternating by conversation length
    const userTurns = messages.filter((m) => m.role === 'user').length;
    if (isPrechat || userTurns % 2 === 1) {
      parts.push(pick(pack.specifics, input));
    } else {
      parts.push(pick(pack.needs, input));
    }
    // Biblical Wisdom mode (per-user opt-in): close with a fitting verse,
    // and in prechat suggest the user's own prayer practice (§ user-directed).
    if (system.includes('BIBLICAL_WISDOM_MODE')) {
      if (isPrechat) parts.push(pack.prechatBiblical);
      parts.push(pick(pack.verses, input));
    }
    parts.push(pack.disclaimer);
  }

  const full = parts.join('\n\n');
  // Simulate streaming so the UI experience matches a real provider.
  if (opts.onChunk) {
    const words = full.split(/(?<=\s)/);
    for (const w of words) {
      opts.onChunk(w);
      await new Promise((r) => setTimeout(r, 8));
    }
  }
  return full;
}

/** Gentle mechanical rewrite for "Improve": softens hostility, adds I-statements. */
export function rewriteDraft(draft: string): string {
  let text = draft.trim();
  text = text.replace(/\byou always\b/gi, 'it often feels to me like you');
  text = text.replace(/\byou never\b/gi, 'I rarely feel like you');
  text = text.replace(/\bwhatever\b[.,!]*/gi, 'I need a moment with this.');
  text = text.replace(/\b(this|it|talking to you) is pointless\b/gi, 'I feel like we keep going in circles');
  text = text.replace(/\bforget it\b/gi, 'let me try to say this differently');
  text = text.replace(/\bshut up\b/gi, 'please give me a second');
  // Spanish equivalents (best-effort — real providers do this properly)
  text = text.replace(/\btú nunca\b/gi, 'pocas veces siento que tú');
  text = text.replace(/\btú siempre\b/gi, 'a menudo siento que tú');
  text = text.replace(/\besto no tiene sentido\b/gi, 'siento que damos vueltas en círculos');
  text = text.replace(/!{2,}/g, '.');
  const allCaps = text.length > 12 && text === text.toUpperCase();
  if (allCaps) text = text.charAt(0) + text.slice(1).toLowerCase();
  if (!/^i\b/i.test(text) && /\byou\b/i.test(text)) {
    text = `I want us to get through this. ${text}`;
  }
  return text;
}
