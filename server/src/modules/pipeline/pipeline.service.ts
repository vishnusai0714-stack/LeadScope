import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { LeadPriority, LeadStatus } from '../leads/leads.service.js';

export const PIPELINE_STATUS_ORDER: LeadStatus[] = [
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
];

export const PIPELINE_PRIORITY_ORDER: LeadPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export interface PipelineCard {
  id: string;
  businessName: string;
  industry: string | null;
  location: string | null;
  status: LeadStatus;
  priority: LeadPriority;
  updatedAt: Date;
  services: Array<{ id: string; name: string; slug: string }>;
  nextFollowUp: {
    id: string;
    title: string;
    dueAt: Date;
    priority: string;
  } | null;
  openFollowUpCount: number;
  hasOverdueFollowUp: boolean;
}

export interface PipelineStage {
  status: LeadStatus;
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

const pipelineLeadInclude = {
  services: {
    include: {
      serviceCategory: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
  followUps: {
    where: { status: 'PENDING', isArchived: false },
    orderBy: { dueAt: 'asc' },
    take: 1,
    select: { id: true, title: true, dueAt: true, priority: true },
  },
  _count: {
    select: {
      followUps: { where: { status: 'PENDING', isArchived: false } },
    },
  },
} satisfies Prisma.LeadInclude;

/** Active leads grouped by their existing status. Counts are real row counts. */
export async function getPipelineData(): Promise<PipelineData> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const [leads, overdueFollowUps, dueTodayFollowUps] = await Promise.all([
    prisma.lead.findMany({
      where: { isArchived: false },
      include: pipelineLeadInclude,
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    }),
    prisma.followUp.count({
      where: {
        status: 'PENDING',
        isArchived: false,
        dueAt: { lt: now },
        lead: { isArchived: false },
      },
    }),
    prisma.followUp.count({
      where: {
        status: 'PENDING',
        isArchived: false,
        dueAt: { gte: startOfToday, lte: endOfToday },
        lead: { isArchived: false },
      },
    }),
  ]);

  const cards: PipelineCard[] = leads.map((lead) => {
    const next = lead.followUps[0] ?? null;
    return {
      id: lead.id,
      businessName: lead.businessName,
      industry: lead.industry,
      location: lead.location,
      status: lead.status,
      priority: lead.priority,
      updatedAt: lead.updatedAt,
      services: lead.services.map((service) => ({
        id: service.id,
        name: service.serviceCategory.name,
        slug: service.serviceCategory.slug,
      })),
      nextFollowUp: next
        ? {
            id: next.id,
            title: next.title,
            dueAt: next.dueAt,
            priority: next.priority,
          }
        : null,
      openFollowUpCount: lead._count.followUps,
      hasOverdueFollowUp: next ? next.dueAt.getTime() < now.getTime() : false,
    };
  });

  const stages = PIPELINE_STATUS_ORDER.map((status) => {
    const stageLeads = cards.filter((lead) => lead.status === status);
    return { status, count: stageLeads.length, leads: stageLeads };
  });

  const priorityDistribution = PIPELINE_PRIORITY_ORDER.map((priority) => ({
    priority,
    count: cards.filter((lead) => lead.priority === priority).length,
  }));

  return {
    totalActive: cards.length,
    stages,
    priorityDistribution,
    overdueFollowUps,
    dueTodayFollowUps,
  };
}
