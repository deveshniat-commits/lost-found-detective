import { useEffect, useState } from 'react';
import { Bell, GitCompareArrows, Loader2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { getUserAIAnalyses } from '../../services/aiAnalysisService';
import { getMyReportMatches } from '../../services/matchingService';
import { formatDisplayDate } from '../../utils/formatters';

interface LiveNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  kind: 'ai' | 'match';
  href: string;
}

export function NotificationsPage() {
  const [items, setItems] = useState<LiveNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      const [aiRes, matchRes] = await Promise.all([
        getUserAIAnalyses(),
        getMyReportMatches(),
      ]);
      if (!mounted) return;

      const next: LiveNotification[] = [];

      for (const match of matchRes.data) {
        next.push({
          id: `match-${match.id}`,
          title: `Match Candidate ${match.match_code} (${Math.round(
            match.total_score * 100
          )}%)`,
          message: `Your ${match.my_case_id} (${match.my_item_name}) matched with ${match.counterpart_case_id} (${match.counterpart_item_name}).`,
          timestamp: match.updated_at,
          kind: 'match',
          href: '/dashboard/matches',
        });
      }

      for (const analysis of aiRes.map.values()) {
        next.push({
          id: `ai-${analysis.id}`,
          title:
            analysis.analysis_status === 'completed'
              ? 'AI Analysis Completed'
              : analysis.analysis_status === 'failed'
              ? 'AI Analysis Needs Retry'
              : 'AI Analysis In Progress',
          message:
            analysis.analysis_status === 'completed' && analysis.structured_analysis
              ? `Detected ${analysis.structured_analysis.item_type} (${analysis.structured_analysis.colours.primary}) using ${analysis.model_identifier}.`
              : analysis.last_error ||
                `Status: ${analysis.analysis_status} (${analysis.model_identifier}).`,
          timestamp: analysis.updated_at,
          kind: 'ai',
          href: `/dashboard/reports/${analysis.report_type}/${analysis.report_id}`,
        });
      }

      next.sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      setItems(next);
      setLoading(false);
    };
    void load();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
          Notifications
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Live updates from your AI item analyses and candidate match workflows.
        </p>
      </div>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 py-12 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span>Loading notifications...</span>
        </Card>
      ) : items.length === 0 ? (
        <Card className="py-14 text-center">
          <Bell className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            No notifications yet
          </p>
          <p className="mt-1 text-sm text-slate-600">
            AI analysis updates and candidate matches for your reports will appear
            here automatically.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} padding="sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.kind === 'match'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-violet-50 text-violet-600'
                    }`}
                  >
                    {item.kind === 'match' ? (
                      <GitCompareArrows className="h-4.5 w-4.5" />
                    ) : (
                      <Sparkles className="h-4.5 w-4.5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </h2>
                      <Badge variant={item.kind === 'match' ? 'emerald' : 'violet'}>
                        {item.kind === 'match' ? 'AI Match' : 'AI Analysis'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDisplayDate(item.timestamp)}
                    </p>
                  </div>
                </div>

                <Link
                  to={item.href}
                  className={buttonClassNames({ variant: 'outline', size: 'sm' })}
                >
                  View
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
