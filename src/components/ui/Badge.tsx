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
  neutral: 'bg-slate-100 text-slate-700 border-slate-200/80',
  blue: 'bg-blue-50 text-blue-700 border-blue-200/80',
  violet: 'bg-violet-50 text-violet-700 border-violet-200/80',
  navy: 'bg-[#0B1437] text-white border-[#13204D]',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-500',
  blue: 'bg-blue-600',
  violet: 'bg-violet-600',
  navy: 'bg-blue-400',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-600',
  rose: 'bg-rose-600',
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
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[variant])} />}
      {children}
    </span>
  );
}
