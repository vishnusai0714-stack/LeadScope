import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { requireAdminOrResearcher } from '../../middleware/rbac.js';
import { getPipelineHandler } from './pipeline.controller.js';

export const pipelineRouter = Router();

pipelineRouter.get('/', authenticate, requireAdminOrResearcher, getPipelineHandler);
