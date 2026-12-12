import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/rbac.js';
import { getAuditLogs, getStats } from './admin.controller.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/audit-logs', getAuditLogs);
adminRouter.get('/stats', getStats);
