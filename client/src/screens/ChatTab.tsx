import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowUp, Bot, Check, CheckCheck, ChevronsDownUp, ChevronsUpDown, ClipboardPaste,
  MessageCirclePlus, NotebookText, Search, Smile, Sparkles, UserPlus, X,
} from 'lucide-react';
import { api } from '../api';
import { socket } from '../ws';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { ConversationCard, ConversationSummary, Message, Topic } from '../types';
import { CoachChat } from '../components/CoachChat';
import { CardView } from './PreChatTab';
import { Ember } from '../components/Ember';
import { Button, Card, Empty, Input, Modal, SectionTitle, Spinner, cx } from '../components/ui';

/** TAB 3 — "Chat" (§8.3): Salve↔Salve realtime + copy/paste mode. */
export function ChatTab() {
  const { activeConversationId } = useApp();
  if (activeConversationId) return <ChatView conversationId={activeConversationId} />;
  return <ConversationList />;
}

// ── Conversation list ──────────────────────────────────────────────────────

function ConversationList() {
  const { openConversation, showToast } = useApp();
  const t = useT();
  const [newChat, setNewChat] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get<{ conversations: ConversationSummary[] }>('/api/conversations'),
  });
  const { data: reqData } = useQuery({
    queryKey: ['chat-requests'],
    queryFn: () => api.get<{ requests: any[] }>('/api/chat-requests'),
    refetchInterval: 30_000,
  });

  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post<{ conversationId?: string }>(`/api/chat-requests/${id}/respond`, { accept }),
    onSuccess: (r, vars) => {
      queryClient.invalidateQueries({ queryKey: ['chat-requests'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (vars.accept && r.conversationId) openConversation(r.conversationId);
    },
    onError: (e) => showToast(e instanceof Error ? e.message : t('Something went wrong'), 'error'),
  });

  const conversations = (data?.conversations ?? []).filter((c) => c.type !== 'self' && c.type !== 'prechat');
  const requests = reqData?.requests ?? [];

  return (
    <div className="pt-8">
      <div className="flex items-center justify-between">
        <SectionTitle sub={t('Talk it through — with them, and with a coach quietly in your corner.')}>
          {t('Conversations')}
        </SectionTitle>
      </div>
      <Button onClick={() => setNewChat(true)}>
        <MessageCirclePlus size={16} /> {t('New conversation')}
      </Button>

      {requests.filter((r) => r.direction === 'incoming').map((r) => (
        <Card key={r.id} className="mt-5 border-ember-500/30 animate-rise">
          <p className="text-sm text-linen-100">
            <strong className="text-ember-300">{r.fromName}</strong>{' '}
            {t('wants to talk with you on Salve.')}
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => respond.mutate({ id: r.id, accept: true })}>{t('Accept')}</Button>
            <Button size="sm" variant="ghost" onClick={() => respond.mutate({ id: r.id, accept: false })}>{t('Decline')}</Button>
          </div>
        </Card>
      ))}

      <div className="mt-6 flex flex-col gap-2">
        {isLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : conversations.length === 0 ? (
          <Empty
            title={t('No conversations yet')}
            body={t("Find someone on this server by email, or use copy/paste mode for someone who isn't on Salve yet.")}
          />
        ) : (
          conversations.map((c) => {
            const name = c.participants[0]?.name ?? (c.type === 'copy_paste' ? t('Copy/paste conversation') : t('Conversation'));
            return (
              <button
                key={c.id}
                onClick={() => openConversation(c.id)}
                className="flex items-center gap-3.5 rounded-2xl border border-ink-800 bg-ink-900 p-4 text-left transition-colors hover:border-ink-600"
              >
                <Avatar name={name} paste={c.type === 'copy_paste'} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-medium text-linen-100">{name}</p>
                    {c.lastMessage && (
                      <span className="shrink-0 text-[11px] text-ink-400">
                        {timeAgo(c.lastMessage.createdAt, t)}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-ink-300">
                    {c.lastMessage
                      ? (c.lastMessage.role === 'ai' ? '✦ ' : '') + c.lastMessage.body
                      : c.type === 'copy_paste' ? t('Paste what they said to get started') : t('Say hello')}
                  </p>
                </div>
              </button>
            );
          })
        )}
        {requests.filter((r) => r.direction === 'outgoing').map((r) => (
          <p key={r.id} className="px-2 text-xs text-ink-400">
            {t('Waiting for {name} to accept your request…', { name: r.toName })}
          </p>
        ))}
      </div>

      <NewChatModal open={newChat} onClose={() => setNewChat(false)} />
    </div>
  );
}

function Avatar({ name, paste }: { name: string; paste?: boolean }) {
  return (
    <div
      className={cx(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-lg',
        paste ? 'bg-ink-800 text-ink-300' : 'bg-ember-500/15 text-ember-300 border border-ember-500/20'
      )}
    >
      {paste ? <ClipboardPaste size={18} /> : (name[0] ?? '?').toUpperCase()}
    </div>
  );
}

function timeAgo(iso: string, t: (k: string, p?: Record<string, string | number>) => string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return t('now');
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  return `${Math.floor(mins / 1440)}d`;
}

// ── New chat: same-server hashed discovery (§9.1) ─────────────────────────

function NewChatModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { showToast, openConversation } = useApp();
  const t = useT();
  const queryClient = useQueryClient();
  const [value, setValue] = useState('');
  const [state, setState] = useState<'idle' | 'searching' | 'found' | 'notfound' | 'requested'>('idle');
  const [handle, setHandle] = useState<string | null>(null);
  const [pasteName, setPasteName] = useState('');

  async function search() {
    if (!value.trim()) return;
    setState('searching');
    try {
      const r = await api.post<{ found: boolean; handle?: string }>('/api/discovery', { value });
      if (r.found && r.handle) {
        setHandle(r.handle);
        setState('found');
      } else setState('notfound');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
      setState('idle');
    }
  }

  async function sendRequest() {
    try {
      await api.post('/api/chat-requests', { handle });
      setState('requested');
      queryClient.invalidateQueries({ queryKey: ['chat-requests'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Could not send the request'), 'error');
    }
  }

  async function startPasteMode() {
    try {
      const rel = pasteName.trim()
        ? await api.post<{ id: string }>('/api/relationships', { kind: 'friend', label: pasteName.trim() })
        : null;
      const r = await api.post<{ conversationId: string }>('/api/conversations', {
        type: 'copy_paste',
        relationshipId: rel?.id,
      });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onClose();
      openConversation(r.conversationId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('Start a conversation')}>
      <p className="text-sm leading-relaxed text-ink-300">
        {t("Find someone ON THIS SERVER by the email or phone they signed up with. Lookups are hashed — there's no browsable directory.")}
      </p>
      <div className="mt-4 flex gap-2">
        <Input
          placeholder={t('email@example.com or phone')}
          value={value}
          onChange={(e) => { setValue(e.target.value); setState('idle'); }}
          onKeyDown={(e) => e.key === 'Enter' && search()}
        />
        <Button variant="soft" onClick={search} aria-label={t('Search')}>
          {state === 'searching' ? <Spinner /> : <Search size={16} />}
        </Button>
      </div>

      {state === 'found' && (
        <div className="mt-4 rounded-xl border border-sage-500/30 bg-sage-500/10 p-4 animate-rise">
          <p className="text-sm text-sage-300">{t("They're here. Send a request — you'll be connected once they accept.")}</p>
          <Button size="sm" className="mt-3" onClick={sendRequest}>
            <UserPlus size={14} /> {t('Send chat request')}
          </Button>
        </div>
      )}
      {state === 'requested' && (
        <div className="mt-4 rounded-xl border border-sage-500/30 bg-sage-500/10 p-4 text-sm text-sage-300 animate-rise">
          {t("Request sent. You'll get a note here when they accept.")}
        </div>
      )}
      {state === 'notfound' && (
        <div className="mt-4 rounded-xl border border-ink-700 bg-ink-850 p-4 text-sm text-ink-300 animate-rise">
          {t('Nobody on this server matches that. You can ask your admin for an invite to send them — or start a copy/paste conversation below.')}
        </div>
      )}

      <div className="mt-6 border-t border-ink-800 pt-5">
        <p className="text-sm font-medium text-linen-300">{t("They're not on Salve?")}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-300">
          {t('Copy/paste mode: paste what they text you, and the coach helps you read it and draft replies you can copy back into any app.')}
        </p>
        <div className="mt-3 flex gap-2">
          <Input placeholder={t('Their name (for your eyes only)')} value={pasteName}
            onChange={(e) => setPasteName(e.target.value)} />
          <Button variant="soft" onClick={startPasteMode}>
            <ClipboardPaste size={15} /> {t('Start')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Live chat view ─────────────────────────────────────────────────────────

interface ConvInfo {
  id: string;
  type: 'self' | 'prechat' | 'cross_user' | 'copy_paste';
  topicId?: string | null;
  meta: Record<string, unknown>;
  participants: { id: string; name: string; lastReadAt?: string | null }[];
}

interface PendingMessage {
  clientId: string;
  body: string;
}

function ChatView({ conversationId }: { conversationId: string }) {
  const { user, set, showToast } = useApp();
  const t = useT();
  const queryClient = useQueryClient();
  const [conv, setConv] = useState<ConvInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [intervention, setIntervention] = useState<{ draft: string; reason: string; suggestion?: string } | null>(null);
  const [escalationNote, setEscalationNote] = useState<string | null>(null);
  const [improving, setImproving] = useState(false);
  const [cardsOpen, setCardsOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [topicPromptDismissed, setTopicPromptDismissed] = useState(false);
  const [topicModal, setTopicModal] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    api
      .get<{ conversation: ConvInfo; messages: Message[] }>(`/api/conversations/${conversationId}/messages`)
      .then((r) => {
        setConv(r.conversation);
        setMessages(r.messages);
        setOtherReadAt(r.conversation.participants[0]?.lastReadAt ?? null);
        socket.send({ type: 'read', conversationId });
      })
      .catch(() => {
        showToast(t('Could not open this conversation'), 'error');
        set({ activeConversationId: null });
      });
  }, [conversationId]);

  useEffect(() => {
    const off = socket.on((ev) => {
      if (ev.conversationId !== conversationId) return;
      if (ev.type === 'message') {
        setMessages((m) => (m.some((x) => x.id === ev.message.id) ? m : [...m, ev.message]));
        if (ev.clientId) setPending((p) => p.filter((x) => x.clientId !== ev.clientId));
        setTyping(false);
        if (ev.message.senderId !== user?.id) socket.send({ type: 'read', conversationId });
      } else if (ev.type === 'typing' && ev.userId !== user?.id) {
        setTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 2500);
      } else if (ev.type === 'intervention') {
        // The draft is being held — it is no longer "sending".
        if (ev.clientId) setPending((p) => p.filter((x) => x.clientId !== ev.clientId));
        setIntervention({ draft: ev.draft, reason: ev.reason, suggestion: ev.suggestion });
      } else if (ev.type === 'escalation') {
        setEscalationNote(ev.note);
      } else if (ev.type === 'read' && ev.userId !== user?.id) {
        setOtherReadAt(ev.at);
      }
    });
    return off;
  }, [conversationId, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, typing]);

  const isCrossUser = conv?.type === 'cross_user';
  const otherName = conv?.participants[0]?.name ?? t('them');

  function sendMessage(body: string, opts: { skipCheck?: boolean; improved?: boolean } = {}) {
    if (!body.trim()) return;
    const clientId = `c${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ok = socket.send({
      type: 'message',
      conversationId,
      body,
      clientId,
      skipCheck: opts.skipCheck,
      improved: opts.improved,
    });
    if (!ok) {
      showToast(t('Reconnecting — try again in a second'), 'error');
      return;
    }
    // Optimistic "with the coach" bubble until the server confirms delivery
    // (or holds the draft with an intervention card).
    setPending((p) => [...p, { clientId, body }]);
    setDraft('');
    setExpanded(false);
    setIntervention(null);
  }

  async function improve(text: string, fromIntervention = false) {
    setImproving(true);
    try {
      const { improved } = await api.post<{ improved: string }>('/api/ai/improve', {
        conversationId,
        draft: text,
      });
      setDraft(improved);
      if (fromIntervention) setIntervention(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setImproving(false);
    }
  }

  if (!conv) {
    return <div className="flex h-screen items-center justify-center"><Spinner /></div>;
  }

  // Copy/paste mode reuses the streaming coach chat with copyable replies (§8.3b).
  if (!isCrossUser) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] md:h-screen flex-col pt-4">
        <ChatHeader
          title={otherName !== t('them') ? otherName : t('Copy/paste conversation')}
          sub={t('Paste what they said — the coach interprets and drafts replies you can copy')}
          onBack={() => set({ activeConversationId: null })}
          onCards={() => setCardsOpen(true)}
        />
        <div className="flex-1 min-h-0">
          <CoachChat
            conversationId={conversationId}
            placeholder={t('Paste their message, or ask for help with a reply…')}
            emptyTitle={t("They don't need to be on Salve")}
            emptyBody={t("Paste what they texted you. I'll help you read what's underneath it and draft a reply — then copy it back into any app.")}
            copyable
          />
        </div>
        <CardsPanel open={cardsOpen} onClose={() => setCardsOpen(false)} />
      </div>
    );
  }

  const showTopicPrompt =
    !conv.topicId && !topicPromptDismissed && messages.filter((m) => m.role === 'user').length >= 4;

  return (
    <div className="flex h-[calc(100dvh-4rem)] md:h-screen flex-col pt-4">
      <ChatHeader
        title={otherName}
        sub={conv.meta.escalated ? t('✦ using a stronger model to help here') : t('coach on your side, privately')}
        subtle={!!conv.meta.escalated}
        onBack={() => set({ activeConversationId: null })}
        onCards={() => setCardsOpen(true)}
        onTopic={() => setTopicModal(true)}
        hasTopic={!!conv.topicId}
      />

      <div className="flex-1 overflow-y-auto py-3">
        <div className="flex flex-col gap-2.5">
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              mine={m.senderId === user?.id}
              otherName={otherName}
              readByOther={!!otherReadAt && m.createdAt <= otherReadAt}
            />
          ))}
          {pending.map((p) => (
            <PendingBubble key={p.clientId} body={p.body} />
          ))}
          {typing && (
            <div className="flex items-center gap-2 px-2 text-xs text-ink-400 animate-fade">
              <span className="inline-flex gap-1">
                <Dot /><Dot delay="0.15s" /><Dot delay="0.3s" />
              </span>
              {t('{name} is typing', { name: otherName })}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {showTopicPrompt && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-2.5 text-[13px] text-ink-300 animate-rise">
          <span>{t('Have you two talked about this subject before?')}</span>
          <span className="flex gap-2 shrink-0">
            <button className="text-ember-300 hover:text-ember-400 font-medium" onClick={() => setTopicModal(true)}>
              {t('Yes, link a topic')}
            </button>
            <button className="text-ink-400 hover:text-linen-300" onClick={() => setTopicPromptDismissed(true)} aria-label={t('Dismiss')}>
              <X size={14} />
            </button>
          </span>
        </div>
      )}

      {escalationNote && (
        <div className="mb-2 rounded-xl border border-sage-500/30 bg-sage-500/10 p-4 animate-rise">
          <p className="text-sm leading-relaxed text-sage-300">{escalationNote}</p>
          <p className="mt-1 text-[11px] text-ink-400">{t('Only you can see this.')}</p>
          <button className="mt-2 text-xs font-medium text-sage-300 hover:text-sage-400" onClick={() => setEscalationNote(null)}>
            {t('Thanks, got it')}
          </button>
        </div>
      )}

      {intervention && (
        <div className="mb-2 rounded-2xl border border-ember-500/35 bg-ink-900 p-4 shadow-lg animate-rise">
          <div className="flex items-start gap-2.5">
            <Ember size={24} className="mt-0.5" />
            <div className="flex-1">
              <p className="text-sm leading-relaxed text-linen-100">{intervention.reason}.</p>
              <p className="mt-1 text-[11px] text-ink-400">
                {t("Your message hasn't been sent. Only you can see this.")}
              </p>
              {intervention.suggestion && intervention.suggestion !== intervention.draft && (
                <p className="mt-2.5 rounded-xl bg-ink-850 border border-ink-700 px-3 py-2 text-sm italic text-linen-300">
                  “{intervention.suggestion}”
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="soft" onClick={() => improve(intervention.draft, true)} disabled={improving}>
                  {improving ? <Spinner /> : <Sparkles size={13} className="text-ember-400" />} {t('Improve it')}
                </Button>
                {intervention.suggestion && intervention.suggestion !== intervention.draft && (
                  <Button size="sm" variant="soft" onClick={() => sendMessage(intervention.suggestion!, { skipCheck: true, improved: true })}>
                    {t('Send suggestion')}
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => { setDraft(intervention.draft); setIntervention(null); }}>
                  {t('Edit myself')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => sendMessage(intervention.draft, { skipCheck: true })}>
                  {t('Send anyway')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="sticky bottom-16 md:bottom-0 bg-gradient-to-t from-ink-950 via-ink-950/95 to-transparent pt-2 pb-3">
        <div className="relative flex items-end gap-1.5 rounded-2xl border border-ink-700 bg-ink-900 p-2 focus-within:border-ember-500/50 transition-colors">
          {(expanded || composerRows(draft) >= 2) && (
            <button
              onClick={() => setExpanded(!expanded)}
              aria-label={expanded ? t('Shrink message box') : t('Expand message box')}
              title={expanded ? t('Shrink message box') : t('Expand message box')}
              className="absolute -top-3.5 right-4 rounded-full border border-ink-600 bg-ink-800 p-1.5 text-ink-300 shadow-md transition-colors hover:text-linen-100 hover:border-ink-400"
            >
              {expanded ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}
            </button>
          )}
          <button
            onClick={() => setEmojiOpen(!emojiOpen)}
            aria-label="Emoji"
            className="rounded-xl p-2 text-ink-400 hover:text-linen-200 hover:bg-ink-800"
          >
            <Smile size={19} />
          </button>
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              socket.send({ type: 'typing', conversationId });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(draft);
              }
            }}
            placeholder={t('Message {name}…', { name: otherName })}
            rows={expanded ? 12 : composerRows(draft)}
            className={cx(
              'flex-1 resize-none bg-transparent px-1 py-1.5 text-[15px] text-linen-100 placeholder:text-ink-400 focus:outline-none',
              expanded && 'max-h-[45vh] overflow-y-auto'
            )}
          />
          <button
            onClick={() => improve(draft)}
            disabled={!draft.trim() || improving}
            title={t('Improve with the coach — quietly tuned to how this lands')}
            aria-label={t('Improve draft')}
            className="rounded-xl p-2 text-ember-400 hover:bg-ember-500/10 disabled:opacity-35"
          >
            {improving ? <Spinner /> : <Sparkles size={19} />}
          </button>
          <button
            onClick={() => sendMessage(draft)}
            disabled={!draft.trim()}
            aria-label={t('Send')}
            className="rounded-xl bg-ember-500 p-2.5 text-ink-950 transition-all hover:bg-ember-400 disabled:opacity-40 active:scale-95"
          >
            <ArrowUp size={18} strokeWidth={2.4} />
          </button>
          {emojiOpen && <EmojiPicker onPick={(e) => { setDraft(draft + e); setEmojiOpen(false); }} />}
        </div>
      </div>

      <CardsPanel open={cardsOpen} onClose={() => setCardsOpen(false)} />
      {topicModal && (
        <TopicLinkModal
          conversationId={conversationId}
          currentTopicId={conv.topicId ?? undefined}
          onClose={() => setTopicModal(false)}
          onLinked={(topicId) => {
            setConv({ ...conv, topicId });
            setTopicModal(false);
            setTopicPromptDismissed(true);
            queryClient.invalidateQueries({ queryKey: ['topics'] });
          }}
        />
      )}
    </div>
  );
}

/** Wrap-aware row estimate so the composer grows instead of scrolling. */
export function composerRows(draft: string): number {
  const lines = draft
    .split('\n')
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 70)), 0);
  return Math.min(5, Math.max(1, lines));
}

function Dot({ delay }: { delay?: string }) {
  return (
    <span
      className="h-1 w-1 rounded-full bg-ink-400 animate-breathe"
      style={{ animationDuration: '1.2s', animationDelay: delay }}
    />
  );
}

function ChatHeader({ title, sub, subtle, onBack, onCards, onTopic, hasTopic }: {
  title: string; sub?: string; subtle?: boolean;
  onBack: () => void; onCards: () => void; onTopic?: () => void; hasTopic?: boolean;
}) {
  const t = useT();
  return (
    <header className="flex items-center gap-2 border-b border-ink-800 pb-3">
      <button onClick={onBack} aria-label={t('Back')} className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-800 hover:text-linen-100">
        <ArrowLeft size={19} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg text-linen-50">{title}</p>
        {sub && (
          <p className={cx('truncate text-[11px]', subtle ? 'text-ember-300/80' : 'text-ink-400')}>{sub}</p>
        )}
      </div>
      {onTopic && (
        <button onClick={onTopic} title={hasTopic ? t('Topic linked') : t('Link a topic')} aria-label={t('Topic')}
          className={cx('rounded-lg p-2 hover:bg-ink-800', hasTopic ? 'text-sage-400' : 'text-ink-400 hover:text-linen-200')}>
          {hasTopic ? <Check size={17} /> : <span className="text-[11px] font-medium border border-ink-600 rounded-md px-1.5 py-0.5">{t('topic')}</span>}
        </button>
      )}
      <button onClick={onCards} title={t('My conversation cards')} aria-label={t('Conversation cards')}
        className="rounded-lg p-2 text-ink-400 hover:bg-ink-800 hover:text-linen-200">
        <NotebookText size={18} />
      </button>
    </header>
  );
}

function MessageBubble({ message, mine, otherName, readByOther }: {
  message: Message; mine: boolean; otherName: string; readByOther?: boolean;
}) {
  const t = useT();
  if (message.role === 'system') {
    return <p className="self-center rounded-full bg-ink-850 px-3 py-1 text-[11px] text-ink-400">{message.body}</p>;
  }
  return (
    <div className={cx('flex flex-col animate-rise', mine ? 'items-end' : 'items-start')}>
      <div
        className={cx(
          'max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap',
          mine
            ? 'rounded-br-md bg-ember-500/15 border border-ember-500/20 text-linen-50'
            : 'rounded-bl-md bg-ink-850 text-linen-100'
        )}
      >
        {message.body}
      </div>
      <span className="mt-0.5 px-1 text-[10px] text-ink-500 flex items-center gap-1">
        {!mine && `${otherName} · `}
        {new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        {mine && message.meta?.improved === true && <Sparkles size={9} className="text-ember-400/70" />}
        {mine &&
          (readByOther ? (
            <CheckCheck size={12} className="text-sage-400" aria-label={t('Read by {name}', { name: otherName })} />
          ) : (
            <Check size={12} className="text-ink-400" aria-label={t('Delivered')} />
          ))}
      </span>
    </div>
  );
}

/** Optimistic bubble while a just-sent message is with the coach's pre-send check. */
function PendingBubble({ body }: { body: string }) {
  const t = useT();
  return (
    <div className="flex flex-col items-end animate-rise">
      <div className="max-w-[85%] rounded-2xl rounded-br-md border border-ember-500/10 bg-ember-500/5 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-linen-50/60">
        {body}
      </div>
      <span className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-ink-400">
        <Bot size={11} className="animate-breathe text-ember-400/80" aria-hidden />
        {t('with your coach…')}
      </span>
    </div>
  );
}

const EMOJI = ['❤️','🥰','😊','🙏','🤗','😅','😢','😔','😤','😌','👍','🌱','☕','✨','💛','🫂','😉','🎉','🤝','🌙'];

function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  return (
    <div className="absolute bottom-full left-0 mb-2 grid grid-cols-10 gap-1 rounded-2xl border border-ink-700 bg-ink-900 p-2 shadow-xl animate-rise">
      {EMOJI.map((e) => (
        <button key={e} onClick={() => onPick(e)} className="rounded-lg p-1.5 text-lg hover:bg-ink-800">
          {e}
        </button>
      ))}
    </div>
  );
}

/** Slide-over with the user's Conversation Cards (§8.2 output, §8.3). */
function CardsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { data } = useQuery({
    queryKey: ['cards'],
    queryFn: () => api.get<{ cards: ConversationCard[] }>('/api/cards'),
    enabled: open,
  });
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/60 backdrop-blur-sm animate-fade" onClick={onClose}>
      <div
        className="h-full w-full max-w-sm overflow-y-auto border-l border-ink-700 bg-ink-950 p-5 animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg text-linen-50">{t('Your cards')}</h3>
          <button onClick={onClose} aria-label={t('Close')} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-800 hover:text-linen-100">
            <X size={18} />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {(data?.cards ?? []).length === 0 && (
            <p className="text-sm text-ink-300">{t('No cards yet — prepare one in the Pre-Chat tab.')}</p>
          )}
          {(data?.cards ?? []).map((c) => <CardView key={c.id} card={c} compact />)}
        </div>
      </div>
    </div>
  );
}

function TopicLinkModal({ conversationId, currentTopicId, onClose, onLinked }: {
  conversationId: string; currentTopicId?: string; onClose: () => void; onLinked: (topicId: string) => void;
}) {
  const { showToast } = useApp();
  const t = useT();
  const [title, setTitle] = useState('');
  const [recurring, setRecurring] = useState(true);
  const { data } = useQuery({
    queryKey: ['topics'],
    queryFn: () => api.get<{ topics: Topic[] }>('/api/topics'),
  });

  async function link(topicId: string) {
    try {
      await api.patch(`/api/conversations/${conversationId}`, { topicId });
      onLinked(topicId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    }
  }

  async function createAndLink() {
    if (!title.trim()) return;
    const { id } = await api.post<{ id: string }>('/api/topics', { title: title.trim(), recurring });
    await link(id);
  }

  return (
    <Modal open onClose={onClose} title={t('Link a topic')}>
      <p className="text-sm leading-relaxed text-ink-300">
        {t("Topics help the coach remember where past conversations got stuck — so you don't circle the same roadblock twice.")}
      </p>
      {(data?.topics ?? []).length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {(data?.topics ?? []).map((topic) => (
            <button
              key={topic.id}
              onClick={() => link(topic.id)}
              className={cx(
                'rounded-full border px-3 py-1.5 text-sm transition-colors',
                topic.id === currentTopicId
                  ? 'border-sage-500/50 bg-sage-500/10 text-sage-300'
                  : 'border-ink-700 bg-ink-850 text-linen-300 hover:border-ink-600'
              )}
            >
              {topic.title}
            </button>
          ))}
        </div>
      )}
      <div className="mt-5 border-t border-ink-800 pt-4">
        <Input placeholder={t('New topic, e.g. “Money and spending”')} value={title}
          onChange={(e) => setTitle(e.target.value)} />
        <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-linen-300">
          <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)}
            className="h-4 w-4 accent-[#e08e4d]" />
          {t('This keeps coming back (keep detailed notes on it)')}
        </label>
        <Button size="sm" className="mt-3" onClick={createAndLink} disabled={!title.trim()}>
          {t('Create & link')}
        </Button>
      </div>
    </Modal>
  );
}
