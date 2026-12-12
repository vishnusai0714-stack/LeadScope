import type { RequestHandler } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/app-error.js';
import { verifyAccessToken } from '../lib/security.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

declare global {
  namespace Express {
    interface Request extends AuthenticatedRequest {}
  }
}

export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
    }

    const token = authHeader.slice('Bearer '.length);
    const claims = verifyAccessToken(token);

    if (claims.type !== 'access') {
      throw new AppError('Invalid token type', 401, 'INVALID_TOKEN');
    }

    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!user) {
      throw new AppError('User not found', 401, 'USER_NOT_FOUND');
    }

    if (!user.isActive) {
      throw new AppError('Account is inactive', 401, 'USER_INACTIVE');
    }

    req.user = { id: user.id, email: user.email, role: user.role };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('Invalid or expired token', 401, 'INVALID_TOKEN'));
  }
};
