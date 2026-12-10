import { Radar } from 'lucide-react';
import { cn } from '../../utils/cn';

interface LogoProps {
  inverted?: boolean;
  compact?: boolean;
  className?: string;
}

export function Logo({ inverted = false, compact = false, className }: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/20'
        )}
      >
        <Radar className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'text-base font-bold tracking-tight',
              inverted ? 'text-white' : 'text-[#0B1437]'
            )}
          >
            Lost &amp; Found
          </span>
          <span
            className={cn(
              'text-[11px] font-semibold tracking-widest uppercase',
              inverted ? 'text-blue-300' : 'text-violet-600'
            )}
          >
            Detective
          </span>
        </div>
      )}
    </div>
  );
}
