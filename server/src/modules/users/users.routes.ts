import { Router } from 'express';
import {
  listUsersHandler,
  getUserHandler,
  createUserHandler,
  updateUserHandler,
  setUserStatusHandler,
} from './users.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/rbac.js';

export const usersRouter = Router();

// List and detail are administrative user-management actions.
usersRouter.get('/', authenticate, requireAdmin, listUsersHandler);
usersRouter.get('/:id', authenticate, requireAdmin, getUserHandler);

// Administration-only mutations.
usersRouter.post('/', authenticate, requireAdmin, createUserHandler);
usersRouter.patch('/:id', authenticate, updateUserHandler);
usersRouter.patch('/:id/status', authenticate, requireAdmin, setUserStatusHandler);
