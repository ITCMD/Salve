import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { useApp } from '../store';
import { useT } from '../i18n';
import { Button, Card } from '../components/ui';

/** Shown exactly once after signup (D7, §5.5): the user must confirm saving. */
export function RecoveryCodeScreen() {
  const { pendingRecoveryCode, set, user } = useApp();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  if (!pendingRecoveryCode) {
    set({ screen: user?.onboarded ? 'main' : 'onboarding' });
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col justify-center py-10">
      <Card className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ember-500/15 text-ember-400">
          <KeyRound size={22} />
        </div>
        <h1 className="font-display text-2xl text-linen-50">{t('Save your recovery code')}</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-300">
          {t('Your data is encrypted. If you ever forget your password, this code is the ONLY way back in — no admin can recover it for you. Losing both means your data is only recoverable from an exported backup.')}
        </p>

        <button
          onClick={() => {
            navigator.clipboard.writeText(pendingRecoveryCode).then(() => setCopied(true));
          }}
          className="group mx-auto mt-6 flex items-center gap-3 rounded-xl border border-ember-500/40 bg-ink-850 px-5 py-3.5 font-mono text-lg tracking-wider text-ember-300 hover:border-ember-400"
        >
          {pendingRecoveryCode}
          {copied ? <Check size={18} className="text-sage-400" /> : <Copy size={18} className="text-ink-400 group-hover:text-linen-300" />}
        </button>
        {copied && <p className="mt-2 text-xs text-sage-400">{t('Copied — now put it somewhere safe')}</p>}

        <label className="mx-auto mt-7 flex max-w-sm cursor-pointer items-start gap-3 text-left text-sm text-linen-300">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#e08e4d]"
          />
          {t("I've saved this code somewhere safe — a password manager, or written down away from my device.")}
        </label>

        <Button
          disabled={!confirmed}
          className="mt-6 w-full"
          onClick={() => set({ pendingRecoveryCode: null, screen: user?.onboarded ? 'main' : 'onboarding' })}
        >
          {t('Continue')}
        </Button>
      </Card>
    </div>
  );
}
