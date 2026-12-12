export type LeadPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type FollowUpStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export type FollowUpPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface WorkflowUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
}

export interface FollowUpLead {
  id: string;
  businessName: string;
  status: string;
  priority: LeadPriority;
  isArchived: boolean;
}

export interface FollowUp {
  id: string;
  leadId: string;
  title: string;
  description: string | null;
  dueAt: string;
  status: FollowUpStatus;
  priority: FollowUpPriority;
  assignedToId: string | null;
  createdById: string;
  completedAt: string | null;
  completedById: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lead: FollowUpLead;
  assignedTo: WorkflowUser | null;
  createdBy: WorkflowUser;
  completedBy: WorkflowUser | null;
}

export interface FollowUpSummary {
  totalPending: number;
  dueToday: number;
  upcoming: number;
  overdue: number;
  completedRecently: number;
}

export interface FollowUpPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FollowUpListResult {
  followUps: FollowUp[];
  pagination: FollowUpPagination;
}

export interface FollowUpListFilters {
  status?: FollowUpStatus | '';
  priority?: FollowUpPriority | '';
  assignedToId?: string;
  leadId?: string;
  overdue?: boolean;
  upcoming?: boolean;
  from?: string;
  to?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
}

export interface StatusHistoryEntry {
  id: string;
  leadId: string;
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  changedAt: string;
  changedById: string;
  changedBy: {
    id: string;
    email: string;
    fullName: string;
  };
}

export interface PipelineCard {
  id: string;
  businessName: string;
  industry: string | null;
  location: string | null;
  status: string;
  priority: LeadPriority;
  updatedAt: string;
  services: Array<{ id: string; name: string; slug: string }>;
  nextFollowUp: {
    id: string;
    title: string;
    dueAt: string;
    priority: FollowUpPriority;
  } | null;
  openFollowUpCount: number;
  hasOverdueFollowUp: boolean;
}

export interface PipelineStage {
  status: string;
  count: number;
  leads: PipelineCard[];
}

export interface PipelineData {
  totalActive: number;
  stages: PipelineStage[];
  priorityDistribution: Array<{ priority: LeadPriority; count: number }>;
  overdueFollowUps: number;
  dueTodayFollowUps: number;
}

export const LEAD_PRIORITIES: LeadPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
export const FOLLOW_UP_PRIORITIES: FollowUpPriority[] = ['LOW', 'MEDIUM', 'HIGH'];
export const FOLLOW_UP_STATUSES: FollowUpStatus[] = ['PENDING', 'COMPLETED', 'CANCELLED'];
export const PIPELINE_STATUSES = [
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
] as const;

export const PRIORITY_LABELS: Record<LeadPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const FOLLOW_UP_PRIORITY_LABELS: Record<FollowUpPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

export const FOLLOW_UP_STATUS_LABELS: Record<FollowUpStatus, string> = {
  PENDING: 'Pending',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function priorityLabel(priority: string): string {
  return PRIORITY_LABELS[priority as LeadPriority] ?? priority;
}

export function followUpPriorityLabel(priority: string): string {
  return FOLLOW_UP_PRIORITY_LABELS[priority as FollowUpPriority] ?? priority;
}

export function followUpStatusLabel(status: string): string {
  return FOLLOW_UP_STATUS_LABELS[status as FollowUpStatus] ?? status;
}

export function isFollowUpOverdue(followUp: FollowUp): boolean {
  return followUp.status === 'PENDING' && new Date(followUp.dueAt).getTime() < Date.now();
}

export function isFollowUpDueToday(followUp: FollowUp): boolean {
  if (followUp.status !== 'PENDING') return false;
  const due = new Date(followUp.dueAt);
  const now = new Date();
  return (
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate()
  );
}

export function formatDueDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDueDateShort(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/** Convert an ISO date to a value accepted by <input type="datetime-local">. */
export function toDateTimeLocal(value: string | Date): string {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function defaultFollowUpDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return toDateTimeLocal(date);
}

export function dueDateInputToIso(value: string): string {
  return new Date(value).toISOString();
}

/** Build the query string used by the follow-ups list. */
export function followUpQuery(filters: FollowUpListFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.assignedToId) params.set('assignedToId', filters.assignedToId);
  if (filters.leadId) params.set('leadId', filters.leadId);
  if (filters.overdue) params.set('overdue', 'true');
  if (filters.upcoming) params.set('upcoming', 'true');
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.includeArchived) params.set('includeArchived', 'true');
  params.set('page', String(filters.page ?? 1));
  params.set('limit', String(filters.limit ?? 15));
  return params.toString();
}

export function priorityPillClass(priority: string): string {
  switch (priority) {
    case 'URGENT':
      return 'border-danger/40 bg-danger/10 text-danger';
    case 'HIGH':
      return 'border-warning/40 bg-warning/10 text-warning';
    case 'MEDIUM':
      return 'border-accent/30 bg-accent/10 text-accent';
    default:
      return 'border-border-strong bg-surface-strong text-muted';
  }
}
