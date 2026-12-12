import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { requireAdminOrResearcher } from '../../middleware/rbac.js';
import {
  listSourcesHandler,
  createSourceHandler,
  getSourceHandler,
  updateSourceHandler,
  setSourceVerificationHandler,
  archiveSourceHandler,
  listNotesHandler,
  createNoteHandler,
  getNoteHandler,
  updateNoteHandler,
  archiveNoteHandler,
  listServiceCategoriesHandler,
  listLeadServicesHandler,
  assignServiceHandler,
  updateLeadServiceHandler,
  removeLeadServiceHandler,
  researchSummaryHandler,
  researchActivityHandler,
} from './research.controller.js';

/** Nested research resources. Mounted at /api/leads. */
export const researchRouter = Router();

researchRouter.use(authenticate, requireAdminOrResearcher);

// Sources
researchRouter.get('/:leadId/sources', listSourcesHandler);
researchRouter.post('/:leadId/sources', createSourceHandler);
researchRouter.get('/:leadId/sources/:sourceId', getSourceHandler);
researchRouter.patch('/:leadId/sources/:sourceId', updateSourceHandler);
researchRouter.patch('/:leadId/sources/:sourceId/verification', setSourceVerificationHandler);
researchRouter.delete('/:leadId/sources/:sourceId', archiveSourceHandler);

// Research notes
researchRouter.get('/:leadId/notes', listNotesHandler);
researchRouter.post('/:leadId/notes', createNoteHandler);
researchRouter.get('/:leadId/notes/:noteId', getNoteHandler);
researchRouter.patch('/:leadId/notes/:noteId', updateNoteHandler);
researchRouter.delete('/:leadId/notes/:noteId', archiveNoteHandler);

// Service categorization
researchRouter.get('/:leadId/services', listLeadServicesHandler);
researchRouter.post('/:leadId/services', assignServiceHandler);
researchRouter.patch('/:leadId/services/:serviceId', updateLeadServiceHandler);
researchRouter.delete('/:leadId/services/:serviceId', removeLeadServiceHandler);

// Summary and derived activity
researchRouter.get('/:leadId/research-summary', researchSummaryHandler);
researchRouter.get('/:leadId/research-activity', researchActivityHandler);

/** Service category catalogue. Mounted at /api/service-categories. */
export const serviceCategoriesRouter = Router();
serviceCategoriesRouter.use(authenticate, requireAdminOrResearcher);
serviceCategoriesRouter.get('/', listServiceCategoriesHandler);
