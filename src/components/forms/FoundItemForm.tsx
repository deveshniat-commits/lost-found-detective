import type { FoundReport } from '../../types';
import { LiveReportForm } from './LiveReportForm';

export function FoundItemForm({ existingReport }: { existingReport?: FoundReport }) {
  return <LiveReportForm reportType="found" existingReport={existingReport} />;
}
