import { useApp, type Lang } from './store';
import { es } from './i18n.es';

/**
 * Lightweight i18n: English strings ARE the keys; other languages map them in
 * a dictionary. Missing entries fall back to English, so a translation gap
 * can never break the UI. Interpolation: t('Hi {name}', {name}).
 */
export function translate(lang: Lang, key: string, params?: Record<string, string | number>): string {
  let s = lang === 'es' ? es[key] ?? key : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
  }
  return s;
}

export function useT() {
  const lang = useApp((s) => s.lang);
  return (key: string, params?: Record<string, string | number>) => translate(lang, key, params);
}

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
];
