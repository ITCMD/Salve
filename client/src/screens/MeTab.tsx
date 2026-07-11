import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LifeBuoy } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { AiInfo, Profile } from '../types';
import { CoachChat } from '../components/CoachChat';
import { Card, cx } from '../components/ui';

const SKILL_PHRASES: Record<string, string> = {
  specific_feelings: 'naming exactly what you feel can be hard — I’ll help you get specific',
  feeling_causes: 'finding what’s underneath a feeling can be hard — we’ll dig gently',
  sharing_thoughts: 'getting your thoughts across can be hard — we’ll shape them together',
  staying_unbiased: 'staying neutral mid-conflict is hard — I’ll be your second pair of eyes',
  keeping_temper: 'keeping cool when it heats up is hard — I’ll watch the temperature with you',
  humility: 'admitting fault is hard for everyone — we’ll practice it in small steps',
  others_side: 'seeing their side in the moment is hard — I’ll help you step over',
  relating: 'relating across differences is hard — we’ll find the bridges',
  recognizing_emotions: 'reading others’ emotions can be hard — I’ll help you decode',
  empathy: 'empathy under stress is hard — we’ll build it like a muscle',
};

/** TAB 1 — "Me" (§8.1): snapshot + private self coaching + crisis access. */
export function MeTab() {
  const { user, set } = useApp();
  const t = useT();
  const [selfConvId, setSelfConvId] = useState<string | null>(null);

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<{ profile: Profile | null }>('/api/profile'),
  });
  const { data: aiInfo } = useQuery({
    queryKey: ['ai-info'],
    queryFn: () => api.get<AiInfo>('/api/ai/info'),
  });

  useEffect(() => {
    api.post<{ conversationId: string }>('/api/conversations', { type: 'self' })
      .then((r) => setSelfConvId(r.conversationId))
      .catch(() => {});
  }, []);

  const profile = profileData?.profile;
  const hour = new Date().getHours();
  const greeting = hour < 5 ? t('Still up') : hour < 12 ? t('Good morning') : hour < 18 ? t('Good afternoon') : t('Good evening');
  const firstName = (profile?.personalInfo.name || user?.displayName || '').split(' ')[0];

  const hardest = [...(profile?.commSkills ?? [])]
    .filter((s) => (s.severity ?? 5) <= 4)
    .sort((a, b) => (a.severity ?? 5) - (b.severity ?? 5))[0];
  const snapshotLine = hardest
    ? t('You told us {phrase}.', { phrase: t(SKILL_PHRASES[hardest.key] ?? 'some things are hard right now — that’s what this space is for') })
    : t('This space is yours alone — think out loud, untangle, prepare.');

  return (
    <div className="flex h-[calc(100dvh-4rem)] md:h-screen flex-col pt-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl text-linen-50">
            {greeting}{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-300">{snapshotLine}</p>
        </div>
        <button
          onClick={() => set({ crisisOpen: true })}
          className="md:hidden flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300 active:scale-95 transition-transform"
        >
          <LifeBuoy size={16} /> {t('Get help now')}
        </button>
      </div>

      {aiInfo && (
        <div className="mt-4">
          <span
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]',
              aiInfo.external
                ? 'border-ink-700 bg-ink-850 text-ink-300'
                : 'border-sage-500/30 bg-sage-500/10 text-sage-300'
            )}
            title={aiInfo.external ? t('Messages to the coach are processed by this provider') : t('Coaching never leaves this server')}
          >
            <span className={cx('h-1.5 w-1.5 rounded-full', aiInfo.external ? 'bg-ember-400' : 'bg-sage-400')} />
            {aiInfo.provider.label}
          </span>
        </div>
      )}

      <div className="mt-2 flex-1 min-h-0">
        {selfConvId ? (
          <CoachChat
            conversationId={selfConvId}
            placeholder={t("What's on your mind?")}
            emptyTitle={t('This space is just for you')}
            emptyBody={t("Nobody else can see it — not your partner, not your admin. Vent, untangle, or think out loud; I'll help you find the thread.")}
          />
        ) : (
          <Card className="mt-6">{t('Setting up your private space…')}</Card>
        )}
      </div>
    </div>
  );
}
