import { useQuery } from '@tanstack/react-query';
import { Phone, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../store';
import { useT } from '../i18n';
import type { CrisisResource } from '../types';
import { Modal } from '../components/ui';

/** Localized crisis resources (§11.1) — always one tap away. */
export function CrisisModal() {
  const { set } = useApp();
  const t = useT();
  const { data } = useQuery({
    queryKey: ['crisis'],
    queryFn: () => api.get<{ resources: CrisisResource[] }>('/api/crisis'),
  });

  const region = (navigator.language.split('-')[1] ?? 'US').toUpperCase();
  const all = data?.resources ?? [];
  const local = all.filter((r) => r.country === region);
  const fallback = all.filter((r) => r.country === 'default');
  const shown = [...(local.length ? local : all.filter((r) => r.country === 'US')), ...fallback];

  return (
    <Modal open onClose={() => set({ crisisOpen: false })} title={t('You deserve real support')}>
      <p className="text-sm leading-relaxed text-linen-300">
        {t("Salve is a communication aid — it can't help in a crisis, but these people can, right now. Reaching out is a strong move, not a weak one.")}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {shown.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm text-linen-100">{r.label}</p>
              {r.number && (
                <a href={`tel:${r.number.replace(/[^\d+]/g, '')}`}
                  className="mt-0.5 inline-flex items-center gap-1.5 text-base font-semibold text-ember-300">
                  <Phone size={14} /> {r.number}
                </a>
              )}
            </div>
            {r.url && (
              <a href={r.url} target="_blank" rel="noreferrer" aria-label={`Open ${r.label}`}
                className="shrink-0 rounded-lg p-2 text-ink-300 hover:bg-ink-800 hover:text-linen-100">
                <ExternalLink size={16} />
              </a>
            )}
          </div>
        ))}
        {shown.length === 0 && (
          <p className="text-sm text-ink-300">
            {t('If you are in immediate danger, contact your local emergency number (112 / 911).')}
          </p>
        )}
      </div>
    </Modal>
  );
}
