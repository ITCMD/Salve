import { create } from 'zustand';
import type { PublicUser } from './types';

export type Tab = 'me' | 'prechat' | 'chat' | 'sysmem';
export type Lang = 'en' | 'es';

function detectLang(): Lang {
  const saved = localStorage.getItem('salve-lang');
  if (saved === 'es' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}
export type Screen =
  | 'loading'
  | 'auth'
  | 'recovery-code'
  | 'onboarding'
  | 'main'
  | 'settings'
  | 'admin';

interface AppState {
  screen: Screen;
  tab: Tab;
  user: PublicUser | null;
  /** Shown exactly once after signup / regeneration (§5.5). */
  pendingRecoveryCode: string | null;
  inviteCode: string | null;
  activeConversationId: string | null;
  crisisOpen: boolean;
  toast: { text: string; kind: 'info' | 'error' | 'calm' } | null;
  lang: Lang;

  set: (partial: Partial<AppState>) => void;
  setLang: (lang: Lang) => void;
  showToast: (text: string, kind?: 'info' | 'error' | 'calm') => void;
  openConversation: (id: string | null) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useApp = create<AppState>((set) => ({
  screen: 'loading',
  tab: 'me',
  user: null,
  pendingRecoveryCode: null,
  inviteCode: new URLSearchParams(location.search).get('invite'),
  activeConversationId: null,
  crisisOpen: false,
  toast: null,
  lang: detectLang(),

  set: (partial) => set(partial),
  setLang: (lang) => {
    localStorage.setItem('salve-lang', lang);
    set({ lang });
  },
  showToast: (text, kind = 'info') => {
    clearTimeout(toastTimer);
    set({ toast: { text, kind } });
    toastTimer = setTimeout(() => set({ toast: null }), 4200);
  },
  openConversation: (id) => set({ activeConversationId: id, tab: 'chat', screen: 'main' }),
}));
