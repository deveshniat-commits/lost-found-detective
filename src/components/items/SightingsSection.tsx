import { useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FormField, TextArea, TextInput } from '../ui/FormFields';
import { submitReportSighting } from '../../services/discoveryService';
import type { ReportSighting, ReportType } from '../../types';
import { formatDisplayDate } from '../../utils/formatters';

interface SightingErrors {
  location?: string;
  date?: string;
  time?: string;
  details?: string;
}

interface SightingsSectionProps {
  reportType: ReportType;
  reportId: string;
  caseId: string;
  approxLatitude: number | null;
  approxLongitude: number | null;
  isAuthenticated: boolean;
  sightingOpen: boolean;
  onCloseForm: () => void;
  sightings: ReportSighting[];
  onSightingCreated: (created: ReportSighting) => void;
}

export function SightingsSection({
  reportType,
  reportId,
  caseId,
  approxLatitude,
  approxLongitude,
  isAuthenticated,
  sightingOpen,
  onCloseForm,
  sightings,
  onSightingCreated,
}: SightingsSectionProps) {
  const [sightingLocation, setSightingLocation] = useState('');
  const [sightingDate, setSightingDate] = useState('');
  const [sightingTime, setSightingTime] = useState('');
  const [sightingDetails, setSightingDetails] = useState('');
  const [sightingErrors, setSightingErrors] = useState<SightingErrors>({});
  const [submittingSighting, setSubmittingSighting] = useState(false);
  const [sightingMessage, setSightingMessage] = useState<string | null>(null);
  const [sightingError, setSightingError] = useState<string | null>(null);

  const handleSightingSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSightingMessage(null);
    setSightingError(null);

    const nextErrors: SightingErrors = {};
    if (sightingLocation.trim().length < 3) {
      nextErrors.location = 'Please describe the approximate sighting location.';
    }
    if (!sightingDate) {
      nextErrors.date = 'Sighting date is required.';
    }
    if (!sightingTime.trim()) {
      nextErrors.time = 'Approximate time is required.';
    }
    if (sightingDetails.trim().length < 10) {
      nextErrors.details = 'Please provide at least 10 characters of helpful context.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setSightingErrors(nextErrors);
      return;
    }

    setSightingErrors({});
    setSubmittingSighting(true);
    const res = await submitReportSighting({
      report_type: reportType,
      report_id: reportId,
      sighting_location: sightingLocation,
      approx_latitude: approxLatitude,
      approx_longitude: approxLongitude,
      sighting_date: sightingDate,
      approximate_time: sightingTime,
      details: sightingDetails,
    });
    setSubmittingSighting(false);

    if (res.error || !res.data) {
      setSightingError(res.error || 'Could not submit sighting.');
      return;
    }

    onSightingCreated(res.data);
    setSightingMessage(
      'Your sighting has been recorded securely and made visible only to you and the report owner.'
    );
    setSightingLocation('');
    setSightingDate('');
    setSightingTime('');
    setSightingDetails('');
    onCloseForm();
  };

  return (
    <>
      {sightingMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p>{sightingMessage}</p>
        </div>
      )}

      {sightingOpen && isAuthenticated && (
        <Card className="border-blue-200">
          <h2 className="text-lg font-semibold text-[#0B1437]">
            Report a Possible Sighting for {caseId}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Your sighting is stored securely in Supabase and visible only to you and
            the report owner. Do not enter private contact details or residential
            addresses.
          </p>

          {sightingError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              {sightingError}
            </div>
          )}

          <form onSubmit={handleSightingSubmit} noValidate className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                id="sighting-location"
                label="Approximate Sighting Location"
                required
                error={sightingErrors.location}
              >
                <TextInput
                  id="sighting-location"
                  placeholder="e.g., Central Station East Gate"
                  value={sightingLocation}
                  hasError={Boolean(sightingErrors.location)}
                  onChange={(e) => {
                    setSightingLocation(e.target.value);
                    if (sightingErrors.location) {
                      setSightingErrors((prev) => ({ ...prev, location: undefined }));
                    }
                  }}
                />
              </FormField>

              <FormField
                id="sighting-date"
                label="Sighting Date"
                required
                error={sightingErrors.date}
              >
                <TextInput
                  id="sighting-date"
                  type="date"
                  value={sightingDate}
                  hasError={Boolean(sightingErrors.date)}
                  onChange={(e) => {
                    setSightingDate(e.target.value);
                    if (sightingErrors.date) {
                      setSightingErrors((prev) => ({ ...prev, date: undefined }));
                    }
                  }}
                />
              </FormField>

              <FormField
                id="sighting-time"
                label="Approximate Time"
                required
                error={sightingErrors.time}
              >
                <TextInput
                  id="sighting-time"
                  type="time"
                  value={sightingTime}
                  hasError={Boolean(sightingErrors.time)}
                  onChange={(e) => {
                    setSightingTime(e.target.value);
                    if (sightingErrors.time) {
                      setSightingErrors((prev) => ({ ...prev, time: undefined }));
                    }
                  }}
                />
              </FormField>
            </div>

            <FormField
              id="sighting-details"
              label="Sighting Details"
              required
              error={sightingErrors.details}
            >
              <TextArea
                id="sighting-details"
                placeholder="Describe where you saw the item or where it was turned in (no phone/email needed)..."
                value={sightingDetails}
                hasError={Boolean(sightingErrors.details)}
                onChange={(e) => {
                  setSightingDetails(e.target.value);
                  if (sightingErrors.details) {
                    setSightingErrors((prev) => ({ ...prev, details: undefined }));
                  }
                }}
              />
            </FormField>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseForm}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submittingSighting}
                leftIcon={<Send className="h-4 w-4" />}
              >
                {submittingSighting ? 'Submitting...' : 'Submit Sighting'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {isAuthenticated && sightings.length > 0 && (
        <Card>
          <h2 className="text-base font-semibold text-slate-900">
            Recorded Sightings ({sightings.length})
          </h2>
          <div className="mt-3 divide-y divide-slate-100">
            {sightings.map((s) => (
              <div key={s.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">
                    {s.sighting_location}
                  </span>
                  <span>
                    {formatDisplayDate(s.sighting_date)} ({s.approximate_time})
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{s.details}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
