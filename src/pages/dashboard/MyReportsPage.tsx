import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Edit3,
  Eye,
  Loader2,
  MapPin,
  PackageCheck,
  PackageSearch,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { SelectInput, TextInput } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { ITEM_CATEGORIES } from '../../data/mockData';
import {
  getUserAIAnalyses,
  triggerReportAIAnalysis,
} from '../../services/aiAnalysisService';
import {
  deleteOwnReport,
  getUserFoundReports,
  getUserLostReports,
} from '../../services/reportService';
import type {
  FoundReport,
  ItemCategory,
  LiveReport,
  LiveReportStatus,
  LostReport,
  ReportAIAnalysis,
} from '../../types';
import { formatDisplayDate, getStatusLabel } from '../../utils/formatters';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

export function MyReportsPage() {
  const [activeTab, setActiveTab] = useState<'lost' | 'found'>('lost');
  const [lostReports, setLostReports] = useState<LostReport[]>([]);
  const [foundReports, setFoundReports] = useState<FoundReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LiveReportStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');

  const [deleteTarget, setDeleteTarget] = useState<LiveReport | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [aiAnalyses, setAiAnalyses] = useState<Map<string, ReportAIAnalysis>>(
    () => new Map()
  );
  const [retryingKey, setRetryingKey] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [lostRes, foundRes, aiRes] = await Promise.all([
      getUserLostReports(),
      getUserFoundReports(),
      getUserAIAnalyses(),
    ]);

    if (lostRes.migrationMissing || foundRes.migrationMissing) {
      setMigrationMissing(true);
      setError(lostRes.error || foundRes.error);
      setLostReports([]);
      setFoundReports([]);
      setLoading(false);
      return;
    }

    if (lostRes.error || foundRes.error) {
      setError(lostRes.error || foundRes.error);
    }

    setMigrationMissing(false);
    setLostReports(lostRes.data || []);
    setFoundReports(foundRes.data || []);
    setAiAnalyses(aiRes.map);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const currentTabReports: LiveReport[] =
    activeTab === 'lost' ? lostReports : foundReports;

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return currentTabReports.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;

      const location =
        item.report_type === 'lost'
          ? item.last_seen_location
          : item.found_location;
      return (
        item.case_id.toLowerCase().includes(q) ||
        item.item_name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.colour.toLowerCase().includes(q) ||
        location.toLowerCase().includes(q)
      );
    });
  }, [currentTabReports, query, statusFilter, categoryFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteOwnReport(deleteTarget.report_type, deleteTarget.id);
    setDeleting(false);

    if (res.error) {
      setError(res.error);
      setDeleteTarget(null);
      return;
    }

    if (deleteTarget.report_type === 'lost') {
      setLostReports((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    } else {
      setFoundReports((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    }
    setDeleteTarget(null);
  };

  const handleRetryAI = async (report: LiveReport) => {
    const key = `${report.report_type}:${report.id}`;
    setRetryingKey(key);
    setError(null);
    const res = await triggerReportAIAnalysis({
      reportType: report.report_type,
      reportId: report.id,
      forceRetry: true,
    });
    setRetryingKey(null);

    if (res.analysis) {
      setAiAnalyses((prev) => {
        const next = new Map(prev);
        next.set(key, res.analysis!);
        return next;
      });
    }
    if (res.error) {
      setError(res.error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            My Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your live Supabase lost and found reports, inspect Case IDs, and
            edit or remove submissions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/dashboard/report-lost"
            className={buttonClassNames({ variant: 'primary', size: 'sm' })}
          >
            <PackageSearch className="h-4 w-4" />
            <span>Report Lost</span>
          </Link>
          <Link
            to="/dashboard/report-found"
            className={buttonClassNames({ variant: 'violet', size: 'sm' })}
          >
            <PackageCheck className="h-4 w-4" />
            <span>Report Found</span>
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
              {migrationMissing ? 'Database Migration Required' : 'Unable to Load Reports'}
            </p>
            <p className="mt-0.5 text-amber-900">{error}</p>
          </div>
        </div>
      )}

      {/* Lost vs Found Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === 'lost' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('lost')}
        >
          Lost Reports ({lostReports.length})
        </Button>
        <Button
          variant={activeTab === 'found' ? 'violet' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('found')}
        >
          Found Reports ({foundReports.length})
        </Button>
      </div>

      {/* Search & Filters */}
      <Card padding="sm">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              aria-label="Search my reports"
              placeholder="Search by Case ID (LF-L-...), item name, colour, or location..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter by category"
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

          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | LiveReportStatus)
              }
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="under_review">Under Review</option>
              <option value="matched_pending_verification">
                Pending Verification
              </option>
              <option value="recovered">Recovered</option>
              <option value="closed">Closed</option>
            </SelectInput>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-3 py-12 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span>Loading your reports from Supabase...</span>
        </Card>
      ) : filteredReports.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            No {activeTab} reports found
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {currentTabReports.length === 0
              ? `You haven't submitted any ${activeTab} reports yet.`
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {currentTabReports.length === 0 && (
            <div className="mt-4">
              <Link
                to={
                  activeTab === 'lost'
                    ? '/dashboard/report-lost'
                    : '/dashboard/report-found'
                }
                className={buttonClassNames({
                  variant: activeTab === 'lost' ? 'primary' : 'violet',
                  size: 'sm',
                })}
              >
                Create {activeTab === 'lost' ? 'Lost' : 'Found'} Report
              </Link>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => {
            const location =
              report.report_type === 'lost'
                ? report.last_seen_location
                : report.found_location;
            const eventDate =
              report.report_type === 'lost'
                ? report.date_lost
                : report.date_found;
            const aiKey = `${report.report_type}:${report.id}`;
            const aiAnalysis = aiAnalyses.get(aiKey);
            const aiStatus = aiAnalysis?.analysis_status ?? 'pending';

            return (
              <Card key={report.id} padding="sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="h-22 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {report.main_image_url ? (
                        <img
                          src={report.main_image_url}
                          alt={report.item_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src="/samples/placeholder-item.svg"
                          alt={report.item_name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy" className="font-mono">
                          {report.case_id}
                        </Badge>
                        <Badge variant={STATUS_BADGE_MAP[report.status]} dot>
                          {getStatusLabel(report.status)}
                        </Badge>
                        <Badge
                          variant={
                            aiStatus === 'completed'
                              ? 'violet'
                              : aiStatus === 'failed'
                              ? 'rose'
                              : aiStatus === 'processing'
                              ? 'blue'
                              : 'neutral'
                          }
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>
                            {aiStatus === 'completed'
                              ? 'AI Analyzed'
                              : aiStatus === 'failed'
                              ? 'AI Retry Needed'
                              : aiStatus === 'processing'
                              ? 'AI Processing'
                              : 'AI Pending'}
                          </span>
                        </Badge>
                        <Badge variant="neutral">{report.category}</Badge>
                      </div>

                      <h2 className="truncate text-base font-semibold text-slate-900">
                        {report.item_name}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-blue-600" />
                          {location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          Event: {formatDisplayDate(eventDate)} • Submitted:{' '}
                          {formatDisplayDate(report.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(aiStatus === 'failed' || aiStatus === 'pending') && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={retryingKey === aiKey}
                        leftIcon={
                          retryingKey === aiKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => void handleRetryAI(report)}
                      >
                        {retryingKey === aiKey ? 'Analyzing...' : 'Analyze AI'}
                      </Button>
                    )}
                    <Link
                      to={`/dashboard/reports/${report.report_type}/${report.id}`}
                      className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                    >
                      <Eye className="h-4 w-4" />
                      <span>Detail</span>
                    </Link>
                    <Link
                      to={`/dashboard/reports/${report.report_type}/${report.id}/edit`}
                      className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>Edit</span>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="h-4 w-4 text-rose-600" />}
                      onClick={() => setDeleteTarget(report)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Report"
        description={
          deleteTarget
            ? `Permanently delete ${deleteTarget.case_id} ("${deleteTarget.item_name}") and its uploaded photographs?`
            : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={deleting}
            onClick={() => void handleConfirmDelete()}
          >
            {deleting ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
