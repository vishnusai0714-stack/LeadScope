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

function xsrfHeader(res: { headers: Record<string, string | string[] | undefined> }) {
  const xsrf = csrfTokenFrom(res);
  return xsrf ? { 'X-XSRF-TOKEN': xsrf } : {};
}

function cookieHeader(res: { headers: Record<string, string | string[] | undefined> }) {
  const cs = cookiesOf(res);
  return cs.length ? { Cookie: cs.join('; ') } : {};
}

describe('Authentication', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new researcher account and hashes the password', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/register').send({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: STRONG_PASSWORD,
        confirmPassword: STRONG_PASSWORD,
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user).toMatchObject({
        email: 'ada@example.com',
        role: 'RESEARCHER',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.message).toBe('Account created successfully');

      const user = await prisma.user.findUnique({
        where: { emailLower: 'ada@example.com' },
      });
      expect(user).not.toBeNull();
      expect(user?.passwordHash).not.toBe(STRONG_PASSWORD);
      expect(user?.passwordHash).not.toBeUndefined();
      expect(user?.role).toBe('RESEARCHER');
    });

    it('rejects duplicate email registration', async () => {
      await createUserInDb({ email: 'dup@example.com' });

      const agent = appRequest();
      const res = await agent.post('/api/auth/register').send({
        fullName: 'Duplicate',
        email: 'DUP@Example.COM',
        password: STRONG_PASSWORD,
        confirmPassword: STRONG_PASSWORD,
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_IN_USE');
    });

    it('rejects weak passwords', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/register').send({
        fullName: 'Weak',
        email: 'weak@example.com',
        password: 'weak',
        confirmPassword: 'weak',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects mismatched passwords', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/register').send({
        fullName: 'Mismatch',
        email: 'mismatch@example.com',
        password: STRONG_PASSWORD,
        confirmPassword: 'DifferentPass1!',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.details?.confirmPassword).toContain(
        'Passwords do not match',
      );
    });

    it('never assigns ADMIN via public registration', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/register').send({
        fullName: 'Attempt',
        email: 'attempt@example.com',
        password: STRONG_PASSWORD,
        confirmPassword: STRONG_PASSWORD,
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('RESEARCHER');

      const user = await prisma.user.findUnique({
        where: { emailLower: 'attempt@example.com' },
      });
      expect(user?.role).toBe('RESEARCHER');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await createUserInDb({ email: 'active@example.com' });
      await createUserInDb({
        email: 'inactive@example.com',
        isActive: false,
      });
    });

    it('issues an access token and sets an HttpOnly refresh cookie', async () => {
      const agent = appRequest();
      const res = await signIn(agent, 'active@example.com', STRONG_PASSWORD);

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe('active@example.com');
      expect(res.body.data.user.role).toBe('RESEARCHER');

      const cookies = cookiesOf(res);
      const refreshCookie = cookies.find((c) => c.startsWith('refresh_token='));
      expect(refreshCookie).toBeDefined();
      expect(refreshCookie).toContain('HttpOnly');
      expect(refreshCookie).toContain('SameSite=Lax');
      expect(refreshCookie).toContain('Path=/api/auth');
    });

    it('rejects invalid credentials without revealing which field is wrong', async () => {
      const agent = appRequest();

      const wrongPassword = await signIn(
        agent,
        'active@example.com',
        'WrongPass1!',
      );
      expect(wrongPassword.status).toBe(401);
      expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

      const wrongEmail = await signIn(agent, 'nope@example.com', STRONG_PASSWORD);
      expect(wrongEmail.status).toBe(401);
      expect(wrongEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects inactive users', async () => {
      const agent = appRequest();
      const res = await signIn(agent, 'inactive@example.com', STRONG_PASSWORD);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('USER_INACTIVE');
    });

    it('rejects malformed payloads', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/login').send({
        email: 'not-an-email',
        password: '',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('rotates the refresh token and issues a new access token', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'refresh@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(agent, 'refresh@example.com', STRONG_PASSWORD);

      const xsrf = csrfTokenFrom(loginRes);

      const refreshRes = await agent
        .post('/api/auth/refresh')
        .set(xsrfHeader(loginRes))
        .set(cookieHeader(loginRes))
        .send({});

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeDefined();

      const newCookies = cookiesOf(refreshRes);
      const newRefresh = newCookies.find((c) => c.startsWith('refresh_token='));
      expect(newRefresh).toBeDefined();
      // Rotation means the cookie value changes.
      expect(newRefresh).not.toBe(
        cookiesOf(loginRes).find((c) => c.startsWith('refresh_token=')),
      );
    });

    it('rejects a missing refresh token', async () => {
      const agent = appRequest();
      const res = await agent.post('/api/auth/refresh').send({});
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('rejects an unknown refresh token', async () => {
      const agent = appRequest();
      const res = await agent
        .post('/api/auth/refresh')
        .send({ refreshToken: 'unknown.token.value' });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('revokes the whole family on refresh-token reuse', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'reuse@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(agent, 'reuse@example.com', STRONG_PASSWORD);

      // First refresh rotates: revoke old, issue new.
      const firstRefresh = await agent
        .post('/api/auth/refresh')
        .set(xsrfHeader(loginRes))
        .set(cookieHeader(loginRes))
        .send({});
      expect(firstRefresh.status).toBe(200);

      // Reuse the already-revoked original refresh token from the login cookie.
      const originalToken = cookiesOf(loginRes)
        .find((c) => c.startsWith('refresh_token='))
        ?.match(/refresh_token=([^;]+)/)?.[1];

      const secondRefresh = await agent
        .post('/api/auth/refresh')
        .set(xsrfHeader(loginRes))
        .set(cookieHeader(loginRes))
        .send({ refreshToken: originalToken });
      expect(secondRefresh.status).toBe(401);
      expect(secondRefresh.body.error.code).toBe('TOKEN_REVOKED');

      // All tokens for the user are now revoked.
      const user = await prisma.user.findUnique({
        where: { emailLower: 'reuse@example.com' },
      });
      const stored = await prisma.refreshToken.findMany({
        where: { userId: user!.id },
      });
      expect(stored.every((t) => t.revokedAt !== null)).toBe(true);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes the refresh token and clears the cookie', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'logout@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(agent, 'logout@example.com', STRONG_PASSWORD);

      const res = await agent
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
        .set(cookieHeader(loginRes))
        .set(xsrfHeader(loginRes))
        .send();

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Signed out successfully');

      const logoutCookies = cookiesOf(res);
      const cleared = logoutCookies.find((c) => c.startsWith('refresh_token='));
      expect(cleared).toContain('Expires=Thu, 01 Jan 1970');

      // Stored token is revoked.
      const user = await prisma.user.findUnique({
        where: { emailLower: 'logout@example.com' },
      });
      const tokens = await prisma.refreshToken.findMany({
        where: { userId: user!.id },
      });
      expect(tokens.every((t) => t.revokedAt !== null)).toBe(true);
    });

    it('is a no-op when no refresh token is present', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'noop@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(agent, 'noop@example.com', STRONG_PASSWORD);
      expect(loginRes.status).toBe(200);

      const res = await agent
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
        .send();
      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the current user for a valid access token', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'me@example.com',
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(agent, 'me@example.com', STRONG_PASSWORD);

      const res = await agent
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('me@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects a missing token', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects an invalid token', async () => {
      const agent = appRequest();
      const res = await agent
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not-a-real-token');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('rejects an inactive user whose session is deactivated after login', async () => {
      const agent = appRequest();
      await createUserInDb({
        email: 'inactive-me@example.com',
        isActive: true,
        passwordHash: await hashPassword(STRONG_PASSWORD),
      });
      const loginRes = await signIn(
        agent,
        'inactive-me@example.com',
        STRONG_PASSWORD,
      );
      expect(loginRes.status).toBe(200);

      await prisma.user.update({
        where: { emailLower: 'inactive-me@example.com' },
        data: { isActive: false },
      });

      const res = await agent
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('USER_INACTIVE');
    });
  });

  describe('rate limiting', () => {
    it('throttles repeated login attempts', async () => {
      const agent = appRequest();
      const statuses: number[] = [];
      for (let i = 0; i < 25; i++) {
        const res = await signIn(agent, 'none@example.com', STRONG_PASSWORD);
        statuses.push(res.status);
        if (res.status === 429) break;
      }
      expect(statuses).toContain(429);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
