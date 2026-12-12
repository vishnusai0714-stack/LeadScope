import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({
  className,
  label,
  error,
  id,
  ...props
}: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={inputId}
          className="flex items-center gap-2 mb-2 font-mono text-[11px] tracking-[0.18em] text-muted uppercase"
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={cn(
          'block w-full rounded-full border border-border-strong bg-surface px-4 py-2.5 text-ink placeholder-muted/60 focus:outline-none focus:ring-1 focus:ring-accent transition-colors',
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
