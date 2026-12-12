import type { Request, Response } from 'express';
import type { InferInput } from '../../lib/parse-input.js';
import { registerSchema, loginSchema, refreshBodySchema } from './auth.schema.js';
import {
  registerUser,
  authenticateUser,
  rotateRefreshToken,
  revokeRefreshToken,
} from './auth.service.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';
import { env } from '../../lib/config/env.js';

type RegisterInput = InferInput<typeof registerSchema>;
type LoginInput = InferInput<typeof loginSchema>;

const REFRESH_COOKIE_PATH = '/api/auth';
const LEGACY_REFRESH_COOKIE_PATH = '/api/auth/refresh';

function setRefreshCookie(res: Response, token: string) {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('refresh_token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response) {
  const isProduction = process.env.NODE_ENV === 'production';
  for (const path of [REFRESH_COOKIE_PATH, LEGACY_REFRESH_COOKIE_PATH]) {
    res.clearCookie('refresh_token', { path, httpOnly: true, sameSite: 'lax', secure: isProduction });
  }
}

export const register = asyncHandler(async (req: Request<unknown, unknown, RegisterInput>, res: Response) => {
  if (!env.ALLOW_PUBLIC_REGISTRATION) {
    throw new AppError(
      'Public registration is disabled. Ask an administrator for an account.',
      403,
      'REGISTRATION_DISABLED',
    );
  }

  const user = await registerUser({
    fullName: req.body.fullName,
    email: req.body.email,
    password: req.body.password,
  });

  res.status(201).json({
    data: {
      user: { id: user.id, email: user.email, role: user.role },
      message: 'Account created successfully',
    },
  });
});

export const login = asyncHandler(async (req: Request<unknown, unknown, LoginInput>, res: Response) => {
  const { user, tokenPair } = await authenticateUser({
    email: req.body.email,
    password: req.body.password,
  });

  setRefreshCookie(res, tokenPair.refreshToken);

  res.json({
    data: {
      user: { id: user.id, email: user.email, role: user.role },
      accessToken: tokenPair.accessToken,
      message: 'Signed in successfully',
    },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const body = refreshBodySchema.safeParse(req.body);
  const token = body.success ? body.data.refreshToken : undefined;
  const cookieToken = req.cookies?.refresh_token as string | undefined;

  const { user, tokenPair } = await rotateRefreshToken({
    refreshToken: token,
    tokenFromCookie: cookieToken,
  });

  setRefreshCookie(res, tokenPair.refreshToken);

  res.json({
    data: {
      user: { id: user.id, email: user.email, role: user.role },
      accessToken: tokenPair.accessToken,
      message: 'Token refreshed',
    },
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const cookieToken = req.cookies?.refresh_token as string | undefined;
  await revokeRefreshToken({ refreshToken: cookieToken });
  clearRefreshCookie(res);

  res.json({ data: { message: 'Signed out successfully' } });
});

export const me = asyncHandler(async (_req: Request, res: Response) => {
  const user = _req.user;
  if (!user) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  res.json({ data: { user: { id: user.id, email: user.email, role: user.role } } });
});
