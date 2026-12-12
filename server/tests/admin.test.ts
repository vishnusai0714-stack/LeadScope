import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/security.js';
import type { SuperTest, Test } from 'supertest';

const STRONG_PASSWORD = 'SecurePass1!';

function appRequest(): SuperTest<Test> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const request = require('supertest');
  return request(createApp()) as unknown as SuperTest<Test>;
}

function cookiesOf(res: { headers: Record<string, string | string[] | undefined> }): string[] {
  const v = res.headers['set-cookie'];
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function csrfTokenFrom(res: { headers: Record<string, string | string[] | undefined> }): string | undefined {
  for (const cookie of cookiesOf(res)) {
    const match = cookie.match(/^XSRF-TOKEN=([^;]+)/);
    if (match) return match[1];
  }
  return undefined;
}

async function createUserInDb(overrides: {
  email?: string;
  fullName?: string;
  role?: 'ADMIN' | 'RESEARCHER';
  passwordHash?: string;
}) {
  return prisma.user.create({
    data: {
      fullName: overrides.fullName ?? 'Existing User',
      email: overrides.email ?? 'existing@example.com',
      emailLower: (overrides.email ?? 'existing@example.com').toLowerCase(),
      passwordHash: overrides.passwordHash ?? await hashPassword(STRONG_PASSWORD),
      role: overrides.role ?? 'RESEARCHER',
    },
  });
}

async function signIn(agent: SuperTest<Test>, email: string, password: string) {
  return agent.post('/api/auth/login').send({ email, password });
}

async function asAdmin(agent: SuperTest<Test>) {
  const res = await signIn(agent, 'admin@example.com', STRONG_PASSWORD);
  return { token: res.body.data.accessToken, cookies: cookiesOf(res), xsrf: csrfTokenFrom(res) };
}

async function asResearcher(agent: SuperTest<Test>) {
  const res = await signIn(agent, 'researcher@example.com', STRONG_PASSWORD);
  return { token: res.body.data.accessToken, cookies: cookiesOf(res), xsrf: csrfTokenFrom(res) };
}

function authHeaders(token: string, cookies: string[], xsrf?: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Cookie: cookies.join('; '),
  };
  if (xsrf) headers['X-XSRF-TOKEN'] = xsrf;
  return headers;
}

describe('Administration', () => {
  beforeEach(async () => {
    await createUserInDb({
      email: 'admin@example.com',
      role: 'ADMIN',
      passwordHash: await hashPassword(STRONG_PASSWORD),
    });
    await createUserInDb({
      email: 'researcher@example.com',
      role: 'RESEARCHER',
      passwordHash: await hashPassword(STRONG_PASSWORD),
    });
  });

  describe('GET /api/admin/audit-logs', () => {
    it('returns audit logs to an admin', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .get('/api/admin/audit-logs')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.logs)).toBe(true);
      expect(res.body.data.pagination.total).toBeGreaterThan(0);
    });

    it('rejects a researcher', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);

      const res = await agent
        .get('/api/admin/audit-logs')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects unauthenticated access', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/admin/audit-logs');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/admin/stats', () => {
    it('returns real database statistics to an admin', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      await createUserInDb({ email: 'extra@example.com' });

      const res = await agent
        .get('/api/admin/stats')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.totalUsers).toBe(3);
      expect(res.body.data.activeUsers).toBe(3);
      expect(res.body.data.researcherCount).toBe(2);
      expect(res.body.data.adminCount).toBe(1);
      expect(Array.isArray(res.body.data.recentActivity)).toBe(true);
    });

    it('rejects a researcher', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);

      const res = await agent
        .get('/api/admin/stats')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(403);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
