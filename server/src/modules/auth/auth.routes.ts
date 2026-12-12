import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  me,
} from './auth.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { parseInput } from '../../lib/parse-input.js';
import { registerSchema, loginSchema, refreshBodySchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', parseInput(registerSchema), register);
authRouter.post('/login', parseInput(loginSchema), login);
authRouter.post('/refresh', parseInput(refreshBodySchema), refresh);
// Logout uses the HttpOnly refresh cookie and CSRF token. It must still work
// when the short-lived access token has already expired.
authRouter.post('/logout', logout);
authRouter.get('/me', authenticate, me);
