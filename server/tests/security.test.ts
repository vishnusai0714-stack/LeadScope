import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/security.js';
import type { SuperTest, Test } from 'supertest';

const STRONG_PASSWORD = 'SecurePass1!';
const NEW_PASSWORD = 'NewSecurePass2!';

function appRequest(): SuperTest<Test> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const request = require('supertest');
  return request(createApp()) as unknown as SuperTest<Test>;
}

function cookiesOf(res: { headers: Record<string, string | string[] | undefined> }): string[] {
  const value = res.headers['set-cookie'];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function csrfTokenFrom(res: { headers: Record<string, string | string[] | undefined> }): string | undefined {
  for (const cookie of cookiesOf(res)) {
    const match = cookie.match(/^XSRF-TOKEN=([^;]+)/);
    if (match) return match[1];
  }
  return undefined;
}

function cookieHeader(res: { headers: Record<string, string | string[] | undefined> }): string {
  return cookiesOf(res).join('; ');
}

async function createUser(email: string, role: 'ADMIN' | 'RESEARCHER' = 'ADMIN') {
  return prisma.user.create({
    data: {
      fullName: email,
      email,
      emailLower: email.toLowerCase(),
      passwordHash: await hashPassword(STRONG_PASSWORD),
      role,
    },
  });
}

async function signIn(agent: SuperTest<Test>, email: string) {
  const res = await agent.post('/api/auth/login').send({ email, password: STRONG_PASSWORD });
  return {
    token: res.body.data.accessToken as string,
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

describe('Phase 6 security controls', () => {
  beforeEach(async () => {
    await createUser('security-admin@example.com');
  });

  it('sets security headers and does not expose Express', async () => {
    const res = await appRequest().get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows only the configured CORS origin', async () => {
    const allowed = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
    const agent = appRequest();

    const good = await agent.get('/api/health').set('Origin', allowed);
    expect(good.headers['access-control-allow-origin']).toBe(allowed);

    const bad = await agent.get('/api/health').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns 403, not 500, for a CSRF token with a different length', async () => {
    const agent = appRequest();
    const auth = await signIn(agent, 'security-admin@example.com');

    const res = await agent
      .post('/api/users')
      .set('Cookie', cookieHeader({ headers: { 'set-cookie': auth.cookies } }))
      .set('X-XSRF-TOKEN', 'short')
      .send({ fullName: 'Blocked User', email: 'blocked@example.com', password: STRONG_PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('revokes the refresh token on logout without an access token', async () => {
    const agent = appRequest();
    const auth = await signIn(agent, 'security-admin@example.com');

    const res = await agent
      .post('/api/auth/logout')
      .set('Cookie', cookieHeader({ headers: { 'set-cookie': auth.cookies } }))
      .set('X-XSRF-TOKEN', auth.xsrf ?? '')
      .send();

    expect(res.status).toBe(200);
    const user = await prisma.user.findUnique({ where: { emailLower: 'security-admin@example.com' } });
    const tokens = await prisma.refreshToken.findMany({ where: { userId: user!.id } });
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every((token) => token.revokedAt !== null)).toBe(true);
  });

  it('rejects unsafe website URLs and preserves omitted fields on partial update', async () => {
    const agent = appRequest();
    const auth = await signIn(agent, 'security-admin@example.com');
    const headers = authHeaders(auth.token, auth.cookies, auth.xsrf);

    const unsafe = await agent
      .post('/api/leads')
      .set(headers)
      .send({ businessName: 'Unsafe URL Ltd', website: 'javascript:alert(1)' });
    expect(unsafe.status).toBe(400);

    const created = await agent
      .post('/api/leads')
      .set(headers)
      .send({
        businessName: 'Preserve Fields Ltd',
        website: 'https://preserve.example.com',
        industry: 'Technology',
        location: 'London',
        description: 'Keep this description',
      });
    expect(created.status).toBe(201);
    const leadId = created.body.data.lead.id;

    const partial = await agent
      .patch(`/api/leads/${leadId}`)
      .set(headers)
      .send({ status: 'CONTACTED' });
    expect(partial.status).toBe(200);
    expect(partial.body.data.lead).toMatchObject({
      industry: 'Technology',
      location: 'London',
      description: 'Keep this description',
      website: 'https://preserve.example.com',
      status: 'CONTACTED',
    });

    const cleared = await agent
      .patch(`/api/leads/${leadId}`)
      .set(headers)
      .send({ website: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.lead.website).toBeNull();
  });

  it('blocks completing an archived follow-up', async () => {
    const agent = appRequest();
    const auth = await signIn(agent, 'security-admin@example.com');
    const headers = authHeaders(auth.token, auth.cookies, auth.xsrf);

    const lead = await agent
      .post('/api/leads')
      .set(headers)
      .send({ businessName: 'Archived Follow-up Ltd' });
    const leadId = lead.body.data.lead.id;

    const followUp = await agent
      .post(`/api/leads/${leadId}/follow-ups`)
      .set(headers)
      .send({ title: 'Archived task', dueAt: new Date(Date.now() + 86_400_000).toISOString() });
    const followUpId = followUp.body.data.followUp.id;

    await agent.delete(`/api/follow-ups/${followUpId}`).set(headers);
    const res = await agent.patch(`/api/follow-ups/${followUpId}/complete`).set(headers);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('FOLLOW_UP_ARCHIVED');
  });

  it('revokes refresh tokens after a password change', async () => {
    const agent = appRequest();
    const auth = await signIn(agent, 'security-admin@example.com');

    const res = await agent
      .patch('/api/profile')
      .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
      .send({ password: NEW_PASSWORD });
    expect(res.status).toBe(200);

    const user = await prisma.user.findUnique({ where: { emailLower: 'security-admin@example.com' } });
    const tokens = await prisma.refreshToken.findMany({ where: { userId: user!.id } });
    expect(tokens.every((token) => token.revokedAt !== null)).toBe(true);
  });

  it('reports database readiness', async () => {
    const res = await appRequest().get('/api/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
