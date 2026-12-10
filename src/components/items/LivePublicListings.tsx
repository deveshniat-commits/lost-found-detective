import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Loader2, MapPin, Search, ShieldCheck, Tag } from 'lucide-react';
import { ITEM_CATEGORIES } from '../../data/mockData';
import { getPublicListings } from '../../services/reportService';
import type {
  ItemCategory,
  LiveReportStatus,
  PublicReportListing,
  ReportType,
} from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Card } from '../ui/Card';
import { SelectInput, TextInput } from '../ui/FormFields';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

export function LivePublicListings() {
  const [listings, setListings] = useState<PublicReportListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ReportType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      const res = await getPublicListings();
      if (!mounted) return;
      if (res.error && !res.migrationMissing) {
        setError(res.error);
      } else {
        setListings(res.data || []);
      }
      setLoading(false);
    };
    void load();

    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (typeFilter !== 'all' && item.report_type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.case_id.toLowerCase().includes(q) ||
        item.item_name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.location_summary.toLowerCase().includes(q)
      );
    });
  }, [listings, query, typeFilter, categoryFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#0B1437]">
            Live Community Listings (Privacy-Protected)
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Public listings generalize coordinates (~1 km) and exclude emails,
              phone numbers, private photographs, and ownership clues.
            </span>
          </p>
        </div>
        <Badge variant="blue">{filtered.length} Live</Badge>
      </div>

      <Card padding="sm">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              aria-label="Search live listings"
              placeholder="Search live listings by Case ID, item, or area..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter live listings by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | ReportType)}
            >
              <option value="all">All Types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </SelectInput>
          </div>
          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter live listings by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ItemCategory)
              }
            >
              <option value="all">All Categories</option>
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>Loading live public listings...</span>
        </Card>
      ) : error ? (
        <Card className="py-8 text-center text-sm text-rose-700">{error}</Card>
      ) : filtered.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No live public listings match yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Submitted lost and found reports will appear here once created in the live
            Supabase database.
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={item.report_type === 'lost' ? 'rose' : 'emerald'} dot>
                    {getReportTypeLabel(item.report_type)}
                  </Badge>
                  <Badge variant="navy" className="font-mono">
                    {item.case_id}
                  </Badge>
                </div>

                <h3 className="text-base font-semibold text-slate-900">
                  {item.item_name}
                </h3>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3.5 w-3.5" />
                    {item.category}
                  </span>
                  <span>•</span>
                  <span>{item.colour}</span>
                  {item.brand && (
                    <>
                      <span>•</span>
                      <span>{item.brand}</span>
                    </>
                  )}
                </div>

                <p className="line-clamp-3 text-sm text-slate-600">
                  {item.description}
                </p>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                    <span className="truncate">{item.location_summary}</span>
                  </span>
                  <Badge variant={STATUS_BADGE_MAP[item.status]}>
                    {getStatusLabel(item.status)}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDisplayDate(item.event_date)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {item.approximate_time}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
