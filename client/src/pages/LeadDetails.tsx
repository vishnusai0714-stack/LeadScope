import { useCallback, useEffect, useState } from 'react';
import { api, ApiErrorClass } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { useResearch } from '../hooks/useResearch.js';
import { useLeadWorkflow } from '../hooks/usePipeline.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Globe,
  Loader2,
  PenLine,
  RotateCcw,
} from 'lucide-react';
import { LeadStatusBadge } from '../components/status/LeadStatusBadge.js';
import { ResearchSummaryStrip } from '../components/research/ResearchSummary.js';
import { SourcesSection } from '../components/research/SourcesSection.js';
import { NotesSection } from '../components/research/NotesSection.js';
import { ServicesSection } from '../components/research/ServicesSection.js';
import { ActivitySection } from '../components/research/ActivitySection.js';
import { ToastStack } from '../components/research/ToastStack.js';
import { PriorityBadge } from '../components/pipeline/PriorityBadge.js';
import { PriorityDialog } from '../components/leads/PriorityDialog.js';
import { StatusUpdateDialog } from '../components/leads/StatusUpdateDialog.js';
import { StatusHistoryList } from '../components/leads/StatusHistoryList.js';
import { FollowUpsPanel } from '../components/followups/FollowUpsPanel.js';
import { cn, safeExternalUrl } from '../lib/utils.js';
import { formatDueDate, isFollowUpOverdue } from '../lib/pipeline.js';

interface LeadUser {
  id: string;
  email: string;
  role: string;
}

interface Lead {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  description: string | null;
  status: string;
  priority: string;
  priorityReason: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: LeadUser | null;
}

const TAB_IDS = ['overview', 'followups', 'sources', 'notes', 'services', 'activity'] as const;
type TabId = (typeof TAB_IDS)[number];

const TAB_LABELS: Record<TabId, string> = {
  overview: 'Overview',
  followups: 'Follow-ups',
  sources: 'Sources',
  notes: 'Notes',
  services: 'Services',
  activity: 'Activity',
};

export default function LeadDetails() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const { toast, toasts, dismiss } = useToast();
  const research = useResearch(id);
  const workflow = useLeadWorkflow(id);

  const requestedTab = searchParams.get('tab') as TabId | null;
  const activeTab: TabId = requestedTab && TAB_IDS.includes(requestedTab) ? requestedTab : 'overview';

  const loadLead = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<{ lead: Lead }>(`/leads/${id}`);
      setLead(response.data.lead);
    } catch (err: unknown) {
      setError(err instanceof ApiErrorClass ? err.message : 'Failed to load lead.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const refreshAll = useCallback(() => {
    void loadLead();
    workflow.reload();
    research.reload();
  }, [loadLead, workflow, research]);

  useEffect(() => {
    if (!id) {
      navigate('/leads');
      return;
    }
    void loadLead();
    // The workflow and research hooks load themselves for this lead id.
  }, [id, loadLead, navigate]);

  function selectTab(tab: TabId) {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  }

  async function handleArchiveLead() {
    if (!id) return;
    setWorking(true);
    try {
      await api.patch(`/leads/${id}/archive`);
      toast({
        title: 'Lead archived',
        description: `Lead “${lead?.businessName}” has been archived.`,
        variant: 'success',
      });
      navigate('/leads');
    } catch (err: unknown) {
      toast({
        title: 'Error archiving lead',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setWorking(false);
    }
  }

  async function handleRestoreLead() {
    if (!id) return;
    setWorking(true);
    try {
      await api.patch(`/leads/${id}/restore`);
      toast({
        title: 'Lead restored',
        description: `Lead “${lead?.businessName}” has been restored.`,
        variant: 'success',
      });
      navigate('/leads');
    } catch (err: unknown) {
      toast({
        title: 'Error restoring lead',
        description: err instanceof ApiErrorClass ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setWorking(false);
    }
  }

  if (!id || !user) return null;

  const pendingFollowUps = workflow.followUps.filter(
    (item) => item.status === 'PENDING' && !item.isArchived,
  );
  const nextFollowUp = pendingFollowUps[0] ?? null;
  const overdueFollowUps = pendingFollowUps.filter(isFollowUpOverdue);

  const tabCounts: Partial<Record<TabId, number>> = research.summary
    ? {
        followups: pendingFollowUps.length,
        sources: research.summary.totalSources,
        notes: research.summary.totalNotes,
        services: research.summary.assignedServiceCategories,
      }
    : { followups: pendingFollowUps.length };

  return (
    <div>
      <ToastStack toasts={toasts} onDismiss={dismiss} />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
            Lead workspace
          </p>
          <h1 className="mt-1 font-display text-[24px] leading-tight text-ink">
            {loading ? 'Lead details' : lead?.businessName ?? 'Lead not found'}
          </h1>
          {lead ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <LeadStatusBadge status={lead.status} />
              <PriorityBadge priority={lead.priority} />
              {lead.isArchived ? (
                <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] text-warning">
                  Archived
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/leads/${id}/edit`)}
          >
            <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
            Edit lead
          </Button>
          {lead && !lead.isArchived ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleArchiveLead}
              disabled={working}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </Button>
          ) : null}
          {lead?.isArchived && user.role === 'ADMIN' ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleRestoreLead}
              disabled={working}
            >
              {working ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Restore
            </Button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : error ? (
        <Card>
          <div className="flex flex-col items-start gap-3">
            <p className="text-[14px] text-danger">{error}</p>
            <Button type="button" variant="secondary" size="sm" onClick={() => void loadLead()}>
              Try again
            </Button>
          </div>
        </Card>
      ) : lead ? (
        <div className="space-y-5">
          <ResearchSummaryStrip summary={research.summary} loading={research.loading} />

          <div
            className="overflow-x-auto border-b border-border-strong"
            role="tablist"
            aria-label="Lead workspace sections"
          >
            <div className="flex min-w-max gap-1">
              {TAB_IDS.map((tab) => {
                const selected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    id={`tab-${tab}`}
                    aria-selected={selected}
                    aria-controls={`panel-${tab}`}
                    onClick={() => selectTab(tab)}
                    className={cn(
                      'relative -mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent',
                      selected
                        ? 'border-accent text-ink'
                        : 'border-transparent text-muted hover:text-ink',
                    )}
                  >
                    {TAB_LABELS[tab]}
                    {tabCounts[tab] !== undefined ? (
                      <span className="rounded-full border border-border-strong bg-surface-strong px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {tabCounts[tab]}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            className="animate-fade-in"
          >
            {activeTab === 'overview' ? (
              <div className="space-y-4">
                <Card>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Current status
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <LeadStatusBadge status={lead.status} />
                        <StatusUpdateDialog
                          leadId={lead.id}
                          businessName={lead.businessName}
                          currentStatus={lead.status}
                          onChanged={refreshAll}
                          toast={toast}
                        />
                      </div>
                    </div>

                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Priority
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={lead.priority} />
                        <PriorityDialog
                          leadId={lead.id}
                          businessName={lead.businessName}
                          currentPriority={lead.priority}
                          currentReason={lead.priorityReason}
                          onChanged={refreshAll}
                          toast={toast}
                        />
                      </div>
                      {lead.priorityReason ? (
                        <p className="mt-2 text-[12px] leading-5 text-muted">
                          {lead.priorityReason}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Next follow-up
                      </p>
                      {nextFollowUp ? (
                        <div className="mt-2">
                          <p
                            className={cn(
                              'flex items-center gap-1.5 text-[13px]',
                              isFollowUpOverdue(nextFollowUp) ? 'text-danger' : 'text-ink',
                            )}
                          >
                            <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {formatDueDate(nextFollowUp.dueAt)}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-muted">
                            {nextFollowUp.title}
                          </p>
                          {overdueFollowUps.length > 0 ? (
                            <p className="mt-1 text-[11px] font-medium text-danger">
                              {overdueFollowUps.length} overdue follow-up
                              {overdueFollowUps.length === 1 ? '' : 's'}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <p className="mt-2 text-[13px] text-muted">No scheduled follow-up.</p>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2 px-2.5"
                        onClick={() => selectTab('followups')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        View follow-ups
                      </Button>
                    </div>
                  </div>
                </Card>

                <Card>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div className="md:col-span-2">
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Website
                      </p>
                      {lead.website ? (
                        safeExternalUrl(lead.website) ? (
                          <a
                            href={safeExternalUrl(lead.website)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1.5 break-all text-[14px] text-accent hover:underline"
                          >
                            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {lead.website}
                          </a>
                        ) : (
                          <p className="mt-1 break-all text-[14px] text-muted">{lead.website}</p>
                        )
                      ) : (
                        <p className="mt-1 text-[14px] text-muted">Not specified</p>
                      )}
                    </div>
                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Industry
                      </p>
                      <p className="mt-1 text-[14px] text-ink">{lead.industry || 'Not specified'}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Location
                      </p>
                      <p className="mt-1 text-[14px] text-ink">{lead.location || 'Not specified'}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Created
                      </p>
                      <p className="mt-1 text-[14px] text-muted">
                        {new Date(lead.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                        Created by
                      </p>
                      <p className="mt-1 break-all text-[14px] text-muted">
                        {lead.createdBy?.email ?? 'System'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-border-strong pt-5">
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      Description
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-6 text-ink">
                      {lead.description || 'No business description yet.'}
                    </p>
                  </div>

                  <p className="mt-5 border-t border-border-strong pt-4 text-[12px] text-muted">
                    Last updated {new Date(lead.updatedAt).toLocaleString()}
                  </p>
                </Card>

                <section className="space-y-3" aria-labelledby="status-history-heading">
                  <div>
                    <h2
                      id="status-history-heading"
                      className="font-display text-[18px] leading-none text-ink"
                    >
                      Status history
                    </h2>
                    <p className="mt-1 text-[13px] text-muted">
                      Newest first. Existing leads have no invented history.
                    </p>
                  </div>
                  <StatusHistoryList
                    history={workflow.history}
                    loading={workflow.loading}
                    error={workflow.error}
                    onRetry={workflow.reload}
                  />
                </section>
              </div>
            ) : null}

            {activeTab === 'followups' ? (
              <FollowUpsPanel
                leadId={id}
                followUps={workflow.followUps}
                loading={workflow.loading}
                error={workflow.error}
                onRetry={workflow.reload}
                onChanged={refreshAll}
                toast={toast}
              />
            ) : null}

            {activeTab === 'sources' ? (
              <SourcesSection
                leadId={id}
                sources={research.sources}
                loading={research.loading}
                error={research.error}
                onRetry={research.reload}
                onChanged={research.reload}
                user={user}
                toast={toast}
              />
            ) : null}

            {activeTab === 'notes' ? (
              <NotesSection
                leadId={id}
                notes={research.notes}
                loading={research.loading}
                error={research.error}
                onRetry={research.reload}
                onChanged={research.reload}
                user={user}
                toast={toast}
              />
            ) : null}

            {activeTab === 'services' ? (
              <ServicesSection
                leadId={id}
                services={research.services}
                categories={research.categories}
                loading={research.loading}
                error={research.error}
                onRetry={research.reload}
                onChanged={research.reload}
                user={user}
                toast={toast}
              />
            ) : null}

            {activeTab === 'activity' ? (
              <ActivitySection
                activity={research.activity}
                loading={research.loading}
                error={research.error}
                onRetry={research.reload}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-[14px] text-muted">Lead not found.</p>
      )}
    </div>
  );
}
