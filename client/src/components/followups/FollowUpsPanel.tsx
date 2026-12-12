import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  PenLine,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import { Button } from '../ui/button.js';
import { EmptyState } from '../ui/empty-state.js';
import { ConfirmDialog } from '../dialog/ConfirmDialog.js';
import { SectionError, RowSkeletons } from '../research/ResearchForm.js';
import { FollowUpDialog } from './FollowUpDialog.js';
import { FollowUpStatusBadge } from './FollowUpStatusBadge.js';
import type { ToastInput } from '../../hooks/useToast.js';
import {
  FOLLOW_UP_PRIORITY_LABELS,
  formatDueDate,
  isFollowUpOverdue,
  type FollowUp,
} from '../../lib/pipeline.js';

type FollowUpAction = 'complete' | 'cancel' | 'archive';

const ACTION_COPY: Record<
  FollowUpAction,
  { title: string; confirmLabel: string; destructive: boolean; description: (title: string) => string }
> = {
  complete: {
    title: 'Complete follow-up',
    confirmLabel: 'Complete',
    destructive: false,
    description: (title) => `Mark “${title}” as completed now? The completion is recorded with your name.`,
  },
  cancel: {
    title: 'Cancel follow-up',
    confirmLabel: 'Cancel follow-up',
    destructive: true,
    description: (title) => `“${title}” will stay in the history with a cancelled status.`,
  },
  archive: {
    title: 'Archive follow-up',
    confirmLabel: 'Archive',
    destructive: true,
    description: (title) => `“${title}” will leave the active list but stay in the database.`,
  },
};

export function FollowUpsPanel({
  leadId,
  followUps,
  loading,
  error,
  onRetry,
  onChanged,
  toast,
}: {
  leadId: string;
  followUps: FollowUp[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  toast: (input: ToastInput) => void;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FollowUp | null>(null);
  const [actionTarget, setActionTarget] = useState<{ followUp: FollowUp; action: FollowUpAction } | null>(
    null,
  );
  const [working, setWorking] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const visible = followUps.filter((item) => (showArchived ? true : !item.isArchived));
  const pending = followUps.filter((item) => item.status === 'PENDING' && !item.isArchived);
  const overdue = pending.filter(isFollowUpOverdue);
  const next = pending[0] ?? null;

  function openAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  async function runAction() {
    if (!actionTarget) return;
    const { followUp, action } = actionTarget;
    setWorking(true);
    try {
      if (action === 'complete') {
        await api.patch(`/follow-ups/${followUp.id}/complete`);
        toast({ title: 'Follow-up completed', description: followUp.title, variant: 'success' });
      } else if (action === 'cancel') {
        await api.patch(`/follow-ups/${followUp.id}/cancel`);
        toast({ title: 'Follow-up cancelled', description: followUp.title, variant: 'success' });
      } else {
        await api.del(`/follow-ups/${followUp.id}`);
        toast({ title: 'Follow-up archived', description: followUp.title, variant: 'success' });
      }
      setActionTarget(null);
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not update the follow-up',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setWorking(false);
    }
  }

  async function restore(followUp: FollowUp) {
    setRestoringId(followUp.id);
    try {
      await api.patch(`/follow-ups/${followUp.id}/restore`);
      toast({ title: 'Follow-up restored', description: followUp.title, variant: 'success' });
      onChanged();
    } catch (err: unknown) {
      toast({
        title: 'Could not restore the follow-up',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="followups-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="followups-heading" className="font-display text-[18px] leading-none text-ink">
            Follow-ups
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            {pending.length} pending
            {overdue.length > 0 ? ` · ${overdue.length} overdue` : ''}
            {next ? ` · next ${formatDueDate(next.dueAt)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[12px] text-muted">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-[var(--accent)]"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
            />
            Show archived
          </label>
          <Button type="button" size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New follow-up
          </Button>
        </div>
      </div>

      {error ? <SectionError message={error} onRetry={onRetry} /> : null}

      {loading ? (
        <RowSkeletons rows={3} />
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface">
          <EmptyState
            icon={CalendarClock}
            title={showArchived ? 'No follow-ups yet' : 'No active follow-ups'}
            description="Create a follow-up to schedule the next action for this lead."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={openAdd}>
                Create a follow-up
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((followUp) => {
            const overdueItem = isFollowUpOverdue(followUp);
            const canEdit = followUp.status === 'PENDING' && !followUp.isArchived;
            return (
              <li
                key={followUp.id}
                className="rounded-xl border border-border-strong bg-surface p-4"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-[15px] leading-tight text-ink">
                        {followUp.title}
                      </h3>
                      <FollowUpStatusBadge followUp={followUp} />
                      {followUp.isArchived ? (
                        <span className="rounded-full border border-border-strong bg-surface-strong px-2 py-0.5 text-[10px] text-muted">
                          Archived
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={`mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] ${
                        overdueItem ? 'text-danger' : 'text-muted'
                      }`}
                    >
                      {overdueItem ? (
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Due {formatDueDate(followUp.dueAt)}
                      <span className="text-muted/50">·</span>
                      {FOLLOW_UP_PRIORITY_LABELS[followUp.priority]} priority
                      {followUp.assignedTo
                        ? ` · ${followUp.assignedTo.fullName || followUp.assignedTo.email}${
                            followUp.assignedTo.isActive ? '' : ' (inactive)'
                          }`
                        : ' · Unassigned'}
                    </p>
                    {followUp.description ? (
                      <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-ink/90">
                        {followUp.description}
                      </p>
                    ) : null}
                    {followUp.status === 'COMPLETED' && followUp.completedAt ? (
                      <p className="mt-2 text-[12px] text-accent/90">
                        Completed {formatDueDate(followUp.completedAt)}
                        {followUp.completedBy
                          ? ` by ${followUp.completedBy.fullName || followUp.completedBy.email}`
                          : ''}
                      </p>
                    ) : null}
                    {followUp.status === 'CANCELLED' ? (
                      <p className="mt-2 text-[12px] text-muted">Cancelled follow-up. History is kept.</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {canEdit ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-accent hover:bg-accent/10"
                          onClick={() => setActionTarget({ followUp, action: 'complete' })}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Complete
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5"
                          onClick={() => {
                            setEditing(followUp);
                            setDialogOpen(true);
                          }}
                        >
                          <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-warning hover:bg-warning/10"
                          onClick={() => setActionTarget({ followUp, action: 'cancel' })}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      </>
                    ) : null}
                    {!followUp.isArchived ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2.5 text-muted hover:text-danger hover:bg-danger/10"
                        onClick={() => setActionTarget({ followUp, action: 'archive' })}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archive
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2.5"
                        onClick={() => void restore(followUp)}
                        disabled={restoringId === followUp.id}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <FollowUpDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        leadId={leadId}
        followUp={editing}
        onSaved={onChanged}
        toast={toast}
      />

      <ConfirmDialog
        isOpen={actionTarget !== null}
        onClose={() => setActionTarget(null)}
        onConfirm={runAction}
        title={actionTarget ? ACTION_COPY[actionTarget.action].title : 'Follow-up'}
        description={
          actionTarget
            ? ACTION_COPY[actionTarget.action].description(actionTarget.followUp.title)
            : undefined
        }
        confirmLabel={
          actionTarget ? ACTION_COPY[actionTarget.action].confirmLabel : 'Confirm'
        }
        destructive={actionTarget ? ACTION_COPY[actionTarget.action].destructive : false}
        loading={working}
      />
    </section>
  );
}
