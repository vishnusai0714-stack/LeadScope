import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { requireAdminOrResearcher } from '../../middleware/rbac.js';
import {
  leadFollowUpsHandler,
  createLeadFollowUpHandler,
  listFollowUpsHandler,
  getFollowUpHandler,
  updateFollowUpHandler,
  completeFollowUpHandler,
  cancelFollowUpHandler,
  archiveFollowUpHandler,
  restoreFollowUpHandler,
  followUpSummaryHandler,
  followUpAssigneesHandler,
} from './followups.controller.js';

/** Mounted at /api/leads, before the general leads router. */
export const leadFollowUpsRouter = Router();

leadFollowUpsRouter.get(
  '/:leadId/follow-ups',
  authenticate,
  requireAdminOrResearcher,
  leadFollowUpsHandler,
);

leadFollowUpsRouter.post(
  '/:leadId/follow-ups',
  authenticate,
  requireAdminOrResearcher,
  createLeadFollowUpHandler,
);

/** Mounted at /api/follow-ups. */
export const followUpsRouter = Router();

followUpsRouter.get('/', authenticate, requireAdminOrResearcher, listFollowUpsHandler);
followUpsRouter.get('/summary', authenticate, requireAdminOrResearcher, followUpSummaryHandler);
followUpsRouter.get('/assignees', authenticate, requireAdminOrResearcher, followUpAssigneesHandler);
followUpsRouter.get('/:id', authenticate, requireAdminOrResearcher, getFollowUpHandler);
followUpsRouter.patch('/:id', authenticate, requireAdminOrResearcher, updateFollowUpHandler);
followUpsRouter.patch(
  '/:id/complete',
  authenticate,
  requireAdminOrResearcher,
  completeFollowUpHandler,
);
followUpsRouter.patch(
  '/:id/cancel',
  authenticate,
  requireAdminOrResearcher,
  cancelFollowUpHandler,
);
followUpsRouter.delete('/:id', authenticate, requireAdminOrResearcher, archiveFollowUpHandler);
followUpsRouter.patch(
  '/:id/restore',
  authenticate,
  requireAdminOrResearcher,
  restoreFollowUpHandler,
);
