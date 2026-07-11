import { HeartHandshake, MessagesSquare, NotebookPen, Sparkles } from 'lucide-react';
import { useApp, type Tab } from '../store';
import { useT } from '../i18n';
import { cx } from './ui';

const TABS: { id: Tab; label: string; icon: typeof Sparkles }[] = [
  { id: 'me', label: 'Me', icon: Sparkles },
  { id: 'prechat', label: 'Pre-Chat', icon: NotebookPen },
  { id: 'chat', label: 'Chat', icon: MessagesSquare },
  { id: 'sysmem', label: 'SysMem', icon: HeartHandshake },
];

/** Bottom tab bar on mobile; the desktop rail lives in App.tsx. */
export function TabBar() {
  const { tab, set } = useApp();
  const t = useT();
  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-ink-800 bg-ink-900/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => set({ tab: id, activeConversationId: id === 'chat' ? useApp.getState().activeConversationId : null })}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                active ? 'text-ember-400' : 'text-ink-400 hover:text-linen-300'
              )}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              {t(label)}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopRailTabs() {
  const { tab, set } = useApp();
  const t = useT();
  return (
    <div className="flex flex-col gap-1">
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = tab === id;
        return (
          <button
            key={id}
            onClick={() => set({ tab: id })}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'bg-ink-800 text-ember-300' : 'text-ink-300 hover:text-linen-100 hover:bg-ink-850'
            )}
          >
            <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
