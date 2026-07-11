import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Brain, RefreshCw, ShieldCheck, Tags } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { Profile, Topic } from '../types';
import { Button, Card, SectionTitle, Spinner, TextArea, Toggle, cx } from '../components/ui';
import { BIBLE_TRANSLATIONS } from './OnboardingWizard';

/** TAB 4 — "SysMem" (§8.4): everything the AI knows, viewable & editable. */
export function SysMemTab() {
  const { set, showToast } = useApp();
  const t = useT();
  const queryClient = useQueryClient();

  const { data: memoryData } = useQuery({
    queryKey: ['memory'],
    queryFn: () => api.get<{ summary: string }>('/api/memory'),
  });
  const { data: hintsData } = useQuery({
    queryKey: ['hints'],
    queryFn: () => api.get<{ hints: string[] }>('/api/hints'),
  });
  const { data: topicsData } = useQuery({
    queryKey: ['topics'],
    queryFn: () => api.get<{ topics: Topic[] }>('/api/topics'),
  });
  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<{ profile: Profile | null }>('/api/profile'),
  });

  const [memory, setMemory] = useState('');
  const [memoryDirty, setMemoryDirty] = useState(false);
  useEffect(() => {
    if (memoryData && !memoryDirty) setMemory(memoryData.summary);
  }, [memoryData]);

  const saveMemory = useMutation({
    mutationFn: () => api.put('/api/memory', { summary: memory }),
    onSuccess: () => {
      setMemoryDirty(false);
      showToast(t('Memory updated'), 'calm');
      queryClient.invalidateQueries({ queryKey: ['memory'] });
    },
  });
  const regenHints = useMutation({
    mutationFn: () => api.post<{ hints: string[] }>('/api/hints/regenerate'),
    onSuccess: () => {
      showToast(t('Hints regenerated from your current profile'), 'calm');
      queryClient.invalidateQueries({ queryKey: ['hints'] });
    },
    onError: (e) => showToast(e instanceof Error ? e.message : t('Something went wrong'), 'error'),
  });

  const profile = profileData?.profile;

  return (
    <div className="pt-8 pb-6 flex flex-col gap-6">
      <SectionTitle sub={t('Everything the coach knows about you lives here — yours to read, edit, or erase. Nothing on this page is ever shown to anyone else.')}>
        {t('System & Memory')}
      </SectionTitle>

      <Card>
        <div className="mb-3 flex items-center gap-2.5">
          <Brain size={17} className="text-ember-400" />
          <h3 className="font-medium text-linen-100">{t("The coach's memory of you")}</h3>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-300">
          {t('A compact running summary — deliberately small, never an ever-growing transcript. The coach reads this before every conversation.')}
        </p>
        <TextArea
          rows={5}
          value={memory}
          onChange={(e) => { setMemory(e.target.value); setMemoryDirty(true); }}
          placeholder={t('Nothing here yet — it fills in as you use Salve.')}
        />
        {memoryDirty && (
          <div className="mt-2 flex justify-end">
            <Button size="sm" onClick={() => saveMemory.mutate()} disabled={saveMemory.isPending}>
              {saveMemory.isPending ? <Spinner /> : t('Save memory')}
            </Button>
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex items-center gap-2.5">
          <ShieldCheck size={17} className="text-sage-400" />
          <h3 className="font-medium text-linen-100">{t("What others' coaches can see")}</h3>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-300">
          {t('Your triggers are private — always. When someone messages you, their coach gets only these generic style hints, never attributed to you, never shown on their screen:')}
        </p>
        <ul className="flex flex-col gap-1.5">
          {(hintsData?.hints ?? []).map((h, i) => (
            <li key={i} className="rounded-lg bg-ink-850 border border-ink-700 px-3 py-2 text-sm text-linen-300">
              “{h}”
            </li>
          ))}
          {(hintsData?.hints ?? []).length === 0 && (
            <li className="text-sm text-ink-400">{t('No hints yet — finish onboarding to generate them.')}</li>
          )}
        </ul>
        <Button size="sm" variant="soft" className="mt-3" onClick={() => regenHints.mutate()} disabled={regenHints.isPending}>
          <RefreshCw size={13} className={cx(regenHints.isPending && 'animate-spin')} /> {t('Regenerate from my profile')}
        </Button>
      </Card>

      <Card>
        <div className="mb-3 flex items-center gap-2.5">
          <Tags size={17} className="text-ember-400" />
          <h3 className="font-medium text-linen-100">{t('Topics')}</h3>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-300">
          {t('Subjects that have come up. Recurring topics keep detailed notes so the coach remembers the roadblocks.')}
        </p>
        <div className="flex flex-col gap-2">
          {(topicsData?.topics ?? []).map((topic) => <TopicRow key={topic.id} topic={topic} />)}
          {(topicsData?.topics ?? []).length === 0 && (
            <p className="text-sm text-ink-400">{t('None yet — topics appear as conversations touch on them.')}</p>
          )}
        </div>
      </Card>

      {profile && (
        <Card>
          <h3 className="mb-2 font-medium text-linen-100">{t('Your profile')}</h3>
          <p className="text-[13px] leading-relaxed text-ink-300">
            {profile.personalInfo.name} ·{' '}
            {t('{a} patterns · {b} triggers · {c} helpers · {d} calming strategies', {
              a: profile.conditions.length,
              b: profile.triggers.length,
              c: profile.helpfuls.length,
              d: profile.calmStrategies.length,
            })}
          </p>
          <div className="mt-4 flex items-center justify-between border-t border-ink-800 pt-4">
            <div>
              <p className="text-sm text-linen-300">{t('Biblical Wisdom')}</p>
              <p className="max-w-[16rem] text-xs leading-relaxed text-ink-400">
                {t("Coaching rooted in Scripture's teaching on gentleness, listening, and forgiveness")}
              </p>
            </div>
            <Toggle
              on={!!profile.biblicalWisdom}
              label={t('Biblical Wisdom')}
              onChange={async (v) => {
                await api.put('/api/profile', { profile: { ...profile, biblicalWisdom: v } });
                queryClient.invalidateQueries({ queryKey: ['profile'] });
                showToast(v ? t('Biblical Wisdom enabled') : t('Biblical Wisdom disabled'), 'calm');
              }}
            />
          </div>
          {profile.biblicalWisdom && (
            <div className="mt-3 flex items-center justify-between gap-4">
              <p className="text-sm text-linen-300">{t('Preferred Bible translation')}</p>
              <select
                value={profile.bibleTranslation ?? ''}
                aria-label={t('Preferred Bible translation')}
                onChange={async (e) => {
                  await api.put('/api/profile', {
                    profile: { ...profile, bibleTranslation: e.target.value || undefined },
                  });
                  queryClient.invalidateQueries({ queryKey: ['profile'] });
                }}
                className="rounded-xl bg-ink-850 border border-ink-700 px-3 py-2 text-sm text-linen-100"
              >
                <option value="">{t('No preference')}</option>
                {BIBLE_TRANSLATIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          )}
          <Button size="sm" variant="soft" className="mt-4" onClick={() => set({ screen: 'onboarding' })}>
            {t('Redo my profile')}
          </Button>
        </Card>
      )}
    </div>
  );
}

const STATUS_STYLES: Record<Topic['status'], string> = {
  open: 'bg-ink-800 text-ink-300 border-ink-700',
  recurring: 'bg-ember-500/10 text-ember-300 border-ember-500/30',
  resolved: 'bg-sage-500/10 text-sage-300 border-sage-500/30',
};

function TopicRow({ topic }: { topic: Topic }) {
  const queryClient = useQueryClient();
  const { showToast } = useApp();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState<string | null>(null);

  async function loadMemory() {
    setOpen(!open);
    if (!open && body === null && topic.hasFullMemory) {
      const r = await api.get<{ body: string }>(`/api/topics/${topic.id}/memory`);
      setBody(r.body);
    }
  }

  const setStatus = useMutation({
    mutationFn: (status: string) => api.patch(`/api/topics/${topic.id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['topics'] }),
  });
  const saveBody = useMutation({
    mutationFn: () => api.put(`/api/topics/${topic.id}/memory`, { body }),
    onSuccess: () => showToast(t('Topic notes saved'), 'calm'),
  });

  return (
    <div className="rounded-xl border border-ink-800 bg-ink-850/50">
      <button className="flex w-full items-center justify-between gap-3 p-3 text-left" onClick={loadMemory}>
        <span className="min-w-0 truncate text-sm text-linen-100">{topic.title}</span>
        <span className={cx('shrink-0 rounded-full border px-2 py-0.5 text-[11px]', STATUS_STYLES[topic.status])}>
          {t(topic.status)}
        </span>
      </button>
      {open && (
        <div className="border-t border-ink-800 p-3">
          <div className="mb-3 flex gap-1.5">
            {(['open', 'recurring', 'resolved'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatus.mutate(s)}
                className={cx(
                  'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                  topic.status === s ? STATUS_STYLES[s] : 'border-ink-700 text-ink-400 hover:text-linen-300'
                )}
              >
                {t(s)}
              </button>
            ))}
          </div>
          {topic.hasFullMemory ? (
            <>
              <TextArea rows={4} value={body ?? ''} placeholder={t('Notes the coach keeps about this topic…')}
                onChange={(e) => setBody(e.target.value)} />
              <div className="mt-2 flex justify-end">
                <Button size="sm" variant="soft" onClick={() => saveBody.mutate()} disabled={saveBody.isPending}>
                  {t('Save notes')}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-ink-400">
              {t('Mark this recurring to keep detailed notes on it.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
