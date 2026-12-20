import type { ReactNode } from 'react';

type BadgeTone = 'brand' | 'discount' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

const toneClasses: Record<BadgeTone, string> = {
  brand: 'bg-brand-accent text-ink border border-brand-secondary/50',
  discount: 'bg-brand-secondary text-ink font-extrabold',
  success: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  warning: 'bg-brand-accent text-brand-primary-dark border border-brand-secondary/60',
  danger: 'bg-brand-primary text-white',
  neutral: 'bg-surface text-ink-muted border border-border-soft',
};

export function Badge({ tone = 'neutral', className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
