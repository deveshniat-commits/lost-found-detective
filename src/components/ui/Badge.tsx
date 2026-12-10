import React from 'react';
import { cn } from '../../utils/cn';

export type BadgeVariant =
  | 'neutral'
  | 'blue'
  | 'violet'
  | 'navy'
  | 'amber'
  | 'emerald'
  | 'rose';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-800 border-slate-300/80',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  navy: 'bg-[#0B1437] text-white border-[#13204D]',
  amber: 'bg-amber-50 text-amber-900 border-amber-300/80',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-600',
  blue: 'bg-blue-700',
  violet: 'bg-violet-700',
  navy: 'bg-blue-300',
  amber: 'bg-amber-600',
  emerald: 'bg-emerald-700',
  rose: 'bg-rose-700',
};

export function Badge({
  variant = 'neutral',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide',
        BADGE_CLASSES[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[variant])}
        />
      )}
      {children}
    </span>
  );
}
