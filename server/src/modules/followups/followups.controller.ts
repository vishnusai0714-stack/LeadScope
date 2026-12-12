import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';
import type { ActingUser } from './followups.service.js';
import {
  followUpCreateSchema,
  followUpUpdateSchema,
  followUpListSchema,
} from './followups.schema.js';
import {
  listFollowUpsForLead,
  listFollowUps,
  getFollowUp,
  createFollowUp,
  updateFollowUp,
  completeFollowUp,
  cancelFollowUp,
  archiveFollowUp,
  restoreFollowUp,
  getFollowUpSummary,
  listAssignees,
} from './followups.service.js';

function parseOrThrow<T>(schema: ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request data', 400, 'VALIDATION_ERROR', true, { details });
  }
  return parsed.data;
}

function currentUser(req: Request): ActingUser {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }
  return { id: req.user.id, role: req.user.role };
}

function leadIdOf(req: Request): string {
  return (req.params as { leadId: string }).leadId;
}

function followUpIdOf(req: Request): string {
  return (req.params as { id: string }).id;
}

export const leadFollowUpsHandler = asyncHandler(async (req: Request, res: Response) => {
  const includeArchived = req.query.includeArchived === 'true';
  const followUps = await listFollowUpsForLead(leadIdOf(req), includeArchived);
  res.json({ data: { followUps } });
});

export const createLeadFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = parseOrThrow(followUpCreateSchema, req.body);
  const followUp = await createFollowUp(leadIdOf(req), data, currentUser(req));
  res.status(201).json({ data: { followUp } });
});

export const listFollowUpsHandler = asyncHandler(async (req: Request, res: Response) => {
  const params = parseOrThrow(followUpListSchema, req.query);
  const result = await listFollowUps(params);
  res.json({ data: result });
});

export const getFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await getFollowUp(followUpIdOf(req));
  res.json({ data: { followUp } });
});

export const updateFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = parseOrThrow(followUpUpdateSchema, req.body);
  const followUp = await updateFollowUp(followUpIdOf(req), data, currentUser(req));
  res.json({ data: { followUp } });
});

export const completeFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await completeFollowUp(followUpIdOf(req), currentUser(req));
  res.json({ data: { followUp } });
});

export const cancelFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await cancelFollowUp(followUpIdOf(req), currentUser(req));
  res.json({ data: { followUp } });
});

export const archiveFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await archiveFollowUp(followUpIdOf(req), currentUser(req));
  res.json({ data: { followUp } });
});

export const restoreFollowUpHandler = asyncHandler(async (req: Request, res: Response) => {
  const followUp = await restoreFollowUp(followUpIdOf(req), currentUser(req));
  res.json({ data: { followUp } });
});

export const followUpSummaryHandler = asyncHandler(async (_req: Request, res: Response) => {
  const summary = await getFollowUpSummary();
  res.json({ data: { summary } });
});

export const followUpAssigneesHandler = asyncHandler(async (_req: Request, res: Response) => {
  const users = await listAssignees();
  res.json({ data: { users } });
});
