import { Info } from 'lucide-react';
import { cn } from '../../utils/cn';

interface DemoBannerProps {
  title?: string;
  message: string;
  variant?: 'info' | 'violet';
  className?: string;
}

export function DemoBanner({
  title = 'Phase 1 Frontend Preview (Demo Data)',
  message,
  variant = 'info',
  className,
}: DemoBannerProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm',
        variant === 'violet'
          ? 'border-violet-200 bg-violet-50/80 text-violet-950'
          : 'border-blue-200 bg-blue-50/80 text-slate-800',
        className
      )}
    >
      <Info
        className={cn(
          'mt-0.5 h-4.5 w-4.5 shrink-0',
          variant === 'violet' ? 'text-violet-600' : 'text-blue-600'
        )}
      />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-slate-600">{message}</p>
      </div>
    </div>
  );
}
