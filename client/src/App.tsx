import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Settings, ShieldCheck } from 'lucide-react';
import { api } from './api';
import { socket } from './ws';
import { useApp } from './store';
import { useT } from './i18n';
import type { AiInfo, PublicUser } from './types';
import { Ember, Wordmark } from './components/Ember';
import { TabBar, DesktopRailTabs } from './components/TabBar';
import { Button, Modal, Spinner, cx } from './components/ui';
import { AuthScreen } from './screens/AuthScreen';
import { RecoveryCodeScreen } from './screens/RecoveryCodeScreen';
import { OnboardingWizard } from './screens/OnboardingWizard';
import { MeTab } from './screens/MeTab';
import { PreChatTab } from './screens/PreChatTab';
import { ChatTab } from './screens/ChatTab';
import { SysMemTab } from './screens/SysMemTab';
import { SettingsScreen } from './screens/SettingsScreen';
import { AdminScreen } from './screens/AdminScreen';
import { CrisisModal } from './screens/CrisisModal';

export function App() {
  const { screen, tab, user, set, showToast, toast, crisisOpen } = useApp();
  const queryClient = useQueryClient();
  const t = useT();

  // Boot: who am I?
  useEffect(() => {
    api
      .get<{ user: PublicUser | null }>('/api/auth/me')
      .then(({ user }) => {
        if (!user) set({ screen: 'auth' });
        else set({ user, screen: user.onboarded ? 'main' : 'onboarding' });
      })
      .catch(() => set({ screen: 'auth' }));
  }, [set]);

  // Realtime notifications while signed in.
  useEffect(() => {
    if (!user) return;
    socket.connect();
    const off = socket.on((ev) => {
      if (ev.type === 'chat_request') {
        showToast(t('{name} wants to talk with you on Salve', { name: ev.request.fromName }), 'info');
        queryClient.invalidateQueries({ queryKey: ['chat-requests'] });
      } else if (ev.type === 'chat_request_accepted') {
        showToast(t("{name} accepted — you're connected", { name: ev.byName }), 'calm');
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      } else if (ev.type === 'message') {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      }
    });
    return () => {
      off();
      socket.disconnect();
    };
  }, [user?.id]);

  if (screen === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <Ember size={56} breathing />
      </div>
    );
  }
  if (screen === 'auth') return <Shell bare><AuthScreen /></Shell>;
  if (screen === 'recovery-code') return <Shell bare><RecoveryCodeScreen /></Shell>;
  if (screen === 'onboarding') return <Shell bare><OnboardingWizard /></Shell>;
  if (screen === 'settings') return <Shell bare><SettingsScreen /></Shell>;
  if (screen === 'admin') return <Shell bare><AdminScreen /></Shell>;

  return (
    <Shell>
      <ConsentGate />
      {tab === 'me' && <MeTab />}
      {tab === 'prechat' && <PreChatTab />}
      {tab === 'chat' && <ChatTab />}
      {tab === 'sysmem' && <SysMemTab />}
      <TabBar />
      {crisisOpen && <CrisisModal />}
    </Shell>
  );
}

/** App frame: desktop rail + centered column + persistent disclaimer (§11.2). */
function Shell({ children, bare }: { children: React.ReactNode; bare?: boolean }) {
  const { user, set, toast, crisisOpen } = useApp();
  const t = useT();
  return (
    <div className="min-h-full md:flex">
      {!bare && (
        <aside className="hidden md:flex sticky top-0 h-screen w-56 flex-col gap-6 border-r border-ink-800 bg-ink-900/60 p-4">
          <div className="flex items-center gap-2.5 px-2 pt-2">
            <Ember size={30} />
            <Wordmark />
          </div>
          <DesktopRailTabs />
          <div className="mt-auto flex flex-col gap-1">
            <button
              onClick={() => set({ crisisOpen: true })}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/10"
            >
              <LifeBuoy size={18} /> {t('Get help now')}
            </button>
            {user?.role === 'admin' && (
              <button
                onClick={() => set({ screen: 'admin' })}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-300 hover:bg-ink-850 hover:text-linen-100"
              >
                <ShieldCheck size={18} /> Admin
              </button>
            )}
            <button
              onClick={() => set({ screen: 'settings' })}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-300 hover:bg-ink-850 hover:text-linen-100"
            >
              <Settings size={18} /> {t('Settings')}
            </button>
            <p className="px-3 pt-3 text-[11px] leading-relaxed text-ink-400">
              {t('Salve helps you communicate. It is not a substitute for professional therapy or emergency help.')}
            </p>
          </div>
        </aside>
      )}
      <main className={cx('mx-auto w-full', bare ? 'max-w-lg px-4' : 'max-w-2xl px-4 pb-24 md:pb-8')}>
        {children}
      </main>
      {toast && (
        <div
          role="status"
          className={cx(
            'fixed left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[calc(100%-2rem)] rounded-xl border px-4 py-3 text-sm shadow-xl animate-rise',
            'bottom-20 md:bottom-6',
            toast.kind === 'error' && 'bg-rose-500/15 border-rose-500/40 text-rose-200',
            toast.kind === 'calm' && 'bg-sage-500/15 border-sage-500/40 text-sage-300',
            toast.kind === 'info' && 'bg-ink-800 border-ink-600 text-linen-100'
          )}
        >
          {toast.text}
        </div>
      )}
      {crisisOpen && bare && <CrisisModal />}
    </div>
  );
}

/** One-time consent before the first EXTERNAL AI call (§6.5, P3). */
function ConsentGate() {
  const { user, set } = useApp();
  const t = useT();
  const [dismissed, setDismissed] = useState(false);
  const { data } = useQuery({
    queryKey: ['ai-info'],
    queryFn: () => api.get<AiInfo>('/api/ai/info'),
    enabled: !!user,
  });
  if (!data || dismissed || !data.external || data.consented) return null;
  return (
    <Modal open onClose={() => setDismissed(true)} title={t('Before you talk to the coach')}>
      <p className="text-sm leading-relaxed text-linen-300">
        {t("This server's AI coaching runs on")}{' '}
        <strong className="text-linen-100">{data.provider.label}</strong>.{' '}
        {t('Messages you send to the coach will be processed by that provider. For fully private processing, ask your admin to enable self-hosted Ollama.')}
      </p>
      <div className="mt-5 flex gap-2 justify-end">
        <Button variant="ghost" onClick={() => setDismissed(true)}>{t('Not now')}</Button>
        <Button
          onClick={async () => {
            await api.post('/api/auth/consent');
            setDismissed(true);
            set({});
          }}
        >
          {t('I understand')}
        </Button>
      </div>
    </Modal>
  );
}

export function LoadingBlock() {
  return (
    <div className="flex justify-center py-16">
      <Spinner />
    </div>
  );
}
