import type { LeadPriority } from './pipeline.js';

export const ANALYTICS_RANGES = [
  '7d',
  '30d',
  '90d',
  'this_month',
  'prev_month',
  'this_year',
  'all',
  'custom',
] as const;

export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const RANGE_LABELS: Record<AnalyticsRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  this_month: 'This month',
  prev_month: 'Previous month',
  this_year: 'This year',
  all: 'All time',
  custom: 'Custom range',
};

export const LEAD_STATUS_OPTIONS = [
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
] as const;

export type AnalyticsLeadStatus = (typeof LEAD_STATUS_OPTIONS)[number];

export interface AnalyticsFilters {
  range: AnalyticsRange;
  from?: string;
  to?: string;
  industry?: string;
  location?: string;
  status?: AnalyticsLeadStatus;
  priority?: LeadPriority;
  serviceCategoryId?: string;
  researcherId?: string;
  followUpStatus?: 'PENDING' | 'COMPLETED' | 'CANCELLED';
}

export interface AppliedRange {
  preset: AnalyticsRange;
  from: string | null;
  to: string | null;
  label: string;
}

export interface KpiOverview {
  range: AppliedRange;
  totalLeads: number;
  activeLeads: number;
  archivedLeads: number;
  convertedLeads: number;
  conversionRate: number;
  highPriorityLeads: number;
  totalFollowUps: number;
  pendingFollowUps: number;
  overdueFollowUps: number;
  upcomingFollowUps: number;
  completedFollowUps: number;
  cancelledFollowUps: number;
  totalSources: number;
  verifiedSources: number;
  totalNotes: number;
}

export interface LeadAnalytics {
  range: AppliedRange;
  totalLeads: number;
  byStatus: Array<{ status: AnalyticsLeadStatus; count: number }>;
  byPriority: Array<{ priority: LeadPriority; count: number }>;
  byIndustry: Array<{ name: string; count: number }>;
  byLocation: Array<{ name: string; count: number }>;
  byServiceCategory: Array<{ id: string; name: string; count: number }>;
  trend: Array<{ bucket: string; created: number; converted: number }>;
  recentLeads: Array<{
    id: string;
    businessName: string;
    status: AnalyticsLeadStatus;
    priority: LeadPriority;
    industry: string | null;
    location: string | null;
    isArchived: boolean;
    createdAt: string;
  }>;
}

export interface PipelineAnalytics {
  range: AppliedRange;
  activeLeads: number;
  archivedExcluded: number;
  historicalLeads: number;
  byStage: Array<{ status: AnalyticsLeadStatus; count: number; percentage: number }>;
  highPriorityByStage: Array<{ status: AnalyticsLeadStatus; count: number }>;
  stageConversions: Array<{
    from: AnalyticsLeadStatus;
    to: AnalyticsLeadStatus;
    numerator: number;
    denominator: number;
    rate: number;
  }>;
  stageDurations: Array<{
    status: AnalyticsLeadStatus;
    averageDays: number | null;
    samples: number;
  }>;
}

export interface FollowUpAnalytics {
  range: AppliedRange;
  total: number;
  pending: number;
  completed: number;
  cancelled: number;
  overdue: number;
  upcoming: number;
  completionRate: number;
  byPriority: Array<{ priority: 'LOW' | 'MEDIUM' | 'HIGH'; count: number }>;
  byAssignee: Array<{
    userId: string | null;
    name: string;
    email: string | null;
    count: number;
  }>;
  trend: Array<{ bucket: string; created: number; completed: number }>;
}

export interface ResearchAnalytics {
  range: AppliedRange;
  totalSources: number;
  verifiedSources: number;
  totalNotes: number;
  totalServices: number;
  sourcesByType: Array<{ type: string; count: number }>;
  sourceVerification: Array<{ status: string; count: number }>;
  notesByType: Array<{ type: string; count: number }>;
  serviceConfidence: Array<{ confidence: string; count: number }>;
  serviceVerification: Array<{ status: string; count: number }>;
  trend: Array<{ bucket: string; sources: number; notes: number; services: number }>;
}

export interface AnalyticsData {
  overview: KpiOverview;
  leads: LeadAnalytics;
  pipeline: PipelineAnalytics;
  followUps: FollowUpAnalytics;
  research: ResearchAnalytics;
  options: AnalyticsFilterOptions;
}

export interface AnalyticsFilterOptions {
  ranges: Array<{ value: string; label: string }>;
  industries: string[];
  locations: string[];
  serviceCategories: Array<{ id: string; name: string }>;
  researchers: Array<{ id: string; fullName: string; email: string }>;
}

export type ReportType =
  | 'LEAD_SUMMARY'
  | 'PIPELINE_PERFORMANCE'
  | 'FOLLOW_UP'
  | 'RESEARCH_ACTIVITY'
  | 'LEAD_DETAILS';

export const REPORT_TYPES: Array<{ value: ReportType; label: string; description: string }> = [
  {
    value: 'LEAD_SUMMARY',
    label: 'Lead Summary Report',
    description: 'Lead totals, status, priority and industry breakdown.',
  },
  {
    value: 'PIPELINE_PERFORMANCE',
    label: 'Pipeline Performance Report',
    description: 'Stage counts, conversions and time in each stage.',
  },
  {
    value: 'FOLLOW_UP',
    label: 'Follow-up Report',
    description: 'Due, completed, cancelled and overdue follow-ups.',
  },
  {
    value: 'RESEARCH_ACTIVITY',
    label: 'Research Activity Report',
    description: 'Sources, notes and service research by type.',
  },
  {
    value: 'LEAD_DETAILS',
    label: 'Lead Details Report',
    description: 'One lead with research, follow-ups and status history.',
  },
];

export const STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  RESEARCHING: 'Researching',
  REVIEWED: 'Reviewed',
  CONTACTED: 'Contacted',
  FOLLOW_UP_REQUIRED: 'Follow-up Required',
  CONVERTED: 'Converted',
  NOT_RELEVANT: 'Not Relevant',
};

export const STATUS_COLORS: Record<string, string> = {
  NEW: '#969696',
  RESEARCHING: '#4c98b9',
  REVIEWED: '#8f8f8f',
  CONTACTED: '#ffffff',
  FOLLOW_UP_REQUIRED: '#f13a2c',
  CONVERTED: '#da291c',
  NOT_RELEVANT: '#666666',
};

export const CHART_COLORS = [
  '#da291c',
  '#969696',
  '#ffffff',
  '#666666',
  '#b01e0a',
  '#8f8f8f',
  '#f13a2c',
  '#303030',
];

export const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#303030',
  border: '1px solid #3c3c3c',
  borderRadius: '0px',
  fontSize: '12px',
  color: '#ffffff',
} as const;

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replaceAll('_', ' ');
}

export function typeLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function analyticsQuery(filters: AnalyticsFilters): string {
  const params = new URLSearchParams();
  params.set('range', filters.range);
  if (filters.range === 'custom') {
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
  }
  if (filters.industry) params.set('industry', filters.industry);
  if (filters.location) params.set('location', filters.location);
  if (filters.status) params.set('status', filters.status);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.serviceCategoryId) params.set('serviceCategoryId', filters.serviceCategoryId);
  if (filters.researcherId) params.set('researcherId', filters.researcherId);
  if (filters.followUpStatus) params.set('followUpStatus', filters.followUpStatus);
  return params.toString();
}

export function filterCount(filters: AnalyticsFilters): number {
  return [
    filters.industry,
    filters.location,
    filters.status,
    filters.priority,
    filters.serviceCategoryId,
    filters.researcherId,
    filters.followUpStatus,
  ].filter(Boolean).length;
}

function shortUtcDate(value: string): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function appliedRangeLabel(filters: AnalyticsFilters): string {
  if (filters.range === 'custom' && filters.from && filters.to) {
    return `${shortUtcDate(filters.from)} – ${shortUtcDate(filters.to)}`;
  }
  return RANGE_LABELS[filters.range];
}

export function filterSummary(
  filters: AnalyticsFilters,
  options: AnalyticsFilterOptions | null,
): string {
  const parts = [appliedRangeLabel(filters)];
  if (filters.industry) parts.push(filters.industry);
  if (filters.location) parts.push(filters.location);
  if (filters.status) parts.push(statusLabel(filters.status));
  if (filters.priority) parts.push(`${filters.priority} priority`);
  if (filters.serviceCategoryId) {
    parts.push(
      options?.serviceCategories.find((item) => item.id === filters.serviceCategoryId)?.name ??
        'Selected service',
    );
  }
  if (filters.researcherId) {
    parts.push(
      options?.researchers.find((item) => item.id === filters.researcherId)?.fullName ??
        'Selected owner',
    );
  }
  if (filters.followUpStatus) parts.push(`${filters.followUpStatus} follow-ups`);
  return parts.join(' · ');
}

export function formatBucket(value: string): string {
  if (value.length === 7) {
    const date = new Date(`${value}-01T00:00:00Z`);
    return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  const date = new Date(`${value}T00:00:00Z`);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatPercent(value: number): string {
  return `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`;
}
