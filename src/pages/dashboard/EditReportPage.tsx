import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { FoundItemForm } from '../../components/forms/FoundItemForm';
import { LostItemForm } from '../../components/forms/LostItemForm';
import { buttonClassNames } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { getReportById } from '../../services/reportService';
import type { LiveReport, ReportType } from '../../types';

export function EditReportPage() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const reportType: ReportType | null =
    type === 'lost' || type === 'found' ? type : null;

  const [report, setReport] = useState<LiveReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportType || !id) {
      setError('Invalid report URL.');
      setLoading(false);
      return;
    }

    let mounted = true;
    const load = async () => {
      setLoading(true);
      const res = await getReportById(reportType, id);
      if (!mounted) return;
      if (res.error || !res.data) {
        setError(res.error || 'Report not found.');
      } else {
        setReport(res.data);
      }
      setLoading(false);
    };
    void load();

    return () => {
      mounted = false;
    };
  }, [reportType, id]);

  if (loading) {
    return (
      <Card className="flex items-center justify-center gap-3 py-16 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <span>Loading report for editing...</span>
      </Card>
    );
  }

  if (error || !report) {
    return (
      <Card className="py-12 text-center">
        <p className="text-base font-semibold text-slate-900">
          {error || 'Report not found'}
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

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/dashboard/reports/${report.report_type}/${report.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Report Detail</span>
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
          Edit {report.case_id}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update item details, approximate location coordinates, or photographs.
        </p>
      </div>

      {report.report_type === 'lost' ? (
        <LostItemForm existingReport={report} />
      ) : (
        <FoundItemForm existingReport={report} />
      )}
    </div>
  );
}
