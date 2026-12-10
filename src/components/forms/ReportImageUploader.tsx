import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, UploadCloud } from 'lucide-react';
import { validateReportImageFile } from '../../services/storageService';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';

interface LocalImagePreview {
  file: File;
  previewUrl: string;
}

interface ReportImageUploaderProps {
  idPrefix: string;
  mainFile: File | null;
  existingMainImageUrl?: string | null;
  additionalFiles: File[];
  existingAdditionalImages?: Array<{ path: string; url: string }>;
  onMainFileChange: (file: File | null) => void;
  onAdditionalFilesChange: (files: File[]) => void;
  onRemoveExistingAdditional?: (path: string) => void;
  mainError?: string;
  uploadProgress?: number | null;
  uploadLabel?: string;
}

const MAX_ADDITIONAL_IMAGES = 4;

export function ReportImageUploader({
  idPrefix,
  mainFile,
  existingMainImageUrl,
  additionalFiles,
  existingAdditionalImages = [],
  onMainFileChange,
  onAdditionalFilesChange,
  onRemoveExistingAdditional,
  mainError,
  uploadProgress,
  uploadLabel,
}: ReportImageUploaderProps) {
  const mainInputRef = useRef<HTMLInputElement>(null);
  const additionalInputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const mainPreviewUrl = useMemo(() => {
    if (!mainFile || typeof URL.createObjectURL !== 'function') return null;
    return URL.createObjectURL(mainFile);
  }, [mainFile]);

  const additionalPreviews = useMemo<LocalImagePreview[]>(() => {
    if (typeof URL.createObjectURL !== 'function') return [];
    return additionalFiles.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
  }, [additionalFiles]);

  useEffect(() => {
    return () => {
      if (mainPreviewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(mainPreviewUrl);
      }
    };
  }, [mainPreviewUrl]);

  useEffect(() => {
    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        additionalPreviews.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      }
    };
  }, [additionalPreviews]);

  const handleMainSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateReportImageFile(file);
    if (!validation.valid) {
      setLocalError(validation.error || 'Invalid image file.');
      return;
    }

    setLocalError(null);
    onMainFileChange(file);
  };

  const handleAdditionalSelected = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (selected.length === 0) return;

    const totalCurrent =
      existingAdditionalImages.length + additionalFiles.length;
    const remainingSlots = MAX_ADDITIONAL_IMAGES - totalCurrent;

    if (remainingSlots <= 0) {
      setLocalError(
        `You can attach up to ${MAX_ADDITIONAL_IMAGES} additional photographs.`
      );
      return;
    }

    const nextValid: File[] = [];
    for (const file of selected.slice(0, remainingSlots)) {
      const validation = validateReportImageFile(file);
      if (!validation.valid) {
        setLocalError(validation.error || 'Invalid image file.');
        return;
      }
      nextValid.push(file);
    }

    setLocalError(null);
    onAdditionalFilesChange([...additionalFiles, ...nextValid]);
  };

  const displayMainPreview = mainPreviewUrl || existingMainImageUrl || null;
  const totalAdditionalCount =
    existingAdditionalImages.length + additionalFiles.length;

  return (
    <div className="space-y-5">
      {/* Main Photograph */}
      <div className="space-y-2">
        <label
          htmlFor={`${idPrefix}-main-photo`}
          className="text-sm font-medium text-slate-800"
        >
          Main Photograph <span className="text-rose-600">*</span>
        </label>

        <input
          ref={mainInputRef}
          id={`${idPrefix}-main-photo`}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleMainSelected}
          className="sr-only"
        />

        {displayMainPreview || mainFile ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {displayMainPreview && (
              <div className="aspect-video w-full overflow-hidden bg-slate-100">
                <img
                  src={displayMainPreview}
                  alt={mainFile?.name || 'Main item photograph'}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">
                  {mainFile ? mainFile.name : 'Saved main photograph'}
                </p>
                <p className="text-xs text-slate-500">
                  {mainFile
                    ? `${(mainFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for encrypted Supabase Storage upload`
                    : 'Stored privately in Supabase Storage'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<ImagePlus className="h-4 w-4" />}
                  onClick={() => mainInputRef.current?.click()}
                >
                  Replace
                </Button>
                {mainFile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<Trash2 className="h-4 w-4 text-rose-600" />}
                    onClick={() => onMainFileChange(null)}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => mainInputRef.current?.click()}
            className={cn(
              'flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-slate-50/80 px-6 py-8 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer',
              mainError || localError ? 'border-rose-300' : 'border-slate-300'
            )}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-800">
                Upload main item photograph
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                JPEG, PNG, or WEBP up to 10 MB. Stored privately under your account.
              </p>
            </div>
          </button>
        )}
      </div>

      {/* Optional Additional Photographs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`${idPrefix}-additional-photos`}
            className="text-sm font-medium text-slate-800"
          >
            Optional Additional Photographs ({totalAdditionalCount}/
            {MAX_ADDITIONAL_IMAGES})
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={totalAdditionalCount >= MAX_ADDITIONAL_IMAGES}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => additionalInputRef.current?.click()}
          >
            Add Photos
          </Button>
        </div>

        <input
          ref={additionalInputRef}
          id={`${idPrefix}-additional-photos`}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={handleAdditionalSelected}
          className="sr-only"
        />

        {(existingAdditionalImages.length > 0 || additionalFiles.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {existingAdditionalImages.map((img) => (
              <div
                key={img.path}
                className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
              >
                <img
                  src={img.url}
                  alt="Saved additional photograph"
                  className="aspect-square w-full object-cover"
                />
                {onRemoveExistingAdditional && (
                  <button
                    type="button"
                    aria-label="Remove saved additional photograph"
                    onClick={() => onRemoveExistingAdditional(img.path)}
                    className="absolute top-2 right-2 rounded-lg bg-slate-950/70 p-1.5 text-white hover:bg-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            {additionalFiles.map((file, idx) => {
              const preview = additionalPreviews[idx]?.previewUrl;
              return (
                <div
                  key={`${file.name}-${idx}`}
                  className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                >
                  {preview ? (
                    <img
                      src={preview}
                      alt={file.name}
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-square items-center justify-center p-2 text-xs text-slate-600">
                      {file.name}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() =>
                      onAdditionalFilesChange(
                        additionalFiles.filter((_, itemIdx) => itemIdx !== idx)
                      )
                    }
                    className="absolute top-2 right-2 rounded-lg bg-slate-950/70 p-1.5 text-white hover:bg-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload Progress Bar */}
      {typeof uploadProgress === 'number' && (
        <div
          className="space-y-1.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5"
          role="progressbar"
          aria-valuenow={uploadProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="flex items-center justify-between text-xs font-medium text-blue-900">
            <span>{uploadLabel || 'Uploading images...'}</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200">
            <div
              className="h-full rounded-full bg-linear-to-r from-blue-600 to-violet-600 transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {(localError || mainError) && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {localError || mainError}
        </p>
      )}
    </div>
  );
}
