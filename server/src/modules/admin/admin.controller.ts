import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../lib/async-handler.js';
import { AppError } from '../../lib/app-error.js';

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  if (req.user?.role !== 'ADMIN') {
    throw new AppError('Administrator access required', 403, 'FORBIDDEN');
  }

  const page = Math.max(Number(req.query.page ?? 1), 1);
  const limit = Math.min(Math.max(Number(req.query.limit ?? 20), 1), 100);

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      select: {
        id: true, action: true, entity: true, entityId: true, metadata: true,
        ipAddress: true, userAgent: true, createdAt: true,
        user: { select: { id: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.auditLog.count(),
  ]);

  res.json({
    data: {
      logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    },
  });
});

export const getStats = asyncHandler(async (_req: Request, res: Response) => {
  if (_req.user?.role !== 'ADMIN') {
    throw new AppError('Administrator access required', 403, 'FORBIDDEN');
  }

  const [totalUsers, activeUsers, researcherCount, adminCount, recentActivity] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: 'RESEARCHER' } }),
      prisma.user.count({ where: { role: 'ADMIN' } }),
      prisma.auditLog.findMany({
        select: {
          id: true, action: true, entity: true, createdAt: true,
          user: { select: { id: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

  res.json({
    data: {
      totalUsers,
      activeUsers,
      researcherCount,
      adminCount,
      recentActivity,
    },
  });
});
