import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  Loader2,
  MapPin,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button, buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { SelectInput } from '../../components/ui/FormFields';
import {
  getMyReportMatches,
  respondToMatch,
} from '../../services/matchingService';
import type {
  ConfidenceTier,
  MatchDimensionScore,
  MatchStatus,
  ReportMatchItem,
} from '../../types';
import { formatDisplayDate } from '../../utils/formatters';
import { buildGoogleCalendarReminderUrl } from '../../utils/googleLinks';

const TIER_BADGE_MAP: Record<
  ConfidenceTier,
  { label: string; variant: BadgeVariant }
> = {
  high_priority: { label: 'High Priority Candidate', variant: 'emerald' },
  review: { label: 'Review Candidate', variant: 'violet' },
  low_confidence: { label: 'Low Confidence', variant: 'amber' },
};

const MATCH_STATUS_LABEL: Record<MatchStatus, { label: string; variant: BadgeVariant }> = {
  candidate: { label: 'Candidate Match', variant: 'blue' },
  under_review: { label: 'Awaiting Other Party', variant: 'amber' },
  pending_verification: { label: 'Pending Verification', variant: 'violet' },
  confirmed_recovery: { label: 'Confirmed Recovery', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
  dismissed: { label: 'Dismissed', variant: 'neutral' },
};

function DimensionRow({
  label,
  weightPercent,
  dim,
}: {
  label: string;
  weightPercent: number;
  dim: MatchDimensionScore;
}) {
  const isUnknown = dim.status === 'unknown' || dim.score === null;
  const pct = isUnknown ? null : Math.round((dim.score ?? 0) * 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">
          {label} <span className="text-slate-400">({weightPercent}%)</span>
        </span>
        <span
          className={
            isUnknown
              ? 'font-medium text-slate-500'
              : 'font-semibold text-slate-900'
          }
        >
          {isUnknown ? 'Unknown (Not Penalized)' : `${pct}%`}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        {!isUnknown && (
          <div
            className="h-full rounded-full bg-linear-to-r from-blue-600 to-violet-600"
            style={{ width: `${pct}%` }}
          />
        )}
      </div>
      <p className="text-[11px] text-slate-500">{dim.reason}</p>
    </div>
  );
}

export function MatchesPage() {
  const [matches, setMatches] = useState<ReportMatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [tierFilter, setTierFilter] = useState<'all' | ConfidenceTier>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'rejected'>('active');
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getMyReportMatches();
    setMatches(res.data);
    setMigrationMissing(Boolean(res.migrationMissing));
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (tierFilter !== 'all' && m.confidence_tier !== tierFilter) return false;
      if (statusFilter === 'active') {
        return m.match_status !== 'rejected' && m.match_status !== 'dismissed';
      }
      if (statusFilter === 'rejected') {
        return m.match_status === 'rejected' || m.match_status === 'dismissed';
      }
      return true;
    });
  }, [matches, tierFilter, statusFilter]);

  const handleDecision = async (
    match: ReportMatchItem,
    decision: 'accepted' | 'rejected'
  ) => {
    setActingId(match.id);
    setFeedback(null);
    const res = await respondToMatch(match.id, decision);
    setActingId(null);

    if (res.error) {
      setError(res.error);
      return;
    }

    setFeedback(
      decision === 'accepted'
        ? `Recorded your interest on ${match.match_code}. Ownership remains unverified until both parties complete verification.`
        : `Marked ${match.match_code} as rejected.`
    );
    await loadMatches();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            AI Match Candidates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparent weighted comparisons between your reports and eligible
            counterpart listings. Candidate matches never auto-verify ownership.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadMatches()}
          disabled={loading}
        >
          Refresh Matches
        </Button>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
        <div>
          <p className="font-semibold text-[#0B1437]">
            Candidate Review vs. Verified Ownership
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Scores combine deterministic proximity/attribute calculations with Gemini
            structured reasoning. Missing attributes are treated as unknown and
            excluded from penalizing the score. Expressing interest moves a candidate
            to &ldquo;Pending Verification&rdquo;—never an automatic recovery.
          </p>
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
              {migrationMissing ? 'Database Migration Required' : 'Notice'}
            </p>
            <p className="mt-0.5 text-amber-900">{error}</p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p>{feedback}</p>
        </div>
      )}

      {/* Filters */}
      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <SelectInput
            aria-label="Filter by confidence tier"
            value={tierFilter}
            onChange={(e) =>
              setTierFilter(e.target.value as 'all' | ConfidenceTier)
            }
          >
            <option value="all">All Confidence Tiers</option>
            <option value="high_priority">High Priority (&ge; 78%)</option>
            <option value="review">Review Candidates (55%–77%)</option>
            <option value="low_confidence">Low Confidence (35%–54%)</option>
          </SelectInput>

          <SelectInput
            aria-label="Filter by match status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'active' | 'all' | 'rejected')
            }
          >
            <option value="active">Active Candidates</option>
            <option value="all">All Statuses</option>
            <option value="rejected">Rejected / Dismissed</option>
          </SelectInput>
        </div>
      </Card>

      {loading ? (
        <Card className="flex items-center justify-center gap-3 py-14 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span>Loading candidate matches from Supabase...</span>
        </Card>
      ) : filteredMatches.length === 0 ? (
        <Card className="py-14 text-center">
          <GitCompareArrows className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            No candidate matches yet
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Matches are generated automatically once your report completes Gemini AI
            analysis and an eligible opposite-type listing exists.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {filteredMatches.map((match) => {
            const tierInfo = TIER_BADGE_MAP[match.confidence_tier];
            const statusInfo = MATCH_STATUS_LABEL[match.match_status];
            const overallPct = Math.round(match.total_score * 100);
            const canRespond =
              match.my_decision === 'pending' &&
              match.match_status !== 'rejected' &&
              match.match_status !== 'confirmed_recovery';

            return (
              <Card key={match.id} className="space-y-5">
                {/* Match Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy" className="font-mono">
                        {match.match_code}
                      </Badge>
                      <Badge variant={tierInfo.variant} dot>
                        {tierInfo.label}
                      </Badge>
                      <Badge variant={statusInfo.variant}>
                        {statusInfo.label}
                      </Badge>
                    </div>
                    <h2 className="text-lg font-bold text-[#0B1437]">
                      Your {match.my_case_id} ({match.my_item_name}) ↔{' '}
                      {match.counterpart_case_id} ({match.counterpart_item_name})
                    </h2>
                  </div>

                  <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2 text-center">
                    <p className="text-[11px] font-semibold text-blue-700 uppercase">
                      Weighted Match Score
                    </p>
                    <p className="text-2xl font-extrabold text-[#0B1437]">
                      {overallPct}%
                    </p>
                  </div>
                </div>

                {/* Counterpart Overview + Breakdown */}
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-5">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      <img
                        src={
                          match.counterpart_main_image_url ||
                          '/samples/placeholder-item.svg'
                        }
                        alt={match.counterpart_item_name}
                        className="aspect-video w-full object-cover"
                      />
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <p className="font-semibold text-slate-900">
                        Counterpart Listing Summary ({match.counterpart_case_id})
                      </p>
                      <p>
                        {match.counterpart_category} • {match.counterpart_colour}
                        {match.counterpart_brand ? ` • ${match.counterpart_brand}` : ''}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-blue-600" />
                        <span>{match.counterpart_location_summary}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{formatDisplayDate(match.counterpart_event_date)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 lg:col-span-7">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Weighted Evidence Breakdown
                      </h3>
                      <span className="text-xs text-slate-500">
                        Evidence evaluated:{' '}
                        {Math.round(
                          (match.score_breakdown.available_evidence_ratio ?? 1) *
                            100
                        )}
                        %
                      </span>
                    </div>

                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <DimensionRow
                        label="Visual Attributes & AI Reasoning"
                        weightPercent={35}
                        dim={match.score_breakdown.image_similarity}
                      />
                      <DimensionRow
                        label="Item Characteristics"
                        weightPercent={25}
                        dim={match.score_breakdown.item_characteristics}
                      />
                      <DimensionRow
                        label="Description & Keyword Similarity"
                        weightPercent={20}
                        dim={match.score_breakdown.description_similarity}
                      />
                      <DimensionRow
                        label="Geographic Proximity"
                        weightPercent={10}
                        dim={match.score_breakdown.location_proximity}
                      />
                      <DimensionRow
                        label="Date & Time Compatibility"
                        weightPercent={10}
                        dim={match.score_breakdown.date_time_proximity}
                      />
                    </div>
                  </div>
                </div>

                {/* Gemini Reasoning Summary */}
                <div className="rounded-xl border border-violet-200/80 bg-violet-50/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-900">
                      <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                      Gemini Structured Comparison ({match.model_identifier})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {match.score_breakdown.comparison_method}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700">
                    {match.ai_reasoning.summary}
                  </p>

                  <div className="grid gap-3 md:grid-cols-3 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-900">
                        Matching Evidence
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {match.ai_reasoning.matching_evidence.length > 0 ? (
                          match.ai_reasoning.matching_evidence.map((e) => (
                            <li key={e}>{e}</li>
                          ))
                        ) : (
                          <li>Deterministic attribute overlap</li>
                        )}
                      </ul>
                    </div>

                    <div>
                      <p className="font-semibold text-rose-900">Discrepancies</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {match.ai_reasoning.discrepancies.length > 0 ? (
                          match.ai_reasoning.discrepancies.map((d) => (
                            <li key={d}>{d}</li>
                          ))
                        ) : (
                          <li>No direct contradictions noted</li>
                        )}
                      </ul>
                    </div>

                    <div>
                      <p className="flex items-center gap-1 font-semibold text-amber-900">
                        <HelpCircle className="h-3.5 w-3.5" />
                        Unknown / Unverified
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {match.ai_reasoning.missing_or_unknown.length > 0 ? (
                          match.ai_reasoning.missing_or_unknown.map((u) => (
                            <li key={u}>{u}</li>
                          ))
                        ) : (
                          <li>None reported</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Participant Decisions */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-600">
                    Your decision:{' '}
                    <span className="font-semibold capitalize text-slate-900">
                      {match.my_decision}
                    </span>
                    {' • '}Counterpart decision:{' '}
                    <span className="font-semibold capitalize text-slate-900">
                      {match.viewer_role === 'lost_owner'
                        ? match.found_owner_decision
                        : match.lost_owner_decision}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildGoogleCalendarReminderUrl({
                        title: `Match Verification Follow-Up: ${match.counterpart_item_name} (${match.match_code})`,
                        details: `Review match ${match.match_code} (${overallPct}% score) between ${match.my_case_id} and ${match.counterpart_case_id}.`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                    >
                      <Calendar className="h-4 w-4 text-violet-600" />
                      Google Calendar Reminder
                    </a>

                    {canRespond && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actingId === match.id}
                          leftIcon={<ThumbsDown className="h-4 w-4 text-rose-600" />}
                          onClick={() => void handleDecision(match, 'rejected')}
                        >
                          Not a Match
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={actingId === match.id}
                          leftIcon={<ThumbsUp className="h-4 w-4" />}
                          onClick={() => void handleDecision(match, 'accepted')}
                        >
                          Request Verification
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
