import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, NotebookPen, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { ConversationCard, Profile, Relationship, Topic } from '../types';
import { Ember } from '../components/Ember';
import { Button, Card, Chip, Empty, Input, Label, SectionTitle, Spinner, TextArea, cx } from '../components/ui';

/** TAB 2 — "Pre-Chat" (§8.2): guided prep that produces a Conversation Card. */

const FEELING_CHIPS = [
  'hurt', 'unheard', 'dismissed', 'worried', 'resentful', 'lonely', 'overwhelmed',
  'embarrassed', 'unappreciated', 'anxious', 'disrespected', 'exhausted', 'guilty', 'hopeful',
];

const KINDS = [
  ['spouse', 'Spouse / partner'],
  ['child', 'My child'],
  ['family', 'Family'],
  ['friend', 'Friend'],
] as const;

export function PreChatTab() {
  const t = useT();
  const [wizard, setWizard] = useState(false);
  const queryClient = useQueryClient();
  const { data: cardsData, isLoading } = useQuery({
    queryKey: ['cards'],
    queryFn: () => api.get<{ cards: ConversationCard[] }>('/api/cards'),
  });

  if (wizard) {
    return (
      <PreChatWizard
        onDone={() => {
          setWizard(false);
          queryClient.invalidateQueries({ queryKey: ['cards'] });
        }}
      />
    );
  }

  const cards = cardsData?.cards ?? [];
  return (
    <div className="pt-8">
      <SectionTitle sub={t("Get your thoughts in order before a hard conversation. You'll leave with a Conversation Card you can keep beside you while you talk.")}>
        {t('Prepare for a conversation')}
      </SectionTitle>
      <Button onClick={() => setWizard(true)}>
        <NotebookPen size={16} /> {t('Start preparing')}
      </Button>

      <div className="mt-8">
        <h3 className="mb-3 text-sm font-medium uppercase tracking-wider text-ink-400">{t('Your cards')}</h3>
        {isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : cards.length === 0 ? (
          <Empty
            title={t('No cards yet')}
            body={t("When something's weighing on you, prepare here first — naming feelings before a conversation changes how it goes.")}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {cards.map((c) => <CardView key={c.id} card={c} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export function CardView({ card, compact }: { card: ConversationCard; compact?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(!compact);
  const queryClient = useQueryClient();
  const del = useMutation({
    mutationFn: () => api.del(`/api/cards/${card.id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cards'] }),
  });
  return (
    <Card className="animate-rise">
      <button className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen(!open)}>
        <div>
          <p className="font-display text-[17px] text-linen-50">{card.title || t('Conversation card')}</p>
          {card.createdAt && (
            <p className="mt-0.5 text-xs text-ink-400">{new Date(card.createdAt).toLocaleDateString()}</p>
          )}
        </div>
        <span className="text-xs text-ink-400">{open ? t('hide') : t('view')}</span>
      </button>
      {open && (
        <div className="mt-4 flex flex-col gap-3 text-sm">
          {card.feelings.length > 0 && (
            <Row label={t("I'm feeling")}>
              <div className="flex flex-wrap gap-1.5">
                {card.feelings.map((f) => (
                  <span key={f} className="rounded-full bg-ember-500/10 border border-ember-500/25 px-2.5 py-0.5 text-xs text-ember-300">{f}</span>
                ))}
              </div>
            </Row>
          )}
          {card.causes && <Row label={t('Because')}>{card.causes}</Row>}
          {card.needs && <Row label={t('What I need')}>{card.needs}</Row>}
          {card.keyPoints.length > 0 && (
            <Row label={t('Key points')}>
              <ul className="list-disc pl-4 space-y-1">{card.keyPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </Row>
          )}
          {card.theirSide && <Row label={t('Their side')}>{card.theirSide}</Row>}
          {card.calmingPlan.length > 0 && (
            <Row label={t('If I get heated')}>{card.calmingPlan.join(' · ')}</Row>
          )}
          {card.opener && (
            <Row label={t('My opener')}>
              <p className="rounded-xl bg-ink-850 border border-ink-700 px-3 py-2.5 italic text-linen-100">“{card.opener}”</p>
            </Row>
          )}
          {!compact && card.id && (
            <div className="flex justify-end pt-1">
              <Button variant="ghost" size="sm" onClick={() => del.mutate()}>
                <Trash2 size={14} /> {t('Remove')}
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-ink-400">{label}</p>
      <div className="text-linen-300 leading-relaxed">{children}</div>
    </div>
  );
}

// ── The guided wizard (§8.2 steps 1-7) ─────────────────────────────────────

function PreChatWizard({ onDone }: { onDone: () => void }) {
  const { showToast } = useApp();
  const t = useT();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const { data: relData } = useQuery({
    queryKey: ['relationships'],
    queryFn: () => api.get<{ relationships: Relationship[] }>('/api/relationships'),
  });
  const { data: topicData } = useQuery({
    queryKey: ['topics'],
    queryFn: () => api.get<{ topics: Topic[] }>('/api/topics'),
  });
  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<{ profile: Profile | null }>('/api/profile'),
  });

  // Biblical Wisdom users get a quiet prayer pause before drafting the opener.
  const biblical = !!profileData?.profile?.biblicalWisdom;
  const wsteps = [
    'Who & what', 'Feelings', 'The cause', 'What I need', 'Their side',
    ...(biblical ? ['Take a moment'] : []),
    'Opener',
  ];
  const stepName = wsteps[Math.min(step, wsteps.length - 1)];

  const [relationshipId, setRelationshipId] = useState<string>('');
  const [newPerson, setNewPerson] = useState({ label: '', kind: 'spouse' as string });
  const [about, setAbout] = useState('');
  const [knownTopicId, setKnownTopicId] = useState<string>('');
  const [feelings, setFeelings] = useState<string[]>([]);
  const [feelingsNote, setFeelingsNote] = useState('');
  const [causes, setCauses] = useState('');
  const [needs, setNeeds] = useState('');
  const [theirSide, setTheirSide] = useState('');
  const [opener, setOpener] = useState('');
  const [aiHelp, setAiHelp] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  async function askSalve(stepKey: 'feelings' | 'causes' | 'needs' | 'their_side' | 'opener', input: string) {
    if (!input.trim()) {
      showToast(t('Write a little first — even a rough version helps'), 'info');
      return;
    }
    setAiBusy(true);
    setAiHelp(null);
    try {
      const { text } = await api.post<{ text: string }>('/api/ai/assist', {
        step: stepKey,
        input,
        cardSoFar: { about, feelings, causes, needs, theirSide },
      });
      if (stepKey === 'opener') setOpener(text.replace(/^["“]|["”]$/g, ''));
      else setAiHelp(text);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('The coach is unavailable'), 'error');
    } finally {
      setAiBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    try {
      let relId = relationshipId;
      if (!relId && newPerson.label.trim()) {
        const r = await api.post<{ id: string }>('/api/relationships', {
          kind: newPerson.kind,
          label: newPerson.label.trim(),
        });
        relId = r.id;
      }
      const card: ConversationCard = {
        title: about.trim() ? about.trim().slice(0, 60) : t('A conversation I care about'),
        relationshipId: relId || undefined,
        topicId: knownTopicId || undefined,
        feelings,
        causes,
        needs,
        keyPoints: [causes, needs].filter(Boolean).map((s) => s.slice(0, 140)),
        theirSide,
        calmingPlan: [],
        opener,
      };
      await api.post('/api/cards', { card });
      queryClient.invalidateQueries({ queryKey: ['relationships'] });
      showToast(t('Card saved — it will be waiting beside your chat'), 'calm');
      onDone();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Could not save'), 'error');
    } finally {
      setBusy(false);
    }
  }

  const relationships = relData?.relationships ?? [];
  const topics = (topicData?.topics ?? []).filter(
    (topic) => !relationshipId || topic.relationshipId === relationshipId
  );

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col pt-8 pb-4">
      <header className="mb-2 flex items-center gap-3">
        <Ember size={26} breathing={aiBusy} />
        <div className="flex-1">
          <p className="text-xs uppercase tracking-widest text-ink-400">
            {t('Preparing · step {n} of {total}', { n: step + 1, total: wsteps.length })}
          </p>
          <h1 className="font-display text-lg text-linen-50">{t(stepName)}</h1>
        </div>
      </header>
      <div className="mb-6 flex gap-1.5">
        {wsteps.map((_, i) => (
          <div key={i} className={cx('h-1 flex-1 rounded-full', i <= step ? 'bg-ember-500' : 'bg-ink-800')} />
        ))}
      </div>

      <div className="flex-1 animate-rise" key={step}>
        {stepName === 'Who & what' && (
          <div className="flex flex-col gap-4">
            <div>
              <Label>{t('Who is this about?')}</Label>
              <div className="flex flex-wrap gap-2">
                {relationships.map((r) => (
                  <Chip key={r.id} selected={relationshipId === r.id}
                    onClick={() => setRelationshipId(relationshipId === r.id ? '' : r.id)}>
                    {r.label || t(r.kind)}
                  </Chip>
                ))}
              </div>
              {!relationshipId && (
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                  <Input placeholder={t('Their name or nickname')} value={newPerson.label}
                    onChange={(e) => setNewPerson({ ...newPerson, label: e.target.value })} />
                  <select
                    value={newPerson.kind}
                    onChange={(e) => setNewPerson({ ...newPerson, kind: e.target.value })}
                    aria-label={t('Relationship kind')}
                    className="rounded-xl bg-ink-850 border border-ink-700 px-3 text-sm text-linen-100"
                  >
                    {KINDS.map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div>
              <Label>{t("What's it about?")}</Label>
              <TextArea rows={3} placeholder={t('A sentence or two — what happened, or what needs to be said?')}
                value={about} onChange={(e) => setAbout(e.target.value)} />
            </div>
            {topics.length > 0 && (
              <div>
                <Label hint={t('if this is one of those arguments that keeps coming back')}>{t('Is this a known topic?')}</Label>
                <div className="flex flex-wrap gap-2">
                  {topics.map((topic) => (
                    <Chip key={topic.id} selected={knownTopicId === topic.id}
                      onClick={() => setKnownTopicId(knownTopicId === topic.id ? '' : topic.id)}>
                      {topic.title}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {stepName === 'Feelings' && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-ink-300">
              {t('"Mad" and "sad" are usually covers for something more specific. Which of these ring true — or add your own?')}
            </p>
            <div className="flex flex-wrap gap-2">
              {FEELING_CHIPS.map((f) => {
                const label = t(f);
                return (
                  <Chip key={f} selected={feelings.includes(label)}
                    onClick={() => setFeelings(feelings.includes(label) ? feelings.filter((x) => x !== label) : [...feelings, label])}>
                    {label}
                  </Chip>
                );
              })}
            </div>
            <TextArea rows={3} placeholder={t("Describe it in your own words if that's easier…")}
              value={feelingsNote} onChange={(e) => setFeelingsNote(e.target.value)} />
            <AskSalveButton busy={aiBusy} onClick={() => askSalve('feelings', feelingsNote || about)} />
            {aiHelp && <AiNote text={aiHelp} />}
          </div>
        )}

        {stepName === 'The cause' && (
          <StepText
            intro={t("What's actually causing these feelings? Often it's not the dishes — it's what the dishes mean.")}
            value={causes} onChange={setCauses} placeholder={t('I think it comes down to…')}
            onAsk={() => askSalve('causes', causes || about)} aiBusy={aiBusy} aiHelp={aiHelp}
          />
        )}
        {stepName === 'What I need' && (
          <StepText
            intro={t('What do you actually need from this conversation? To be heard? A change? An apology?')}
            value={needs} onChange={setNeeds} placeholder={t('What I really need is…')}
            onAsk={() => askSalve('needs', needs || causes || about)} aiBusy={aiBusy} aiHelp={aiHelp}
          />
        )}
        {stepName === 'Their side' && (
          <StepText
            intro={t('Now the hard one: what might they say or feel? What might they be afraid of?')}
            value={theirSide} onChange={setTheirSide} placeholder={t('From their side, this might look like…')}
            onAsk={() => askSalve('their_side', theirSide || about)} aiBusy={aiBusy} aiHelp={aiHelp}
          />
        )}
        {stepName === 'Take a moment' && (
          <div className="flex flex-col items-center gap-5 py-6 text-center animate-fade">
            <Ember size={52} breathing />
            <p className="max-w-md text-sm leading-relaxed text-ink-300">
              {t('Before you shape your opener, set this down for a minute and bring it to God.')}
            </p>
            <ul className="flex max-w-md flex-col gap-2.5 text-left">
              {[
                t('Thank Him for this person, and for what He may be growing in both of you through this.'),
                t('Ask for wisdom and patience — He gives generously (James 1:5).'),
                t('Ask Him to show you whether something older is getting mixed into today (Psalm 139:23-24).'),
                t('Pray for them by name.'),
              ].map((line, i) => (
                <li key={i} className="rounded-xl border border-ink-800 bg-ink-900 px-4 py-3 text-sm leading-relaxed text-linen-300">
                  {line}
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-400">{t('Take whatever time you need — this step is just for you.')}</p>
          </div>
        )}

        {stepName === 'Opener' && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-ink-300">
              {t('Draft your opening message. A good opener is an "I" statement — specific, honest, no blame. Ask Salve to draft one from everything you\'ve written.')}
            </p>
            <TextArea rows={5} placeholder={t("Hey — I've been wanting to talk about…")}
              value={opener} onChange={(e) => setOpener(e.target.value)} />
            <AskSalveButton busy={aiBusy} label={t('Draft it for me')}
              onClick={() => askSalve('opener', [about, feelings.join(', '), causes, needs].filter(Boolean).join('\n'))} />
          </div>
        )}
      </div>

      <footer className="mt-6 flex items-center justify-between">
        <Button variant="ghost" onClick={() => (step === 0 ? onDone() : (setAiHelp(null), setStep(step - 1)))}>
          <ArrowLeft size={16} /> {step === 0 ? t('Cancel') : t('Back')}
        </Button>
        {step < wsteps.length - 1 ? (
          <Button onClick={() => { setAiHelp(null); setStep(step + 1); }}>
            {t('Next')} <ArrowRight size={16} />
          </Button>
        ) : (
          <Button onClick={save} disabled={busy}>
            {busy ? t('Saving…') : t('Save my card')}
          </Button>
        )}
      </footer>
    </div>
  );
}

function StepText({ intro, value, onChange, placeholder, onAsk, aiBusy, aiHelp }: {
  intro: string; value: string; onChange: (v: string) => void; placeholder: string;
  onAsk: () => void; aiBusy: boolean; aiHelp: string | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-ink-300">{intro}</p>
      <TextArea rows={5} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      <AskSalveButton busy={aiBusy} onClick={onAsk} />
      {aiHelp && <AiNote text={aiHelp} />}
    </div>
  );
}

function AskSalveButton({ onClick, busy, label }: { onClick: () => void; busy: boolean; label?: string }) {
  const t = useT();
  return (
    <Button variant="soft" size="sm" onClick={onClick} disabled={busy} className="self-start">
      {busy ? <Spinner /> : <Sparkles size={14} className="text-ember-400" />}
      {label ?? t('Help me, Salve')}
    </Button>
  );
}

function AiNote({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 animate-rise">
      <Ember size={24} className="mt-1" />
      <div className="rounded-2xl rounded-tl-md bg-ink-850 px-4 py-3 text-sm leading-relaxed text-linen-100 whitespace-pre-wrap">
        {text}
      </div>
    </div>
  );
}
