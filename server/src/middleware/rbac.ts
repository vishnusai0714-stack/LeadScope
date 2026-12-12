import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';

export type Role = 'ADMIN' | 'RESEARCHER';

export function requireRole(...allowedRoles: Role[]): RequestHandler {
  return (req, res, next) => {
    const user = req.user;
    if (!user) {
      return next(
        new AppError('Authentication required', 401, 'UNAUTHENTICATED'),
      );
    }

    if (!allowedRoles.includes(user.role as Role)) {
      return next(
        new AppError('Insufficient permissions', 403, 'FORBIDDEN'),
      );
    }

    next();
  };
}

export const requireAdmin = requireRole('ADMIN');
export const requireAdminOrResearcher = requireRole('ADMIN', 'RESEARCHER');
