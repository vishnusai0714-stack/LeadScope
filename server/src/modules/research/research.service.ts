import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { STANDARD_SERVICE_CATEGORIES } from './service-categories.js';
import type {
  NoteCreateData,
  NoteUpdateData,
  ServiceCreateData,
  ServiceUpdateData,
  SourceCreateData,
  SourceUpdateData,
  VerificationStatusValue,
} from './research.schema.js';

export interface ActingUser {
  id: string;
  role: string;
}

const userSummary = {
  id: true,
  email: true,
  fullName: true,
  role: true,
} satisfies Prisma.UserSelect;

const sourceInclude = {
  createdBy: { select: userSummary },
  verifiedBy: { select: userSummary },
} satisfies Prisma.LeadSourceInclude;

const noteInclude = {
  createdBy: { select: userSummary },
  updatedBy: { select: userSummary },
} satisfies Prisma.ResearchNoteInclude;

const serviceInclude = {
  createdBy: { select: userSummary },
  serviceCategory: true,
} satisfies Prisma.LeadServiceInclude;

type ResearchKind = 'SOURCE' | 'NOTE' | 'SERVICE';

/** Write a durable research event into the existing audit log. */
async function logResearchEvent(input: {
  leadId: string;
  userId: string;
  recordId: string;
  action: string;
  kind: ResearchKind;
  label: string;
  detail?: string | null;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entity: 'lead_research',
      entityId: input.leadId,
      metadata: {
        kind: input.kind,
        recordId: input.recordId,
        label: input.label,
        detail: input.detail ?? null,
      },
    },
  });
}

async function assertLeadExists(leadId: string): Promise<void> {
  const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } });
  if (!lead) {
    throw new AppError('Lead not found', 404, 'LEAD_NOT_FOUND');
  }
}

/** ADMIN can change any research record; a researcher can change their own. */
function assertCanModify(createdById: string, user: ActingUser): void {
  if (user.role === 'ADMIN' || createdById === user.id) return;
  throw new AppError(
    'You can only change research records that you created',
    403,
    'FORBIDDEN',
  );
}

function verificationData(status: VerificationStatusValue, user: ActingUser): Prisma.LeadSourceUpdateInput {
  if (status === 'VERIFIED') {
    return {
      verificationStatus: status,
      verifiedAt: new Date(),
      verifiedBy: { connect: { id: user.id } },
    };
  }
  return {
    verificationStatus: status,
    verifiedAt: null,
    verifiedBy: { disconnect: true },
  };
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

export async function listSources(leadId: string, includeArchived = false) {
  await assertLeadExists(leadId);
  return prisma.leadSource.findMany({
    where: { leadId, ...(includeArchived ? {} : { isArchived: false }) },
    include: sourceInclude,
    orderBy: [{ researchedAt: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function getSource(leadId: string, sourceId: string) {
  const source = await prisma.leadSource.findFirst({
    where: { id: sourceId, leadId },
    include: sourceInclude,
  });
  if (!source) {
    throw new AppError('Source not found', 404, 'SOURCE_NOT_FOUND');
  }
  return source;
}

export async function createSource(leadId: string, data: SourceCreateData, user: ActingUser) {
  await assertLeadExists(leadId);
  const source = await prisma.leadSource.create({
    data: {
      leadId,
      sourceName: data.sourceName,
      sourceType: data.sourceType,
      sourceUrl: data.sourceUrl ?? null,
      description: data.description ?? null,
      researchedAt: data.researchedAt ?? new Date(),
      // New research starts unverified. Verification is a separate, human action.
      verificationStatus: 'UNVERIFIED',
      createdById: user.id,
    },
    include: sourceInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: source.id,
    action: 'research.source.created',
    kind: 'SOURCE',
    label: `Source added: ${source.sourceName}`,
    detail: source.sourceType,
  });
  return source;
}

export async function updateSource(
  leadId: string,
  sourceId: string,
  data: SourceUpdateData,
  user: ActingUser,
) {
  const source = await getSource(leadId, sourceId);
  assertCanModify(source.createdById, user);

  const update: Prisma.LeadSourceUpdateInput = {};
  if (data.sourceName !== undefined) update.sourceName = data.sourceName;
  if (data.sourceType !== undefined) update.sourceType = data.sourceType;
  if (data.sourceUrl !== undefined) update.sourceUrl = data.sourceUrl;
  if (data.description !== undefined) update.description = data.description;
  if (data.researchedAt !== undefined && data.researchedAt !== null) {
    update.researchedAt = data.researchedAt;
  }

  const updated = await prisma.leadSource.update({
    where: { id: sourceId },
    data: update,
    include: sourceInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: sourceId,
    action: 'research.source.updated',
    kind: 'SOURCE',
    label: `Source updated: ${updated.sourceName}`,
    detail: updated.sourceType,
  });
  return updated;
}

export async function setSourceVerification(
  leadId: string,
  sourceId: string,
  status: VerificationStatusValue,
  user: ActingUser,
) {
  const source = await getSource(leadId, sourceId);
  assertCanModify(source.createdById, user);

  const updated = await prisma.leadSource.update({
    where: { id: sourceId },
    data: verificationData(status, user),
    include: sourceInclude,
  });

  const label =
    status === 'VERIFIED'
      ? `Source verified: ${updated.sourceName}`
      : status === 'NEEDS_REVIEW'
        ? `Source marked for review: ${updated.sourceName}`
        : `Source reset to unverified: ${updated.sourceName}`;

  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: sourceId,
    action: 'research.source.verification',
    kind: 'SOURCE',
    label,
    detail: status,
  });

  return updated;
}

export async function archiveSource(leadId: string, sourceId: string, user: ActingUser) {
  const source = await getSource(leadId, sourceId);
  assertCanModify(source.createdById, user);

  if (source.isArchived) return source;

  const archived = await prisma.leadSource.update({
    where: { id: sourceId },
    data: { isArchived: true, archivedAt: new Date() },
    include: sourceInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: sourceId,
    action: 'research.source.archived',
    kind: 'SOURCE',
    label: `Source archived: ${archived.sourceName}`,
  });
  return archived;
}

// ---------------------------------------------------------------------------
// Research notes
// ---------------------------------------------------------------------------

export async function listNotes(leadId: string, includeArchived = false) {
  await assertLeadExists(leadId);
  return prisma.researchNote.findMany({
    where: { leadId, ...(includeArchived ? {} : { isArchived: false }) },
    include: noteInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getNote(leadId: string, noteId: string) {
  const note = await prisma.researchNote.findFirst({
    where: { id: noteId, leadId },
    include: noteInclude,
  });
  if (!note) {
    throw new AppError('Research note not found', 404, 'NOTE_NOT_FOUND');
  }
  return note;
}

export async function createNote(leadId: string, data: NoteCreateData, user: ActingUser) {
  await assertLeadExists(leadId);
  const note = await prisma.researchNote.create({
    data: {
      leadId,
      title: data.title,
      content: data.content,
      noteType: data.noteType,
      verificationStatus: 'UNVERIFIED',
      createdById: user.id,
    },
    include: noteInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: note.id,
    action: 'research.note.created',
    kind: 'NOTE',
    label: `Note added: ${note.title}`,
    detail: note.noteType,
  });
  return note;
}

export async function updateNote(
  leadId: string,
  noteId: string,
  data: NoteUpdateData,
  user: ActingUser,
) {
  const note = await getNote(leadId, noteId);
  assertCanModify(note.createdById, user);

  const update: Prisma.ResearchNoteUpdateInput = {
    updatedBy: { connect: { id: user.id } },
  };
  if (data.title !== undefined) update.title = data.title;
  if (data.content !== undefined) update.content = data.content;
  if (data.noteType !== undefined) update.noteType = data.noteType;
  if (data.verificationStatus !== undefined) update.verificationStatus = data.verificationStatus;

  const updated = await prisma.researchNote.update({
    where: { id: noteId },
    data: update,
    include: noteInclude,
  });

  const label =
    data.verificationStatus === 'VERIFIED'
      ? `Note verified: ${updated.title}`
      : data.verificationStatus === 'NEEDS_REVIEW'
        ? `Note marked for review: ${updated.title}`
        : data.verificationStatus === 'UNVERIFIED'
          ? `Note reset to unverified: ${updated.title}`
          : `Note updated: ${updated.title}`;

  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: noteId,
    action:
      data.verificationStatus !== undefined
        ? 'research.note.verification'
        : 'research.note.updated',
    kind: 'NOTE',
    label,
    detail: updated.verificationStatus,
  });

  return updated;
}

export async function archiveNote(leadId: string, noteId: string, user: ActingUser) {
  const note = await getNote(leadId, noteId);
  assertCanModify(note.createdById, user);

  if (note.isArchived) return note;

  const archived = await prisma.researchNote.update({
    where: { id: noteId },
    data: {
      isArchived: true,
      archivedAt: new Date(),
      updatedBy: { connect: { id: user.id } },
    },
    include: noteInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: noteId,
    action: 'research.note.archived',
    kind: 'NOTE',
    label: `Note archived: ${archived.title}`,
  });
  return archived;
}

// ---------------------------------------------------------------------------
// Service categories and lead services
// ---------------------------------------------------------------------------

/** Create the four standard categories if they do not exist yet. Idempotent. */
export async function ensureServiceCategories() {
  for (const category of STANDARD_SERVICE_CATEGORIES) {
    await prisma.serviceCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        isActive: true,
      },
    });
  }
}

export async function listServiceCategories() {
  await ensureServiceCategories();
  const categories = await prisma.serviceCategory.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });
  const order = new Map(STANDARD_SERVICE_CATEGORIES.map((category, index) => [category.slug, index]));
  return [...categories].sort(
    (a, b) => (order.get(a.slug) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
  );
}

export async function listLeadServices(leadId: string) {
  await assertLeadExists(leadId);
  return prisma.leadService.findMany({
    where: { leadId },
    include: serviceInclude,
    orderBy: { createdAt: 'asc' },
  });
}

async function getLeadService(leadId: string, serviceId: string) {
  const service = await prisma.leadService.findFirst({
    where: { id: serviceId, leadId },
    include: serviceInclude,
  });
  if (!service) {
    throw new AppError('Service assignment not found', 404, 'SERVICE_NOT_FOUND');
  }
  return service;
}

export async function assignService(leadId: string, data: ServiceCreateData, user: ActingUser) {
  await assertLeadExists(leadId);
  await ensureServiceCategories();

  const category = await prisma.serviceCategory.findUnique({
    where: { id: data.serviceCategoryId },
    select: { id: true, isActive: true },
  });
  if (!category || !category.isActive) {
    throw new AppError('Service category not found', 404, 'SERVICE_CATEGORY_NOT_FOUND');
  }

  const existing = await prisma.leadService.findUnique({
    where: {
      leadId_serviceCategoryId: {
        leadId,
        serviceCategoryId: data.serviceCategoryId,
      },
    },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      'This service category is already assigned to the lead',
      409,
      'SERVICE_ALREADY_ASSIGNED',
    );
  }

  const assignment = await prisma.leadService.create({
    data: {
      leadId,
      serviceCategoryId: data.serviceCategoryId,
      assessment: data.assessment ?? null,
      confidence: data.confidence,
      // A potential opportunity is never verified automatically.
      verificationStatus: 'UNVERIFIED',
      createdById: user.id,
    },
    include: serviceInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: assignment.id,
    action: 'research.service.assigned',
    kind: 'SERVICE',
    label: `Service assigned: ${assignment.serviceCategory.name}`,
    detail: assignment.confidence,
  });
  return assignment;
}

export async function updateLeadService(
  leadId: string,
  serviceId: string,
  data: ServiceUpdateData,
  user: ActingUser,
) {
  const service = await getLeadService(leadId, serviceId);
  assertCanModify(service.createdById, user);

  const update: Prisma.LeadServiceUpdateInput = {};
  if (data.assessment !== undefined) update.assessment = data.assessment;
  if (data.confidence !== undefined) update.confidence = data.confidence;
  if (data.verificationStatus !== undefined) update.verificationStatus = data.verificationStatus;

  const updated = await prisma.leadService.update({
    where: { id: serviceId },
    data: update,
    include: serviceInclude,
  });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: serviceId,
    action: 'research.service.updated',
    kind: 'SERVICE',
    label: `Service updated: ${updated.serviceCategory.name}`,
    detail: updated.verificationStatus,
  });
  return updated;
}

export async function removeLeadService(leadId: string, serviceId: string, user: ActingUser) {
  const service = await getLeadService(leadId, serviceId);
  assertCanModify(service.createdById, user);
  await prisma.leadService.delete({ where: { id: serviceId } });
  await logResearchEvent({
    leadId,
    userId: user.id,
    recordId: serviceId,
    action: 'research.service.removed',
    kind: 'SERVICE',
    label: `Service removed: ${service.serviceCategory.name}`,
  });
}

// ---------------------------------------------------------------------------
// Summary and derived activity
// ---------------------------------------------------------------------------

export async function getResearchSummary(leadId: string) {
  await assertLeadExists(leadId);

  const [sources, notes, services] = await Promise.all([
    prisma.leadSource.findMany({
      where: { leadId, isArchived: false },
      select: {
        verificationStatus: true,
        createdAt: true,
        updatedAt: true,
        researchedAt: true,
      },
    }),
    prisma.researchNote.findMany({
      where: { leadId, isArchived: false },
      select: { verificationStatus: true, createdAt: true, updatedAt: true },
    }),
    prisma.leadService.findMany({
      where: { leadId },
      select: { verificationStatus: true, createdAt: true, updatedAt: true },
    }),
  ]);

  const timestamps = [
    ...sources.flatMap((source) => [source.createdAt, source.updatedAt, source.researchedAt]),
    ...notes.flatMap((note) => [note.createdAt, note.updatedAt]),
    ...services.flatMap((service) => [service.createdAt, service.updatedAt]),
  ];
  const lastResearchActivity = timestamps.length
    ? new Date(Math.max(...timestamps.map((value) => value.getTime())))
    : null;

  return {
    leadId,
    totalSources: sources.length,
    verifiedSources: sources.filter((source) => source.verificationStatus === 'VERIFIED').length,
    unverifiedSources: sources.filter((source) => source.verificationStatus === 'UNVERIFIED').length,
    sourcesNeedingReview: sources.filter((source) => source.verificationStatus === 'NEEDS_REVIEW').length,
    totalNotes: notes.length,
    notesRequiringVerification: notes.filter((note) => note.verificationStatus !== 'VERIFIED').length,
    assignedServiceCategories: services.length,
    verifiedServiceCategories: services.filter((service) => service.verificationStatus === 'VERIFIED').length,
    lastResearchActivity,
  };
}

export interface ResearchActivityItem {
  id: string;
  kind: 'SOURCE' | 'NOTE' | 'SERVICE' | 'STATUS' | 'PRIORITY' | 'FOLLOW_UP';
  action:
    | 'SOURCE_CREATED'
    | 'SOURCE_UPDATED'
    | 'SOURCE_VERIFIED'
    | 'SOURCE_ARCHIVED'
    | 'NOTE_CREATED'
    | 'NOTE_UPDATED'
    | 'NOTE_ARCHIVED'
    | 'SERVICE_ASSIGNED'
    | 'SERVICE_UPDATED'
    | 'SERVICE_REMOVED'
    | 'STATUS_CHANGED'
    | 'PRIORITY_CHANGED'
    | 'FOLLOW_UP_CREATED'
    | 'FOLLOW_UP_UPDATED'
    | 'FOLLOW_UP_COMPLETED'
    | 'FOLLOW_UP_CANCELLED'
    | 'FOLLOW_UP_ARCHIVED'
    | 'FOLLOW_UP_RESTORED';
  label: string;
  detail: string | null;
  actorEmail: string | null;
  occurredAt: Date;
}

/**
 * Build a timeline from the records that exist. No separate event log is
 * invented: an event only appears when a stored timestamp supports it.
 */
export async function getResearchActivity(leadId: string): Promise<ResearchActivityItem[]> {
  await assertLeadExists(leadId);

  const [sources, notes, services, auditLogs] = await Promise.all([
    prisma.leadSource.findMany({
      where: { leadId },
      include: { createdBy: { select: { email: true } }, verifiedBy: { select: { email: true } } },
    }),
    prisma.researchNote.findMany({
      where: { leadId },
      include: {
        createdBy: { select: { email: true } },
        updatedBy: { select: { email: true } },
      },
    }),
    prisma.leadService.findMany({
      where: { leadId },
      include: {
        createdBy: { select: { email: true } },
        serviceCategory: { select: { name: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: { entity: { in: ['lead_research', 'lead_activity'] }, entityId: leadId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { email: true } } },
    }),
  ]);

  const auditedRecordIds = new Set<string>();
  for (const log of auditLogs) {
    if (log.metadata && typeof log.metadata === 'object' && !Array.isArray(log.metadata)) {
      const recordId = (log.metadata as Record<string, unknown>).recordId;
      if (typeof recordId === 'string') auditedRecordIds.add(recordId);
    }
  }

  const items: ResearchActivityItem[] = [];

  for (const source of sources) {
    items.push({
      id: `${source.id}-created`,
      kind: 'SOURCE',
      action: 'SOURCE_CREATED',
      label: `Source added: ${source.sourceName}`,
      detail: source.sourceType,
      actorEmail: source.createdBy.email,
      occurredAt: source.createdAt,
    });
    if (source.verifiedAt) {
      items.push({
        id: `${source.id}-verified`,
        kind: 'SOURCE',
        action: 'SOURCE_VERIFIED',
        label: `Source verified: ${source.sourceName}`,
        detail: null,
        actorEmail: source.verifiedBy?.email ?? null,
        occurredAt: source.verifiedAt,
      });
    }
    if (source.isArchived && source.archivedAt) {
      items.push({
        id: `${source.id}-archived`,
        kind: 'SOURCE',
        action: 'SOURCE_ARCHIVED',
        label: `Source archived: ${source.sourceName}`,
        detail: null,
        actorEmail: null,
        occurredAt: source.archivedAt,
      });
    }
  }

  for (const note of notes) {
    items.push({
      id: `${note.id}-created`,
      kind: 'NOTE',
      action: 'NOTE_CREATED',
      label: `Note added: ${note.title}`,
      detail: note.noteType,
      actorEmail: note.createdBy.email,
      occurredAt: note.createdAt,
    });
    if (
      !auditedRecordIds.has(note.id) &&
      note.updatedAt.getTime() - note.createdAt.getTime() > 1000 &&
      !note.isArchived
    ) {
      items.push({
        id: `${note.id}-updated`,
        kind: 'NOTE',
        action: 'NOTE_UPDATED',
        label: `Note updated: ${note.title}`,
        detail: note.verificationStatus,
        actorEmail: note.updatedBy?.email ?? null,
        occurredAt: note.updatedAt,
      });
    }
    if (note.isArchived && note.archivedAt) {
      items.push({
        id: `${note.id}-archived`,
        kind: 'NOTE',
        action: 'NOTE_ARCHIVED',
        label: `Note archived: ${note.title}`,
        detail: null,
        actorEmail: note.updatedBy?.email ?? null,
        occurredAt: note.archivedAt,
      });
    }
  }

  for (const service of services) {
    items.push({
      id: `${service.id}-assigned`,
      kind: 'SERVICE',
      action: 'SERVICE_ASSIGNED',
      label: `Service assigned: ${service.serviceCategory.name}`,
      detail: service.confidence,
      actorEmail: service.createdBy.email,
      occurredAt: service.createdAt,
    });
    if (
      !auditedRecordIds.has(service.id) &&
      service.updatedAt.getTime() - service.createdAt.getTime() > 1000
    ) {
      items.push({
        id: `${service.id}-updated`,
        kind: 'SERVICE',
        action: 'SERVICE_UPDATED',
        label: `Service updated: ${service.serviceCategory.name}`,
        detail: service.verificationStatus,
        actorEmail: null,
        occurredAt: service.updatedAt,
      });
    }
  }

  const auditItems: ResearchActivityItem[] = auditLogs.map((log) => {
    const metadata =
      log.metadata && typeof log.metadata === 'object' && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : {};
    const metaKind = metadata.kind;
    const kind: ResearchActivityItem['kind'] =
      metaKind === 'STATUS'
        ? 'STATUS'
        : metaKind === 'PRIORITY'
          ? 'PRIORITY'
          : metaKind === 'FOLLOW_UP'
            ? 'FOLLOW_UP'
            : metaKind === 'NOTE'
              ? 'NOTE'
              : metaKind === 'SERVICE'
                ? 'SERVICE'
                : 'SOURCE';
    const detail = typeof metadata.detail === 'string' ? metadata.detail : null;

    let action: ResearchActivityItem['action'] = 'SOURCE_UPDATED';
    if (log.action === 'research.source.created') action = 'SOURCE_CREATED';
    else if (log.action === 'research.source.verification') {
      action = detail === 'VERIFIED' ? 'SOURCE_VERIFIED' : 'SOURCE_UPDATED';
    } else if (log.action === 'research.source.archived') action = 'SOURCE_ARCHIVED';
    else if (log.action === 'research.note.created') action = 'NOTE_CREATED';
    else if (log.action === 'research.note.archived') action = 'NOTE_ARCHIVED';
    else if (log.action.startsWith('research.note.')) action = 'NOTE_UPDATED';
    else if (log.action === 'research.service.assigned') action = 'SERVICE_ASSIGNED';
    else if (log.action === 'research.service.removed') action = 'SERVICE_REMOVED';
    else if (log.action === 'research.service.updated') action = 'SERVICE_UPDATED';
    else if (log.action === 'lead.status.changed') action = 'STATUS_CHANGED';
    else if (log.action === 'lead.priority.changed') action = 'PRIORITY_CHANGED';
    else if (log.action === 'followup.created') action = 'FOLLOW_UP_CREATED';
    else if (log.action === 'followup.updated') action = 'FOLLOW_UP_UPDATED';
    else if (log.action === 'followup.completed') action = 'FOLLOW_UP_COMPLETED';
    else if (log.action === 'followup.cancelled') action = 'FOLLOW_UP_CANCELLED';
    else if (log.action === 'followup.archived') action = 'FOLLOW_UP_ARCHIVED';
    else if (log.action === 'followup.restored') action = 'FOLLOW_UP_RESTORED';

    return {
      id: log.id,
      kind,
      action,
      label: typeof metadata.label === 'string' ? metadata.label : 'Research record updated',
      detail,
      actorEmail: log.user?.email ?? null,
      occurredAt: log.createdAt,
    };
  });

  const seen = new Set<string>();
  const merged: ResearchActivityItem[] = [];
  for (const item of [...auditItems, ...items]) {
    const key = `${item.kind}|${item.action}|${item.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return merged.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime()).slice(0, 50);
}
