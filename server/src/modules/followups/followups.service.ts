import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { logLeadActivity } from '../../lib/lead-activity.js';
import type {
  FollowUpCreateData,
  FollowUpListParams,
  FollowUpUpdateData,
} from './followups.schema.js';

export interface ActingUser {
  id: string;
  role: string;
}

const userSummary = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

export const followUpInclude = {
  lead: {
    select: {
      id: true,
      businessName: true,
      status: true,
      priority: true,
      isArchived: true,
    },
  },
  assignedTo: { select: userSummary },
  createdBy: { select: userSummary },
  completedBy: { select: userSummary },
} satisfies Prisma.FollowUpInclude;

async function assertLeadExists(leadId: string): Promise<{ id: string; businessName: string }> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    select: { id: true, businessName: true },
  });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }
  return lead;
}

async function getFollowUpOrThrow(id: string) {
  const followUp = await prisma.followUp.findUnique({
    where: { id },
    include: followUpInclude,
  });
  if (!followUp) {
    throw new AppError('Follow-up not found', 404, 'FOLLOW_UP_NOT_FOUND');
  }
  return followUp;
}

/** Assignments must point to a real, active user. */
async function assertValidAssignee(assignedToId: string | null | undefined): Promise<void> {
  if (!assignedToId) return;
  const user = await prisma.user.findUnique({
    where: { id: assignedToId },
    select: { isActive: true },
  });
  if (!user) {
    throw new AppError('Assigned user not found', 400, 'INVALID_ASSIGNEE');
  }
  if (!user.isActive) {
    throw new AppError('Assigned user is inactive', 400, 'INVALID_ASSIGNEE');
  }
}

function dueDateIso(dueAt: Date): string {
  return dueAt.toISOString();
}

export async function listFollowUpsForLead(leadId: string, includeArchived = false) {
  await assertLeadExists(leadId);
  return prisma.followUp.findMany({
    where: { leadId, ...(includeArchived ? {} : { isArchived: false }) },
    include: followUpInclude,
    orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
  });
}

export async function listFollowUps(params: FollowUpListParams) {
  const {
    status,
    priority,
    assignedToId,
    leadId,
    upcoming,
    overdue,
    from,
    to,
    includeArchived = false,
    page = 1,
    limit = 20,
  } = params;

  const where: Prisma.FollowUpWhereInput = {};
  if (!includeArchived) where.isArchived = false;
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (assignedToId) where.assignedToId = assignedToId;
  if (leadId) where.leadId = leadId;

  if (from || to) {
    where.dueAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
  }

  if (overdue) {
    // Timing filters describe open work, so they always mean pending rows.
    where.status = 'PENDING';
    where.dueAt = { ...(where.dueAt as object), lt: new Date() };
  } else if (upcoming) {
    where.status = 'PENDING';
    where.dueAt = { ...(where.dueAt as object), gte: new Date() };
  }

  const [followUps, total] = await Promise.all([
    prisma.followUp.findMany({
      where,
      include: followUpInclude,
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.followUp.count({ where }),
  ]);

  return {
    followUps,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getFollowUp(id: string) {
  return getFollowUpOrThrow(id);
}

export async function createFollowUp(
  leadId: string,
  data: FollowUpCreateData,
  user: ActingUser,
) {
  const lead = await assertLeadExists(leadId);
  await assertValidAssignee(data.assignedToId);

  const followUp = await prisma.followUp.create({
    data: {
      leadId,
      title: data.title,
      description: data.description ?? null,
      dueAt: data.dueAt,
      // New follow-ups always start pending. Completion is a human action.
      status: 'PENDING',
      priority: data.priority,
      assignedToId: data.assignedToId ?? null,
      createdById: user.id,
    },
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId,
    userId: user.id,
    action: 'followup.created',
    kind: 'FOLLOW_UP',
    label: `Follow-up created: ${followUp.title}`,
    detail: followUp.priority,
    metadata: {
      followUpId: followUp.id,
      title: followUp.title,
      dueAt: dueDateIso(followUp.dueAt),
      priority: followUp.priority,
      assignedToId: followUp.assignedToId,
      businessName: lead.businessName,
    },
  });

  return followUp;
}

export async function updateFollowUp(
  id: string,
  data: FollowUpUpdateData,
  user: ActingUser,
) {
  const existing = await getFollowUpOrThrow(id);
  if (existing.isArchived) {
    throw new AppError('Restore this follow-up before editing it', 409, 'FOLLOW_UP_ARCHIVED');
  }
  if (existing.status !== 'PENDING') {
    throw new AppError(
      'Only pending follow-ups can be edited',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }
  // Keep an existing assignment valid even if that user was later deactivated.
  // New assignments (or a change of assignee) must point to an active user.
  if (data.assignedToId !== undefined && data.assignedToId !== existing.assignedToId) {
    await assertValidAssignee(data.assignedToId);
  }

  const update: Prisma.FollowUpUpdateInput = {};
  if (data.title !== undefined) update.title = data.title;
  if (data.description !== undefined) update.description = data.description;
  if (data.dueAt !== undefined) update.dueAt = data.dueAt;
  if (data.priority !== undefined) update.priority = data.priority;
  if (data.assignedToId !== undefined) {
    update.assignedTo = data.assignedToId
      ? { connect: { id: data.assignedToId } }
      : { disconnect: true };
  }

  const followUp = await prisma.followUp.update({
    where: { id },
    data: update,
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId: followUp.leadId,
    userId: user.id,
    action: 'followup.updated',
    kind: 'FOLLOW_UP',
    label: `Follow-up updated: ${followUp.title}`,
    detail: followUp.priority,
    metadata: {
      followUpId: followUp.id,
      title: followUp.title,
      dueAt: dueDateIso(followUp.dueAt),
      priority: followUp.priority,
      assignedToId: followUp.assignedToId,
    },
  });

  return followUp;
}

export async function completeFollowUp(id: string, user: ActingUser) {
  const existing = await getFollowUpOrThrow(id);
  if (existing.isArchived) {
    throw new AppError('Restore this follow-up before completing it', 409, 'FOLLOW_UP_ARCHIVED');
  }
  if (existing.status === 'CANCELLED') {
    throw new AppError(
      'A cancelled follow-up cannot be completed',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }
  if (existing.status === 'COMPLETED') {
    throw new AppError('This follow-up is already completed', 409, 'ALREADY_COMPLETED');
  }

  const followUp = await prisma.followUp.update({
    where: { id },
    data: {
      status: 'COMPLETED',
      completedAt: new Date(),
      completedById: user.id,
    },
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId: followUp.leadId,
    userId: user.id,
    action: 'followup.completed',
    kind: 'FOLLOW_UP',
    label: `Follow-up completed: ${followUp.title}`,
    detail: followUp.priority,
    metadata: {
      followUpId: followUp.id,
      title: followUp.title,
      dueAt: dueDateIso(followUp.dueAt),
    },
  });

  return followUp;
}

export async function cancelFollowUp(id: string, user: ActingUser) {
  const existing = await getFollowUpOrThrow(id);
  if (existing.isArchived) {
    throw new AppError('Restore this follow-up before cancelling it', 409, 'FOLLOW_UP_ARCHIVED');
  }
  if (existing.status === 'COMPLETED') {
    throw new AppError(
      'A completed follow-up cannot be cancelled',
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }
  if (existing.status === 'CANCELLED') {
    throw new AppError('This follow-up is already cancelled', 409, 'ALREADY_CANCELLED');
  }

  const followUp = await prisma.followUp.update({
    where: { id },
    data: { status: 'CANCELLED', completedAt: null, completedById: null },
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId: followUp.leadId,
    userId: user.id,
    action: 'followup.cancelled',
    kind: 'FOLLOW_UP',
    label: `Follow-up cancelled: ${followUp.title}`,
    detail: followUp.priority,
    metadata: {
      followUpId: followUp.id,
      title: followUp.title,
      dueAt: dueDateIso(followUp.dueAt),
    },
  });

  return followUp;
}

export async function archiveFollowUp(id: string, user: ActingUser) {
  const existing = await getFollowUpOrThrow(id);
  if (existing.isArchived) return existing;

  const followUp = await prisma.followUp.update({
    where: { id },
    data: { isArchived: true, archivedAt: new Date() },
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId: followUp.leadId,
    userId: user.id,
    action: 'followup.archived',
    kind: 'FOLLOW_UP',
    label: `Follow-up archived: ${followUp.title}`,
    detail: followUp.status,
    metadata: { followUpId: followUp.id, title: followUp.title },
  });

  return followUp;
}

export async function restoreFollowUp(id: string, user: ActingUser) {
  const existing = await getFollowUpOrThrow(id);
  if (!existing.isArchived) return existing;

  const followUp = await prisma.followUp.update({
    where: { id },
    data: { isArchived: false, archivedAt: null },
    include: followUpInclude,
  });

  await logLeadActivity(prisma, {
    leadId: followUp.leadId,
    userId: user.id,
    action: 'followup.restored',
    kind: 'FOLLOW_UP',
    label: `Follow-up restored: ${followUp.title}`,
    detail: followUp.status,
    metadata: { followUpId: followUp.id, title: followUp.title },
  });

  return followUp;
}

export interface FollowUpSummary {
  totalPending: number;
  dueToday: number;
  upcoming: number;
  overdue: number;
  completedRecently: number;
}

/** All counts come from stored follow-up rows. */
export async function getFollowUpSummary(): Promise<FollowUpSummary> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const completedSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [totalPending, dueToday, upcoming, overdue, completedRecently] = await Promise.all([
    prisma.followUp.count({ where: { status: 'PENDING', isArchived: false } }),
    prisma.followUp.count({
      where: {
        status: 'PENDING',
        isArchived: false,
        dueAt: { gte: startOfToday, lte: endOfToday },
      },
    }),
    prisma.followUp.count({
      where: { status: 'PENDING', isArchived: false, dueAt: { gt: now } },
    }),
    prisma.followUp.count({
      where: { status: 'PENDING', isArchived: false, dueAt: { lt: now } },
    }),
    prisma.followUp.count({
      where: {
        status: 'COMPLETED',
        isArchived: false,
        completedAt: { gte: completedSince },
      },
    }),
  ]);

  return { totalPending, dueToday, upcoming, overdue, completedRecently };
}

/** Active users for assignment and filtering, without sensitive fields. */
export async function listAssignees() {
  return prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, fullName: true, email: true, role: true },
    orderBy: { fullName: 'asc' },
  });
}
