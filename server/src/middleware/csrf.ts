import type { Request, Response, NextFunction } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError } from '../lib/app-error.js';

// Double-submit cookie CSRF protection for cookie-authenticated, state-changing requests.
// The client reads the non-HttpOnly XSRF-TOKEN cookie and sends it back as the
// X-XSRF-TOKEN header; the server verifies the two values match.
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);

  if (!unsafe) {
    return next();
  }

  const path = req.path;
  const isAuthCookieRoute = path.startsWith('/api/auth/refresh') || path.startsWith('/api/auth/logout');
  const isSessionRoute = path.startsWith('/api/users') || path.startsWith('/api/profile') || path.startsWith('/api/admin');
  if (!isAuthCookieRoute && !isSessionRoute) {
    return next();
  }

  const hasAuthCookie = Boolean(req.cookies?.refresh_token);
  const hasBearer = /^Bearer /i.test(req.get('Authorization') ?? '');
  const hasSession = hasAuthCookie || hasBearer;

  // CSRF protects state-changing requests carried out via a cookie. Only enforce
  // it when an actual session credential is present; unauthenticated requests
  // should still receive 401 from the auth middleware rather than 403 CSRF.
  if (isAuthCookieRoute) {
    if (!hasAuthCookie) return next();
  } else if (!hasSession) {
    return next();
  }

  const cookieToken = req.cookies?.['XSRF-TOKEN'] as string | undefined;
  const headerToken = req.get('X-XSRF-TOKEN') as string | undefined;

  if (
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== headerToken.length ||
    !timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    throw new AppError('CSRF token mismatch', 403, 'CSRF_INVALID');
  }

  next();
}

export function generateCsrfToken(): string {
  return randomBytes(24).toString('hex');
}
