import { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT, LANGUAGES } from '../i18n';
import type { PublicUser } from '../types';
import { Ember } from '../components/Ember';
import { Button, Card, Input, Label, cx } from '../components/ui';

type Mode = 'login' | 'signup' | 'recover';

export function AuthScreen() {
  const { set, showToast, inviteCode, lang, setLang } = useApp();
  const t = useT();
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [serverInfo, setServerInfo] = useState<{ registrationOpen: boolean; isFresh: boolean } | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');

  useEffect(() => {
    api.get<{ registrationOpen: boolean; isFresh: boolean }>('/api/server-info')
      .then((info) => {
        setServerInfo(info);
        if (info.isFresh) setMode('signup');
      })
      .catch(() => {});
    if (inviteCode) {
      setMode('signup');
      api.get<{ valid: boolean; email?: string }>(`/api/invite-info?code=${encodeURIComponent(inviteCode)}`)
        .then((r) => {
          if (!r.valid) showToast(t('This invite link is invalid or expired'), 'error');
          else if (r.email) setEmail(r.email);
        })
        .catch(() => {});
    }
  }, [inviteCode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const { user } = await api.post<{ user: PublicUser }>('/api/auth/login', { email, password });
        set({ user, screen: user.onboarded ? 'main' : 'onboarding' });
      } else if (mode === 'signup') {
        const { user, recoveryCode: code } = await api.post<{ user: PublicUser; recoveryCode: string }>(
          '/api/auth/signup',
          { email, password, displayName, inviteCode: inviteCode ?? undefined }
        );
        set({ user, pendingRecoveryCode: code, screen: 'recovery-code' });
      } else {
        const { user } = await api.post<{ user: PublicUser }>('/api/auth/recover', {
          email, recoveryCode, newPassword: password,
        });
        showToast(t('Welcome back — your access is restored'), 'calm');
        set({ user, screen: user.onboarded ? 'main' : 'onboarding' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center py-10">
      <div className="absolute right-4 top-4 flex items-center gap-1 rounded-full border border-ink-700 bg-ink-900 p-1">
        <Languages size={14} className="ml-1.5 text-ink-400" aria-hidden />
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            onClick={() => setLang(l.code)}
            className={cx(
              'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
              lang === l.code ? 'bg-ember-500/15 text-ember-300' : 'text-ink-300 hover:text-linen-100'
            )}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="mb-10 flex flex-col items-center text-center">
        <Ember size={72} breathing />
        <h1 className="mt-5 font-display text-5xl tracking-tight text-linen-50">Salve</h1>
        <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-300">
          {t('A private space for the hard conversations that matter — with the people who matter.')}
        </p>
      </div>

      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {mode === 'signup' && (
            <div>
              <Label>{t('Your name')}</Label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('What should we call you?')} autoComplete="name" required />
            </div>
          )}
          <div>
            <Label>{t('Email')}</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" autoComplete="email" required />
          </div>
          {mode === 'recover' && (
            <div>
              <Label hint={t('the SALVE-… code you saved at signup')}>{t('Recovery code')}</Label>
              <Input value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)}
                placeholder="SALVE-XXXX-XXXX-XXXX-XXXX" className="font-mono tracking-wide" required />
            </div>
          )}
          <div>
            <Label>{mode === 'recover' ? t('New password') : t('Password')}</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={t('At least 8 characters')} minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
          </div>

          {mode === 'signup' && (
            <div className="rounded-xl bg-ink-850 border border-ink-700 px-4 py-3 text-[13px] leading-relaxed text-ink-300">
              {serverInfo?.isFresh && (
                <p className="mb-1.5 text-ember-300">
                  {t('This is a fresh server — your account becomes its admin.')}
                </p>
              )}
              {t("Your data is encrypted on this server. You'll get a one-time recovery code next — save it with your password. Salve is a communication aid, not therapy, medical advice, or crisis care.")}
            </div>
          )}

          <Button type="submit" disabled={busy} className="mt-1">
            {busy ? t('One moment…') : mode === 'login' ? t('Sign in') : mode === 'signup' ? t('Create my space') : t('Restore access')}
          </Button>
        </form>

        <div className="mt-4 flex flex-col items-center gap-1.5 text-sm">
          {mode !== 'login' && (
            <button className="text-ink-300 hover:text-linen-100" onClick={() => setMode('login')}>
              {t('I already have an account')}
            </button>
          )}
          {mode === 'login' && (
            <>
              {(serverInfo?.registrationOpen || serverInfo?.isFresh || inviteCode) && (
                <button className="text-ink-300 hover:text-linen-100" onClick={() => setMode('signup')}>
                  {t('New here? Create an account')}
                </button>
              )}
              <button className="text-ink-400 hover:text-linen-300" onClick={() => setMode('recover')}>
                {t('Forgot password — I have my recovery code')}
              </button>
            </>
          )}
        </div>
      </Card>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink-400">
        {t('Self-hosted · end-to-server encrypted at rest · your data stays yours')}
      </p>
    </div>
  );
}
