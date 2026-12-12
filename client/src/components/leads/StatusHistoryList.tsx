import { History } from 'lucide-react';
import { EmptyState } from '../ui/empty-state.js';
import { LeadStatusBadge } from '../status/LeadStatusBadge.js';
import { SectionError, RowSkeletons } from '../research/ResearchForm.js';
import { type StatusHistoryEntry } from '../../lib/pipeline.js';
import { formatDateTime } from '../../lib/research.js';
import { leadStatusLabel } from '../../lib/utils.js';

export function StatusHistoryList({
  history,
  loading,
  error,
  onRetry,
  limit,
}: {
  history: StatusHistoryEntry[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  limit?: number;
}) {
  const entries = limit ? history.slice(0, limit) : history;

  if (loading) return <RowSkeletons rows={2} />;
  if (error) return <SectionError message={error} onRetry={onRetry ?? (() => undefined)} />;

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-border-strong bg-surface">
        <EmptyState
          icon={History}
          title="No status changes yet"
          description="The first status change will appear here with its actor, time and reason."
        />
      </div>
    );
  }

  return (
    <ol className="divide-y divide-border/60 rounded-xl border border-border-strong bg-surface">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {entry.previousStatus ? (
                <>
                  <LeadStatusBadge status={entry.previousStatus} />
                  <span className="text-muted" aria-hidden="true">
                    →
                  </span>
                </>
              ) : null}
              <LeadStatusBadge status={entry.newStatus} />
            </div>
            {entry.reason ? (
              <p className="mt-2 text-[13px] leading-5 text-ink/90">{entry.reason}</p>
            ) : null}
            <p className="mt-1 text-[12px] text-muted">
              {formatDateTime(entry.changedAt)} ·{' '}
              {entry.changedBy.fullName || entry.changedBy.email}
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-muted/70">
            {entry.previousStatus
              ? `${leadStatusLabel(entry.previousStatus)} → ${leadStatusLabel(entry.newStatus)}`
              : leadStatusLabel(entry.newStatus)}
          </span>
        </li>
      ))}
    </ol>
  );
}
