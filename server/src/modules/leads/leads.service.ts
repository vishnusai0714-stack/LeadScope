import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { logLeadActivity } from '../../lib/lead-activity.js';
import type { LeadCreateInput, LeadUpdateDto } from './leads.schema.js';

export type LeadStatus = 'NEW' | 'RESEARCHING' | 'REVIEWED' | 'CONTACTED' | 'FOLLOW_UP_REQUIRED' | 'CONVERTED' | 'NOT_RELEVANT';
export type LeadPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'New',
  RESEARCHING: 'Researching',
  REVIEWED: 'Reviewed',
  CONTACTED: 'Contacted',
  FOLLOW_UP_REQUIRED: 'Follow-up required',
  CONVERTED: 'Converted',
  NOT_RELEVANT: 'Not relevant',
};

export const LEAD_PRIORITY_LABELS: Record<LeadPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export interface Lead {
  id: string;
  businessName: string;
  normalizedBusinessName: string;
  website?: string;
  normalizedDomain?: string;
  industry?: string;
  location?: string;
  description?: string;
  status: LeadStatus;
  priority: LeadPriority;
  priorityReason?: string | null;
  isArchived: boolean;
  createdById: string;
  updatedById?: string | null;
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date | null;
  createdBy?: {
    id: string;
    email: string;
    role: string;
  };
  updatedBy?: {
    id: string;
    email: string;
    role: string;
  };
}

export interface ListLeadsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  priority?: string;
  industry?: string;
  location?: string;
  sort?: 'newest' | 'oldest' | 'priority' | 'name';
  includeArchived?: boolean;
}

export interface ListLeadsResult {
  leads: Lead[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function listLeads(params: ListLeadsParams, userId?: string): Promise<ListLeadsResult> {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    priority,
    industry,
    location,
    sort = 'newest',
    includeArchived = false,
  } = params;

  // Build where clause
  const where: Prisma.LeadWhereInput = {};

  // Exclude archived leads by default
  if (!includeArchived) {
    where.isArchived = false;
  }

  // Add filters
  if (search) {
    where.OR = [
      { businessName: { contains: search, mode: 'insensitive' as const } },
      { normalizedBusinessName: { contains: search, mode: 'insensitive' as const } },
    ];
  }

  if (status) {
    where.status = status as LeadStatus;
  }

  if (priority) {
    where.priority = priority as LeadPriority;
  }

  if (industry) {
    where.industry = industry;
  }

  if (location) {
    where.location = location;
  }

  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        createdBy: {
          select: { id: true, email: true, role: true },
        },
      },
      orderBy:
        sort === 'priority'
          ? [{ priority: 'desc' }, { createdAt: 'desc' }]
          : sort === 'name'
            ? [{ businessName: 'asc' }]
            : { createdAt: sort === 'oldest' ? 'asc' : 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    leads: leads.map(formatLead),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getLeadById(id: string, userId?: string): Promise<Lead | null> {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      createdBy: {
        select: { id: true, email: true, role: true },
      },
    },
  });

  if (!lead) return null;
  return formatLead(lead);
}

export async function createLead(
  data: LeadCreateInput & { allowDuplicate?: boolean },
  userId: string,
): Promise<Lead> {
  // Run duplicate detection unless the user already saw the warning and continued.
  const duplicate = data.allowDuplicate
    ? null
    : await checkDuplicate(
    data.businessName,
    data.website,
    userId,
  );

  if (duplicate) {
    throw new AppError(
      `Potential duplicate detected: ${duplicate.existingBusinessName} (${duplicate.reason})`,
      409,
      'DUPLICATE_DETECTED',
      true,
      { duplicate: duplicate },
    );
  }

  // Normalize business name and domain
  const normalizedBusinessName = normalizeBusinessName(data.businessName);
  const normalizedDomain = data.website
    ? normalizeDomain(data.website)
    : undefined;

  const lead = await prisma.lead.create({
    data: {
      businessName: data.businessName,
      normalizedBusinessName,
      website: data.website,
      normalizedDomain,
      industry: data.industry,
      location: data.location,
      description: data.description,
      status: data.status ?? 'NEW',
      priority: data.priority ?? 'MEDIUM',
      isArchived: false,
      createdById: userId,
      updatedById: userId,
    },
    include: {
      createdBy: {
        select: { id: true, email: true, role: true },
      },
    },
  });

  return formatLead(lead);
}

export async function updateLead(
  id: string,
  data: {
    businessName?: string | null;
    website?: string | null;
    industry?: string | null;
    location?: string | null;
    description?: string | null;
    status?: string | null;
    priority?: string | null;
    priorityReason?: string | null;
    allowDuplicate?: boolean | null;
  },
  userId: string,
): Promise<Lead> {
  // Explicitly assert the type of data.status for use in the update.
  const status = data.status as LeadStatus | undefined;
  const priority = data.priority as LeadPriority | undefined;
  // Check if business name or website is being changed
  const existingLead = await prisma.lead.findUnique({
    where: { id },
    select: {
      businessName: true,
      website: true,
      normalizedBusinessName: true,
      normalizedDomain: true,
      status: true,
      priority: true,
    },
  });

  if (!existingLead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  // Build normalized fields if relevant fields are changing
  const updateData: Prisma.LeadUncheckedUpdateInput = {};

  // Only update fields that differ from the current values.
  // `data` fields may be `string | null | undefined`; the comparison
  // handles both `null` (explicit clear) and `undefined` (not provided).

  if (data.businessName !== undefined && data.businessName !== null) {
    if (data.businessName !== existingLead.businessName) {
      updateData.businessName = data.businessName;
      updateData.normalizedBusinessName = normalizeBusinessName(data.businessName ?? '');
    }
  }

  if (data.website !== undefined) {
    if (data.website === null) {
      updateData.website = null;
      updateData.normalizedDomain = null;
    } else if (data.website !== existingLead.website) {
      updateData.website = data.website;
      updateData.normalizedDomain = normalizeDomain(data.website);
    }
  }

  if (data.industry !== undefined) updateData.industry = data.industry;
  if (data.location !== undefined) updateData.location = data.location;
  if (data.description !== undefined) updateData.description = data.description;
  if (status) {
    updateData.status = status;
  }
  if (priority) {
    updateData.priority = priority;
  }
  if (data.priorityReason !== undefined) {
    updateData.priorityReason = data.priorityReason;
  }

  // Run duplicate detection only when a name or website value is supplied and
  // actually changes. Omitted fields must not trigger a false duplicate check.
  const nameChanged =
    data.businessName !== undefined &&
    data.businessName !== null &&
    data.businessName !== existingLead.businessName;
  const websiteChanged = data.website !== undefined && data.website !== existingLead.website;
  if (!data.allowDuplicate && (nameChanged || websiteChanged)) {
    const duplicate = await checkDuplicate(
      data.businessName ?? existingLead.businessName,
      data.website === undefined ? existingLead.website : data.website,
      userId,
      id, // exclude current lead
    );

    if (duplicate) {
      throw new AppError(
        `Potential duplicate detected: ${duplicate.existingBusinessName} (${duplicate.reason})`,
        409,
        'DUPLICATE_DETECTED',
        true,
        { duplicate: duplicate },
      );
    }
  }

  const lead = await prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id },
      data: { ...updateData, updatedById: userId },
      include: {
        createdBy: {
          select: { id: true, email: true, role: true },
        },
      },
    });

    // Status changes made from the general lead form still keep history.
    if (status && status !== existingLead.status) {
      await tx.leadStatusHistory.create({
        data: {
          leadId: id,
          previousStatus: existingLead.status,
          newStatus: status,
          changedById: userId,
        },
      });
      await logLeadActivity(tx, {
        leadId: id,
        userId,
        action: 'lead.status.changed',
        kind: 'STATUS',
        label: `Status changed from ${LEAD_STATUS_LABELS[existingLead.status]} to ${LEAD_STATUS_LABELS[status]}`,
        detail: status,
        metadata: { previousStatus: existingLead.status, newStatus: status },
      });
    }

    if (priority && priority !== existingLead.priority) {
      await logLeadActivity(tx, {
        leadId: id,
        userId,
        action: 'lead.priority.changed',
        kind: 'PRIORITY',
        label: `Priority changed from ${LEAD_PRIORITY_LABELS[existingLead.priority]} to ${LEAD_PRIORITY_LABELS[priority]}`,
        detail: priority,
        metadata: { previousPriority: existingLead.priority, newPriority: priority },
      });
    }

    return updated;
  });

  return formatLead(lead);
}

export interface LeadStatusChangeResult {
  lead: Lead;
  changed: boolean;
  history: {
    id: string;
    previousStatus: LeadStatus | null;
    newStatus: LeadStatus;
    reason: string | null;
    changedAt: Date;
    changedBy: { id: string; email: string; fullName: string };
  } | null;
}

/** Change a status with a transaction, timestamp and explicit actor. */
export async function changeLeadStatus(
  leadId: string,
  status: LeadStatus,
  reason: string | null | undefined,
  userId: string,
): Promise<LeadStatusChangeResult> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.lead.findUnique({
      where: { id: leadId },
      include: { createdBy: { select: { id: true, email: true, role: true } } },
    });
    if (!existing) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    if (existing.status === status) {
      return { lead: formatLead(existing), changed: false, history: null };
    }

    const updated = await tx.lead.update({
      where: { id: leadId },
      data: { status, updatedById: userId },
      include: { createdBy: { select: { id: true, email: true, role: true } } },
    });

    const history = await tx.leadStatusHistory.create({
      data: {
        leadId,
        previousStatus: existing.status,
        newStatus: status,
        reason: reason?.trim() ? reason.trim() : null,
        changedById: userId,
      },
      include: { changedBy: { select: { id: true, email: true, fullName: true } } },
    });

    await logLeadActivity(tx, {
      leadId,
      userId,
      action: 'lead.status.changed',
      kind: 'STATUS',
      label: `Status changed from ${LEAD_STATUS_LABELS[existing.status]} to ${LEAD_STATUS_LABELS[status]}`,
      detail: status,
      metadata: {
        previousStatus: existing.status,
        newStatus: status,
        reason: history.reason,
      },
    });

    return {
      lead: formatLead(updated),
      changed: true,
      history: {
        id: history.id,
        previousStatus: history.previousStatus,
        newStatus: history.newStatus,
        reason: history.reason,
        changedAt: history.changedAt,
        changedBy: history.changedBy,
      },
    };
  });
}

/** Change priority and optionally store a short reason. */
export async function changeLeadPriority(
  leadId: string,
  priority: LeadPriority,
  reason: string | null | undefined,
  userId: string,
): Promise<Lead> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.lead.findUnique({
      where: { id: leadId },
      select: { id: true, priority: true },
    });
    if (!existing) {
      throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
    }

    const trimmedReason = reason?.trim() ? reason.trim() : null;
    if (existing.priority === priority && trimmedReason === null) {
      const current = await tx.lead.findUniqueOrThrow({
        where: { id: leadId },
        include: { createdBy: { select: { id: true, email: true, role: true } } },
      });
      return formatLead(current);
    }

    const updated = await tx.lead.update({
      where: { id: leadId },
      data: { priority, priorityReason: trimmedReason, updatedById: userId },
      include: { createdBy: { select: { id: true, email: true, role: true } } },
    });

    if (existing.priority !== priority) {
      await logLeadActivity(tx, {
        leadId,
        userId,
        action: 'lead.priority.changed',
        kind: 'PRIORITY',
        label: `Priority changed from ${LEAD_PRIORITY_LABELS[existing.priority]} to ${LEAD_PRIORITY_LABELS[priority]}`,
        detail: priority,
        metadata: {
          previousPriority: existing.priority,
          newPriority: priority,
          reason: trimmedReason,
        },
      });
    }

    return formatLead(updated);
  });
}

export async function getLeadStatusHistory(leadId: string) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }

  return prisma.leadStatusHistory.findMany({
    where: { leadId },
    include: { changedBy: { select: { id: true, email: true, fullName: true } } },
    orderBy: { changedAt: 'desc' },
    take: 100,
  });
}

export async function softArchiveLead(id: string, userId: string): Promise<Lead> {
  const lead = await prisma.lead.update({
    where: { id },
    data: {
      isArchived: true,
      archivedAt: new Date(),
      updatedById: userId,
    },
    include: {
      createdBy: {
        select: { id: true, email: true, role: true },
      },
    },
  });

  return formatLead(lead);
}

export async function restoreLead(id: string, userId: string): Promise<Lead> {
  const lead = await prisma.lead.update({
    where: { id },
    data: {
      isArchived: false,
      archivedAt: null,
      updatedById: userId,
    },
    include: {
      createdBy: {
        select: { id: true, email: true, role: true },
      },
    },
  });

  return formatLead(lead);
}

export interface DuplicateCheckInfo {
  id?: string;
  businessName?: string;
  website?: string | null;
  industry?: string | null;
  location?: string | null;
  type: string;
  existingBusinessName: string;
  reason: string;
  similarity?: number | null;
}

export async function checkDuplicate(
  businessName: string,
  website?: string | null | undefined,
  currentUserId?: string,
  excludeLeadId?: string,
): Promise<DuplicateCheckInfo | null> {
  // Exact normalized business name match
  const normalizedName = normalizeBusinessName(businessName);
  const existingByName = await prisma.lead.findFirst({
    where: {
      normalizedBusinessName: normalizedName,
      NOT: excludeLeadId ? { id: excludeLeadId } : undefined,
    },
  });

  if (existingByName) {
    return {
      id: existingByName.id,
      businessName: existingByName.businessName,
      website: existingByName.website,
      industry: existingByName.industry,
      location: existingByName.location,
      type: 'exact_name',
      existingBusinessName: existingByName.businessName,
      reason: 'Exact normalized business name match',
      similarity: 1,
    };
  }

  // Website/domain match
  if (website) {
    const normalizedDomain = normalizeDomain(website);
    if (normalizedDomain) {
      const existingByDomain = await prisma.lead.findFirst({
        where: {
          normalizedDomain,
          NOT: excludeLeadId ? { id: excludeLeadId } : undefined,
        },
      });

      if (existingByDomain) {
        return {
          id: existingByDomain.id,
          businessName: existingByDomain.businessName,
          website: existingByDomain.website,
          industry: existingByDomain.industry,
          location: existingByDomain.location,
          type: 'domain',
          existingBusinessName: existingByDomain.businessName,
          reason: 'Website domain match',
          similarity: 1,
        };
      }
    }
  }

  // Approximate name matching (fuzzy search)
  if (businessName.length > 3) {
    const existingSimilar = await prisma.lead.findFirst({
      where: {
        normalizedBusinessName: {
          contains: businessName.toLowerCase(),
          mode: 'insensitive' as const,
        },
        NOT: excludeLeadId ? { id: excludeLeadId } : undefined,
      },
    });

    if (existingSimilar) {
      // Calculate simple similarity
      const similarity = calculateSimilarity(
        businessName,
        existingSimilar.businessName,
      );

      if (similarity > 0.7) {
        return {
          id: existingSimilar.id,
          businessName: existingSimilar.businessName,
          website: existingSimilar.website,
          industry: existingSimilar.industry,
          location: existingSimilar.location,
          type: 'approximate',
          existingBusinessName: existingSimilar.businessName,
          reason: 'Similar business name',
          similarity,
        };
      }
    }
  }

  return null;
}

function calculateSimilarity(a: string, b: string): number {
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();

  if (aLower === bLower) return 1.0;

  // Simple similarity: count matching characters
  const aLen = aLower.length;
  const bLen = bLower.length;
  const longer = aLen > bLen ? aLower : bLower;
  const shorter = aLen > bLen ? bLower : aLower;

  if (longer.length === 0) return 1.0;

  // Count characters that appear in both strings
  const longerSet = new Set(longer);
  const shorterSet = new Set(shorter);
  const matching = [...longerSet].filter(char => shorterSet.has(char)).length;

  const total = aLen + bLen;
  return total > 0 ? matching / total : 0;
}

function formatLead(lead: any): Lead {
  return {
    id: lead.id,
    businessName: lead.businessName,
    normalizedBusinessName: lead.normalizedBusinessName,
    website: lead.website,
    normalizedDomain: lead.normalizedDomain,
    industry: lead.industry,
    location: lead.location,
    description: lead.description,
    status: lead.status,
    priority: lead.priority,
    priorityReason: lead.priorityReason,
    isArchived: lead.isArchived,
    createdById: lead.createdById,
    updatedById: lead.updatedById,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    archivedAt: lead.archivedAt,
    createdBy: lead.createdBy ? {
      id: lead.createdBy.id,
      email: lead.createdBy.email,
      role: lead.createdBy.role,
    } : undefined,
    updatedBy: lead.updatedBy ? {
      id: lead.updatedBy.id,
      email: lead.updatedBy.email,
      role: lead.updatedBy.role,
    } : undefined,
  };
}

// Normalize business name: lowercase, trim, remove extra spaces, remove punctuation
export function normalizeBusinessName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Normalize domain: remove protocol, www, trailing slashes, extract hostname
export function normalizeDomain(url: string): string | null {
  if (!url) return null;

  let domain = url.trim();

  // Remove protocol
  domain = domain.replace(/^https?:\/\//i, '');

  // Remove www prefix
  domain = domain.replace(/^www\./i, '');

  // Remove trailing slashes
  domain = domain.replace(/\/+$/g, '');

  // Extract hostname (take first part before / or ?)
  const slashIndex = domain.indexOf('/');
  const questionIndex = domain.indexOf('?');
  const endIndex = Math.min(
    slashIndex > 0 ? slashIndex : domain.length,
    questionIndex > 0 ? questionIndex : domain.length,
  );

  domain = domain.substring(0, endIndex);

  // Remove port number
  domain = domain.replace(/:[0-9]+$/, '');

  return domain.toLowerCase().trim() || null;
}
