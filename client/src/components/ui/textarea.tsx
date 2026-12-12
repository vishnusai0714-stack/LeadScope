import type { TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.js';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({
  className,
  label,
  error,
  id,
  ...props
}: TextareaProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={inputId}
          className="flex items-center gap-2 mb-2 font-mono text-[11px] font-semibold tracking-[1.1px] text-muted uppercase"
        >
          {label}
        </label>
      ) : null}
      <textarea
        id={inputId}
        className={cn(
          'block w-full rounded-[4px] border border-border-strong bg-background px-4 py-3 text-[14px] text-ink placeholder-muted/60 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent',
          error ? 'border-danger' : 'border-border-strong',
          className,
        )}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${inputId}-error` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 font-mono text-[11px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
