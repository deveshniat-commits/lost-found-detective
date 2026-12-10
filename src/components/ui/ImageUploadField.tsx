import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from './Button';

interface ImageUploadFieldProps {
  id: string;
  label: string;
  imageUrl: string;
  imageName: string;
  onChange: (imageUrl: string, imageName: string) => void;
  error?: string;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export function ImageUploadField({
  id,
  label,
  imageUrl,
  imageName,
  onChange,
  error,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string>('');

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setLocalError('Image must be 5 MB or smaller for local preview.');
      return;
    }

    setLocalError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClear = () => {
    setLocalError('');
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onChange('', '');
  };

  const displayError = localError || error;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="sr-only"
      />

      {imageUrl ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
            <img
              src={imageUrl}
              alt={imageName || 'Selected item preview'}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">
                {imageName || 'Local image preview'}
              </p>
              <p className="text-xs text-slate-500">
                Preview stays in your browser (not uploaded to a server in Phase 1).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ImagePlus className="h-4 w-4" />}
                onClick={() => inputRef.current?.click()}
              >
                Replace
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4 text-rose-600" />}
                onClick={handleClear}
              >
                Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-slate-50/70 px-6 py-8 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer',
            displayError ? 'border-rose-300' : 'border-slate-300'
          )}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              Click to select an item photo for local preview
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              PNG, JPG, or WebP up to 5 MB. Stored locally in this browser session only.
            </p>
          </div>
        </button>
      )}

      {displayError && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {displayError}
        </p>
      )}
    </div>
  );
}
