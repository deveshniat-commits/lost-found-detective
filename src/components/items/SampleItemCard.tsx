import { Calendar, Clock, MapPin, Tag } from 'lucide-react';
import type { ItemReport } from '../../types';
import { formatDisplayDate } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface SampleItemCardProps {
  sample: ItemReport;
  headingLevel?: 'h2' | 'h3';
  showIdAndTime?: boolean;
}

export function SampleItemCard({
  sample,
  headingLevel = 'h2',
  showIdAndTime = false,
}: SampleItemCardProps) {
  const Heading = headingLevel;

  return (
    <Card hoverable padding="none" className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={sample.imageUrl}
          alt={sample.imageAlt}
          className="h-full w-full object-cover"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <Badge variant={sample.type === 'lost' ? 'rose' : 'emerald'} dot>
            {sample.type === 'lost' ? 'Lost Item' : 'Found Item'}
          </Badge>
          <Badge variant="neutral">Sample</Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Tag className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{sample.category}</span>
          </span>
          {showIdAndTime && (
            <span className="font-mono text-[11px] text-slate-600">{sample.id}</span>
          )}
        </div>

        <Heading className="line-clamp-1 text-base font-bold text-[#0B1437]">
          {sample.itemName}
        </Heading>
        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
          {sample.description}
        </p>

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
            <span className="truncate">{sample.location}</span>
          </p>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              {formatDisplayDate(sample.date)}
            </span>
            {showIdAndTime && (
              <span className="inline-flex items-center gap-1 text-slate-600">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {sample.approximateTime}
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
