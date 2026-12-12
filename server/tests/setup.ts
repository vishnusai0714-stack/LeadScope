import { beforeEach } from 'vitest';
import { prisma } from '../src/lib/prisma.js';

/**
 * Truncate every table in dependency-safe order before each test so tests are
 * fully isolated and never leak state between runs.
 */
export async function truncateDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "audit_logs", "refresh_tokens", "users", "leads" RESTART IDENTITY CASCADE`,
  );
}

// Run before every test in every file loaded by this setup file.
beforeEach(async () => {
  await truncateDb();
});

export async function createUser(email: string, role: 'ADMIN' | 'RESEARCHER', passwordHash?: string) {
  return prisma.user.create({
    data: {
      fullName: email,
      email,
      emailLower: email.toLowerCase(),
      passwordHash: passwordHash ?? await import('../src/lib/security.js').then(m => m.hashPassword('SecurePass1!')),
      role,
    },
  });
}
