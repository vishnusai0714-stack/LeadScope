import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { requireAdminOrResearcher } from '../../middleware/rbac.js';
import {
  csvExportHandler,
  filtersHandler,
  followUpsAnalyticsHandler,
  leadsAnalyticsHandler,
  overviewHandler,
  pdfExportHandler,
  pipelineAnalyticsHandler,
  researchAnalyticsHandler,
} from './analytics.controller.js';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate, requireAdminOrResearcher);

analyticsRouter.get('/overview', overviewHandler);
analyticsRouter.get('/leads', leadsAnalyticsHandler);
analyticsRouter.get('/pipeline', pipelineAnalyticsHandler);
analyticsRouter.get('/follow-ups', followUpsAnalyticsHandler);
analyticsRouter.get('/research', researchAnalyticsHandler);
analyticsRouter.get('/filters', filtersHandler);

export const reportsRouter = Router();
reportsRouter.use(authenticate, requireAdminOrResearcher);

reportsRouter.get('/:report', (req, res, next) => {
  if (!['leads.csv', 'follow-ups.csv', 'research.csv'].includes(req.params.report ?? '')) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Report not found' },
    });
    return;
  }
  csvExportHandler(req, res, next);
});
reportsRouter.post('/pdf', pdfExportHandler);
