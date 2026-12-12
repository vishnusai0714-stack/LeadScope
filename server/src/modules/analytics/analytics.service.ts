import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { LeadPriority, LeadStatus } from '../leads/leads.service.js';
import {
  ANALYTICS_RANGES,
  ANALYTICS_RANGE_LABELS,
  type AnalyticsFilters,
} from './analytics.schema.js';

export const LEAD_STATUS_ORDER: LeadStatus[] = [
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
];

export const LEAD_PRIORITY_ORDER: LeadPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const FOLLOW_UP_STATUS_ORDER = ['PENDING', 'COMPLETED', 'CANCELLED'] as const;
const FOLLOW_UP_PRIORITY_ORDER = ['LOW', 'MEDIUM', 'HIGH'] as const;
const SOURCE_TYPE_ORDER = [
  'COMPANY_WEBSITE',
  'LINKEDIN',
  'BUSINESS_DIRECTORY',
  'SEARCH_ENGINE',
  'SOCIAL_MEDIA',
  'NEWS_ARTICLE',
  'REFERRAL',
  'OTHER',
] as const;
const NOTE_TYPE_ORDER = [
  'GENERAL',
  'BUSINESS_OVERVIEW',
  'WEBSITE_OBSERVATION',
  'TECHNOLOGY_OBSERVATION',
  'SERVICE_OPPORTUNITY',
  'VERIFICATION_REQUIRED',
] as const;
const CONFIDENCE_ORDER = ['LOW', 'MEDIUM', 'HIGH'] as const;
const VERIFICATION_ORDER = ['VERIFIED', 'UNVERIFIED', 'NEEDS_REVIEW'] as const;

const STAGE_TRANSITIONS: Array<{ from: LeadStatus; to: LeadStatus }> = [
  { from: 'NEW', to: 'RESEARCHING' },
  { from: 'RESEARCHING', to: 'REVIEWED' },
  { from: 'REVIEWED', to: 'CONTACTED' },
  { from: 'CONTACTED', to: 'FOLLOW_UP_REQUIRED' },
  { from: 'FOLLOW_UP_REQUIRED', to: 'CONVERTED' },
];

export interface ResolvedRange {
  preset: NonNullable<AnalyticsFilters['range']>;
  from: Date | null;
  to: Date | null;
  label: string;
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** All preset boundaries are UTC, so a server timezone cannot move a bucket. */
export function resolveDateRange(filters: AnalyticsFilters): ResolvedRange {
  const preset = filters.range ?? 'all';
  const now = new Date();

  if (preset === 'all') {
    return { preset, from: null, to: null, label: ANALYTICS_RANGE_LABELS.all };
  }

  if (preset === 'custom') {
    if (!filters.from || !filters.to) {
      return { preset, from: null, to: null, label: ANALYTICS_RANGE_LABELS.custom };
    }
    const from = startOfUtcDay(filters.from);
    const to = endOfUtcDay(filters.to);
    return {
      preset,
      from,
      to,
      label: `${formatDate(from)} – ${formatDate(to)}`,
    };
  }

  if (preset === '7d' || preset === '30d' || preset === '90d') {
    const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
    const from = startOfUtcDay(addUtcDays(now, -(days - 1)));
    return { preset, from, to: endOfUtcDay(now), label: ANALYTICS_RANGE_LABELS[preset] };
  }

  if (preset === 'this_month') {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return { preset, from, to: endOfUtcDay(now), label: ANALYTICS_RANGE_LABELS.this_month };
  }

  if (preset === 'prev_month') {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
    return { preset, from, to, label: ANALYTICS_RANGE_LABELS.prev_month };
  }

  const from = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  return { preset, from, to: endOfUtcDay(now), label: ANALYTICS_RANGE_LABELS.this_year };
}

function dateFilter(range: ResolvedRange): Prisma.DateTimeFilter | undefined {
  if (!range.from && !range.to) return undefined;
  return {
    ...(range.from ? { gte: range.from } : {}),
    ...(range.to ? { lte: range.to } : {}),
  };
}

/**
 * Lead attribute filters without a creation-date bound. Research and follow-up
 * rows use their own creation date, so older leads can still add new activity
 * inside the selected period.
 */
function leadAttributeWhere(filters: AnalyticsFilters): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {};
  if (filters.industry) where.industry = filters.industry;
  if (filters.location) where.location = filters.location;
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.researcherId) where.createdById = filters.researcherId;
  if (filters.serviceCategoryId) {
    where.services = { some: { serviceCategoryId: filters.serviceCategoryId } };
  }
  return where;
}

export function leadScope(filters: AnalyticsFilters, includeDate = true): Prisma.LeadWhereInput {
  const where = leadAttributeWhere(filters);
  const range = resolveDateRange(filters);
  if (includeDate) {
    const createdAt = dateFilter(range);
    if (createdAt) where.createdAt = createdAt;
  }
  return where;
}

function followUpScope(filters: AnalyticsFilters): Prisma.FollowUpWhereInput {
  const range = resolveDateRange(filters);
  const where: Prisma.FollowUpWhereInput = {
    lead: leadAttributeWhere(filters),
  };
  const createdAt = dateFilter(range);
  if (createdAt) where.createdAt = createdAt;
  if (filters.followUpStatus) where.status = filters.followUpStatus;
  return where;
}

interface ResearchRecordScope {
  lead: Prisma.LeadWhereInput;
  createdAt?: Prisma.DateTimeFilter;
}

function researchRecordScope(filters: AnalyticsFilters): ResearchRecordScope {
  const range = resolveDateRange(filters);
  const createdAt = dateFilter(range);
  return {
    lead: leadAttributeWhere(filters),
    ...(createdAt ? { createdAt } : {}),
  };
}

function pct(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function roundDays(ms: number): number {
  return Math.round((ms / (24 * 60 * 60 * 1000)) * 100) / 100;
}

type BucketMode = 'day' | 'month';

function bucketMode(from: Date, to: Date): BucketMode {
  const days = Math.max(0, (to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
  return days <= 62 ? 'day' : 'month';
}

function bucketKey(date: Date, mode: BucketMode): string {
  return date.toISOString().slice(0, mode === 'day' ? 10 : 7);
}

function buildBuckets(from: Date, to: Date, mode: BucketMode): string[] {
  const buckets: string[] = [];
  if (from.getTime() > to.getTime()) return buckets;
  if (mode === 'day') {
    let cursor = startOfUtcDay(from);
    const last = startOfUtcDay(to);
    while (cursor.getTime() <= last.getTime() && buckets.length < 400) {
      buckets.push(bucketKey(cursor, mode));
      cursor = addUtcDays(cursor, 1);
    }
    return buckets;
  }

  let cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 1));
  while (cursor.getTime() <= last.getTime() && buckets.length < 240) {
    buckets.push(bucketKey(cursor, mode));
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return buckets;
}

function earliest(dates: Date[]): Date | null {
  let result: Date | null = null;
  for (const date of dates) {
    if (!result || date.getTime() < result.getTime()) result = date;
  }
  return result;
}

/** Use the explicit range, or the first stored record for an all-time view. */
function seriesBounds(
  range: ResolvedRange,
  earliestDate: Date | null,
): { from: Date; to: Date; mode: BucketMode } | null {
  if (range.from && range.to) {
    return { from: range.from, to: range.to, mode: bucketMode(range.from, range.to) };
  }
  if (!earliestDate) return null;
  const now = new Date();
  const start = startOfUtcDay(earliestDate);
  return { from: start, to: endOfUtcDay(now), mode: bucketMode(start, now) };
}

function dateSeries(
  bounds: { from: Date; to: Date; mode: BucketMode },
  rows: Array<{ date: Date; count?: number }>,
): Array<{ bucket: string; count: number }> {
  const buckets = buildBuckets(bounds.from, bounds.to, bounds.mode);
  const counts = new Map(buckets.map((bucket) => [bucket, 0]));
  for (const row of rows) {
    const key = bucketKey(row.date, bounds.mode);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + (row.count ?? 1));
  }
  return buckets.map((bucket) => ({ bucket, count: counts.get(bucket) ?? 0 }));
}

function statusCount(
  rows: Array<{ status: LeadStatus; _count: { _all: number } }>,
  status: LeadStatus,
): number {
  return rows.find((row) => row.status === status)?._count._all ?? 0;
}

export interface KpiOverview {
  range: ResolvedRange;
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

export async function getOverview(filters: AnalyticsFilters): Promise<KpiOverview> {
  const range = resolveDateRange(filters);
  const leadWhere = leadScope(filters);
  const followWhere = followUpScope(filters);
  const researchWhere = researchRecordScope(filters);
  const now = new Date();

  const [
    totalLeads,
    activeLeads,
    archivedLeads,
    convertedLeads,
    highPriorityLeads,
    followUpGroups,
    pendingOverdue,
    pendingUpcoming,
    totalSources,
    verifiedSources,
    totalNotes,
  ] = await Promise.all([
    prisma.lead.count({ where: leadWhere }),
    prisma.lead.count({ where: { ...leadWhere, isArchived: false } }),
    prisma.lead.count({ where: { ...leadWhere, isArchived: true } }),
    prisma.lead.count({ where: { ...leadWhere, status: 'CONVERTED' } }),
    prisma.lead.count({ where: { ...leadWhere, priority: { in: ['HIGH', 'URGENT'] } } }),
    prisma.followUp.groupBy({
      by: ['status'],
      where: followWhere,
      _count: { _all: true },
    }),
    prisma.followUp.count({
      where: { ...followWhere, status: 'PENDING', dueAt: { lt: now } },
    }),
    prisma.followUp.count({
      where: { ...followWhere, status: 'PENDING', dueAt: { gte: now } },
    }),
    prisma.leadSource.count({ where: researchWhere }),
    prisma.leadSource.count({
      where: { ...researchWhere, verificationStatus: 'VERIFIED' },
    }),
    prisma.researchNote.count({ where: researchWhere }),
  ]);

  const followCount = (status: (typeof FOLLOW_UP_STATUS_ORDER)[number]): number =>
    followUpGroups.find((row) => row.status === status)?._count._all ?? 0;

  return {
    range,
    totalLeads,
    activeLeads,
    archivedLeads,
    convertedLeads,
    conversionRate: pct(convertedLeads, totalLeads),
    highPriorityLeads,
    totalFollowUps: followUpGroups.reduce((sum, row) => sum + row._count._all, 0),
    pendingFollowUps: followCount('PENDING'),
    overdueFollowUps: pendingOverdue,
    upcomingFollowUps: pendingUpcoming,
    completedFollowUps: followCount('COMPLETED'),
    cancelledFollowUps: followCount('CANCELLED'),
    totalSources,
    verifiedSources,
    totalNotes,
  };
}

export interface LeadAnalytics {
  range: ResolvedRange;
  totalLeads: number;
  byStatus: Array<{ status: LeadStatus; count: number }>;
  byPriority: Array<{ priority: LeadPriority; count: number }>;
  byIndustry: Array<{ name: string; count: number }>;
  byLocation: Array<{ name: string; count: number }>;
  byServiceCategory: Array<{ id: string; name: string; count: number }>;
  trend: Array<{ bucket: string; created: number; converted: number }>;
  recentLeads: Array<{
    id: string;
    businessName: string;
    status: LeadStatus;
    priority: LeadPriority;
    industry: string | null;
    location: string | null;
    isArchived: boolean;
    createdAt: Date;
  }>;
}

export async function getLeadAnalytics(filters: AnalyticsFilters): Promise<LeadAnalytics> {
  const range = resolveDateRange(filters);
  const leadWhere = leadScope(filters);
  const attributes = leadAttributeWhere(filters);

  const [totalLeads, byStatusRows, byPriorityRows, byIndustryRows, byLocationRows, categories, leadDates, conversionRows, recentLeads] =
    await Promise.all([
      prisma.lead.count({ where: leadWhere }),
      prisma.lead.groupBy({ by: ['status'], where: leadWhere, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ['priority'], where: leadWhere, _count: { _all: true } }),
      prisma.lead.groupBy({
        by: ['industry'],
        where: { ...leadWhere, industry: filters.industry ?? { not: null } },
        _count: { _all: true },
        orderBy: { _count: { industry: 'desc' } },
        take: 20,
      }),
      prisma.lead.groupBy({
        by: ['location'],
        where: { ...leadWhere, location: filters.location ?? { not: null } },
        _count: { _all: true },
        orderBy: { _count: { location: 'desc' } },
        take: 20,
      }),
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      }),
      prisma.lead.findMany({ where: leadWhere, select: { createdAt: true } }),
      prisma.leadStatusHistory.findMany({
        where: {
          newStatus: 'CONVERTED',
          lead: attributes,
          ...(range.from || range.to
            ? {
                changedAt: {
                  ...(range.from ? { gte: range.from } : {}),
                  ...(range.to ? { lte: range.to } : {}),
                },
              }
            : {}),
        },
        select: { leadId: true, changedAt: true },
        orderBy: { changedAt: 'asc' },
      }),
      prisma.lead.findMany({
        where: leadWhere,
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          businessName: true,
          status: true,
          priority: true,
          industry: true,
          location: true,
          isArchived: true,
          createdAt: true,
        },
      }),
    ]);

  const serviceCounts = await prisma.leadService.groupBy({
    by: ['serviceCategoryId'],
    where: { lead: leadWhere },
    _count: { _all: true },
  });
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  const conversionByLead = new Map<string, Date>();
  for (const row of conversionRows) {
    const current = conversionByLead.get(row.leadId);
    if (!current || row.changedAt.getTime() < current.getTime()) {
      conversionByLead.set(row.leadId, row.changedAt);
    }
  }

  const bounds = seriesBounds(range, earliest(leadDates.map((lead) => lead.createdAt)));
  const trend = bounds
    ? (() => {
        const buckets = buildBuckets(bounds.from, bounds.to, bounds.mode);
        const created = new Map(buckets.map((bucket) => [bucket, 0]));
        const converted = new Map(buckets.map((bucket) => [bucket, 0]));
        for (const lead of leadDates) {
          const key = bucketKey(lead.createdAt, bounds.mode);
          if (created.has(key)) created.set(key, (created.get(key) ?? 0) + 1);
        }
        for (const changedAt of conversionByLead.values()) {
          const key = bucketKey(changedAt, bounds.mode);
          if (converted.has(key)) converted.set(key, (converted.get(key) ?? 0) + 1);
        }
        return buckets.map((bucket) => ({
          bucket,
          created: created.get(bucket) ?? 0,
          converted: converted.get(bucket) ?? 0,
        }));
      })()
    : [];

  return {
    range,
    totalLeads,
    byStatus: LEAD_STATUS_ORDER.map((status) => ({
      status,
      count: statusCount(byStatusRows, status),
    })),
    byPriority: LEAD_PRIORITY_ORDER.map((priority) => ({
      priority,
      count: byPriorityRows.find((row) => row.priority === priority)?._count._all ?? 0,
    })),
    byIndustry: byIndustryRows
      .filter((row): row is typeof row & { industry: string } => Boolean(row.industry))
      .map((row) => ({ name: row.industry, count: row._count._all })),
    byLocation: byLocationRows
      .filter((row): row is typeof row & { location: string } => Boolean(row.location))
      .map((row) => ({ name: row.location, count: row._count._all })),
    byServiceCategory: serviceCounts
      .map((row) => ({
        id: row.serviceCategoryId,
        name: categoryNames.get(row.serviceCategoryId) ?? 'Unknown category',
        count: row._count._all,
      }))
      .sort((a, b) => b.count - a.count),
    trend,
    recentLeads,
  };
}

export interface PipelineAnalytics {
  range: ResolvedRange;
  activeLeads: number;
  archivedExcluded: number;
  historicalLeads: number;
  byStage: Array<{ status: LeadStatus; count: number; percentage: number }>;
  highPriorityByStage: Array<{ status: LeadStatus; count: number }>;
  stageConversions: Array<{
    from: LeadStatus;
    to: LeadStatus;
    numerator: number;
    denominator: number;
    rate: number;
  }>;
  stageDurations: Array<{
    status: LeadStatus;
    averageDays: number | null;
    samples: number;
  }>;
}

interface HistoryRow {
  leadId: string;
  newStatus: LeadStatus;
  changedAt: Date;
  lead: { createdAt: Date };
}

export async function getPipelineAnalytics(
  filters: AnalyticsFilters,
): Promise<PipelineAnalytics> {
  const range = resolveDateRange(filters);
  const leadWhere = leadScope(filters);
  const activeWhere: Prisma.LeadWhereInput = { ...leadWhere, isArchived: false };

  const [activeLeads, archivedExcluded, byStageRows, highPriorityRows, history] =
    await Promise.all([
      prisma.lead.count({ where: activeWhere }),
      prisma.lead.count({ where: { ...leadWhere, isArchived: true } }),
      prisma.lead.groupBy({ by: ['status'], where: activeWhere, _count: { _all: true } }),
      prisma.lead.groupBy({
        by: ['status'],
        where: { ...activeWhere, priority: { in: ['HIGH', 'URGENT'] } },
        _count: { _all: true },
      }),
      prisma.leadStatusHistory.findMany({
        where: { lead: activeWhere },
        select: {
          leadId: true,
          newStatus: true,
          changedAt: true,
          lead: { select: { createdAt: true } },
        },
        orderBy: [{ leadId: 'asc' }, { changedAt: 'asc' }],
      }),
    ]);

  const reached = new Map<LeadStatus, Set<string>>();
  for (const status of LEAD_STATUS_ORDER) reached.set(status, new Set());
  const historyByLead = new Map<string, HistoryRow[]>();
  for (const row of history as HistoryRow[]) {
    reached.get(row.newStatus)?.add(row.leadId);
    const rows = historyByLead.get(row.leadId) ?? [];
    rows.push(row);
    historyByLead.set(row.leadId, rows);
  }

  const historicalLeads = historyByLead.size;
  const stageConversions = STAGE_TRANSITIONS.map((pair) => {
    const denominator =
      pair.from === 'NEW' ? historicalLeads : (reached.get(pair.from)?.size ?? 0);
    const numerator = reached.get(pair.to)?.size ?? 0;
    return { ...pair, numerator, denominator, rate: pct(numerator, denominator) };
  });

  const durationTotals = new Map<LeadStatus, { total: number; samples: number }>();
  const now = new Date();
  const addDuration = (status: LeadStatus, start: Date, end: Date) => {
    const ms = end.getTime() - start.getTime();
    if (ms < 0) return;
    const current = durationTotals.get(status) ?? { total: 0, samples: 0 };
    current.total += ms;
    current.samples += 1;
    durationTotals.set(status, current);
  };

  for (const rows of historyByLead.values()) {
    const first = rows[0];
    if (!first) continue;
    if (first.newStatus !== 'NEW') addDuration('NEW', first.lead.createdAt, first.changedAt);
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      if (!row) continue;
      const next = rows[index + 1];
      addDuration(row.newStatus, row.changedAt, next?.changedAt ?? now);
    }
  }

  return {
    range,
    activeLeads,
    archivedExcluded,
    historicalLeads,
    byStage: LEAD_STATUS_ORDER.map((status) => {
      const count = statusCount(byStageRows, status);
      return { status, count, percentage: pct(count, activeLeads) };
    }),
    highPriorityByStage: LEAD_STATUS_ORDER.map((status) => ({
      status,
      count: highPriorityRows.find((row) => row.status === status)?._count._all ?? 0,
    })),
    stageConversions,
    stageDurations: LEAD_STATUS_ORDER.map((status) => {
      const entry = durationTotals.get(status);
      return {
        status,
        averageDays: entry && entry.samples > 0 ? roundDays(entry.total / entry.samples) : null,
        samples: entry?.samples ?? 0,
      };
    }),
  };
}

export interface FollowUpAnalytics {
  range: ResolvedRange;
  total: number;
  pending: number;
  completed: number;
  cancelled: number;
  overdue: number;
  upcoming: number;
  completionRate: number;
  byPriority: Array<{ priority: (typeof FOLLOW_UP_PRIORITY_ORDER)[number]; count: number }>;
  byAssignee: Array<{
    userId: string | null;
    name: string;
    email: string | null;
    count: number;
  }>;
  trend: Array<{ bucket: string; created: number; completed: number }>;
}

export async function getFollowUpAnalytics(
  filters: AnalyticsFilters,
): Promise<FollowUpAnalytics> {
  const range = resolveDateRange(filters);
  const where = followUpScope(filters);
  const now = new Date();

  const [statusRows, priorityRows, assigneeRows, overdue, upcoming, trendRows] =
    await Promise.all([
      prisma.followUp.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.followUp.groupBy({ by: ['priority'], where, _count: { _all: true } }),
      prisma.followUp.groupBy({
        by: ['assignedToId'],
        where,
        _count: { _all: true },
        orderBy: { _count: { assignedToId: 'desc' } },
      }),
      prisma.followUp.count({ where: { ...where, status: 'PENDING', dueAt: { lt: now } } }),
      prisma.followUp.count({ where: { ...where, status: 'PENDING', dueAt: { gte: now } } }),
      prisma.followUp.findMany({
        where,
        select: { createdAt: true, completedAt: true },
      }),
    ]);

  const countFor = (status: (typeof FOLLOW_UP_STATUS_ORDER)[number]): number =>
    statusRows.find((row) => row.status === status)?._count._all ?? 0;
  const total = statusRows.reduce((sum, row) => sum + row._count._all, 0);
  const completed = countFor('COMPLETED');

  const userIds = assigneeRows
    .map((row) => row.assignedToId)
    .filter((id): id is string => Boolean(id));
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, fullName: true, email: true },
      })
    : [];
  const usersById = new Map(users.map((user) => [user.id, user]));

  const bounds = seriesBounds(
    range,
    earliest(trendRows.map((row) => row.createdAt)),
  );
  const trend = bounds
    ? (() => {
        const buckets = buildBuckets(bounds.from, bounds.to, bounds.mode);
        const created = new Map(buckets.map((bucket) => [bucket, 0]));
        const completedMap = new Map(buckets.map((bucket) => [bucket, 0]));
        for (const row of trendRows) {
          const createdKey = bucketKey(row.createdAt, bounds.mode);
          if (created.has(createdKey)) created.set(createdKey, (created.get(createdKey) ?? 0) + 1);
          if (row.completedAt) {
            const completedKey = bucketKey(row.completedAt, bounds.mode);
            if (completedMap.has(completedKey)) {
              completedMap.set(completedKey, (completedMap.get(completedKey) ?? 0) + 1);
            }
          }
        }
        return buckets.map((bucket) => ({
          bucket,
          created: created.get(bucket) ?? 0,
          completed: completedMap.get(bucket) ?? 0,
        }));
      })()
    : [];

  return {
    range,
    total,
    pending: countFor('PENDING'),
    completed,
    cancelled: countFor('CANCELLED'),
    overdue,
    upcoming,
    completionRate: pct(completed, total),
    byPriority: FOLLOW_UP_PRIORITY_ORDER.map((priority) => ({
      priority,
      count: priorityRows.find((row) => row.priority === priority)?._count._all ?? 0,
    })),
    byAssignee: assigneeRows.map((row) => {
      if (!row.assignedToId) {
        return { userId: null, name: 'Unassigned', email: null, count: row._count._all };
      }
      const user = usersById.get(row.assignedToId);
      return {
        userId: row.assignedToId,
        name: user?.fullName ?? 'Unknown user',
        email: user?.email ?? null,
        count: row._count._all,
      };
    }),
    trend,
  };
}

export interface ResearchAnalytics {
  range: ResolvedRange;
  totalSources: number;
  verifiedSources: number;
  totalNotes: number;
  totalServices: number;
  sourcesByType: Array<{ type: (typeof SOURCE_TYPE_ORDER)[number]; count: number }>;
  sourceVerification: Array<{
    status: (typeof VERIFICATION_ORDER)[number];
    count: number;
  }>;
  notesByType: Array<{ type: (typeof NOTE_TYPE_ORDER)[number]; count: number }>;
  serviceConfidence: Array<{ confidence: (typeof CONFIDENCE_ORDER)[number]; count: number }>;
  serviceVerification: Array<{
    status: (typeof VERIFICATION_ORDER)[number];
    count: number;
  }>;
  trend: Array<{ bucket: string; sources: number; notes: number; services: number }>;
}

export async function getResearchAnalytics(
  filters: AnalyticsFilters,
): Promise<ResearchAnalytics> {
  const range = resolveDateRange(filters);
  const baseWhere = researchRecordScope(filters);

  const [sourceTotal, sourceVerified, noteTotal, serviceTotal, sourceTypeRows, sourceVerificationRows, noteTypeRows, confidenceRows, serviceVerificationRows, sourceDates, noteDates, serviceDates] =
    await Promise.all([
      prisma.leadSource.count({ where: baseWhere }),
      prisma.leadSource.count({ where: { ...baseWhere, verificationStatus: 'VERIFIED' } }),
      prisma.researchNote.count({ where: baseWhere }),
      prisma.leadService.count({ where: baseWhere }),
      prisma.leadSource.groupBy({
        by: ['sourceType'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.leadSource.groupBy({
        by: ['verificationStatus'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.researchNote.groupBy({
        by: ['noteType'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.leadService.groupBy({
        by: ['confidence'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.leadService.groupBy({
        by: ['verificationStatus'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.leadSource.findMany({ where: baseWhere, select: { createdAt: true } }),
      prisma.researchNote.findMany({ where: baseWhere, select: { createdAt: true } }),
      prisma.leadService.findMany({ where: baseWhere, select: { createdAt: true } }),
    ]);

  const allDates = [...sourceDates, ...noteDates, ...serviceDates].map((row) => row.createdAt);
  const bounds = seriesBounds(range, earliest(allDates));
  const trend = bounds
    ? (() => {
        const buckets = buildBuckets(bounds.from, bounds.to, bounds.mode);
        const sources = new Map(buckets.map((bucket) => [bucket, 0]));
        const notes = new Map(buckets.map((bucket) => [bucket, 0]));
        const services = new Map(buckets.map((bucket) => [bucket, 0]));
        for (const row of sourceDates) {
          const key = bucketKey(row.createdAt, bounds.mode);
          if (sources.has(key)) sources.set(key, (sources.get(key) ?? 0) + 1);
        }
        for (const row of noteDates) {
          const key = bucketKey(row.createdAt, bounds.mode);
          if (notes.has(key)) notes.set(key, (notes.get(key) ?? 0) + 1);
        }
        for (const row of serviceDates) {
          const key = bucketKey(row.createdAt, bounds.mode);
          if (services.has(key)) services.set(key, (services.get(key) ?? 0) + 1);
        }
        return buckets.map((bucket) => ({
          bucket,
          sources: sources.get(bucket) ?? 0,
          notes: notes.get(bucket) ?? 0,
          services: services.get(bucket) ?? 0,
        }));
      })()
    : [];

  return {
    range,
    totalSources: sourceTotal,
    verifiedSources: sourceVerified,
    totalNotes: noteTotal,
    totalServices: serviceTotal,
    sourcesByType: SOURCE_TYPE_ORDER.map((type) => ({
      type,
      count: sourceTypeRows.find((row) => row.sourceType === type)?._count._all ?? 0,
    })),
    sourceVerification: VERIFICATION_ORDER.map((status) => ({
      status,
      count:
        sourceVerificationRows.find((row) => row.verificationStatus === status)?._count._all ?? 0,
    })),
    notesByType: NOTE_TYPE_ORDER.map((type) => ({
      type,
      count: noteTypeRows.find((row) => row.noteType === type)?._count._all ?? 0,
    })),
    serviceConfidence: CONFIDENCE_ORDER.map((confidence) => ({
      confidence,
      count: confidenceRows.find((row) => row.confidence === confidence)?._count._all ?? 0,
    })),
    serviceVerification: VERIFICATION_ORDER.map((status) => ({
      status,
      count:
        serviceVerificationRows.find((row) => row.verificationStatus === status)?._count._all ?? 0,
    })),
    trend,
  };
}

export interface AnalyticsFilterOptions {
  ranges: Array<{ value: string; label: string }>;
  industries: string[];
  locations: string[];
  serviceCategories: Array<{ id: string; name: string }>;
  researchers: Array<{ id: string; fullName: string; email: string }>;
}

export async function getFilterOptions(): Promise<AnalyticsFilterOptions> {
  const [industries, locations, serviceCategories, researchers] = await Promise.all([
    prisma.lead.findMany({
      where: { industry: { not: null } },
      distinct: ['industry'],
      select: { industry: true },
      orderBy: { industry: 'asc' },
    }),
    prisma.lead.findMany({
      where: { location: { not: null } },
      distinct: ['location'],
      select: { location: true },
      orderBy: { location: 'asc' },
    }),
    prisma.serviceCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true, email: true },
      orderBy: { fullName: 'asc' },
    }),
  ]);

  return {
    ranges: ANALYTICS_RANGES.map((value) => ({
      value,
      label: ANALYTICS_RANGE_LABELS[value],
    })),
    industries: industries
      .map((row) => row.industry)
      .filter((value): value is string => Boolean(value)),
    locations: locations
      .map((row) => row.location)
      .filter((value): value is string => Boolean(value)),
    serviceCategories,
    researchers,
  };
}

/** Human-readable filter list used on reports. */
export function describeFilters(filters: AnalyticsFilters, range: ResolvedRange): string {
  const parts = [range.label];
  if (filters.industry) parts.push(`Industry: ${filters.industry}`);
  if (filters.location) parts.push(`Location: ${filters.location}`);
  if (filters.status) parts.push(`Status: ${filters.status.replaceAll('_', ' ')}`);
  if (filters.priority) parts.push(`Priority: ${filters.priority}`);
  if (filters.serviceCategoryId) parts.push('Service category filter applied');
  if (filters.researcherId) parts.push('Lead owner filter applied');
  if (filters.followUpStatus) parts.push(`Follow-up status: ${filters.followUpStatus}`);
  return parts.join(' · ');
}
