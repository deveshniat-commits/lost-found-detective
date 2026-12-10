import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { ReportAIAnalysis } from '../../types';
import { formatDisplayDate } from '../../utils/formatters';
import { Badge, type BadgeVariant } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface AIAnalysisPanelProps {
  analysis: ReportAIAnalysis | null;
  loading?: boolean;
  retrying?: boolean;
  errorMessage?: string | null;
  onRunOrRetry: (forceRetry: boolean) => void;
}

const AI_STATUS_BADGE: Record<
  ReportAIAnalysis['analysis_status'],
  { label: string; variant: BadgeVariant }
> = {
  pending: { label: 'Pending Analysis', variant: 'neutral' },
  processing: { label: 'Analyzing...', variant: 'blue' },
  completed: { label: 'Analysis Complete', variant: 'emerald' },
  failed: { label: 'Analysis Failed', variant: 'rose' },
};

export function AIAnalysisPanel({
  analysis,
  loading = false,
  retrying = false,
  errorMessage,
  onRunOrRetry,
}: AIAnalysisPanelProps) {
  const statusInfo = analysis
    ? AI_STATUS_BADGE[analysis.analysis_status]
    : AI_STATUS_BADGE.pending;
  const structured = analysis?.structured_analysis ?? null;

  return (
    <Card className="border-violet-200/80 bg-linear-to-b from-white to-violet-50/25 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Generated Analysis
            </span>
            <Badge variant={statusInfo.variant} dot>
              {statusInfo.label}
            </Badge>
            {analysis?.model_identifier && (
              <Badge variant="navy" className="font-mono">
                {analysis.model_identifier}
              </Badge>
            )}
          </div>
          <h2 className="text-lg font-bold text-[#0B1437]">
            Gemini Vision &amp; Description Intelligence
          </h2>
          <p className="text-xs text-slate-600">
            Generated separately from your original submission. Observed visual facts
            are distinguished from your description keywords.
          </p>
        </div>

        <Button
          type="button"
          variant={analysis?.analysis_status === 'completed' ? 'outline' : 'violet'}
          size="sm"
          disabled={retrying || loading || analysis?.analysis_status === 'processing'}
          leftIcon={
            retrying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )
          }
          onClick={() => onRunOrRetry(Boolean(analysis))}
        >
          {retrying
            ? 'Analyzing...'
            : analysis?.analysis_status === 'completed'
            ? 'Re-run AI Analysis'
            : analysis?.analysis_status === 'failed'
            ? 'Retry AI Analysis'
            : 'Run AI Analysis'}
        </Button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
          <span>Loading AI analysis status...</span>
        </div>
      ) : analysis?.analysis_status === 'failed' && !structured ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <p className="font-semibold">AI Analysis Could Not Complete</p>
          <p className="mt-1 text-xs text-rose-800">
            {analysis.last_error ||
              'The Gemini API was temporarily unavailable. Your report remains safely saved.'}
          </p>
        </div>
      ) : !structured ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <p className="font-medium text-slate-800">
            No completed AI analysis recorded yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Run AI Analysis&rdquo; to analyze the uploaded photograph and
            description using the server-side Gemini endpoint.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Summary Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Detected Category</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {structured.category}
              </p>
              <p className="text-xs text-slate-500">{structured.item_type}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Detected Colours</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {structured.colours.primary}
              </p>
              <p className="text-xs text-slate-500">
                {structured.colours.secondary
                  ? `Secondary: ${structured.colours.secondary}`
                  : 'No secondary colour noted'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">Identified Brand</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {structured.brand || 'Not clearly recognizable'}
              </p>
              <p className="text-xs text-slate-500">
                Image quality: {structured.image_quality}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-medium text-slate-500">AI Confidence</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {Math.round(structured.confidence * 100)}%
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-linear-to-r from-blue-600 to-violet-600"
                  style={{ width: `${Math.round(structured.confidence * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Visual Facts vs Description Attributes */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Eye className="h-4 w-4 text-blue-600" />
                Observed Visual Facts (Photograph)
              </h3>
              <p className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">Shape &amp; Material:</span>{' '}
                {structured.shape_and_material}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(structured.visible_features.length > 0
                  ? structured.visible_features
                  : structured.visual_facts
                ).map((feat) => (
                  <Badge key={feat} variant="blue">
                    {feat}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <FileText className="h-4 w-4 text-violet-600" />
                Description Keywords &amp; Synonyms
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {structured.description_keywords.map((kw) => (
                  <Badge key={kw} variant="violet">
                    {kw}
                  </Badge>
                ))}
                {structured.description_attributes.synonyms.map((syn) => (
                  <Badge key={`syn-${syn}`} variant="neutral">
                    {syn}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Uncertainty Notes */}
          {structured.uncertainty_notes.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-amber-950 uppercase tracking-wide">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                Uncertainty &amp; Visibility Notes
              </h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-900">
                {structured.uncertainty_notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Timestamp Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Original user report remains preserved &amp; unmodified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Analyzed {formatDisplayDate(analysis!.updated_at)}
              <Cpu className="ml-1 h-3.5 w-3.5" />
              {analysis!.model_identifier}
            </span>
          </div>
        </div>
      )}
    </Card>
  );
}
