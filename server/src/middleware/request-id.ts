import type { Request, Response, NextFunction } from 'express';

export function requestId(_req: Request, res: Response, next: NextFunction) {
  const id =
    (_req.get('X-Request-Id') as string | undefined) || crypto.randomUUID();
  res.setHeader('X-Request-Id', id);
  (_req as Request & { requestId?: string }).requestId = id;
  next();
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}
