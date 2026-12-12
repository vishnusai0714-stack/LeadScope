import { Link2, FileText, Briefcase, History, GitBranch, Flag, CalendarClock } from 'lucide-react';
import { EmptyState } from '../ui/empty-state.js';
import { SectionError, RowSkeletons } from './ResearchForm.js';
import {
  CONFIDENCE_LABELS,
  NOTE_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
  VERIFICATION_LABELS,
  confidenceLabel,
  formatActivityDate,
  formatDateTime,
  noteTypeLabel,
  sourceTypeLabel,
  verificationLabel,
  type ResearchActivityItem,
} from '../../lib/research.js';
import { LEAD_STATUS_LABELS } from '../../lib/utils.js';
import { FOLLOW_UP_PRIORITY_LABELS, PRIORITY_LABELS } from '../../lib/pipeline.js';

/** Turn a stored enum value into a readable label for the timeline. */
function activityDetail(item: ResearchActivityItem): string | null {
  if (!item.detail) return null;
  if (item.kind === 'STATUS' && item.detail in LEAD_STATUS_LABELS) {
    return `Status: ${LEAD_STATUS_LABELS[item.detail]}`;
  }
  if (item.kind === 'PRIORITY' && item.detail in PRIORITY_LABELS) {
    return `Priority: ${PRIORITY_LABELS[item.detail as keyof typeof PRIORITY_LABELS]}`;
  }
  if (item.kind === 'FOLLOW_UP' && item.detail in FOLLOW_UP_PRIORITY_LABELS) {
    return `Priority: ${
      FOLLOW_UP_PRIORITY_LABELS[item.detail as keyof typeof FOLLOW_UP_PRIORITY_LABELS]
    }`;
  }
  if (item.detail in VERIFICATION_LABELS) return `Status: ${verificationLabel(item.detail)}`;
  if (item.detail in CONFIDENCE_LABELS) return `Confidence: ${confidenceLabel(item.detail)}`;
  if (item.detail in NOTE_TYPE_LABELS) return noteTypeLabel(item.detail);
  if (item.detail in SOURCE_TYPE_LABELS) return sourceTypeLabel(item.detail);
  return null;
}

const KIND_ICONS = {
  SOURCE: Link2,
  NOTE: FileText,
  SERVICE: Briefcase,
  STATUS: GitBranch,
  PRIORITY: Flag,
  FOLLOW_UP: CalendarClock,
};

export function ActivitySection({
  activity,
  loading,
  error,
  onRetry,
}: {
  activity: ResearchActivityItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <section className="space-y-4" aria-labelledby="activity-heading">
      <div>
        <h2 id="activity-heading" className="font-display text-[18px] leading-none text-ink">
          Lead activity
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Research, status, priority and follow-up events, newest first. No events are added by hand.
        </p>
      </div>

      {error ? <SectionError message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <RowSkeletons rows={4} />
      ) : activity.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface">
          <EmptyState
            icon={History}
            title="No research activity yet"
            description="Add research, change the status or create a follow-up to start the history."
          />
        </div>
      ) : (
        <ol className="divide-y divide-border/60 rounded-xl border border-border-strong bg-surface">
          {activity.map((item) => {
            const Icon = KIND_ICONS[item.kind];
            return (
              <li key={item.id} className="flex items-start gap-3 p-4">
                <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border-strong bg-surface-strong text-accent">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-5 text-ink">{item.label}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {formatActivityDate(item.occurredAt)} · {formatDateTime(item.occurredAt)}
                    {item.actorEmail ? ` · ${item.actorEmail}` : ''}
                    {activityDetail(item) ? ` · ${activityDetail(item)}` : ''}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
