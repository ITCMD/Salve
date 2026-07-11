import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, ChevronsDownUp, ChevronsUpDown, Copy } from 'lucide-react';
import { api, streamAiChat } from '../api';
import type { Message } from '../types';
import { Ember } from './Ember';
import { Spinner, cx } from './ui';
import { useApp } from '../store';
import { useT } from '../i18n';

/** Wrap-aware row estimate so the composer grows instead of scrolling. */
function rowsFor(draft: string): number {
  const lines = draft
    .split('\n')
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 70)), 0);
  return Math.min(5, Math.max(1, lines));
}

/** Streaming 1:1 coaching chat (self / prechat / copy-paste modes). */
export function CoachChat({
  conversationId,
  placeholder,
  emptyTitle,
  emptyBody,
  copyable,
}: {
  conversationId: string;
  placeholder: string;
  emptyTitle: string;
  emptyBody?: string;
  copyable?: boolean; // show "copy" on AI messages (copy/paste mode, §8.3b)
}) {
  const { showToast } = useApp();
  const t = useT();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [tierNote, setTierNote] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = streaming !== null;

  useEffect(() => {
    setLoaded(false);
    api
      .get<{ messages: Message[] }>(`/api/conversations/${conversationId}/messages`)
      .then((r) => setMessages(r.messages))
      .catch(() => showToast(t('Could not load this conversation'), 'error'))
      .finally(() => setLoaded(true));
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streaming]);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft('');
    setExpanded(false);
    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      conversationId,
      senderId: 'me',
      role: 'user',
      body: text,
      meta: {},
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setStreaming('');
    let acc = '';
    await streamAiChat(conversationId, text, {
      onChunk: (chunk) => {
        acc += chunk;
        setStreaming(acc);
      },
      onTier: (note) => setTierNote(note),
      onDone: (message) => {
        setMessages((m) => [...m, message as Message]);
        setStreaming(null);
      },
      onError: (error) => {
        showToast(error, 'error');
        setStreaming(null);
      },
    });
    setStreaming(null);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto py-4">
        {!loaded ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : messages.length === 0 && !streaming ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <Ember size={44} />
            <p className="mt-4 font-display text-lg text-linen-300">{emptyTitle}</p>
            {emptyBody && <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-300">{emptyBody}</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((m) => (
              <Bubble key={m.id} message={m} copyable={copyable} />
            ))}
            {tierNote && (
              <p className="self-center rounded-full bg-ink-850 px-3 py-1 text-[11px] text-ink-400">
                ✦ {tierNote}
              </p>
            )}
            {streaming !== null && (
              <div className="flex items-start gap-2.5">
                <Ember size={26} breathing className="mt-1" />
                <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-ink-850 px-4 py-3 text-[15px] leading-relaxed text-linen-100 whitespace-pre-wrap">
                  {streaming || <span className="text-ink-400">{t('thinking…')}</span>}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="sticky bottom-16 md:bottom-0 bg-gradient-to-t from-ink-950 via-ink-950/95 to-transparent pt-3 pb-3">
        <div className="relative flex items-end gap-2 rounded-2xl border border-ink-700 bg-ink-900 p-2 focus-within:border-ember-500/50 transition-colors">
          {(expanded || rowsFor(draft) >= 2) && (
            <button
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? 'Shrink message box' : 'Expand message box'}
              title={expanded ? 'Shrink message box' : 'Expand message box'}
              className="absolute -top-3.5 right-4 rounded-full border border-ink-600 bg-ink-800 p-1.5 text-ink-300 shadow-md transition-colors hover:text-linen-100 hover:border-ink-400"
            >
              {expanded ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}
            </button>
          )}
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={placeholder}
            rows={expanded ? 12 : rowsFor(draft)}
            className={cx(
              'flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] text-linen-100 placeholder:text-ink-400 focus:outline-none',
              expanded && 'max-h-[45vh] overflow-y-auto'
            )}
          />
          <button
            onClick={send}
            disabled={!draft.trim() || busy}
            aria-label="Send"
            className="rounded-xl bg-ember-500 p-2.5 text-ink-950 transition-all hover:bg-ember-400 disabled:opacity-40 active:scale-95"
          >
            <ArrowUp size={18} strokeWidth={2.4} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ message, copyable }: { message: Message; copyable?: boolean }) {
  const isAi = message.role === 'ai';
  const [copied, setCopied] = useState(false);
  return (
    <div className={cx('flex items-start gap-2.5', !isAi && 'flex-row-reverse')}>
      {isAi && <Ember size={26} className="mt-1" />}
      <div
        className={cx(
          'group relative max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap',
          isAi
            ? 'rounded-tl-md bg-ink-850 text-linen-100'
            : 'rounded-tr-md bg-ember-500/15 border border-ember-500/20 text-linen-50'
        )}
      >
        {message.body}
        {isAi && copyable && (
          <button
            onClick={() => {
              navigator.clipboard.writeText(message.body).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            aria-label="Copy message"
            className="absolute -bottom-2 -right-2 rounded-lg border border-ink-700 bg-ink-800 p-1.5 text-ink-300 opacity-0 transition-opacity group-hover:opacity-100 hover:text-linen-100"
          >
            {copied ? <Check size={13} className="text-sage-400" /> : <Copy size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}
