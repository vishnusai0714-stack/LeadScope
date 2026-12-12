import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import {
  getProfileHandler,
  updateProfileHandler,
} from './users.controller.js';

export const profileRouter = Router();

profileRouter.get('/', authenticate, getProfileHandler);
profileRouter.patch('/', authenticate, updateProfileHandler);
