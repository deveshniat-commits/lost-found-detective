import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  Loader2,
  PackageCheck,
  PackageSearch,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { buttonClassNames } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { getUserAIAnalyses } from '../../services/aiAnalysisService';
import {
  getUserFoundReports,
  getUserLostReports,
} from '../../services/reportService';
import type { LiveReport, LiveReportStatus, ReportAIAnalysis } from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

export function DashboardOverviewPage() {
  const [reports, setReports] = useState<LiveReport[]>([]);
  const [aiAnalyses, setAiAnalyses] = useState<Map<string, ReportAIAnalysis>>(
    () => new Map()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      const [lostRes, foundRes, aiRes] = await Promise.all([
        getUserLostReports(),
        getUserFoundReports(),
        getUserAIAnalyses(),
      ]);
      if (!mounted) return;

      if (lostRes.migrationMissing || foundRes.migrationMissing) {
        setMigrationMissing(true);
        setError(lostRes.error || foundRes.error);
        setReports([]);
        setLoading(false);
        return;
      }

      if (lostRes.error || foundRes.error) {
        setError(lostRes.error || foundRes.error);
      }

      const combined = [...(lostRes.data || []), ...(foundRes.data || [])].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setReports(combined);
      setAiAnalyses(aiRes.map);
      setLoading(false);
    };
    void load();

    return () => {
      mounted = false;
    };
  }, []);

  const lostCount = reports.filter((r) => r.report_type === 'lost').length;
  const foundCount = reports.filter((r) => r.report_type === 'found').length;
  const openCount = reports.filter(
    (r) => r.status === 'open' || r.status === 'under_review'
  ).length;
  const recoveredCount = reports.filter((r) => r.status === 'recovered').length;
  const analyzedCount = Array.from(aiAnalyses.values()).filter(
    (item) => item.analysis_status === 'completed'
  ).length;

  const summaryCards = [
    {
      label: 'Total My Reports',
      value: reports.length,
      note: `${lostCount} lost • ${foundCount} found`,
      icon: FolderKanban,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Open Cases',
      value: openCount,
      note: 'Active Supabase submissions',
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'AI Analyzed Reports',
      value: analyzedCount,
      note: 'Gemini vision & keyword extraction',
      icon: Sparkles,
      iconClass: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Recovered Items',
      value: recoveredCount,
      note: 'Verified recoveries',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your live Supabase lost and found reports and track case status.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/dashboard/report-lost"
            className={buttonClassNames({ variant: 'primary', size: 'sm' })}
          >
            <PackageSearch className="h-4 w-4" />
            <span>Report Lost Item</span>
          </Link>
          <Link
            to="/dashboard/report-found"
            className={buttonClassNames({ variant: 'violet', size: 'sm' })}
          >
            <PackageCheck className="h-4 w-4" />
            <span>Report Found Item</span>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              {migrationMissing ? 'Database Migration Required' : 'Database Notice'}
            </p>
            <p className="mt-0.5 text-amber-900">{error}</p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} padding="sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-[#0B1437]">
                    {loading ? '—' : card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.note}</p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions Banner */}
      <Card className="border-slate-200 bg-linear-to-r from-[#0B1437] to-[#1D2F6B] text-white">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-semibold">Quick Actions</h2>
            <p className="mt-1 text-sm text-slate-300">
              Submit a new lost or found report with OpenStreetMap coordinates and
              encrypted photo storage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/dashboard/report-lost"
              className={buttonClassNames({ variant: 'primary', size: 'sm' })}
            >
              New Lost Report
            </Link>
            <Link
              to="/dashboard/report-found"
              className={buttonClassNames({ variant: 'violet', size: 'sm' })}
            >
              New Found Report
            </Link>
            <Link
              to="/dashboard/my-reports"
              className={buttonClassNames({
                variant: 'outline',
                size: 'sm',
                className: 'border-white/20 bg-white/10 text-white hover:bg-white/20',
              })}
            >
              My Reports
            </Link>
          </div>
        </div>
      </Card>

      {/* Recent Live Reports */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Your Recent Live Reports</CardTitle>
            <CardDescription>
              Saved directly in your Supabase account
            </CardDescription>
          </div>
          <Link
            to="/dashboard/my-reports"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <span>Manage All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Loading reports...</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-800">
              You haven&apos;t submitted any live reports yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Use Report Lost Item or Report Found Item above to create your first case.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reports.slice(0, 5).map((report) => {
              const location =
                report.report_type === 'lost'
                  ? report.last_seen_location
                  : report.found_location;
              const eventDate =
                report.report_type === 'lost'
                  ? report.date_lost
                  : report.date_found;

              return (
                <div
                  key={report.id}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={report.main_image_url || '/samples/placeholder-item.svg'}
                      alt={report.item_name}
                      className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="navy" className="font-mono">
                          {report.case_id}
                        </Badge>
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {report.item_name}
                        </p>
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {getReportTypeLabel(report.report_type)} • {location} •{' '}
                        {formatDisplayDate(eventDate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={STATUS_BADGE_MAP[report.status]} dot>
                      {getStatusLabel(report.status)}
                    </Badge>
                    <Link
                      to={`/dashboard/reports/${report.report_type}/${report.id}`}
                      className={buttonClassNames({ variant: 'ghost', size: 'sm' })}
                    >
                      View
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
