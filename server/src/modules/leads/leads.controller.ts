import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';
import type { LeadStatus } from './leads.service.js';
import {
  leadCreateSchema,
  leadUpdateSchema,
  listLeadsSchema,
  updateLeadStatusSchema,
  updateLeadPrioritySchema,
  type ListLeadsParams,
  type LeadUpdateDto,
} from './leads.schema.js';
import {
  createLead,
  updateLead,
  listLeads,
  checkDuplicate,
  changeLeadStatus,
  changeLeadPriority,
  getLeadStatusHistory,
} from './leads.service.js';

export const listLeadsHandler = asyncHandler(async (req: Request, res: Response) => {
  const parsed = listLeadsSchema.safeParse(req.query);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'query';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', true, { details });
  }

  const params: ListLeadsParams = {
    page: parsed.data.page,
    limit: parsed.data.limit,
    search: parsed.data.search,
    status: parsed.data.status,
    priority: parsed.data.priority,
    industry: parsed.data.industry,
    location: parsed.data.location,
    sort: parsed.data.sort,
    includeArchived: parsed.data.includeArchived,
  };
  const userId = (req.user as { id?: string })?.id;

  const result = await listLeads(params, userId);
  res.json({ data: result });
});

export const getLeadHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const userId = (req.user as { id?: string })?.id;

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, email: true, role: true } },
      updatedBy: { select: { id: true, email: true, role: true } },
    },
  });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const user = (req.user as { role?: string })!;
  if (user.role !== 'ADMIN' && user.role !== 'RESEARCHER') {
    throw new AppError('Insufficient permissions', 403, 'FORBIDDEN');
  }

  res.json({ data: { lead } });
});

export const createLeadHandler = asyncHandler(async (req: Request, res: Response) => {
  const parsed = leadCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const { businessName, website, industry, location, description, status, priority, allowDuplicate } = parsed.data;
  const userId = (req.user as { id?: string })?.id;

  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const lead = await createLead(
    {
      businessName,
      website: website ?? undefined,
      industry,
      location,
      description,
      status,
      priority,
      allowDuplicate,
    },
    userId,
  );
  res.status(201).json({ data: { lead } });
});

export const updateLeadHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const parsed = leadUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const userId = (req.user as { id?: string })?.id;

  // Keep omitted fields as undefined. Converting them to null would erase
  // existing values when a client sends a partial update.
  const updateData: LeadUpdateDto = {
    businessName: parsed.data.businessName,
    website: parsed.data.website,
    industry: parsed.data.industry,
    location: parsed.data.location,
    description: parsed.data.description,
    status: parsed.data.status,
    priority: parsed.data.priority,
    priorityReason: parsed.data.priorityReason,
    allowDuplicate: parsed.data.allowDuplicate,
  };

  // Provide explicit type annotation for updateData to satisfy TypeScript.
  const lead = await updateLead(id, updateData, userId!);
  res.json({ data: { lead } });
});

export const updateLeadStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const parsed = updateLeadStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const userId = (req.user as { id?: string })?.id;
  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const result = await changeLeadStatus(id, parsed.data.status, parsed.data.reason, userId);
  res.json({ data: result });
});

export const updateLeadPriorityHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const parsed = updateLeadPrioritySchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const userId = (req.user as { id?: string })?.id;
  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const lead = await changeLeadPriority(id, parsed.data.priority, parsed.data.reason, userId);
  res.json({ data: { lead } });
});

export const getLeadStatusHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const history = await getLeadStatusHistory(id);
  res.json({ data: { history } });
});

export const archiveLeadHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const userId = (req.user as { id?: string })?.id;

  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const existingLead = await prisma.lead.findUnique({ where: { id } });
  if (!existingLead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: { isArchived: true, archivedAt: new Date() },
  });
  res.json({ data: { lead } });
});

export const restoreLeadHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const userId = (req.user as { id?: string })?.id;

  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const existingLead = await prisma.lead.findUnique({ where: { id } });
  if (!existingLead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: { isArchived: false, archivedAt: null },
  });
  res.json({ data: { lead } });
});

export function mapMatchType(type: string | undefined): 'exact' | 'domain' | 'similar' {
  if (type === 'domain') return 'domain';
  if (type === 'approximate' || type === 'similar') return 'similar';
  return 'exact';
}

export function duplicateResponse(data: {
  id?: string;
  businessName?: string;
  website?: string | null;
  industry?: string | null;
  location?: string | null;
  type?: string;
  existingBusinessName?: string;
  reason?: string;
  similarity?: number | null;
} | null) {
  if (!data) return null;
  return {
    id: data.id ?? '',
    businessName: data.businessName ?? data.existingBusinessName ?? '',
    website: data.website ?? null,
    industry: data.industry ?? null,
    location: data.location ?? null,
    matchType: mapMatchType(data.type),
    similarity: typeof data.similarity === 'number' ? data.similarity : 1,
    reason: data.reason ?? 'Similar business name or website found',
  };
}

// GET /api/leads/check-duplicate - Check typed values before a lead exists.
export const checkDuplicateHandler = asyncHandler(async (req: Request, res: Response) => {
  const businessName = typeof req.query.businessName === 'string' ? req.query.businessName : '';
  const website = typeof req.query.website === 'string' ? req.query.website : undefined;
  const excludeLeadId = typeof req.query.excludeLeadId === 'string' && req.query.excludeLeadId
    ? req.query.excludeLeadId
    : undefined;
  if (!businessName.trim()) {
    return res.json({ data: { duplicate: null } });
  }
  const userId = (req.user as { id?: string })?.id;
  const duplicate = await checkDuplicate(businessName, website, userId, excludeLeadId);
  res.json({ data: { duplicate: duplicateResponse(duplicate) } });
});

export const getLeadDuplicatesHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  // The form sends the typed values. Use them when present.
  const typedName = typeof req.query.businessName === 'string' ? req.query.businessName : '';
  const typedWebsite = typeof req.query.website === 'string' ? req.query.website : undefined;
  if (typedName.trim()) {
    const userId = (req.user as { id?: string })?.id;
    const duplicate = await checkDuplicate(typedName, typedWebsite, userId, id);
    return res.json({ data: { duplicate: duplicateResponse(duplicate) } });
  }

  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  const duplicates = await prisma.lead.findMany({
    where: {
      isArchived: false,
      id: { not: id },
      OR: [
        { businessName: { equals: lead.businessName, mode: 'insensitive' as const } },
        { website: { equals: lead.website, mode: 'insensitive' as const } },
      ],
    },
    take: 5,
  });

  if (duplicates.length === 0) {
    return res.json({ data: { duplicates: null, warning: null } });
  }

  const firstDuplicate = duplicates[0]!;
  const mappedDuplicates = duplicates.map((d) => ({
    id: d.id,
    businessName: d.businessName,
    website: d.website,
    industry: d.industry,
    location: d.location,
    status: d.status,
    isArchived: d.isArchived,
    createdBy: d.createdById,
    updatedBy: d.updatedById,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));

  res.json({
    data: {
      duplicates: mappedDuplicates,
      warning: {
        existingBusinessName: firstDuplicate.businessName,
        reason: 'Similar business name or website found',
        type: 'exact',
      },
    },
  });
});
