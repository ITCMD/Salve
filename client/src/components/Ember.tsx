import { cx } from './ui';

/**
 * The ember — Salve's signature mark. A soft warm glow that stands for the
 * AI presence: it breathes while the coach is thinking, and sits quietly as
 * an avatar otherwise.
 */
export function Ember({
  size = 40,
  breathing = false,
  className,
}: {
  size?: number;
  breathing?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cx('relative shrink-0 select-none', breathing && 'animate-breathe', className)}
      style={{ width: size, height: size }}
    >
      <div
        className="absolute inset-0 rounded-full blur-md"
        style={{
          background:
            'radial-gradient(circle at 42% 38%, rgba(242,196,155,0.9), rgba(224,142,77,0.55) 45%, rgba(197,115,47,0.12) 75%, transparent)',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          inset: size * 0.22,
          background:
            'radial-gradient(circle at 40% 35%, #f7d9b8, #eba76c 55%, #c5732f 90%)',
          boxShadow: '0 0 14px 2px rgba(235,167,108,0.45)',
        }}
      />
    </div>
  );
}

export function Wordmark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span
      className={cx(
        'font-display tracking-tight text-linen-50',
        size === 'lg' ? 'text-4xl' : 'text-xl'
      )}
    >
      Salve
    </span>
  );
}
