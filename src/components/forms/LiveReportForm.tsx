import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ITEM_CATEGORIES } from '../../data/mockData';
import { generateSmartReportDraft } from '../../services/googleAiFeaturesService';
import {
  createFoundReport,
  createLostReport,
  updateOwnReport,
} from '../../services/reportService';
import type { ItemCategory, LiveReport, ReportType } from '../../types';
import { LocationPicker } from '../maps/LocationPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FormField, SelectInput, TextArea, TextInput } from '../ui/FormFields';
import { ReportImageUploader } from './ReportImageUploader';

interface LiveReportFormProps {
  reportType: ReportType;
  existingReport?: LiveReport;
}

interface FormState {
  itemName: string;
  category: ItemCategory | '';
  description: string;
  brand: string;
  colour: string;
  traitsOrCharacteristics: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  locationConfirmed: boolean;
  eventDate: string;
  approximateTime: string;
  notesOrObservations: string;
  mainFile: File | null;
  additionalFiles: File[];
}

interface FormErrors {
  itemName?: string;
  category?: string;
  description?: string;
  colour?: string;
  traitsOrCharacteristics?: string;
  mainPhoto?: string;
  location?: string;
  eventDate?: string;
  approximateTime?: string;
}

function buildInitialState(
  reportType: ReportType,
  existing?: LiveReport
): FormState {
  if (!existing) {
    return {
      itemName: '',
      category: '',
      description: '',
      brand: '',
      colour: '',
      traitsOrCharacteristics: '',
      locationLabel: '',
      latitude: null,
      longitude: null,
      locationConfirmed: false,
      eventDate: '',
      approximateTime: '',
      notesOrObservations: '',
      mainFile: null,
      additionalFiles: [],
    };
  }

  return {
    itemName: existing.item_name,
    category: existing.category,
    description: existing.description,
    brand: existing.brand || '',
    colour: existing.colour,
    traitsOrCharacteristics:
      existing.report_type === 'lost'
        ? existing.distinguishing_features
        : existing.visible_characteristics,
    locationLabel:
      existing.report_type === 'lost'
        ? existing.last_seen_location
        : existing.found_location,
    latitude: existing.latitude,
    longitude: existing.longitude,
    locationConfirmed: true,
    eventDate:
      existing.report_type === 'lost'
        ? existing.date_lost
        : existing.date_found,
    approximateTime: existing.approximate_time,
    notesOrObservations:
      reportType === 'lost' && existing.report_type === 'lost'
        ? existing.additional_notes || ''
        : existing.report_type === 'found'
        ? existing.additional_observations || ''
        : '',
    mainFile: null,
    additionalFiles: [],
  };
}

export function LiveReportForm({
  reportType,
  existingReport,
}: LiveReportFormProps) {
  const isLost = reportType === 'lost';
  const isEditMode = Boolean(existingReport);
  const navigate = useNavigate();

  const [values, setValues] = useState<FormState>(() =>
    buildInitialState(reportType, existingReport)
  );
  const [keptAdditionalPaths, setKeptAdditionalPaths] = useState<string[]>(
    () => existingReport?.additional_image_paths || []
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState<string>('');
  const [createdReport, setCreatedReport] = useState<LiveReport | null>(null);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [smartFilling, setSmartFilling] = useState(false);
  const [smartFillStatus, setSmartFillStatus] = useState<string | null>(null);

  const handleSmartFill = async () => {
    if (!values.mainFile || smartFilling) return;
    setSmartFilling(true);
    setSmartFillStatus(null);
    const result = await generateSmartReportDraft({
      file: values.mainFile,
      reportType,
    });
    setSmartFilling(false);

    if (!result.draft) {
      setSmartFillStatus(
        result.error || 'Google Gemini Smart Fill is unavailable right now.'
      );
      return;
    }

    const draft = result.draft;
    setValues((prev) => ({
      ...prev,
      itemName: prev.itemName.trim() ? prev.itemName : draft.item_name,
      category: prev.category ? prev.category : draft.category,
      brand: prev.brand.trim() ? prev.brand : draft.brand,
      colour: prev.colour.trim() ? prev.colour : draft.colour,
      description: prev.description.trim() ? prev.description : draft.description,
      traitsOrCharacteristics: prev.traitsOrCharacteristics.trim()
        ? prev.traitsOrCharacteristics
        : draft.traits_or_characteristics,
    }));
    setErrors((prev) => ({
      ...prev,
      itemName: undefined,
      category: undefined,
      colour: undefined,
      description: undefined,
      traitsOrCharacteristics: undefined,
    }));
    setSmartFillStatus(
      `Google Gemini (${result.model || 'gemini-2.5-flash'}) filled empty fields from your photo (${Math.round(
        draft.confidence * 100
      )}% confidence). Review before submitting.`
    );
  };

  const existingAdditionalImages = (existingReport?.additional_image_paths || [])
    .map((path, index) => ({
      path,
      url: existingReport?.additional_image_urls?.[index] || '',
    }))
    .filter((item) => keptAdditionalPaths.includes(item.path) && Boolean(item.url));

  const validate = (): FormErrors => {
    const next: FormErrors = {};

    if (!values.itemName.trim() || values.itemName.trim().length < 3) {
      next.itemName = 'Item name is required (at least 3 characters).';
    }
    if (!values.category) {
      next.category = 'Please select a category.';
    }
    if (!values.description.trim() || values.description.trim().length < 15) {
      next.description =
        'Detailed description is required (at least 15 characters).';
    }
    if (!isEditMode && !values.mainFile) {
      next.mainPhoto = 'Please upload a main photograph (JPEG, PNG, or WEBP).';
    }
    if (!values.colour.trim() || values.colour.trim().length < 2) {
      next.colour = 'Colour is required.';
    }
    if (
      !values.traitsOrCharacteristics.trim() ||
      values.traitsOrCharacteristics.trim().length < 3
    ) {
      next.traitsOrCharacteristics = isLost
        ? 'Distinguishing features are required.'
        : 'Visible characteristics are required.';
    }
    if (
      !values.locationLabel.trim() ||
      values.locationLabel.trim().length < 3 ||
      values.latitude === null ||
      values.longitude === null
    ) {
      next.location = `Please enter ${
        isLost ? 'last seen location' : 'found location'
      } and select coordinates on the map.`;
    } else if (
      !Number.isFinite(values.latitude) ||
      values.latitude < -90 ||
      values.latitude > 90
    ) {
      next.location = 'Latitude must be between -90 and 90.';
    } else if (
      !Number.isFinite(values.longitude) ||
      values.longitude < -180 ||
      values.longitude > 180
    ) {
      next.location = 'Longitude must be between -180 and 180.';
    } else if (!values.locationConfirmed) {
      next.location = 'Please click "Confirm Location" before submitting.';
    }

    if (!values.eventDate) {
      next.eventDate = isLost
        ? 'Date lost is required.'
        : 'Date found is required.';
    } else {
      const selected = new Date(`${values.eventDate}T00:00:00`);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (selected > today) {
        next.eventDate = `${isLost ? 'Date lost' : 'Date found'} cannot be in the future.`;
      }
    }

    if (!values.approximateTime.trim()) {
      next.approximateTime = 'Approximate time is required.';
    }

    return next;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    setUploadProgress(0);

    const onProgress = (percent: number, label: string) => {
      setUploadProgress(percent);
      setUploadLabel(label);
    };

    if (isEditMode && existingReport) {
      const result = await updateOwnReport(
        reportType,
        existingReport.id,
        {
          item_name: values.itemName,
          category: values.category as ItemCategory,
          description: values.description,
          brand: values.brand || undefined,
          colour: values.colour,
          location_label: values.locationLabel,
          latitude: values.latitude as number,
          longitude: values.longitude as number,
          event_date: values.eventDate,
          approximate_time: values.approximateTime,
          traits_or_characteristics: values.traitsOrCharacteristics,
          notes_or_observations: values.notesOrObservations || undefined,
          new_main_image_file: values.mainFile,
          kept_additional_image_paths: keptAdditionalPaths,
          new_additional_image_files: values.additionalFiles,
        },
        onProgress
      );

      setSubmitting(false);
      setUploadProgress(null);

      if (result.error || !result.data) {
        setSubmitError(result.error || 'Failed to update report.');
        return;
      }

      navigate(`/dashboard/reports/${reportType}/${existingReport.id}`, {
        replace: true,
      });
      return;
    }

    const result = isLost
      ? await createLostReport(
          {
            item_name: values.itemName,
            category: values.category as ItemCategory,
            description: values.description,
            main_image_file: values.mainFile as File,
            additional_image_files: values.additionalFiles,
            brand: values.brand || undefined,
            colour: values.colour,
            distinguishing_features: values.traitsOrCharacteristics,
            last_seen_location: values.locationLabel,
            latitude: values.latitude as number,
            longitude: values.longitude as number,
            date_lost: values.eventDate,
            approximate_time: values.approximateTime,
            additional_notes: values.notesOrObservations || undefined,
          },
          onProgress
        )
      : await createFoundReport(
          {
            item_name: values.itemName,
            category: values.category as ItemCategory,
            description: values.description,
            main_image_file: values.mainFile as File,
            additional_image_files: values.additionalFiles,
            brand: values.brand || undefined,
            colour: values.colour,
            visible_characteristics: values.traitsOrCharacteristics,
            found_location: values.locationLabel,
            latitude: values.latitude as number,
            longitude: values.longitude as number,
            date_found: values.eventDate,
            approximate_time: values.approximateTime,
            additional_observations: values.notesOrObservations || undefined,
          },
          onProgress
        );

    setSubmitting(false);
    setUploadProgress(null);

    if (result.error || !result.data) {
      setSubmitError(result.error || 'Failed to submit report.');
      return;
    }

    setCreatedReport(result.data);
    if (result.aiAnalysis?.analysis_status === 'completed') {
      setAiStatusNote(
        `Gemini AI analysis completed (${result.aiAnalysis.model_identifier}).`
      );
    } else if (result.aiAnalysisError) {
      setAiStatusNote(
        `Report saved safely. AI analysis status: ${result.aiAnalysisError}`
      );
    } else {
      setAiStatusNote(null);
    }
    setValues(buildInitialState(reportType));
  };

  const handleReset = () => {
    setValues(buildInitialState(reportType, existingReport));
    setKeptAdditionalPaths(existingReport?.additional_image_paths || []);
    setErrors({});
    setSubmitError(null);
    setCreatedReport(null);
  };

  const idPrefix = `${reportType}-report`;

  return (
    <div className="space-y-6">
      {!isLost && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Finder Privacy &amp; Ownership Protection</p>
            <p className="mt-0.5 text-amber-900">
              Do not publish private ownership clues (such as ID card numbers,
              passcodes, serial numbers, or exact personal contents). Keep hidden
              clues offline so rightful owners can verify ownership during recovery.
            </p>
          </div>
        </div>
      )}

      {createdReport && (
        <Card className="border-emerald-200 bg-emerald-50/80">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h2 className="text-sm font-semibold text-emerald-950">
                  {isLost ? 'Lost' : 'Found'} Report Submitted — Case ID{' '}
                  <span className="font-mono">{createdReport.case_id}</span>
                </h2>
                <p className="mt-0.5 text-sm text-emerald-800">
                  Saved to Supabase with encrypted private image storage.
                </p>
                {aiStatusNote && (
                  <p className="mt-1 text-xs font-medium text-emerald-900">
                    {aiStatusNote}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  navigate(`/dashboard/reports/${reportType}/${createdReport.id}`)
                }
              >
                View Report Detail
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/dashboard/my-reports')}
              >
                Go to My Reports
              </Button>
            </div>
          </div>
        </Card>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {submitError}
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              id={`${idPrefix}-item-name`}
              label="Item Name"
              required
              error={errors.itemName}
            >
              <TextInput
                id={`${idPrefix}-item-name`}
                placeholder={
                  isLost
                    ? 'e.g., AirPods Pro (2nd Gen) with clear case'
                    : 'e.g., Brown Leather Bifold Wallet'
                }
                value={values.itemName}
                hasError={Boolean(errors.itemName)}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, itemName: e.target.value }));
                  if (errors.itemName) setErrors((prev) => ({ ...prev, itemName: undefined }));
                }}
              />
            </FormField>

            <FormField
              id={`${idPrefix}-category`}
              label="Category"
              required
              error={errors.category}
            >
              <SelectInput
                id={`${idPrefix}-category`}
                value={values.category}
                hasError={Boolean(errors.category)}
                onChange={(e) => {
                  setValues((prev) => ({
                    ...prev,
                    category: e.target.value as ItemCategory | '',
                  }));
                  if (errors.category) setErrors((prev) => ({ ...prev, category: undefined }));
                }}
              >
                <option value="">Select a category...</option>
                {ITEM_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              id={`${idPrefix}-brand`}
              label="Brand (Optional)"
            >
              <TextInput
                id={`${idPrefix}-brand`}
                placeholder="e.g., Apple, Herschel, Fossil"
                value={values.brand}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, brand: e.target.value }))
                }
              />
            </FormField>

            <FormField
              id={`${idPrefix}-colour`}
              label="Colour"
              required
              error={errors.colour}
            >
              <TextInput
                id={`${idPrefix}-colour`}
                placeholder="e.g., Matte Black, Navy Blue, Cognac Brown"
                value={values.colour}
                hasError={Boolean(errors.colour)}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, colour: e.target.value }));
                  if (errors.colour) setErrors((prev) => ({ ...prev, colour: undefined }));
                }}
              />
            </FormField>
          </div>

          <FormField
            id={`${idPrefix}-description`}
            label="Detailed Description"
            required
            error={errors.description}
            hint={
              isLost
                ? 'Describe size, material, condition, and context around where it went missing.'
                : 'Describe general exterior appearance without exposing private ownership details.'
            }
          >
            <TextArea
              id={`${idPrefix}-description`}
              placeholder="Provide a detailed description of the item..."
              value={values.description}
              hasError={Boolean(errors.description)}
              onChange={(e) => {
                setValues((prev) => ({ ...prev, description: e.target.value }));
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
            />
          </FormField>

          <FormField
            id={`${idPrefix}-traits`}
            label={isLost ? 'Distinguishing Features' : 'Visible Characteristics'}
            required
            error={errors.traitsOrCharacteristics}
            hint={
              isLost
                ? 'Unique marks, stickers, engravings, or accessories attached.'
                : 'General exterior traits visible at a glance (avoid publishing private clues).'
            }
          >
            <TextArea
              id={`${idPrefix}-traits`}
              placeholder={
                isLost
                  ? 'e.g., Geometric sticker near bottom corner, navy carabiner attached'
                  : 'e.g., Gold zipper pull, minor scuff along upper corner'
              }
              value={values.traitsOrCharacteristics}
              hasError={Boolean(errors.traitsOrCharacteristics)}
              onChange={(e) => {
                setValues((prev) => ({
                  ...prev,
                  traitsOrCharacteristics: e.target.value,
                }));
                if (errors.traitsOrCharacteristics) {
                  setErrors((prev) => ({
                    ...prev,
                    traitsOrCharacteristics: undefined,
                  }));
                }
              }}
            />
          </FormField>

          <ReportImageUploader
            idPrefix={idPrefix}
            mainFile={values.mainFile}
            existingMainImageUrl={existingReport?.main_image_url}
            additionalFiles={values.additionalFiles}
            existingAdditionalImages={existingAdditionalImages}
            onMainFileChange={(file) => {
              setValues((prev) => ({ ...prev, mainFile: file }));
              if (errors.mainPhoto) {
                setErrors((prev) => ({ ...prev, mainPhoto: undefined }));
              }
            }}
            onAdditionalFilesChange={(files) =>
              setValues((prev) => ({ ...prev, additionalFiles: files }))
            }
            onRemoveExistingAdditional={(path) =>
              setKeptAdditionalPaths((prev) => prev.filter((p) => p !== path))
            }
            mainError={errors.mainPhoto}
            uploadProgress={uploadProgress}
            uploadLabel={uploadLabel}
          />

          <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50/80 via-white to-blue-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-violet-600" />
                Google Gemini Vision Smart Fill
              </p>
              <p className="text-xs text-slate-600">
                {values.mainFile
                  ? 'Let Google Gemini inspect your uploaded photo and pre-fill empty item details.'
                  : 'Upload a main photograph above to auto-fill item details with Google Gemini.'}
              </p>
              {smartFillStatus && (
                <p className="text-xs font-medium text-violet-800">{smartFillStatus}</p>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!values.mainFile || smartFilling}
              onClick={handleSmartFill}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4 text-violet-600" />
              {smartFilling ? 'Analyzing Photo...' : 'Auto-Fill with Gemini'}
            </Button>
          </div>

          <LocationPicker
            idPrefix={idPrefix}
            locationLabel={values.locationLabel}
            locationFieldTitle={isLost ? 'Last Seen Location' : 'Found Location'}
            latitude={values.latitude}
            longitude={values.longitude}
            confirmed={values.locationConfirmed}
            error={errors.location}
            onChange={(loc) => {
              setValues((prev) => ({
                ...prev,
                locationLabel: loc.locationLabel,
                latitude: loc.latitude,
                longitude: loc.longitude,
                locationConfirmed: loc.confirmed,
              }));
              if (errors.location) {
                setErrors((prev) => ({ ...prev, location: undefined }));
              }
            }}
          />

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              id={`${idPrefix}-date`}
              label={isLost ? 'Date Lost' : 'Date Found'}
              required
              error={errors.eventDate}
            >
              <TextInput
                id={`${idPrefix}-date`}
                type="date"
                value={values.eventDate}
                hasError={Boolean(errors.eventDate)}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, eventDate: e.target.value }));
                  if (errors.eventDate) {
                    setErrors((prev) => ({ ...prev, eventDate: undefined }));
                  }
                }}
              />
            </FormField>

            <FormField
              id={`${idPrefix}-time`}
              label="Approximate Time"
              required
              error={errors.approximateTime}
            >
              <TextInput
                id={`${idPrefix}-time`}
                type="time"
                value={values.approximateTime}
                hasError={Boolean(errors.approximateTime)}
                onChange={(e) => {
                  setValues((prev) => ({
                    ...prev,
                    approximateTime: e.target.value,
                  }));
                  if (errors.approximateTime) {
                    setErrors((prev) => ({
                      ...prev,
                      approximateTime: undefined,
                    }));
                  }
                }}
              />
            </FormField>
          </div>

          <FormField
            id={`${idPrefix}-notes`}
            label={isLost ? 'Additional Notes' : 'Additional Observations'}
            hint={
              isLost
                ? 'Optional context such as shuttle route or surrounding buildings.'
                : 'Optional safekeeping notes (e.g., handed to campus security front desk).'
            }
          >
            <TextArea
              id={`${idPrefix}-notes`}
              placeholder={
                isLost
                  ? 'Optional additional context...'
                  : 'Optional safekeeping or general observations (no private clues)...'
              }
              value={values.notesOrObservations}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  notesOrObservations: e.target.value,
                }))
              }
            />
          </FormField>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={handleReset}
            >
              Reset Form
            </Button>
            <Button
              type="submit"
              variant={isLost ? 'primary' : 'violet'}
              disabled={submitting}
              leftIcon={<Send className="h-4 w-4" />}
            >
              {submitting
                ? isEditMode
                  ? 'Saving Changes...'
                  : 'Submitting Report...'
                : isEditMode
                ? 'Save Report Changes'
                : isLost
                ? 'Submit Lost Report'
                : 'Submit Found Report'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
