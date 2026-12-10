import type { LostReport } from '../../types';
import { LiveReportForm } from './LiveReportForm';

export function LostItemForm({ existingReport }: { existingReport?: LostReport }) {
  return <LiveReportForm reportType="lost" existingReport={existingReport} />;
}
