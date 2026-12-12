import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { toCsv, type CsvValue } from '../../lib/csv.js';
import {
  getFollowUpAnalytics,
  getLeadAnalytics,
  getOverview,
  getPipelineAnalytics,
  getResearchAnalytics,
  leadScope,
  resolveDateRange,
  type FollowUpAnalytics,
  type LeadAnalytics,
  type PipelineAnalytics,
  type ResearchAnalytics,
} from '../analytics/analytics.service.js';
import {
  analyticsFiltersSchema,
  type AnalyticsFilters,
  type ReportPdfInput,
} from '../analytics/analytics.schema.js';
import { generatePdfReport, type LeadDetailPdfData } from './pdf-report.js';

export type CsvReportKind = 'leads' | 'follow-ups' | 'research';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseSelectedIds(raw: string | undefined): string[] | undefined {
  if (!raw) return undefined;
  const ids = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (ids.length === 0) return undefined;
  if (ids.length > 500) {
    throw new AppError('Select no more than 500 records', 400, 'TOO_MANY_IDS');
  }
  if (ids.some((id) => !UUID_RE.test(id))) {
    throw new AppError('One or more selected record IDs are invalid', 400, 'INVALID_IDS');
  }
  return [...new Set(ids)];
}

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString() : '';
}

function reportFilename(kind: CsvReportKind): string {
  return `leadscope-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
}

export async function createCsvExport(
  kind: CsvReportKind,
  filters: AnalyticsFilters,
  ids?: string[],
): Promise<{ csv: string; filename: string }> {
  if (kind === 'leads') {
    return { csv: await leadsCsv(filters, ids), filename: reportFilename('leads') };
  }
  if (kind === 'follow-ups') {
    return { csv: await followUpsCsv(filters), filename: reportFilename('follow-ups') };
  }
  return { csv: await researchCsv(filters), filename: reportFilename('research') };
}

async function leadsCsv(filters: AnalyticsFilters, ids?: string[]): Promise<string> {
  const where: Prisma.LeadWhereInput = { ...leadScope(filters) };
  if (ids && ids.length > 0) where.id = { in: ids };

  const leads = await prisma.lead.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      businessName: true,
      website: true,
      industry: true,
      location: true,
      description: true,
      status: true,
      priority: true,
      createdAt: true,
      updatedAt: true,
      isArchived: true,
      createdBy: { select: { fullName: true, email: true } },
      services: {
        select: { serviceCategory: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      },
      sources: {
        select: { verificationStatus: true, researchedAt: true, createdAt: true },
      },
      followUps: {
        where: { isArchived: false },
        select: { status: true, dueAt: true },
        orderBy: { dueAt: 'asc' },
      },
    },
  });

  const now = Date.now();
  const headers = [
    'Business name',
    'Website',
    'Industry',
    'Location',
    'Description',
    'Status',
    'Priority',
    'Owner name',
    'Owner email',
    'Service categories',
    'Source count',
    'Verified source count',
    'Latest research date',
    'Pending follow-ups',
    'Overdue follow-ups',
    'Next follow-up due',
    'Archived',
    'Created date',
    'Updated date',
  ];

  const rows: CsvValue[][] = leads.map((lead) => {
    const pending = lead.followUps.filter((followUp) => followUp.status === 'PENDING');
    const overdue = pending.filter((followUp) => followUp.dueAt.getTime() < now);
    const researchDates = lead.sources.map((source) =>
      Math.max(source.researchedAt.getTime(), source.createdAt.getTime()),
    );
    return [
      lead.businessName,
      lead.website,
      lead.industry,
      lead.location,
      lead.description,
      lead.status,
      lead.priority,
      lead.createdBy.fullName,
      lead.createdBy.email,
      lead.services.map((service) => service.serviceCategory.name).join('; '),
      lead.sources.length,
      lead.sources.filter((source) => source.verificationStatus === 'VERIFIED').length,
      researchDates.length ? new Date(Math.max(...researchDates)).toISOString() : '',
      pending.length,
      overdue.length,
      pending[0]?.dueAt ? iso(pending[0].dueAt) : '',
      lead.isArchived ? 'Yes' : 'No',
      iso(lead.createdAt),
      iso(lead.updatedAt),
    ];
  });

  return toCsv(headers, rows);
}

async function followUpsCsv(filters: AnalyticsFilters): Promise<string> {
  const range = resolveDateRange(filters);
  const leadWhere: Prisma.LeadWhereInput = {};
  if (filters.status) leadWhere.status = filters.status;
  if (filters.priority) leadWhere.priority = filters.priority;
  if (filters.industry) leadWhere.industry = filters.industry;
  if (filters.location) leadWhere.location = filters.location;
  if (filters.researcherId) leadWhere.createdById = filters.researcherId;
  if (filters.serviceCategoryId) {
    leadWhere.services = { some: { serviceCategoryId: filters.serviceCategoryId } };
  }
  const where: Prisma.FollowUpWhereInput = { lead: leadWhere };
  if (filters.followUpStatus) where.status = filters.followUpStatus;
  if (range.from || range.to) {
    where.createdAt = {
      ...(range.from ? { gte: range.from } : {}),
      ...(range.to ? { lte: range.to } : {}),
    };
  }

  const followUps = await prisma.followUp.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      title: true,
      description: true,
      status: true,
      priority: true,
      dueAt: true,
      completedAt: true,
      createdAt: true,
      updatedAt: true,
      isArchived: true,
      lead: { select: { businessName: true, status: true, industry: true, location: true } },
      assignedTo: { select: { fullName: true, email: true } },
      createdBy: { select: { fullName: true, email: true } },
      completedBy: { select: { fullName: true, email: true } },
    },
  });

  const headers = [
    'Lead',
    'Lead status',
    'Lead industry',
    'Lead location',
    'Follow-up title',
    'Description',
    'Status',
    'Priority',
    'Due date',
    'Assignee name',
    'Assignee email',
    'Created by',
    'Completed at',
    'Completed by',
    'Archived',
    'Created date',
    'Updated date',
  ];

  const rows: CsvValue[][] = followUps.map((followUp) => [
    followUp.lead.businessName,
    followUp.lead.status,
    followUp.lead.industry,
    followUp.lead.location,
    followUp.title,
    followUp.description,
    followUp.status,
    followUp.priority,
    iso(followUp.dueAt),
    followUp.assignedTo?.fullName,
    followUp.assignedTo?.email,
    followUp.createdBy.email,
    iso(followUp.completedAt),
    followUp.completedBy?.email,
    followUp.isArchived ? 'Yes' : 'No',
    iso(followUp.createdAt),
    iso(followUp.updatedAt),
  ]);

  return toCsv(headers, rows);
}

interface ResearchExportRow {
  type: string;
  lead: string;
  name: string;
  category: string;
  verification: string;
  confidence: string;
  author: string;
  date: Date;
  url: string;
}

async function researchCsv(filters: AnalyticsFilters): Promise<string> {
  const range = resolveDateRange(filters);
  const createdAt = range.from || range.to
    ? {
        ...(range.from ? { gte: range.from } : {}),
        ...(range.to ? { lte: range.to } : {}),
      }
    : undefined;
  const leadWhere: Prisma.LeadWhereInput = {};
  if (filters.industry) leadWhere.industry = filters.industry;
  if (filters.location) leadWhere.location = filters.location;
  if (filters.status) leadWhere.status = filters.status;
  if (filters.priority) leadWhere.priority = filters.priority;
  if (filters.researcherId) leadWhere.createdById = filters.researcherId;
  if (filters.serviceCategoryId) {
    leadWhere.services = { some: { serviceCategoryId: filters.serviceCategoryId } };
  }

  const [sources, notes, services] = await Promise.all([
    prisma.leadSource.findMany({
      where: { lead: leadWhere, ...(createdAt ? { createdAt } : {}) },
      select: {
        sourceName: true,
        sourceType: true,
        sourceUrl: true,
        verificationStatus: true,
        researchedAt: true,
        createdAt: true,
        lead: { select: { businessName: true } },
        createdBy: { select: { email: true } },
      },
    }),
    prisma.researchNote.findMany({
      where: { lead: leadWhere, ...(createdAt ? { createdAt } : {}) },
      select: {
        title: true,
        noteType: true,
        verificationStatus: true,
        createdAt: true,
        lead: { select: { businessName: true } },
        createdBy: { select: { email: true } },
      },
    }),
    prisma.leadService.findMany({
      where: { lead: leadWhere, ...(createdAt ? { createdAt } : {}) },
      select: {
        confidence: true,
        verificationStatus: true,
        createdAt: true,
        lead: { select: { businessName: true } },
        serviceCategory: { select: { name: true } },
        createdBy: { select: { email: true } },
      },
    }),
  ]);

  const rows: ResearchExportRow[] = [
    ...sources.map((source) => ({
      type: 'SOURCE',
      lead: source.lead.businessName,
      name: source.sourceName,
      category: source.sourceType,
      verification: source.verificationStatus,
      confidence: '',
      author: source.createdBy.email,
      date: source.researchedAt,
      url: source.sourceUrl ?? '',
    })),
    ...notes.map((note) => ({
      type: 'NOTE',
      lead: note.lead.businessName,
      name: note.title,
      category: note.noteType,
      verification: note.verificationStatus,
      confidence: '',
      author: note.createdBy.email,
      date: note.createdAt,
      url: '',
    })),
    ...services.map((service) => ({
      type: 'SERVICE',
      lead: service.lead.businessName,
      name: service.serviceCategory.name,
      category: service.serviceCategory.name,
      verification: service.verificationStatus,
      confidence: service.confidence,
      author: service.createdBy.email,
      date: service.createdAt,
      url: '',
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const headers = [
    'Record type',
    'Lead',
    'Name',
    'Category or type',
    'Verification',
    'Confidence',
    'Author email',
    'Research date',
    'URL',
  ];
  return toCsv(
    headers,
    rows.map((row) => [
      row.type,
      row.lead,
      row.name,
      row.category,
      row.verification,
      row.confidence,
      row.author,
      iso(row.date),
      row.url,
    ]),
  );
}

async function getLeadDetail(
  leadId: string,
  filters: AnalyticsFilters,
): Promise<LeadDetailPdfData> {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, ...leadScope(filters) },
    include: {
      createdBy: { select: { fullName: true, email: true } },
      services: {
        include: { serviceCategory: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      },
      sources: {
        select: {
          sourceName: true,
          sourceType: true,
          verificationStatus: true,
          researchedAt: true,
        },
        orderBy: { researchedAt: 'desc' },
      },
      researchNotes: {
        select: { title: true, noteType: true, verificationStatus: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      },
      followUps: {
        select: { title: true, status: true, priority: true, dueAt: true },
        where: { isArchived: false },
        orderBy: { dueAt: 'asc' },
      },
      statusHistory: {
        select: {
          previousStatus: true,
          newStatus: true,
          reason: true,
          changedAt: true,
          changedBy: { select: { email: true } },
        },
        orderBy: { changedAt: 'asc' },
      },
    },
  });

  if (!lead) {
    throw new AppError(
      'That lead does not match the selected filters',
      404,
      'LEAD_NOT_FOUND',
    );
  }

  return {
    id: lead.id,
    businessName: lead.businessName,
    website: lead.website,
    industry: lead.industry,
    location: lead.location,
    description: lead.description,
    status: lead.status,
    priority: lead.priority,
    isArchived: lead.isArchived,
    ownerName: lead.createdBy.fullName,
    ownerEmail: lead.createdBy.email,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    services: lead.services.map((service) => service.serviceCategory.name),
    sources: lead.sources.map((source) => ({
      name: source.sourceName,
      type: source.sourceType,
      verification: source.verificationStatus,
      date: source.researchedAt.toISOString(),
    })),
    notes: lead.researchNotes.map((note) => ({
      title: note.title,
      type: note.noteType,
      verification: note.verificationStatus,
      date: note.createdAt.toISOString(),
    })),
    followUps: lead.followUps.map((followUp) => ({
      title: followUp.title,
      status: followUp.status,
      priority: followUp.priority,
      dueAt: followUp.dueAt.toISOString(),
    })),
    history: lead.statusHistory.map((entry) => ({
      previousStatus: entry.previousStatus,
      newStatus: entry.newStatus,
      reason: entry.reason,
      changedAt: entry.changedAt.toISOString(),
      changedBy: entry.changedBy.email,
    })),
  };
}

export async function createPdfReport(input: ReportPdfInput): Promise<Buffer> {
  const filters = analyticsFiltersSchema.parse(input.filters ?? {});
  const range = resolveDateRange(filters);
  const overview = await getOverview(filters);
  let leadAnalytics: LeadAnalytics | undefined;
  let pipelineAnalytics: PipelineAnalytics | undefined;
  let followUpAnalytics: FollowUpAnalytics | undefined;
  let researchAnalytics: ResearchAnalytics | undefined;
  let leadDetail: LeadDetailPdfData | undefined;

  if (input.reportType === 'LEAD_SUMMARY' || input.reportType === 'LEAD_DETAILS') {
    leadAnalytics = await getLeadAnalytics(filters);
  }
  if (input.reportType === 'PIPELINE_PERFORMANCE') {
    pipelineAnalytics = await getPipelineAnalytics(filters);
  }
  if (input.reportType === 'FOLLOW_UP') {
    followUpAnalytics = await getFollowUpAnalytics(filters);
  }
  if (input.reportType === 'RESEARCH_ACTIVITY') {
    researchAnalytics = await getResearchAnalytics(filters);
  }
  if (input.reportType === 'LEAD_DETAILS' && input.leadId) {
    leadDetail = await getLeadDetail(input.leadId, filters);
  }

  return generatePdfReport({
    reportType: input.reportType,
    filters,
    range,
    overview,
    leadAnalytics,
    pipelineAnalytics,
    followUpAnalytics,
    researchAnalytics,
    leadDetail,
  });
}
