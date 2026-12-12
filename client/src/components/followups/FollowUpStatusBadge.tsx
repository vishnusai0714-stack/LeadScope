import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { cn } from '../../lib/utils.js';
import { followUpStatusLabel, isFollowUpOverdue, type FollowUp } from '../../lib/pipeline.js';

export function FollowUpStatusBadge({ followUp }: { followUp: FollowUp }) {
  const overdue = isFollowUpOverdue(followUp);
  const Icon = followUp.status === 'COMPLETED' ? CheckCircle2 : followUp.status === 'CANCELLED' ? XCircle : Clock;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        followUp.status === 'COMPLETED'
          ? 'border-accent/30 bg-accent/10 text-accent'
          : followUp.status === 'CANCELLED'
            ? 'border-border-strong bg-surface-strong text-muted'
            : overdue
              ? 'border-danger/40 bg-danger/10 text-danger'
              : 'border-border-strong bg-surface-strong text-ink',
      )}
    >
      {overdue ? (
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Icon className="h-3 w-3" aria-hidden="true" />
      )}
      {overdue ? 'Overdue' : followUpStatusLabel(followUp.status)}
    </span>
  );
}
