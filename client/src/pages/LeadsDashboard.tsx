import { useState, useEffect, useCallback } from 'react';
import type { ApiResponse } from '../lib/types.js';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../components/ui/select';
import { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption } from '../components/ui/table';
import { Skeleton } from '../components/ui/skeleton';

import { EmptyState } from '../components/ui/empty-state';
import { useNavigate } from 'react-router-dom';
import { useSearchParams, useLocation } from 'react-router-dom';
import { Users, Globe, Search, Filter, Plus, ArrowDownUp, Clock, Archive, CircleDot, Building, Search as SearchIcon } from 'lucide-react';
import { LeadStatusBadge } from '../components/status/LeadStatusBadge.js';
import { PriorityBadge } from '../components/pipeline/PriorityBadge.js';
import { ConfirmDialogTrigger } from '../components/dialog/ConfirmDialogTrigger.js';
import { LEAD_PRIORITIES, PRIORITY_LABELS, type PipelineData } from '../lib/pipeline.js';
import { safeExternalUrl } from '../lib/utils.js';

interface Lead {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  status: string;
  priority: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
  updatedBy: string | null;
}

interface LeadsListResponse {
  leads: Lead[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface FilterParams {
  search: string;
  status: string;
  priority: string;
  industry: string;
  location: string;
  sort: string;
  includeArchived: boolean;
}

interface LeadsDashboardStats {
  totalActive: number;
  newLeads: number;
  researchingLeads: number;
  reviewedLeads: number;
  archivedLeads: number;
}

export default function LeadsDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const archiveLead = async (id: string, businessName: string) => {
    try {
      await api.patch(`/leads/${id}/archive`);
      toast({
        title: 'Lead archived',
        description: `Lead "${businessName}" has been archived.`,
        variant: 'success',
      });
      loadLeads();
    } catch (err: any) {
      toast({
        title: 'Error archiving lead',
        description: err.message || 'Unable to archive lead.',
        variant: 'destructive',
      });
    }
  };

  const restoreLead = async (id: string, businessName: string) => {
    try {
      await api.patch(`/leads/${id}/restore`);
      toast({
        title: 'Lead restored',
        description: `Lead "${businessName}" has been restored.`,
        variant: 'success',
      });
      loadLeads();
    } catch (err: any) {
      toast({
        title: 'Error restoring lead',
        description: err.message || 'Unable to restore lead.',
        variant: 'destructive',
      });
    }
  };
  const [filters, setFilters] = useState<FilterParams>({
    search: '',
    status: '',
    priority: '',
    industry: '',
    location: '',
    sort: 'newest',
    includeArchived: false,
  });
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<LeadsDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Initialize filters from URL search params
  useEffect(() => {
    const params = {
      search: searchParams.get('search') || '',
      status: searchParams.get('status') || '',
      priority: searchParams.get('priority') || '',
      industry: searchParams.get('industry') || '',
      location: searchParams.get('location') || '',
      sort: searchParams.get('sort') || 'newest',
      includeArchived: searchParams.get('archived') === 'true',
    };
    setFilters(params);
  }, [searchParams]);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = new URLSearchParams();
      url.set('search', filters.search || '');
      if (filters.status) url.set('status', filters.status);
      if (filters.priority) url.set('priority', filters.priority);
      if (filters.industry) url.set('industry', filters.industry);
      if (filters.location) url.set('location', filters.location);
      if (filters.sort) url.set('sort', filters.sort);
      if (filters.includeArchived) url.set('includeArchived', 'true');
      const [response, pipelineResponse, allLeadsResponse] = await Promise.all([
        api.get<LeadsListResponse>(`/leads?${url.toString()}`),
        api.get<{ pipeline: PipelineData }>('/pipeline'),
        api.get<LeadsListResponse>('/leads?limit=1&includeArchived=true'),
      ]);
      setLeads(response.data.leads);
      setPagination({
        page: response.data.pagination.page,
        limit: response.data.pagination.limit,
        total: response.data.pagination.total,
        totalPages: response.data.pagination.totalPages,
      });

      // Stats come from real counts, not the current page.
      const pipeline = pipelineResponse.data.pipeline;
      const stageCount = (status: string) =>
        pipeline.stages.find((stage) => stage.status === status)?.count ?? 0;
      setStats({
        totalActive: pipeline.totalActive,
        newLeads: stageCount('NEW'),
        researchingLeads: stageCount('RESEARCHING'),
        reviewedLeads: stageCount('REVIEWED'),
        archivedLeads: Math.max(
          0,
          allLeadsResponse.data.pagination.total - pipeline.totalActive,
        ),
      });
    } catch (err: any) {
      setError(err.message || 'Failed to load leads');
      setStats({
        totalActive: 0,
        newLeads: 0,
        researchingLeads: 0,
        reviewedLeads: 0,
        archivedLeads: 0,
      });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const syncUrl = (next: FilterParams) => {
    const params = new URLSearchParams();
    if (next.search) params.set('search', next.search);
    if (next.status) params.set('status', next.status);
    if (next.priority) params.set('priority', next.priority);
    if (next.industry) params.set('industry', next.industry);
    if (next.location) params.set('location', next.location);
    if (next.sort && next.sort !== 'newest') params.set('sort', next.sort);
    if (next.includeArchived) params.set('archived', 'true');
    navigate({ pathname: '/leads', search: params.toString() }, { replace: true });
  };

  const handleFilterChange = (key: keyof FilterParams, value: string) => {
    const next = { ...filters, [key]: value || '' };
    setFilters(next);
    syncUrl(next);
  };

  const handleArchivedChange = (value: string) => {
    const next = { ...filters, includeArchived: value !== 'false' };
    setFilters(next);
    syncUrl(next);
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border-strong bg-background">
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
          <h1 className="font-display text-[22px] leading-none text-ink">
            Leads
          </h1>
          <div className="flex items-center gap-3">
            <Button variant="primary" onClick={() => navigate('/leads/new')}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add Lead
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8">
        {/* Stats Summary */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Skeleton className="h-8 w-20 rounded" />
            <Skeleton className="h-8 w-20 rounded" />
            <Skeleton className="h-8 w-20 rounded" />
            <Skeleton className="h-8 w-20 rounded" />
          </div>
        ) : stats ? (
          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            <Card padding="none">
              <div className="p-4 border-l-4 border-accent bg-accent/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      Active Leads
                    </p>
                    <p className="mt-1 font-display text-[24px] leading-none text-ink">{stats.totalActive}</p>
                  </div>
                  <Globe className="h-5 w-5 text-accent" aria-hidden="true" />
                </div>
              </div>
            </Card>
            <Card padding="none">
              <div className="p-4 border-l-4 border-status-new/30 bg-status-new/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      New
                    </p>
                    <p className="mt-1 font-display text-[24px] leading-none text-status-new">{stats.newLeads}</p>
                  </div>
                  <CircleDot className="h-5 w-5 text-status-new" aria-hidden="true" />
                </div>
              </div>
            </Card>
            <Card padding="none">
              <div className="p-4 border-l-4 border-status-researching/30 bg-status-researching/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      Researching
                    </p>
                    <p className="mt-1 font-display text-[24px] leading-none text-status-researching">{stats.researchingLeads}</p>
                  </div>
                  <SearchIcon className="h-5 w-5 text-status-researching" aria-hidden="true" />
                </div>
              </div>
            </Card>
            <Card padding="none">
              <div className="p-4 border-l-4 border-status-reviewed/30 bg-status-reviewed/10">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      Reviewed
                    </p>
                    <p className="mt-1 font-display text-[24px] leading-none text-status-reviewed">{stats.reviewedLeads}</p>
                  </div>
                  <Building className="h-5 w-5 text-status-reviewed" aria-hidden="true" />
                </div>
              </div>
            </Card>
            <Card padding="none">
              <div className="p-4 border-l-4 border-muted-strong/30 bg-muted/5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
                      Archived
                    </p>
                    <p className="mt-1 font-display text-[24px] leading-none text-muted-strong">{stats.archivedLeads}</p>
                  </div>
                  <Archive className="h-5 w-5 text-muted-strong" aria-hidden="true" />
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <EmptyState
            icon={Globe}
            title="No Leads Found"
            description="Create your first lead to get started."
          />
        )}

        {/* Filters and Search */}
        <div className="rounded-lg border border-border-strong bg-surface">
          <div className="p-4">
            <form className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="search" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Search
                </label>
                <Input
                  id="search"
                  placeholder="Search business name or website..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="status" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Status
                </label>
                <select
                  id="status"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <option value="">All statuses</option>
                  <option value="NEW">New</option>
                  <option value="RESEARCHING">Researching</option>
                  <option value="REVIEWED">Reviewed</option>
                  <option value="CONTACTED">Contacted</option>
                  <option value="FOLLOW_UP_REQUIRED">Follow-up required</option>
                  <option value="CONVERTED">Converted</option>
                  <option value="NOT_RELEVANT">Not relevant</option>
                </select>
              </div>
              <div>
                <label htmlFor="priority" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Priority
                </label>
                <select
                  id="priority"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.priority}
                  onChange={(e) => handleFilterChange('priority', e.target.value)}
                >
                  <option value="">All priorities</option>
                  {LEAD_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {PRIORITY_LABELS[priority]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="industry" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Industry
                </label>
                <select
                  id="industry"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.industry}
                  onChange={(e) => handleFilterChange('industry', e.target.value)}
                >
                  <option value="">All industries</option>
                  <option value="Technology">Technology</option>
                  <option value="Finance">Finance</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="Manufacturing">Manufacturing</option>
                  <option value="Retail">Retail</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="location" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Location
                </label>
                <select
                  id="location"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.location}
                  onChange={(e) => handleFilterChange('location', e.target.value)}
                >
                  <option value="">All locations</option>
                  <option value="New York">New York</option>
                  <option value="London">London</option>
                  <option value="San Francisco">San Francisco</option>
                  <option value="Berlin">Berlin</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="sort" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  Sort
                </label>
                <select
                  id="sort"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.sort}
                  onChange={(e) => handleFilterChange('sort', e.target.value)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="priority">Priority high to low</option>
                  <option value="name">Business name A–Z</option>
                </select>
              </div>
              <div>
                <label htmlFor="archived" className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase mb-1">
                  State
                </label>
                <select
                  id="archived"
                  className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  value={filters.includeArchived ? 'true' : 'false'}
                  onChange={(e) => handleArchivedChange(e.target.value)}
                >
                  <option value="false">Hide archived</option>
                  <option value="true">Show archived</option>
                </select>
              </div>
            </form>
          </div>
        </div>

        {/* Leads Table */}
                      <div className="min-w-[720px] rounded-lg border border-border-strong bg-surface">
              {loading ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border-strong text-muted/70">
                      <tr>
                        <td className="py-3"><Skeleton className="h-5 w-[200px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[150px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[120px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[100px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[120px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[100px] rounded" /></td>
                        <td className="py-3"><Skeleton className="h-5 w-[140px] rounded" /></td>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i} className="transition-colors">
                          <td className="py-3">
                            <Skeleton className="h-5 w-[190px] rounded" />
                            <Skeleton className="mt-1 h-3 w-[120px] rounded inline-block" />
                          </td>
                          <td>
                            <Skeleton className="h-5 w-[120px] rounded" />
                          </td>
                          <td>
                            <Skeleton className="h-5 w-[100px] rounded" />
                          </td>
                          <td>
                            <Skeleton className="h-5 w-[80px] rounded" />
                          </td>
                          <td>
                            <Skeleton className="h-6 w-[110px] rounded inline-block" />
                          </td>
                          <td>
                            <Skeleton className="h-5 w-[80px] rounded" />
                          </td>
                          <td>
                            <div className="flex gap-1">
                              <Skeleton className="h-7 w-[52px] rounded-full" />
                              <Skeleton className="h-7 w-[52px] rounded-full" />
                              <Skeleton className="h-7 w-[56px] rounded-full" />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : leads.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="No leads match your filters"
                  description="Try adjusting your search or filter criteria."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="font-medium">Business Name</TableHead>
                      <TableHead className="font-medium">Website</TableHead>
                      <TableHead className="font-medium">Industry</TableHead>
                      <TableHead className="font-medium">Location</TableHead>
                      <TableHead className="font-medium">Status</TableHead>
                      <TableHead className="font-medium">Priority</TableHead>
                      <TableHead className="font-medium">Created</TableHead>
                      <TableHead className="font-medium">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead) => (
                      <TableRow key={lead.id} className="border-b border-border/50 hover:bg-surface-strong transition-colors">
                        <TableCell>
                          <div className="font-medium">{lead.businessName}</div>
                        </TableCell>
                        <TableCell>
                          {lead.website ? (
                            safeExternalUrl(lead.website) ? (
                              <a
                                href={safeExternalUrl(lead.website)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover underline text-xs"
                              >
                                {lead.website}
                              </a>
                            ) : (
                              <span className="break-all text-xs text-muted">{lead.website}</span>
                            )
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>{lead.industry || '-'}</TableCell>
                        <TableCell>{lead.location || '-'}</TableCell>
                        <TableCell>
                          <div className="inline-flex">
                            <LeadStatusBadge status={lead.status} />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="inline-flex">
                            <PriorityBadge priority={lead.priority} />
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-muted/70 text-xs">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-auto px-2.5"
                              onClick={() => navigate(`/leads/${lead.id}`)}
                            >
                              View
                            </Button>
                            {user.role === 'ADMIN' || (user.role === 'RESEARCHER' && !lead.isArchived) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-auto px-2.5"
                                onClick={() => navigate(`/leads/${lead.id}/edit`)}
                              >
                                Edit
                              </Button>
                            )}

                            {!lead.isArchived && user.role === 'ADMIN' && (
                              <ConfirmDialogTrigger
                                isOpen={false}
                                onOpenChange={() => {}}
                                title="Archive lead"
                                description={`Move “${lead.businessName}” out of the active leads list. You can restore it later.`}
                                confirmLabel="Archive"
                                destructive
                                onConfirm={() => archiveLead(lead.id, lead.businessName)}
                              >
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="w-auto px-2.5 text-danger/80 hover:text-danger hover:bg-danger/10"
                                >
                                  Archive
                                </Button>
                              </ConfirmDialogTrigger>
                            )}

                            {lead.isArchived && user.role === 'ADMIN' && (
                              <ConfirmDialogTrigger
                                isOpen={false}
                                onOpenChange={() => {}}
                                title="Restore lead"
                                description={`Add “${lead.businessName}” back to the active leads list.`}
                                confirmLabel="Restore"
                                onConfirm={() => restoreLead(lead.id, lead.businessName)}
                              >
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="w-auto px-2.5 text-accent/80 hover:text-accent hover:bg-accent/10"
                                >
                                  Restore
                                </Button>
                              </ConfirmDialogTrigger>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
      </main>
    </div>
  );
}

