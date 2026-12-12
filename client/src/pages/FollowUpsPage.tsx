import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { api, ApiErrorClass } from '../lib/api.js';
import { useAssignees } from '../hooks/usePipeline.js';
import { useToast } from '../hooks/useToast.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { EmptyState } from '../components/ui/empty-state.js';
import { ConfirmDialog } from '../components/dialog/ConfirmDialog.js';
import { ToastStack } from '../components/research/ToastStack.js';
import { FollowUpDialog } from '../components/followups/FollowUpDialog.js';
import { FollowUpStatusBadge } from '../components/followups/FollowUpStatusBadge.js';
import { PriorityBadge } from '../components/pipeline/PriorityBadge.js';
import {
  FOLLOW_UP_PRIORITIES,
  FOLLOW_UP_PRIORITY_LABELS,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_LABELS,
  followUpPriorityLabel,
  followUpQuery,
  formatDueDate,
  isFollowUpOverdue,
  type FollowUp,
  type FollowUpListResult,
  type FollowUpPriority,
  type FollowUpStatus,
  type FollowUpSummary,
} from '../lib/pipeline.js';
import { cn } from '../lib/utils.js';

interface LeadOption {
  id: string;
  businessName: string;
}

interface Filters {
  status: FollowUpStatus | '';
  priority: FollowUpPriority | '';
  assignedToId: string;
  timing: '' | 'overdue' | 'upcoming';
  from: string;
  to: string;
  includeArchived: boolean;
}

const DEFAULT_FILTERS: Filters = {
  status: 'PENDING',
  priority: '',
  assignedToId: '',
  timing: '',
  from: '',
  to: '',
  includeArchived: false,
};

const inputClass =
  'h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';
const labelClass = 'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted';

type ConfirmState =
  | { followUp: FollowUp; action: 'complete' | 'cancel' | 'archive' }
  | { followUp: FollowUp; action: 'restore' }
  | null;

export default function FollowUpsPage() {
  const { toast, toasts, dismiss } = useToast();
  const { assignees } = useAssignees();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<FollowUpListResult | null>(null);
  const [summary, setSummary] = useState<FollowUpSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FollowUp | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [working, setWorking] = useState(false);

  const loadFollowUps = useCallback(async () => {
    setLoading(true);
    setError(null);
    const query = followUpQuery({
      status: filters.status,
      priority: filters.priority,
      assignedToId: filters.assignedToId || undefined,
      overdue: filters.timing === 'overdue',
      upcoming: filters.timing === 'upcoming',
      from: filters.from ? new Date(`${filters.from}T00:00:00`).toISOString() : undefined,
      to: filters.to ? new Date(`${filters.to}T23:59:59`).toISOString() : undefined,
      includeArchived: filters.includeArchived,
      page,
      limit: 15,
    });
    try {
      const [listResponse, summaryResponse] = await Promise.all([
        api.get<FollowUpListResult>(`/follow-ups?${query}`),
        api.get<{ summary: FollowUpSummary }>('/follow-ups/summary'),
      ]);
      setData(listResponse.data);
      setSummary(summaryResponse.data.summary);
    } catch (err: unknown) {
      setError(err instanceof ApiErrorClass ? err.message : 'Could not load follow-ups.');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void loadFollowUps();
  }, [loadFollowUps]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ leads: LeadOption[] }>('/leads?limit=100')
      .then((response) => {
        if (!cancelled) setLeads(response.data.leads ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }

  async function handleConfirm() {
    if (!confirm) return;
    setWorking(true);
    try {
      if (confirm.action === 'complete') {
        await api.patch(`/follow-ups/${confirm.followUp.id}/complete`);
        toast({
          title: 'Follow-up completed',
          description: confirm.followUp.title,
          variant: 'success',
        });
      } else if (confirm.action === 'cancel') {
        await api.patch(`/follow-ups/${confirm.followUp.id}/cancel`);
        toast({
          title: 'Follow-up cancelled',
          description: confirm.followUp.title,
          variant: 'success',
        });
      } else if (confirm.action === 'archive') {
        await api.del(`/follow-ups/${confirm.followUp.id}`);
        toast({
          title: 'Follow-up archived',
          description: confirm.followUp.title,
          variant: 'success',
        });
      } else {
        await api.patch(`/follow-ups/${confirm.followUp.id}/restore`);
        toast({
          title: 'Follow-up restored',
          description: confirm.followUp.title,
          variant: 'success',
        });
      }
      setConfirm(null);
      await loadFollowUps();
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

  const followUps = data?.followUps ?? [];
  const pagination = data?.pagination ?? { page: 1, limit: 15, total: 0, totalPages: 0 };

  return (
    <div className="space-y-6">
      <ToastStack toasts={toasts} onDismiss={dismiss} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">Follow-ups</p>
          <h1 className="mt-1 font-display text-[24px] leading-tight text-ink">
            Follow-up queue
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            Scheduled actions across active leads. Dates use your local time.
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New follow-up
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <SummaryCard label="Pending" value={summary?.totalPending ?? 0} />
        <SummaryCard label="Overdue" value={summary?.overdue ?? 0} tone="danger" />
        <SummaryCard label="Due today" value={summary?.dueToday ?? 0} tone="warning" />
        <SummaryCard label="Upcoming" value={summary?.upcoming ?? 0} />
        <SummaryCard label="Completed (7d)" value={summary?.completedRecently ?? 0} tone="accent" />
      </div>

      <Card padding="none" className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="filter-status" className={labelClass}>Status</label>
            <select
              id="filter-status"
              className={inputClass}
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value as Filters['status'])}
            >
              <option value="">All statuses</option>
              {FOLLOW_UP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {FOLLOW_UP_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-priority" className={labelClass}>Priority</label>
            <select
              id="filter-priority"
              className={inputClass}
              value={filters.priority}
              onChange={(event) =>
                updateFilter('priority', event.target.value as Filters['priority'])
              }
            >
              <option value="">All priorities</option>
              {FOLLOW_UP_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {FOLLOW_UP_PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-assignee" className={labelClass}>Assigned to</label>
            <select
              id="filter-assignee"
              className={inputClass}
              value={filters.assignedToId}
              onChange={(event) => updateFilter('assignedToId', event.target.value)}
            >
              <option value="">Anyone</option>
              {assignees.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName || user.email}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-timing" className={labelClass}>Timing</label>
            <select
              id="filter-timing"
              className={inputClass}
              value={filters.timing}
              onChange={(event) => updateFilter('timing', event.target.value as Filters['timing'])}
            >
              <option value="">Any time</option>
              <option value="overdue">Overdue</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-from" className={labelClass}>Due from</label>
            <input
              id="filter-from"
              type="date"
              className={inputClass}
              value={filters.from}
              onChange={(event) => updateFilter('from', event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="filter-to" className={labelClass}>Due to</label>
            <input
              id="filter-to"
              type="date"
              className={inputClass}
              value={filters.to}
              onChange={(event) => updateFilter('to', event.target.value)}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
          <label className="flex items-center gap-2 text-[12px] text-muted">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-[var(--accent)]"
              checked={filters.includeArchived}
              onChange={(event) => updateFilter('includeArchived', event.target.checked)}
            />
            Show archived
          </label>
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[92px] w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <div className="flex flex-col items-start gap-3">
            <p className="text-[14px] text-danger">{error}</p>
            <Button variant="secondary" size="sm" onClick={() => void loadFollowUps()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : followUps.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title="No follow-ups match these filters"
            description="Change the filters, or create a follow-up for an active lead."
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => { setEditing(null); setDialogOpen(true); }}
              >
                Create a follow-up
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <ul className="space-y-2">
            {followUps.map((followUp) => {
              const overdue = isFollowUpOverdue(followUp);
              const canEdit = followUp.status === 'PENDING' && !followUp.isArchived;
              return (
                <li
                  key={followUp.id}
                  className={cn(
                    'rounded-xl border bg-surface p-4',
                    overdue ? 'border-danger/30' : 'border-border-strong',
                  )}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-[15px] leading-tight text-ink">
                          {followUp.title}
                        </h3>
                        <FollowUpStatusBadge followUp={followUp} />
                        <PriorityBadge priority={followUp.priority} />
                        {followUp.isArchived ? (
                          <span className="rounded-full border border-border-strong bg-surface-strong px-2 py-0.5 text-[10px] text-muted">
                            Archived
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                        <Link
                          to={`/leads/${followUp.lead.id}?tab=followups`}
                          className="text-accent hover:underline"
                        >
                          {followUp.lead.businessName}
                        </Link>
                        <span className="text-muted/40">·</span>
                        <span className={overdue ? 'inline-flex items-center gap-1 text-danger' : 'inline-flex items-center gap-1'}>
                          {overdue ? (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Due {formatDueDate(followUp.dueAt)}
                        </span>
                        <span className="text-muted/40">·</span>
                        <span>{followUpPriorityLabel(followUp.priority)} priority</span>
                        <span className="text-muted/40">·</span>
                        <span>
                          {followUp.assignedTo
                            ? `${followUp.assignedTo.fullName || followUp.assignedTo.email}${
                                followUp.assignedTo.isActive ? '' : ' (inactive)'
                              }`
                            : 'Unassigned'}
                        </span>
                      </p>
                      {followUp.description ? (
                        <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-ink/85">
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
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button variant="ghost" size="sm" className="px-2.5" asChild>
                        <Link to={`/leads/${followUp.lead.id}?tab=followups`}>Open lead</Link>
                      </Button>
                      {canEdit ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="px-2.5 text-accent hover:bg-accent/10"
                            onClick={() => setConfirm({ followUp, action: 'complete' })}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Complete
                          </Button>
                          <Button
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
                            variant="ghost"
                            size="sm"
                            className="px-2.5 text-warning hover:bg-warning/10"
                            onClick={() => setConfirm({ followUp, action: 'cancel' })}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </Button>
                        </>
                      ) : null}
                      {followUp.isArchived ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="px-2.5"
                          onClick={() => setConfirm({ followUp, action: 'restore' })}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Restore
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="px-2.5 text-muted hover:bg-danger/10 hover:text-danger"
                          onClick={() => setConfirm({ followUp, action: 'archive' })}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Archive
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-muted">
              {pagination.total} follow-up{pagination.total === 1 ? '' : 's'} · page{' '}
              {pagination.page} of {Math.max(1, pagination.totalPages)}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= Math.max(1, pagination.totalPages)}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <FollowUpDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        followUp={editing}
        leads={leads}
        onSaved={() => void loadFollowUps()}
        toast={toast}
      />

      <ConfirmDialog
        isOpen={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={handleConfirm}
        title={
          confirm?.action === 'complete'
            ? 'Complete follow-up'
            : confirm?.action === 'cancel'
              ? 'Cancel follow-up'
              : confirm?.action === 'archive'
                ? 'Archive follow-up'
                : 'Restore follow-up'
        }
        description={
          confirm
            ? confirm.action === 'complete'
              ? `Mark “${confirm.followUp.title}” as completed now? Your name and the time are recorded.`
              : confirm.action === 'cancel'
                ? `“${confirm.followUp.title}” will stay in history with a cancelled status.`
                : confirm.action === 'archive'
                  ? `“${confirm.followUp.title}” will leave the active list but stay in the database.`
                  : `“${confirm.followUp.title}” will return to the active follow-up list.`
            : undefined
        }
        confirmLabel={
          confirm?.action === 'complete'
            ? 'Complete'
            : confirm?.action === 'cancel'
              ? 'Cancel follow-up'
              : confirm?.action === 'archive'
                ? 'Archive'
                : 'Restore'
        }
        destructive={confirm?.action === 'cancel' || confirm?.action === 'archive'}
        loading={working}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: number;
  tone?: 'default' | 'danger' | 'warning' | 'accent';
}) {
  return (
    <Card padding="none" className="p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">{label}</p>
      <p
        className={cn(
          'mt-1 font-display text-[26px] leading-none',
          tone === 'danger'
            ? 'text-danger'
            : tone === 'warning'
              ? 'text-warning'
              : tone === 'accent'
                ? 'text-accent'
                : 'text-ink',
        )}
      >
        {value}
      </p>
    </Card>
  );
}
