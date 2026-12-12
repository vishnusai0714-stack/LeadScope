import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { profileRouter } from '../modules/users/profile.routes.js';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { leadsRouter } from '../modules/leads/leads.routes.js';
import {
  researchRouter,
  serviceCategoriesRouter,
} from '../modules/research/research.routes.js';
import {
  leadFollowUpsRouter,
  followUpsRouter,
} from '../modules/followups/followups.routes.js';
import { pipelineRouter } from '../modules/pipeline/pipeline.routes.js';
import { analyticsRouter, reportsRouter } from '../modules/analytics/analytics.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'leadscope-api', time: new Date().toISOString() });
});

apiRouter.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', service: 'leadscope-api', time: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'unavailable', service: 'leadscope-api' });
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/profile', profileRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/leads', researchRouter);
apiRouter.use('/leads', leadFollowUpsRouter);
apiRouter.use('/leads', leadsRouter);
apiRouter.use('/follow-ups', followUpsRouter);
apiRouter.use('/pipeline', pipelineRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/reports', reportsRouter);
apiRouter.use('/service-categories', serviceCategoriesRouter);