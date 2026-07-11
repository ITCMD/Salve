import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { X } from 'lucide-react';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

// ── Buttons ────────────────────────────────────────────────────────────────

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'soft' | 'danger';
  size?: 'sm' | 'md';
};

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150',
        'disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98]',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-[15px]',
        variant === 'primary' &&
          'bg-ember-500 text-ink-950 hover:bg-ember-400 shadow-[0_2px_16px_-2px_rgba(224,142,77,0.4)]',
        variant === 'soft' && 'bg-ink-800 text-linen-100 hover:bg-ink-700 border border-ink-700',
        variant === 'ghost' && 'text-linen-300 hover:text-linen-100 hover:bg-ink-800',
        variant === 'danger' && 'bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25',
        className
      )}
      {...props}
    />
  );
}

// ── Inputs ─────────────────────────────────────────────────────────────────

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'w-full rounded-xl bg-ink-850 border border-ink-700 px-3.5 py-2.5 text-[15px] text-linen-100',
        'placeholder:text-ink-400 focus:border-ember-500/60 transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(
        'w-full rounded-xl bg-ink-850 border border-ink-700 px-3.5 py-2.5 text-[15px] text-linen-100',
        'placeholder:text-ink-400 focus:border-ember-500/60 transition-colors resize-none',
        className
      )}
      {...props}
    />
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <span className="text-sm font-medium text-linen-300">{children}</span>
      {hint && <span className="ml-2 text-xs text-ink-400">{hint}</span>}
    </div>
  );
}

// ── Surfaces ───────────────────────────────────────────────────────────────

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl bg-ink-900 border border-ink-800 p-5', className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-display text-xl text-linen-50">{children}</h2>
      {sub && <p className="mt-1 text-sm text-ink-300 leading-relaxed">{sub}</p>}
    </div>
  );
}

// ── Chips (checkbox pills for onboarding) ──────────────────────────────────

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        'rounded-full px-3.5 py-1.5 text-sm border transition-all duration-150 active:scale-95',
        selected
          ? 'bg-ember-500/15 border-ember-500/50 text-ember-300'
          : 'bg-ink-850 border-ink-700 text-linen-300 hover:border-ink-600'
      )}
    >
      {children}
    </button>
  );
}

// ── Toggle ─────────────────────────────────────────────────────────────────

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cx(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        on ? 'bg-ember-500' : 'bg-ink-700'
      )}
    >
      <span
        className={cx(
          'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-linen-50 transition-transform',
          on ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );
}

// ── Modal ──────────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-950/70 backdrop-blur-sm animate-fade"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'w-full sm:mx-4 max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-ink-900 border border-ink-700',
          'p-6 shadow-2xl shadow-black/50 animate-rise',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          {title && <h3 className="font-display text-lg text-linen-50">{title}</h3>}
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-ink-400 hover:text-linen-100 hover:bg-ink-800 -mr-1"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Empty state ────────────────────────────────────────────────────────────

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <p className="font-display text-lg text-linen-300">{title}</p>
      {body && <p className="mt-2 max-w-xs text-sm text-ink-300 leading-relaxed">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-ink-600 border-t-ember-400',
        className
      )}
      aria-label="Loading"
    />
  );
}
