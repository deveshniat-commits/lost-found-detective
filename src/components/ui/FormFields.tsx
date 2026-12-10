import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/cn';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  id,
  label,
  required = false,
  error,
  hint,
  children,
  className,
}: FormFieldProps) {
  const describedById = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const enhancedChild = React.isValidElement<Record<string, unknown>>(children)
    ? React.cloneElement(children, {
        ...(describedById && !children.props['aria-describedby']
          ? { 'aria-describedby': describedById }
          : {}),
        ...(error && children.props['aria-invalid'] === undefined
          ? { 'aria-invalid': true }
          : {}),
      })
    : children;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
        {required && (
          <>
            <span className="ml-1 text-rose-700" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {enhancedChild}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const BASE_INPUT_CLASSES =
  'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-600';

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  ({ hasError = false, className, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={hasError ? true : undefined}
      className={cn(
        BASE_INPUT_CLASSES,
        hasError ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20' : 'border-slate-300',
        className
      )}
      {...props}
    />
  )
);
TextInput.displayName = 'TextInput';

export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ hasError = false, className, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={hasError ? true : undefined}
      className={cn(
        BASE_INPUT_CLASSES,
        'min-h-[108px] resize-y',
        hasError ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20' : 'border-slate-300',
        className
      )}
      {...props}
    />
  )
);
TextArea.displayName = 'TextArea';

export interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const SelectInput = React.forwardRef<HTMLSelectElement, SelectInputProps>(
  ({ hasError = false, className, children, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={hasError ? true : undefined}
      className={cn(
        BASE_INPUT_CLASSES,
        hasError ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20' : 'border-slate-300',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
SelectInput.displayName = 'SelectInput';

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  hasError?: boolean;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ hasError = false, className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          aria-invalid={hasError ? true : undefined}
          className={cn(
            BASE_INPUT_CLASSES,
            'pr-11',
            hasError
              ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20'
              : 'border-slate-300',
            className
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    );
  }
);
PasswordInput.displayName = 'PasswordInput';
