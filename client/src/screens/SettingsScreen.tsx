import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpenText, Download, KeyRound, Languages, LogOut, Upload } from 'lucide-react';
import { api } from '../api';
import { socket } from '../ws';
import { useApp, type Lang } from '../store';
import { useT, LANGUAGES } from '../i18n';
import type { Profile } from '../types';
import { Button, Card, Input, Label, Modal, SectionTitle, Toggle, cx } from '../components/ui';
import { BIBLE_TRANSLATIONS } from './OnboardingWizard';

export function SettingsScreen() {
  const { user, set, showToast, lang, setLang } = useApp();
  const t = useT();
  const queryClient = useQueryClient();
  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<{ profile: Profile | null }>('/api/profile'),
  });
  const profile = profileData?.profile;
  const [modal, setModal] = useState<'export' | 'import' | 'recovery' | 'password' | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [importFile, setImportFile] = useState<any>(null);

  async function logout() {
    await api.post('/api/auth/logout').catch(() => {});
    socket.disconnect();
    set({ user: null, screen: 'auth', activeConversationId: null });
  }

  async function changeLanguage(l: Lang) {
    setLang(l);
    // Persist into the profile so the AI coach replies in this language too.
    try {
      const { profile } = await api.get<{ profile: Profile | null }>('/api/profile');
      if (profile) await api.put('/api/profile', { profile: { ...profile, language: l } });
    } catch { /* profile may not exist yet — onboarding will set it */ }
  }

  async function doExport() {
    setBusy(true);
    try {
      const { file } = await api.post<{ file: unknown }>('/api/export', { password: pw });
      const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `salve-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      setModal(null); setPw('');
      showToast(t('Backup downloaded — keep it somewhere safe'), 'calm');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function doImport() {
    setBusy(true);
    try {
      await api.post('/api/import', { file: importFile, password: pw });
      setModal(null); setPw(''); setImportFile(null);
      showToast(t('Backup restored'), 'calm');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function regenRecovery() {
    setBusy(true);
    try {
      const { recoveryCode } = await api.post<{ recoveryCode: string }>('/api/auth/regenerate-recovery', { password: pw });
      setModal(null); setPw('');
      set({ pendingRecoveryCode: recoveryCode, screen: 'recovery-code' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    setBusy(true);
    try {
      await api.post('/api/auth/change-password', { currentPassword: pw, newPassword: pw2 });
      setModal(null); setPw(''); setPw2('');
      showToast(t('Password changed'), 'calm');
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('Something went wrong'), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-8 pb-10 flex flex-col gap-5">
      <button onClick={() => set({ screen: 'main' })}
        className="flex items-center gap-2 self-start text-sm text-ink-300 hover:text-linen-100">
        <ArrowLeft size={16} /> {t('Back')}
      </button>
      <SectionTitle sub={user ? t('Signed in as {email}', { email: user.email }) : undefined}>
        {t('Settings')}
      </SectionTitle>

      <Card>
        <div className="mb-3 flex items-center gap-2.5">
          <Languages size={17} className="text-ember-400" />
          <h3 className="font-medium text-linen-100">{t('Language')}</h3>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-300">
          {t('Changes the app and how the coach talks with you.')}
        </p>
        <div className="flex gap-2">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => changeLanguage(l.code)}
              className={cx(
                'flex-1 rounded-xl border px-3 py-2 text-sm transition-colors',
                lang === l.code
                  ? 'border-ember-500/50 bg-ember-500/10 text-ember-300'
                  : 'border-ink-700 bg-ink-850 text-ink-300 hover:border-ink-600'
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      </Card>

      {profile && (
        <Card>
          <div className="mb-3 flex items-center gap-2.5">
            <BookOpenText size={17} className="text-ember-400" />
            <h3 className="font-medium text-linen-100">{t('Biblical Wisdom')}</h3>
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className="max-w-[18rem] text-[13px] leading-relaxed text-ink-300">
              {t("Coaching rooted in Scripture's teaching on gentleness, listening, and forgiveness")}
            </p>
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
            <div className="mt-3 flex items-center justify-between gap-4 border-t border-ink-800 pt-3">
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
        </Card>
      )}

      <Card>
        <h3 className="mb-1 font-medium text-linen-100">{t('Backup & restore')}</h3>
        <p className="text-[13px] leading-relaxed text-ink-300">
          {t("Your export is encrypted with your password — portable and private, even from this server. It's also the last-resort recovery if you ever lose both your password and recovery code.")}
        </p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="soft" onClick={() => setModal('export')}>
            <Download size={14} /> {t('Export my data')}
          </Button>
          <Button size="sm" variant="soft" onClick={() => setModal('import')}>
            <Upload size={14} /> {t('Restore a backup')}
          </Button>
        </div>
      </Card>

      <Card>
        <h3 className="mb-1 font-medium text-linen-100">{t('Security')}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => setModal('recovery')}>
            <KeyRound size={14} /> {t('New recovery code')}
          </Button>
          <Button size="sm" variant="soft" onClick={() => setModal('password')}>
            {t('Change password')}
          </Button>
        </div>
      </Card>

      <Card>
        <Button variant="danger" size="sm" onClick={logout}>
          <LogOut size={14} /> {t('Sign out')}
        </Button>
      </Card>

      <p className="text-xs leading-relaxed text-ink-400">
        {t("Salve helps you communicate. It is not a substitute for professional therapy or emergency help. If you're in crisis, use the resources on the Me tab.")}
      </p>

      <Modal open={modal === 'export'} onClose={() => setModal(null)} title={t('Export my data')}>
        <p className="text-sm text-ink-300">{t("Confirm your password — it becomes the backup's encryption key.")}</p>
        <Input type="password" className="mt-3" placeholder={t('Your password')} value={pw}
          onChange={(e) => setPw(e.target.value)} />
        <Button className="mt-4 w-full" onClick={doExport} disabled={busy || !pw}>{t('Download backup')}</Button>
      </Modal>

      <Modal open={modal === 'import'} onClose={() => setModal(null)} title={t('Restore a backup')}>
        <input
          type="file" accept=".json,application/json" aria-label={t('Backup file')}
          className="block w-full text-sm text-ink-300 file:mr-3 file:rounded-lg file:border-0 file:bg-ink-800 file:px-3 file:py-2 file:text-linen-300"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setImportFile(JSON.parse(await f.text()));
          }}
        />
        <Label hint={t('from when the backup was made')}>{t('Password')}</Label>
        <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <Button className="mt-4 w-full" onClick={doImport} disabled={busy || !pw || !importFile}>{t('Restore')}</Button>
      </Modal>

      <Modal open={modal === 'recovery'} onClose={() => setModal(null)} title={t('Regenerate recovery code')}>
        <p className="text-sm text-ink-300">
          {t('Your old code stops working immediately. Confirm your password to continue.')}
        </p>
        <Input type="password" className="mt-3" placeholder={t('Your password')} value={pw}
          onChange={(e) => setPw(e.target.value)} />
        <Button className="mt-4 w-full" onClick={regenRecovery} disabled={busy || !pw}>{t('Generate new code')}</Button>
      </Modal>

      <Modal open={modal === 'password'} onClose={() => setModal(null)} title={t('Change password')}>
        <Label>{t('Current password')}</Label>
        <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <Label>{t('New password')}</Label>
        <Input type="password" value={pw2} minLength={8} onChange={(e) => setPw2(e.target.value)} />
        <Button className="mt-4 w-full" onClick={changePassword} disabled={busy || !pw || pw2.length < 8}>
          {t('Change password')}
        </Button>
      </Modal>
    </div>
  );
}
