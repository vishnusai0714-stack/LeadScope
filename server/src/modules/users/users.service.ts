import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/security.js';
import { AppError } from '../../lib/app-error.js';

type Role = 'ADMIN' | 'RESEARCHER';

export async function listUsers({
  page,
  limit,
  search,
  role,
  isActive,
}: {
  page: number;
  limit: number;
  search?: string;
  role?: Role;
  isActive?: boolean;
}) {
  const where: Prisma.UserWhereInput = {};

  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' as const } },
      { email: { contains: search, mode: 'insensitive' as const } },
    ];
  }
  if (role) where.role = role;
  if (typeof isActive === 'boolean') where.isActive = isActive;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true, fullName: true, email: true, role: true, isActive: true,
        emailVerified: true, lastLoginAt: true, createdAt: true, updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true, fullName: true, email: true, role: true, isActive: true,
      emailVerified: true, lastLoginAt: true, createdAt: true, updatedAt: true,
    },
  });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  return user;
}

export async function createUser({
  fullName,
  email,
  password,
  role,
  actorId,
}: {
  fullName: string;
  email: string;
  password: string;
  role?: Role;
  actorId?: string;
}) {
  const emailLower = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({ where: { emailLower } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
  }

  const userRole = role ?? 'RESEARCHER';

  const user = await prisma.user.create({
    data: {
      fullName,
      email: emailLower,
      emailLower,
      passwordHash: await hashPassword(password),
      role: userRole,
    },
    select: { id: true, fullName: true, email: true, role: true, isActive: true, createdAt: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorId ?? null,
      action: 'USER_CREATED',
      entity: 'User',
      entityId: user.id,
      metadata: { email, createdBy: actorId ?? null },
    },
  });

  return user;
}

export async function updateUser({
  id,
  actorId,
  data,
  isAdmin,
  self,
}: {
  id: string;
  actorId?: string;
  data: { fullName?: string; email?: string; role?: Role; isActive?: boolean };
  isAdmin: boolean;
  self: boolean;
}) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  // Non-admins cannot touch privileged fields.
  if (!isAdmin) {
    if (data.role !== undefined || data.isActive !== undefined || data.email !== undefined) {
      throw new AppError('Not permitted to modify privileged fields', 403, 'FORBIDDEN');
    }
  }

  // Role escalation prevention: non-admins cannot assign ADMIN.
  if (data.role === 'ADMIN' && !isAdmin) {
    throw new AppError('Only administrators can assign the ADMIN role', 403, 'FORBIDDEN');
  }

  // Last active administrator protection.
  if ((data.isActive === false || data.role !== undefined) && user.role === 'ADMIN') {
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
    const deactivating = data.isActive === false;
    const demoting = data.role !== undefined && data.role !== 'ADMIN';
    if ((deactivating || demoting) && adminCount <= 1) {
      throw new AppError('Cannot deactivate or demote the last active administrator', 409, 'LAST_ADMIN');
    }
  }

  const updateData: Record<string, unknown> = {};
  if (data.fullName !== undefined) updateData.fullName = data.fullName;
  if (data.email !== undefined) {
    const emailLower = data.email.toLowerCase().trim();
    const taken = await prisma.user.findFirst({ where: { emailLower, NOT: { id } } });
    if (taken) throw new AppError('Email is already in use', 409, 'EMAIL_IN_USE');
    updateData.email = emailLower;
    updateData.emailLower = emailLower;
  }
  if (data.role !== undefined) updateData.role = data.role;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: { id: true, fullName: true, email: true, role: true, isActive: true, updatedAt: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorId ?? null,
      action: 'USER_UPDATED',
      entity: 'User',
      entityId: id,
      metadata: { changedBy: actorId ?? null, isAdmin, self, fields: Object.keys(updateData) },
    },
  });

  return updated;
}

export async function setUserStatus({
  id,
  isActive,
  actorId,
}: {
  id: string;
  isActive: boolean;
  actorId?: string;
}) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (user.role === 'ADMIN' && !isActive) {
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (adminCount <= 1) {
      throw new AppError('Cannot deactivate the last active administrator', 409, 'LAST_ADMIN');
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive },
    select: { id: true, fullName: true, email: true, role: true, isActive: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: actorId ?? null,
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entity: 'User',
      entityId: id,
      metadata: { changedBy: actorId ?? null },
    },
  });

  return updated;
}

export async function updateProfile({
  userId,
  data,
}: {
  userId: string;
  data: { fullName?: string; email?: string; password?: string };
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const updateData: Record<string, unknown> = {};
  if (data.fullName !== undefined) updateData.fullName = data.fullName;
  if (data.email !== undefined) {
    const emailLower = data.email.toLowerCase().trim();
    const taken = await prisma.user.findFirst({ where: { emailLower, NOT: { id: userId } } });
    if (taken) throw new AppError('Email is already in use', 409, 'EMAIL_IN_USE');
    updateData.email = emailLower;
    updateData.emailLower = emailLower;
  }
  if (data.password !== undefined) {
    updateData.passwordHash = await hashPassword(data.password);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: { id: true, fullName: true, email: true, role: true, isActive: true, updatedAt: true },
  });

  // A password change ends every other refresh session for this account.
  if (data.password !== undefined) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId,
      action: 'PROFILE_UPDATED',
      entity: 'User',
      entityId: userId,
      metadata: { fields: Object.keys(updateData) },
    },
  });

  return updated;
}
