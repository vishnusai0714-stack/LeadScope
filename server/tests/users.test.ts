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
  isActive?: boolean;
  passwordHash?: string;
}) {
  return prisma.user.create({
    data: {
      fullName: overrides.fullName ?? 'Existing User',
      email: overrides.email ?? 'existing@example.com',
      emailLower: (overrides.email ?? 'existing@example.com').toLowerCase(),
      passwordHash: overrides.passwordHash ?? await hashPassword(STRONG_PASSWORD),
      role: overrides.role ?? 'RESEARCHER',
      isActive: overrides.isActive ?? true,
    },
  });
}

async function signIn(agent: SuperTest<Test>, email: string, password: string) {
  return agent.post('/api/auth/login').send({ email, password });
}

async function asAdmin(agent: SuperTest<Test>) {
  const res = await signIn(agent, 'admin@example.com', STRONG_PASSWORD);
  return {
    token: res.body.data.accessToken,
    cookies: cookiesOf(res),
    xsrf: csrfTokenFrom(res),
  };
}

async function asResearcher(agent: SuperTest<Test>) {
  const res = await signIn(agent, 'researcher@example.com', STRONG_PASSWORD);
  return {
    token: res.body.data.accessToken,
    cookies: cookiesOf(res),
    xsrf: csrfTokenFrom(res),
  };
}

function authHeaders(token: string, cookies: string[], xsrf?: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Cookie: cookies.join('; '),
  };
  if (xsrf) headers['X-XSRF-TOKEN'] = xsrf;
  return headers;
}

describe('User management', () => {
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

  describe('POST /api/users (create)', () => {
    it('allows an admin to create a researcher', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .post('/api/users')
        .set(authHeaders(token, cookies, xsrf))
        .send({
          fullName: 'New Researcher',
          email: 'new@example.com',
          password: STRONG_PASSWORD,
          role: 'RESEARCHER',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe('new@example.com');
      expect(res.body.data.user.role).toBe('RESEARCHER');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('allows an admin to create an admin', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .post('/api/users')
        .set(authHeaders(token, cookies, xsrf))
        .send({
          fullName: 'Second Admin',
          email: 'admin2@example.com',
          password: STRONG_PASSWORD,
          role: 'ADMIN',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('ADMIN');
    });

    it('rejects researcher creating a user', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);

      const res = await agent
        .post('/api/users')
        .set(authHeaders(token, cookies, xsrf))
        .send({
          fullName: 'Nope',
          email: 'nope@example.com',
          password: STRONG_PASSWORD,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects unauthenticated creation', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/users').send({
        fullName: 'Nope',
        email: 'nope@example.com',
        password: STRONG_PASSWORD,
      });
      expect(res.status).toBe(401);
    });

    it('rejects duplicate email on create', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .post('/api/users')
        .set(authHeaders(token, cookies, xsrf))
        .send({
          fullName: 'Dup',
          email: 'ADMIN@EXAMPLE.COM',
          password: STRONG_PASSWORD,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_IN_USE');
    });
  });

  describe('GET /api/users (list)', () => {
    it('lists users with pagination', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .get('/api/users?page=1&limit=5')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.users)).toBe(true);
      expect(res.body.data.pagination).toMatchObject({
        page: 1,
        limit: 5,
        total: 2,
        totalPages: 1,
      });
    });

    it('filters by role', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .get('/api/users?role=RESEARCHER')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.users.every((u: { role: string }) => u.role === 'RESEARCHER')).toBe(true);
      expect(res.body.data.users.length).toBe(1);
    });

    it('searches by name and email', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .get('/api/users?search=researcher')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].email).toBe('researcher@example.com');
    });

    it('filters by active status', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      await createUserInDb({ email: 'inactive@example.com', isActive: false });

      const res = await agent
        .get('/api/users?isActive=false')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].isActive).toBe(false);
    });

    it('rejects researcher listing users', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);

      const res = await agent
        .get('/api/users')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/users/:id (detail)', () => {
    it('returns a user by id', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      const user = await createUserInDb({
        email: 'detail@example.com',
      });

      const res = await agent
        .get(`/api/users/${user.id}`)
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('detail@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('returns 404 for unknown user', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);

      const res = await agent
        .get('/api/users/00000000-0000-0000-0000-000000000000')
        .set(authHeaders(token, cookies, xsrf));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('PATCH /api/users/:id (update)', () => {
    it('allows an admin to change a researcher role', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      const user = await createUserInDb({ email: 'role@example.com' });

      const res = await agent
        .patch(`/api/users/${user.id}`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('ADMIN');
    });

    it('allows a user to update their own non-privileged fields', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);
      const user = await prisma.user.findUnique({
        where: { emailLower: 'researcher@example.com' },
      });

      const res = await agent
        .patch(`/api/users/${user!.id}`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ fullName: 'Updated Name' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.fullName).toBe('Updated Name');
    });

    it('prevents a user from changing their own role', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);
      const user = await prisma.user.findUnique({
        where: { emailLower: 'researcher@example.com' },
      });

      const res = await agent
        .patch(`/api/users/${user!.id}`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(403);
    });

    it('prevents a researcher from updating another user', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);
      const target = await createUserInDb({ email: 'target@example.com' });

      const res = await agent
        .patch(`/api/users/${target.id}`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ fullName: 'Hacked' });

      expect(res.status).toBe(403);
    });

    it('prevents demoting the last active administrator', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      const admin = await prisma.user.findUnique({
        where: { emailLower: 'admin@example.com' },
      });

      const res = await agent
        .patch(`/api/users/${admin!.id}`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ isActive: false });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('LAST_ADMIN');
    });
  });

  describe('PATCH /api/users/:id/status (activate/deactivate)', () => {
    it('allows an admin to deactivate a researcher', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      const user = await createUserInDb({ email: 'status@example.com' });

      const res = await agent
        .patch(`/api/users/${user.id}/status`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.data.user.isActive).toBe(false);
    });

    it('prevents deactivating the last active administrator', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asAdmin(agent);
      const admin = await prisma.user.findUnique({
        where: { emailLower: 'admin@example.com' },
      });

      const res = await agent
        .patch(`/api/users/${admin!.id}/status`)
        .set(authHeaders(token, cookies, xsrf))
        .send({ isActive: false });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('LAST_ADMIN');
    });

    it('rejects researcher changing status', async () => {
      const agent = appRequest();
      const { token, cookies, xsrf } = await asResearcher(agent);

      const res = await agent
        .patch('/api/users/00000000-0000-0000-0000-000000000000/status')
        .set(authHeaders(token, cookies, xsrf))
        .send({ isActive: false });

      expect(res.status).toBe(403);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
