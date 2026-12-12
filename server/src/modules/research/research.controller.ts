import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';
import type { ActingUser } from './research.service.js';
import {
  sourceCreateSchema,
  sourceUpdateSchema,
  sourceVerificationSchema,
  sourceListQuerySchema,
  noteCreateSchema,
  noteUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
} from './research.schema.js';
import {
  listSources,
  getSource,
  createSource,
  updateSource,
  setSourceVerification,
  archiveSource,
  listNotes,
  getNote,
  createNote,
  updateNote,
  archiveNote,
  listServiceCategories,
  listLeadServices,
  assignService,
  updateLeadService,
  removeLeadService,
  getResearchSummary,
  getResearchActivity,
} from './research.service.js';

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

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

export const listSourcesHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = parseOrThrow(sourceListQuerySchema, req.query);
  const sources = await listSources(leadIdOf(req), query.includeArchived ?? false);
  res.json({ data: { sources } });
});

export const createSourceHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = parseOrThrow(sourceCreateSchema, req.body);
  const source = await createSource(leadIdOf(req), data, currentUser(req));
  res.status(201).json({ data: { source } });
});

export const getSourceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sourceId } = req.params as { sourceId: string };
  const source = await getSource(leadIdOf(req), sourceId);
  res.json({ data: { source } });
});

export const updateSourceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sourceId } = req.params as { sourceId: string };
  const data = parseOrThrow(sourceUpdateSchema, req.body);
  const source = await updateSource(leadIdOf(req), sourceId, data, currentUser(req));
  res.json({ data: { source } });
});

export const setSourceVerificationHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sourceId } = req.params as { sourceId: string };
  const { verificationStatus } = parseOrThrow(sourceVerificationSchema, req.body);
  const source = await setSourceVerification(
    leadIdOf(req),
    sourceId,
    verificationStatus,
    currentUser(req),
  );
  res.json({ data: { source } });
});

export const archiveSourceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sourceId } = req.params as { sourceId: string };
  const source = await archiveSource(leadIdOf(req), sourceId, currentUser(req));
  res.json({ data: { source } });
});

// ---------------------------------------------------------------------------
// Research notes
// ---------------------------------------------------------------------------

export const listNotesHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = parseOrThrow(sourceListQuerySchema, req.query);
  const notes = await listNotes(leadIdOf(req), query.includeArchived ?? false);
  res.json({ data: { notes } });
});

export const createNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = parseOrThrow(noteCreateSchema, req.body);
  const note = await createNote(leadIdOf(req), data, currentUser(req));
  res.status(201).json({ data: { note } });
});

export const getNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const { noteId } = req.params as { noteId: string };
  const note = await getNote(leadIdOf(req), noteId);
  res.json({ data: { note } });
});

export const updateNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const { noteId } = req.params as { noteId: string };
  const data = parseOrThrow(noteUpdateSchema, req.body);
  const note = await updateNote(leadIdOf(req), noteId, data, currentUser(req));
  res.json({ data: { note } });
});

export const archiveNoteHandler = asyncHandler(async (req: Request, res: Response) => {
  const { noteId } = req.params as { noteId: string };
  const note = await archiveNote(leadIdOf(req), noteId, currentUser(req));
  res.json({ data: { note } });
});

// ---------------------------------------------------------------------------
// Service categorization
// ---------------------------------------------------------------------------

export const listServiceCategoriesHandler = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await listServiceCategories();
  res.json({ data: { categories } });
});

export const listLeadServicesHandler = asyncHandler(async (req: Request, res: Response) => {
  const services = await listLeadServices(leadIdOf(req));
  res.json({ data: { services } });
});

export const assignServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = parseOrThrow(serviceCreateSchema, req.body);
  const service = await assignService(leadIdOf(req), data, currentUser(req));
  res.status(201).json({ data: { service } });
});

export const updateLeadServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { serviceId } = req.params as { serviceId: string };
  const data = parseOrThrow(serviceUpdateSchema, req.body);
  const service = await updateLeadService(leadIdOf(req), serviceId, data, currentUser(req));
  res.json({ data: { service } });
});

export const removeLeadServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { serviceId } = req.params as { serviceId: string };
  await removeLeadService(leadIdOf(req), serviceId, currentUser(req));
  res.json({ data: { removed: true, id: serviceId } });
});

// ---------------------------------------------------------------------------
// Summary and activity
// ---------------------------------------------------------------------------

export const researchSummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  const summary = await getResearchSummary(leadIdOf(req));
  res.json({ data: { summary } });
});

export const researchActivityHandler = asyncHandler(async (req: Request, res: Response) => {
  const activity = await getResearchActivity(leadIdOf(req));
  res.json({ data: { activity } });
});
