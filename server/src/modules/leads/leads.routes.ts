import { Router } from 'express';
import {
  listLeadsHandler,
  getLeadHandler,
  createLeadHandler,
  updateLeadHandler,
  archiveLeadHandler,
  restoreLeadHandler,
  getLeadDuplicatesHandler,
  checkDuplicateHandler,
  updateLeadStatusHandler,
  updateLeadPriorityHandler,
  getLeadStatusHistoryHandler,
} from './leads.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAdminOrResearcher } from '../../middleware/rbac.js';
import { leadCreateSchema, leadUpdateSchema, listLeadsSchema } from './leads.schema.js';

export const leadsRouter = Router();

// GET /api/leads - List leads with pagination, search, and filters
leadsRouter.get(
  '/',
  authenticate,
  requireAdminOrResearcher,
  listLeadsHandler,
);

// GET /api/leads/check-duplicate - Check typed values. Must stay above /:id.
leadsRouter.get(
  '/check-duplicate',
  authenticate,
  requireAdminOrResearcher,
  checkDuplicateHandler,
);

// GET /api/leads/:id - Get a single lead profile
leadsRouter.get(
  '/:id',
  authenticate,
  requireAdminOrResearcher,
  getLeadHandler,
);

// POST /api/leads - Create a new lead
leadsRouter.post(
  '/',
  authenticate,
  requireAdminOrResearcher,
  createLeadHandler,
);

// PATCH /api/leads/:id - Update an existing lead
leadsRouter.patch(
  '/:id',
  authenticate,
  requireAdminOrResearcher,
  updateLeadHandler,
);

// PATCH /api/leads/:id/status - Change status with history and activity.
leadsRouter.patch(
  '/:id/status',
  authenticate,
  requireAdminOrResearcher,
  updateLeadStatusHandler,
);

// PATCH /api/leads/:id/priority - Change priority with an optional reason.
leadsRouter.patch(
  '/:id/priority',
  authenticate,
  requireAdminOrResearcher,
  updateLeadPriorityHandler,
);

// GET /api/leads/:id/status-history - Chronological status history.
leadsRouter.get(
  '/:id/status-history',
  authenticate,
  requireAdminOrResearcher,
  getLeadStatusHistoryHandler,
);

// PATCH /api/leads/:id/archive - Soft archive a lead
leadsRouter.patch(
  '/:id/archive',
  authenticate,
  requireAdminOrResearcher,
  archiveLeadHandler,
);

// PATCH /api/leads/:id/restore - Restore an archived lead
leadsRouter.patch(
  '/:id/restore',
  authenticate,
  requireAdminOrResearcher,
  restoreLeadHandler,
);

// GET /api/leads/:id/duplicates - Check for potential duplicates
leadsRouter.get(
  '/:id/duplicates',
  authenticate,
  requireAdminOrResearcher,
  getLeadDuplicatesHandler,
);