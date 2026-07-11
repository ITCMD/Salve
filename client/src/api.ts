/** Thin fetch wrapper — the server proxies everything, including AI (D4). */

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new ApiError(res.status, json.error ?? `Request failed (${res.status})`);
  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export interface StreamHandlers {
  onChunk?: (text: string) => void;
  onTier?: (note: string) => void;
  onDone?: (message: unknown) => void;
  onError?: (error: string) => void;
}

/** Consume the server's SSE stream for AI coaching replies. */
export async function streamAiChat(
  conversationId: string,
  message: string,
  handlers: StreamHandlers
): Promise<void> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ conversationId, message }),
    credentials: 'same-origin',
  });
  if (!res.ok || !res.body) {
    handlers.onError?.('The coach is unreachable right now — try again in a moment.');
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) {
        try {
          const data = JSON.parse(line.slice(5).trim());
          if (eventName === 'chunk') handlers.onChunk?.(data.text);
          else if (eventName === 'tier') handlers.onTier?.(data.note);
          else if (eventName === 'done') handlers.onDone?.(data.message);
          else if (eventName === 'error') handlers.onError?.(data.error);
        } catch {
          /* skip malformed frame */
        }
      }
    }
  }
}
