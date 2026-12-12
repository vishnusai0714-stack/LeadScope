import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/security.js';

const STRONG_PASSWORD = 'SecurePass1!';

describe('Database', () => {
  it('connects to the test database', async () => {
    const result = await prisma.$queryRaw<{ now: Date }[]>`
      SELECT now() AS now
    `;
    expect(result).toHaveLength(1);
    expect(result[0]?.now).toBeInstanceOf(Date);
  });

  it('creates a user and enforces unique email', async () => {
    const email = 'unique@example.com';
    await prisma.user.create({
      data: {
        fullName: 'Unique User',
        email,
        emailLower: email.toLowerCase(),
        passwordHash: await hashPassword(STRONG_PASSWORD),
        role: 'RESEARCHER',
      },
    });

    await expect(
      prisma.user.create({
        data: {
          fullName: 'Duplicate',
          email: 'UNIQUE@EXAMPLE.COM',
          emailLower: 'unique@example.com',
          passwordHash: await hashPassword(STRONG_PASSWORD),
          role: 'RESEARCHER',
        },
      }),
    ).rejects.toThrow();
  });

  it('supports refresh token and audit log relations', async () => {
    const user = await prisma.user.create({
      data: {
        fullName: 'Rel User',
        email: 'rel@example.com',
        emailLower: 'rel@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
        role: 'RESEARCHER',
      },
    });

    const rawToken = 'real-refresh-token-value';
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenId: 'test-token-id-' + user.id,
        tokenHash: await hashPassword(rawToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'TEST_EVENT',
        entity: 'User',
        entityId: user.id,
      },
    });

    const withRelations = await prisma.user.findUnique({
      where: { id: user.id },
      include: { refreshTokens: true, auditLogs: true },
    });

    expect(withRelations).not.toBeNull();
    expect(withRelations!.refreshTokens).toHaveLength(1);
    expect(withRelations!.auditLogs).toHaveLength(1);
    expect(withRelations!.refreshTokens[0]!.tokenHash).not.toBe(rawToken);
    expect(withRelations!.refreshTokens[0]!.tokenHash.length).toBeGreaterThan(0);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
