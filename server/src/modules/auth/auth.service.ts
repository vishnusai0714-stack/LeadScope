import { prisma } from '../../lib/prisma.js';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../lib/security.js';
import { AppError } from '../../lib/app-error.js';
import { env } from '../../lib/config/env.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export async function registerUser({
  fullName,
  email,
  password,
}: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ id: string; email: string; role: string }> {
  const emailLower = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({ where: { emailLower } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      fullName,
      email: emailLower,
      emailLower,
      passwordHash,
      role: 'RESEARCHER', // public registration can never create ADMIN
    },
    select: { id: true, email: true, role: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'USER_REGISTERED',
      entity: 'User',
      entityId: user.id,
      metadata: { email },
    },
  });

  return user;
}

export async function authenticateUser({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<{ user: { id: string; email: string; role: string; isActive: boolean }; tokenPair: TokenPair }> {
  const emailLower = email.toLowerCase().trim();

  const user = await prisma.user.findUnique({ where: { emailLower } });
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.passwordHash) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Account is inactive', 401, 'USER_INACTIVE');
  }

  const tokenPair = await issueTokenPair({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user.id,
    },
  });

  return { user: { id: user.id, email: user.email, role: user.role, isActive: user.isActive }, tokenPair };
}

async function issueTokenPair({
  userId,
  email,
  role,
}: {
  userId: string;
  email: string;
  role: string;
}): Promise<TokenPair> {
  // Revoke all existing refresh tokens for this user (single active session model)
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const accessToken = signAccessToken({ userId, email, role });
  const { token: refreshToken, tokenId } = signRefreshToken({ userId, email, role });

  const ttlMs = parseMs(env.JWT_REFRESH_TTL);
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenId, // JWT "jti" — used for lookup instead of salted hash
      tokenHash: await hashRefreshToken(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

function parseMs(value: string): number {
  const match = /^(\d+)(m|h|d|s)$/.exec(value);
  if (!match) throw new Error(`Invalid TTL: ${value}`);
  const num = Number(match[1]);
  const unit = match[2];
  const mult = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
  return num * mult[unit as keyof typeof mult];
}

async function hashRefreshToken(token: string): Promise<string> {
  return hashPassword(token);
}

export async function rotateRefreshToken({
  refreshToken,
  tokenFromCookie,
}: {
  refreshToken?: string;
  tokenFromCookie?: string;
}): Promise<{ user: { id: string; email: string; role: string }; tokenPair: TokenPair }> {
  const raw = refreshToken ?? tokenFromCookie;
  if (!raw) {
    throw new AppError('Refresh token is required', 401, 'INVALID_TOKEN');
  }

  // Decode the JWT to read its jti (tokenId) for indexed lookup, then verify signature.
  let tokenId: string;
  try {
    const claims = verifyRefreshToken(raw);
    tokenId = claims.jti ?? '';
  } catch {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }
  if (!tokenId) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenId },
    include: { user: true },
  });

  if (!stored) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }

  const tokenValid = await verifyPassword(raw, stored.tokenHash);
  if (!tokenValid) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }

  if (stored.revokedAt) {
    // Reuse of a revoked token: revoke the whole family as a compromise response.
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId },
      data: { revokedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        userId: stored.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entity: 'RefreshToken',
        entityId: stored.id,
      },
    });
    throw new AppError('Refresh token has been revoked', 401, 'TOKEN_REVOKED');
  }

  if (stored.expiresAt < new Date()) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    throw new AppError('Refresh token has expired', 401, 'TOKEN_EXPIRED');
  }

  const user = stored.user;
  if (!user.isActive) {
    throw new AppError('Account is inactive', 401, 'USER_INACTIVE');
  }

  // Claim the token atomically. If another request already claimed it, treat
  // this as reuse and revoke the family instead of issuing two token pairs.
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (claimed.count === 0) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        userId: stored.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entity: 'RefreshToken',
        entityId: stored.id,
      },
    });
    throw new AppError('Refresh token has been revoked', 401, 'TOKEN_REVOKED');
  }

  const tokenPair = await issueTokenPair({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'REFRESH_TOKEN_ROTATED',
      entity: 'RefreshToken',
      entityId: stored.id,
    },
  });

  return { user: { id: user.id, email: user.email, role: user.role }, tokenPair };
}

export async function revokeRefreshToken({ refreshToken }: { refreshToken?: string }): Promise<void> {
  if (!refreshToken) return;

  let tokenId: string | undefined;
  try {
    const claims = verifyRefreshToken(refreshToken);
    tokenId = claims.jti;
  } catch {
    // Malformed token — nothing to revoke.
    return;
  }

  const stored = await prisma.refreshToken.findUnique({ where: { tokenId } });
  if (stored && !stored.revokedAt) {
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    await prisma.auditLog.create({
      data: { userId: stored.userId, action: 'USER_LOGOUT', entity: 'RefreshToken', entityId: stored.id },
    });
  }
}
