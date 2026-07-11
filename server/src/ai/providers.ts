import { masterKey } from '../config.js';
import { decryptText } from '../crypto.js';
import type { AiProvider } from '../types.js';
import { demoChat } from './demo.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  /** Called per text chunk when streaming. */
  onChunk?: (text: string) => void;
}

/** One internal interface for every provider (§6.1). */
export async function providerChat(
  provider: AiProvider,
  messages: ChatMessage[],
  opts: ChatOptions = {}
): Promise<string> {
  switch (provider.type) {
    case 'demo':
      return demoChat(messages, opts);
    case 'anthropic':
      return anthropicChat(provider, messages, opts);
    case 'google':
      return googleChat(provider, messages, opts);
    case 'openai':
    case 'openai-compatible':
      return openaiChat(provider, messages, opts);
  }
}

function apiKey(provider: AiProvider): string {
  if (!provider.apiKeyEnc) return '';
  return decryptText(masterKey, provider.apiKeyEnc);
}

// ── OpenAI protocol (OpenAI, Ollama, most gateways) ────────────────────────

async function openaiChat(p: AiProvider, messages: ChatMessage[], opts: ChatOptions): Promise<string> {
  const base = (p.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey(p)}` },
    body: JSON.stringify({
      model: p.model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 1024,
      stream: !!opts.onChunk,
    }),
  });
  if (!res.ok) throw new Error(`AI provider error (${res.status}): ${(await res.text()).slice(0, 300)}`);
  if (!opts.onChunk) {
    const json = (await res.json()) as any;
    return json.choices?.[0]?.message?.content ?? '';
  }
  let full = '';
  for await (const data of sseEvents(res)) {
    if (data === '[DONE]') break;
    try {
      const delta = JSON.parse(data).choices?.[0]?.delta?.content;
      if (delta) { full += delta; opts.onChunk(delta); }
    } catch { /* skip malformed chunk */ }
  }
  return full;
}

// ── Anthropic (Claude) ─────────────────────────────────────────────────────

async function anthropicChat(p: AiProvider, messages: ChatMessage[], opts: ChatOptions): Promise<string> {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const rest = messages.filter((m) => m.role !== 'system');
  const res = await fetch(`${(p.baseUrl || 'https://api.anthropic.com').replace(/\/$/, '')}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey(p),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: p.model,
      system: system || undefined,
      messages: rest.map((m) => ({ role: m.role, content: m.content })),
      max_tokens: opts.maxTokens ?? 1024,
      temperature: opts.temperature ?? 0.7,
      stream: !!opts.onChunk,
    }),
  });
  if (!res.ok) throw new Error(`AI provider error (${res.status}): ${(await res.text()).slice(0, 300)}`);
  if (!opts.onChunk) {
    const json = (await res.json()) as any;
    return (json.content ?? []).map((b: any) => b.text ?? '').join('');
  }
  let full = '';
  for await (const data of sseEvents(res)) {
    try {
      const ev = JSON.parse(data);
      if (ev.type === 'content_block_delta' && ev.delta?.text) {
        full += ev.delta.text;
        opts.onChunk(ev.delta.text);
      }
    } catch { /* skip */ }
  }
  return full;
}

// ── Google (Gemini) ────────────────────────────────────────────────────────

async function googleChat(p: AiProvider, messages: ChatMessage[], opts: ChatOptions): Promise<string> {
  const base = (p.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const res = await fetch(
    `${base}/v1beta/models/${p.model}:generateContent?key=${encodeURIComponent(apiKey(p))}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contents,
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        generationConfig: { temperature: opts.temperature ?? 0.7, maxOutputTokens: opts.maxTokens ?? 1024 },
      }),
    }
  );
  if (!res.ok) throw new Error(`AI provider error (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as any;
  const text = (json.candidates?.[0]?.content?.parts ?? []).map((part: any) => part.text ?? '').join('');
  opts.onChunk?.(text);
  return text;
}

// ── SSE parsing helper ─────────────────────────────────────────────────────

async function* sseEvents(res: Response): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data:')) yield trimmed.slice(5).trim();
    }
  }
}
