import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  Loader2,
  Palette,
  ShieldAlert,
  Tag,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LocationPicker } from '../../components/maps/LocationPicker';
import { AIAnalysisPanel } from '../../components/reports/AIAnalysisPanel';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import {
  getReportAIAnalysis,
  triggerReportAIAnalysis,
} from '../../services/aiAnalysisService';
import { triggerReportMatching } from '../../services/matchingService';
import {
  deleteOwnReport,
  getReportById,
  updateReportStatus,
} from '../../services/reportService';
import type {
  LiveReport,
  LiveReportStatus,
  ReportAIAnalysis,
  ReportType,
} from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';

const STATUS_BADGE_MAP: Record<LiveReportStatus, BadgeVariant> = {
  open: 'blue',
  under_review: 'amber',
  matched_pending_verification: 'violet',
  recovered: 'emerald',
  closed: 'neutral',
};

export function ReportDetailPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const navigate = useNavigate();
  const reportType: ReportType | null =
    type === 'lost' || type === 'found' ? type : null;

  const [report, setReport] = useState<LiveReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<ReportAIAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiRetrying, setAiRetrying] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [matchingBusy, setMatchingBusy] = useState(false);
  const [matchNotice, setMatchNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!reportType || !id) {
      setError('Invalid report URL.');
      setLoading(false);
      setAiLoading(false);
      return;
    }

    let mounted = true;
    const load = async () => {
      setLoading(true);
      setAiLoading(true);
      const [res, aiRes] = await Promise.all([
        getReportById(reportType, id),
        getReportAIAnalysis(reportType, id),
      ]);
      if (!mounted) return;
      if (res.error || !res.data) {
        setError(res.error || 'Report not found.');
      } else {
        setReport(res.data);
      }
      setAiAnalysis(aiRes.data);
      if (aiRes.error && !aiRes.migrationMissing) {
        setAiError(aiRes.error);
      }
      setLoading(false);
      setAiLoading(false);
    };
    void load();

    return () => {
      mounted = false;
    };
  }, [reportType, id]);

  const handleRunOrRetryAI = async (forceRetry: boolean) => {
    if (!report) return;
    setAiRetrying(true);
    setAiError(null);
    const res = await triggerReportAIAnalysis({
      reportType: report.report_type,
      reportId: report.id,
      forceRetry,
    });
    setAiRetrying(false);

    if (res.analysis) {
      setAiAnalysis(res.analysis);
    }
    if (res.error) {
      setAiError(res.error);
    }
  };

  const handleTriggerMatching = async () => {
    if (!report) return;
    setMatchingBusy(true);
    setMatchNotice(null);
    const res = await triggerReportMatching({
      reportType: report.report_type,
      reportId: report.id,
    });
    setMatchingBusy(false);
    if (res.error) {
      setMatchNotice(res.error);
    } else {
      setMatchNotice(
        `Matching workflow finished: ${res.matchesFound} candidate match(es) recorded. View them under AI Matches.`
      );
    }
  };

  const handleStatusChange = async (nextStatus: LiveReportStatus) => {
    if (!report) return;
    setStatusMessage(null);
    setUpdatingStatus(true);
    const res = await updateReportStatus(report.report_type, report.id, nextStatus);
    setUpdatingStatus(false);

    if (res.error || !res.data) {
      setStatusMessage(res.error || 'Could not update report status.');
      return;
    }

    setReport(res.data);
    setStatusMessage(`Status updated to "${getStatusLabel(res.data.status)}".`);
  };

  const handleDelete = async () => {
    if (!report) return;
    setDeleting(true);
    const res = await deleteOwnReport(report.report_type, report.id);
    setDeleting(false);

    if (res.error) {
      setStatusMessage(res.error);
      setConfirmDeleteOpen(false);
      return;
    }

    navigate('/dashboard/my-reports', { replace: true });
  };

  if (loading) {
    return (
      <Card className="flex items-center justify-center gap-3 py-16 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <span>Loading report details...</span>
      </Card>
    );
  }

  if (error || !report) {
    return (
      <Card className="py-12 text-center">
        <p className="text-base font-semibold text-slate-900">
          {error || 'Report unavailable'}
        </p>
        <div className="mt-4">
          <Link
            to="/dashboard/my-reports"
            className={buttonClassNames({ variant: 'outline', size: 'sm' })}
          >
            Back to My Reports
          </Link>
        </div>
      </Card>
    );
  }

  const locationLabel =
    report.report_type === 'lost'
      ? report.last_seen_location
      : report.found_location;
  const eventDate =
    report.report_type === 'lost' ? report.date_lost : report.date_found;
  const traits =
    report.report_type === 'lost'
      ? report.distinguishing_features
      : report.visible_characteristics;
  const notes =
    report.report_type === 'lost'
      ? report.additional_notes
      : report.additional_observations;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/dashboard/my-reports"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to My Reports</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
              {report.item_name}
            </h1>
            <Badge variant="navy" className="font-mono">
              {report.case_id}
            </Badge>
            <Badge variant={STATUS_BADGE_MAP[report.status]} dot>
              {getStatusLabel(report.status)}
            </Badge>
          </div>
          <p className="text-xs text-slate-500">
            {getReportTypeLabel(report.report_type)} • Submitted{' '}
            {formatDisplayDate(report.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/dashboard/reports/${report.report_type}/${report.id}/edit`}
            className={buttonClassNames({ variant: 'secondary', size: 'sm' })}
          >
            <Edit3 className="h-4 w-4" />
            <span>Edit Report</span>
          </Link>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Delete
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm text-blue-950">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Photographs */}
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="text-sm font-semibold text-slate-900">Photographs</h2>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img
              src={report.main_image_url || '/samples/placeholder-item.svg'}
              alt={report.item_name}
              className="aspect-video w-full object-cover"
            />
          </div>

          {report.additional_image_urls && report.additional_image_urls.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {report.additional_image_urls.map((url, idx) => (
                <img
                  key={url + idx}
                  src={url}
                  alt={`${report.item_name} additional ${idx + 1}`}
                  className="aspect-square w-full rounded-lg border border-slate-200 object-cover"
                />
              ))}
            </div>
          )}
        </Card>

        {/* Metadata & Description */}
        <Card className="space-y-5 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-sm">
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">Category &amp; Brand</p>
                <p className="font-medium text-slate-900">
                  {report.category}
                  {report.brand ? ` • ${report.brand}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Palette className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
              <div>
                <p className="text-xs font-medium text-slate-500">Colour</p>
                <p className="font-medium text-slate-900">{report.colour}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {report.report_type === 'lost' ? 'Date Lost' : 'Date Found'}
                </p>
                <p className="font-medium text-slate-900">
                  {formatDisplayDate(eventDate)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-sm">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">Approximate Time</p>
                <p className="font-medium text-slate-900">{report.approximate_time}</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Detailed Description
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {report.description}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {report.report_type === 'lost'
                ? 'Distinguishing Features'
                : 'Visible Characteristics'}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{traits}</p>
          </div>

          {notes && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {report.report_type === 'lost'
                  ? 'Additional Notes'
                  : 'Additional Observations'}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{notes}</p>
            </div>
          )}

          {/* Status & Recovery Workflow Guard */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Report Status Controls
              </span>
              <div className="flex flex-wrap gap-2">
                {report.status !== 'closed' && report.status !== 'recovered' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange('closed')}
                  >
                    Close Report
                  </Button>
                )}
                {report.status === 'closed' && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange('open')}
                  >
                    Reopen Report
                  </Button>
                )}
                {report.status === 'matched_pending_verification' && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange('recovered')}
                  >
                    Confirm Recovered
                  </Button>
                )}
              </div>
            </div>
            <p className="flex items-start gap-1.5 text-xs text-slate-600">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Items can only be marked Recovered after completing the verified
                matching workflow.
              </span>
            </p>
          </div>
        </Card>
      </div>

      <AIAnalysisPanel
        analysis={aiAnalysis}
        loading={aiLoading}
        retrying={aiRetrying}
        errorMessage={aiError}
        onRunOrRetry={(forceRetry) => void handleRunOrRetryAI(forceRetry)}
      />

      {aiAnalysis?.analysis_status === 'completed' && (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-blue-200 bg-blue-50/40">
          <div>
            <h2 className="text-sm font-semibold text-[#0B1437]">
              Agentic AI Matching Workflow
            </h2>
            <p className="text-xs text-slate-600">
              {matchNotice ||
                'Run or refresh weighted candidate matching against eligible opposite-type reports.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={matchingBusy}
              onClick={() => void handleTriggerMatching()}
            >
              {matchingBusy ? 'Matching...' : 'Find AI Matches'}
            </Button>
            <Link
              to="/dashboard/matches"
              className={buttonClassNames({ variant: 'outline', size: 'sm' })}
            >
              Open AI Matches
            </Link>
          </div>
        </Card>
      )}

      <LocationPicker
        idPrefix="detail-map"
        locationLabel={locationLabel}
        locationFieldTitle={
          report.report_type === 'lost' ? 'Last Seen Location' : 'Found Location'
        }
        latitude={report.latitude}
        longitude={report.longitude}
        confirmed
        readOnly
        onChange={() => {}}
      />

      <Modal
        open={confirmDeleteOpen}
        onClose={() => !deleting && setConfirmDeleteOpen(false)}
        title="Delete Report"
        description={`Are you sure you want to delete ${report.case_id}? This action cannot be undone.`}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            disabled={deleting}
            onClick={() => setConfirmDeleteOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
