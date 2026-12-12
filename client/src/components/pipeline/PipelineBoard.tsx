import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, MapPin } from 'lucide-react';
import { PriorityBadge } from './PriorityBadge.js';
import { formatDueDateShort, type PipelineData } from '../../lib/pipeline.js';
import { cn, leadStatusLabel, leadStatusClass } from '../../lib/utils.js';

export function PipelineBoard({
  data,
  onStatusChange,
  updatingId,
}: {
  data: PipelineData;
  onStatusChange: (leadId: string, status: string) => void;
  updatingId: string | null;
}) {
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2" aria-label="Lead pipeline by status">
      {data.stages.map((stage) => (
        <section
          key={stage.status}
          className="flex w-[272px] shrink-0 flex-col rounded-xl border border-border-strong bg-surface/50"
          aria-labelledby={`stage-${stage.status}`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border-strong px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full border',
                  leadStatusClass(stage.status),
                )}
                aria-hidden="true"
              />
              <Link
                id={`stage-${stage.status}`}
                to={`/leads?status=${stage.status}`}
                className="truncate text-[12px] font-medium text-ink hover:text-accent"
              >
                {leadStatusLabel(stage.status)}
              </Link>
            </div>
            <span className="rounded-full border border-border-strong bg-surface-strong px-1.5 py-0.5 font-mono text-[10px] text-muted">
              {stage.count}
            </span>
          </div>

          <div className="flex-1 space-y-2 p-2">
            {stage.leads.length === 0 ? (
              <p className="px-2 py-6 text-center text-[12px] text-muted/70">No leads in this stage.</p>
            ) : (
              stage.leads.map((lead) => (
                <article
                  key={lead.id}
                  className="rounded-lg border border-border-strong bg-surface p-3 transition-colors hover:border-accent/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/leads/${lead.id}`}
                      className="min-w-0 truncate text-[13px] font-medium leading-5 text-ink hover:text-accent"
                    >
                      {lead.businessName}
                    </Link>
                    <PriorityBadge priority={lead.priority} className="shrink-0" />
                  </div>

                  {lead.industry || lead.location ? (
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                      {lead.industry ? <span>{lead.industry}</span> : null}
                      {lead.location ? (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {lead.location}
                        </span>
                      ) : null}
                    </p>
                  ) : null}

                  {lead.services.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {lead.services.slice(0, 2).map((service) => (
                        <span
                          key={service.id}
                          className="rounded-full border border-border-strong bg-surface-strong px-2 py-0.5 text-[10px] text-muted"
                        >
                          {service.name}
                        </span>
                      ))}
                      {lead.services.length > 2 ? (
                        <span className="px-1 py-0.5 text-[10px] text-muted">
                          +{lead.services.length - 2}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  {lead.nextFollowUp ? (
                    <p
                      className={cn(
                        'mt-2 flex items-center gap-1.5 text-[11px]',
                        lead.hasOverdueFollowUp ? 'text-danger' : 'text-muted',
                      )}
                    >
                      {lead.hasOverdueFollowUp ? (
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {lead.hasOverdueFollowUp ? <span className="font-medium">Overdue · </span> : null}
                        {formatDueDateShort(lead.nextFollowUp.dueAt)} · {lead.nextFollowUp.title}
                      </span>
                    </p>
                  ) : null}

                  <div className="mt-2.5 border-t border-border/60 pt-2">
                    <label htmlFor={`status-${lead.id}`} className="sr-only">
                      Change status for {lead.businessName}
                    </label>
                    <select
                      id={`status-${lead.id}`}
                      value={lead.status}
                      onChange={(event) => onStatusChange(lead.id, event.target.value)}
                      disabled={updatingId === lead.id}
                      className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-[11px] text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:opacity-50"
                    >
                      {data.stages.map((option) => (
                        <option key={option.status} value={option.status}>
                          {leadStatusLabel(option.status)}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
