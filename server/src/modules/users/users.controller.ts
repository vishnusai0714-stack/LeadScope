import type { Request, Response } from 'express';
import type { InferInput } from '../../lib/parse-input.js';
import {
  listUsersSchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  profileUpdateSchema,
} from './users.schema.js';
import {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  setUserStatus,
  updateProfile,
} from './users.service.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';

type CreateUserBody = InferInput<typeof createUserSchema>;

function requireAdmin(req: Request) {
  if (req.user?.role !== 'ADMIN') {
    throw new AppError('Administrator access required', 403, 'FORBIDDEN');
  }
}

export const listUsersHandler = asyncHandler(async (req: Request, res: Response) => {
  const parsed = listUsersSchema.safeParse(req.query);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'query';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', true, { details });
  }

  const { page, limit, search, role, isActive } = parsed.data;
  const result = await listUsers({ page, limit, search, role, isActive });
  res.json({ data: result });
});

export const getUserHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const user = await getUserById(id);
  res.json({ data: { user } });
});

export const createUserHandler = asyncHandler(async (req: Request<any, any, CreateUserBody>, res: Response) => {
  requireAdmin(req);

  const actorId = req.user?.id;
  const role = req.body.role === 'ADMIN' ? 'ADMIN' : 'RESEARCHER';

  if (role === 'ADMIN' && req.user?.role !== 'ADMIN') {
    throw new AppError('Only administrators can create administrator accounts', 403, 'FORBIDDEN');
  }

  const user = await createUser({
    fullName: req.body.fullName,
    email: req.body.email,
    password: req.body.password,
    role,
    actorId,
  });

  res.status(201).json({ data: { user } });
});

export const updateUserHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const isAdmin = req.user?.role === 'ADMIN';
  const self = req.user?.id === id;
  if (!isAdmin && !self) {
    throw new AppError('Not permitted to modify this account', 403, 'FORBIDDEN');
  }

  if (!isAdmin && self) {
    const parsedBody = updateUserSchema.safeParse(req.body);
    if (
      parsedBody.success &&
      (parsedBody.data.role !== undefined ||
        parsedBody.data.isActive !== undefined ||
        parsedBody.data.email !== undefined)
    ) {
      throw new AppError('Not permitted to modify privileged fields', 403, 'FORBIDDEN');
    }
    const profile = profileUpdateSchema.safeParse(req.body);
    if (!profile.success) {
      const details: Record<string, string[]> = {};
      for (const issue of profile.error.issues) {
        const path = issue.path.join('.') || 'body';
        (details[path] ??= []).push(issue.message);
      }
      throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
    }
    const updated = await updateProfile({
      userId: id,
      data: {
        fullName: profile.data.fullName,
        email: profile.data.email,
        password: profile.data.password,
      },
    });
    return res.json({ data: { user: updated } });
  }

  const updated = await updateUser({
    id,
    actorId: req.user?.id,
    data: parsed.data,
    isAdmin,
    self,
  });

  res.json({ data: { user: updated } });
});

export const setUserStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  requireAdmin(req);

  const parsed = updateUserStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const updated = await setUserStatus({
    id,
    isActive: parsed.data.isActive,
    actorId: req.user?.id,
  });

  res.json({ data: { user: updated } });
});

// Last-active-administrator protection is enforced inside setUserStatus.
export const getProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }
  const user = await getUserById(userId);
  res.json({ data: { user } });
});

export const updateProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  }

  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'body';
      (details[path] ??= []).push(issue.message);
    }
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, { details });
  }

  const updated = await updateProfile({
    userId,
    data: {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
    },
  });

  res.json({ data: { user: updated } });
});
