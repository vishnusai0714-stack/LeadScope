import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button.js';
import { Skeleton } from '../ui/skeleton.js';
import { cn } from '../../lib/utils.js';

export function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  error?: string;
}) {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="mb-2 flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-muted uppercase"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'block w-full rounded-full border bg-surface px-4 py-2.5 text-[14px] text-ink transition-colors focus:outline-none focus:ring-1 focus:ring-accent',
          error ? 'border-danger' : 'border-border-strong',
        )}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        {children}
      </select>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 font-mono text-[11px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
        <p className="text-[14px] text-ink">{message}</p>
      </div>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}

export function RowSkeletons({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="rounded-lg border border-border/60 p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-2 h-3 w-2/3" />
          <Skeleton className="mt-3 h-3 w-1/4" />
        </div>
      ))}
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return (
    <div
      className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger"
      role="alert"
    >
      {message}
    </div>
  );
}
