import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarClock, Columns3, Flag, Globe } from 'lucide-react';
import { api, ApiErrorClass } from '../lib/api.js';
import { usePipeline } from '../hooks/usePipeline.js';
import { useToast } from '../hooks/useToast.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { EmptyState } from '../components/ui/empty-state.js';
import { ToastStack } from '../components/research/ToastStack.js';
import { PipelineBoard } from '../components/pipeline/PipelineBoard.js';
import {
  PRIORITY_LABELS,
  priorityPillClass,
  type LeadPriority,
} from '../lib/pipeline.js';
import { cn, leadStatusLabel } from '../lib/utils.js';

export default function PipelinePage() {
  const { data, loading, error, reload } = usePipeline();
  const { toast, toasts, dismiss } = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function handleStatusChange(leadId: string, status: string) {
    setUpdatingId(leadId);
    try {
      const response = await api.patch<{ lead: { businessName: string; status: string } }>(
        `/leads/${leadId}/status`,
        { status },
      );
      toast({
        title: 'Lead status updated',
        description: `${response.data.lead.businessName} moved to ${leadStatusLabel(status)}.`,
        variant: 'success',
      });
      reload();
    } catch (err: unknown) {
      toast({
        title: 'Could not change status',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  const highAndUrgent =
    data?.priorityDistribution
      .filter((item) => item.priority === 'HIGH' || item.priority === 'URGENT')
      .reduce((sum, item) => sum + item.count, 0) ?? 0;

  return (
    <div className="space-y-6">
      <ToastStack toasts={toasts} onDismiss={dismiss} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">Pipeline</p>
          <h1 className="mt-1 font-display text-[24px] leading-tight text-ink">
            Lead pipeline
          </h1>
          <p className="mt-1.5 text-[13px] text-muted">
            Active leads grouped by their current stage. Archived leads are not shown.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link to="/follow-ups">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              Follow-ups
            </Link>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link to="/leads/new">
              Add lead
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : error && !data ? (
        <Card>
          <div className="flex flex-col items-start gap-3">
            <p className="text-[14px] text-danger">{error}</p>
            <Button type="button" variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        </Card>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard
              label="Active leads"
              value={data.totalActive}
              icon={Globe}
              hint="In the active pipeline"
            />
            <SummaryCard
              label="Due today"
              value={data.dueTodayFollowUps}
              icon={CalendarClock}
              hint="Pending follow-ups"
            />
            <SummaryCard
              label="Overdue"
              value={data.overdueFollowUps}
              icon={AlertTriangle}
              hint="Pending follow-ups"
              tone={data.overdueFollowUps > 0 ? 'danger' : 'default'}
            />
            <SummaryCard
              label="High or urgent"
              value={highAndUrgent}
              icon={Flag}
              hint="Lead priority"
              tone={highAndUrgent > 0 ? 'warning' : 'default'}
            />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border-strong bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Priority
              </span>
              {data.priorityDistribution.map((item) => (
                <Link
                  key={item.priority}
                  to={`/leads?priority=${item.priority}`}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-opacity hover:opacity-80',
                    priorityPillClass(item.priority),
                  )}
                >
                  {PRIORITY_LABELS[item.priority as LeadPriority]}
                  <span className="font-mono">{item.count}</span>
                </Link>
              ))}
            </div>
            <p className="text-[11px] text-muted">
              Use the status selector on each card to move a lead. The change is saved to history.
            </p>
          </div>

          {data.totalActive === 0 ? (
            <Card>
              <EmptyState
                icon={Columns3}
                title="No active leads yet"
                description="Add a lead to start the pipeline."
                action={
                  <Button asChild size="sm">
                    <Link to="/leads/new">Add lead</Link>
                  </Button>
                }
              />
            </Card>
          ) : (
            <PipelineBoard
              data={data}
              onStatusChange={handleStatusChange}
              updatingId={updatingId}
            />
          )}
        </>
      ) : null}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'default',
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  hint: string;
  tone?: 'default' | 'danger' | 'warning';
}) {
  return (
    <Card padding="none" className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">{label}</p>
          <p
            className={cn(
              'mt-1 font-display text-[26px] leading-none',
              tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-ink',
            )}
          >
            {value}
          </p>
          <p className="mt-1 text-[11px] text-muted">{hint}</p>
        </div>
        <span
          className={cn(
            'grid h-8 w-8 place-items-center rounded-md border',
            tone === 'danger'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : tone === 'warning'
                ? 'border-warning/30 bg-warning/10 text-warning'
                : 'border-border-strong bg-surface-strong text-accent',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}
