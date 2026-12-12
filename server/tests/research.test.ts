import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { SuperTest, Test } from 'supertest';

const STRONG_PASSWORD = 'SecurePass1!';

function appRequest(): SuperTest<Test> {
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

async function createUserInDb(email: string, role: 'ADMIN' | 'RESEARCHER') {
  const { createUser } = await import('./setup.js');
  return createUser(email, role);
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

type Auth = { token: string; cookies: string[]; xsrf?: string };

async function createLead(agent: SuperTest<Test>, auth: Auth, name: string) {
  const res = await agent
    .post('/api/leads')
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({ businessName: name, website: `https://${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example.com` });
  return res.body.data.lead.id as string;
}

async function createSource(agent: SuperTest<Test>, auth: Auth, leadId: string, overrides: Record<string, unknown> = {}) {
  return agent
    .post(`/api/leads/${leadId}/sources`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({
      sourceName: 'Company about page',
      sourceType: 'COMPANY_WEBSITE',
      sourceUrl: 'https://acme.example.com/about',
      ...overrides,
    });
}

describe('Research intelligence — Phase 3', () => {
  beforeEach(async () => {
    await createUserInDb('admin@example.com', 'ADMIN');
    await createUserInDb('researcher@example.com', 'RESEARCHER');
  });

  describe('Source tracking', () => {
    it('creates a source that starts unverified and records the author', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Acme Research');

      const res = await createSource(agent, auth, leadId, {
        researchedAt: '2026-12-01T09:30:00.000Z',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.source.sourceName).toBe('Company about page');
      expect(res.body.data.source.verificationStatus).toBe('UNVERIFIED');
      expect(res.body.data.source.verifiedAt).toBeNull();
      expect(res.body.data.source.createdBy.email).toBe('admin@example.com');
      expect(new Date(res.body.data.source.researchedAt).toISOString()).toBe('2026-12-01T09:30:00.000Z');
    });

    it('allows a researcher to create a source', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'researcher@example.com');
      const leadId = await createLead(agent, auth, 'Researcher Source Co');

      const res = await createSource(agent, auth, leadId, { sourceType: 'LINKEDIN' });
      expect(res.status).toBe(201);
      expect(res.body.data.source.sourceType).toBe('LINKEDIN');
    });

    it('lists sources for a lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Listed Sources Co');

      await createSource(agent, auth, leadId, { sourceName: 'First source' });
      await createSource(agent, auth, leadId, {
        sourceName: 'Second source',
        sourceType: 'NEWS_ARTICLE',
      });

      const res = await agent
        .get(`/api/leads/${leadId}/sources`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.sources).toHaveLength(2);
      expect(res.body.data.sources.map((s: { sourceName: string }) => s.sourceName)).toContain('First source');
    });

    it('retrieves a single source', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Single Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .get(`/api/leads/${leadId}/sources/${sourceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.source.id).toBe(sourceId);
    });

    it('updates source details', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Updated Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({
          sourceName: 'Updated directory listing',
          sourceType: 'BUSINESS_DIRECTORY',
          sourceUrl: 'https://directory.example.com/acme',
          description: 'Confirmed address and phone number.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.source.sourceName).toBe('Updated directory listing');
      expect(res.body.data.source.sourceType).toBe('BUSINESS_DIRECTORY');
      expect(res.body.data.source.description).toBe('Confirmed address and phone number.');
    });

    it('archives a source without destroying the record', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Archived Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const archive = await agent
        .delete(`/api/leads/${leadId}/sources/${sourceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(archive.status).toBe(200);
      expect(archive.body.data.source.isArchived).toBe(true);

      const list = await agent
        .get(`/api/leads/${leadId}/sources`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(list.body.data.sources).toHaveLength(0);

      const stillThere = await agent
        .get(`/api/leads/${leadId}/sources/${sourceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(stillThere.status).toBe(200);
      expect(stillThere.body.data.source.isArchived).toBe(true);
    });

    it('rejects an invalid source URL', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Bad Url Co');

      const res = await createSource(agent, auth, leadId, { sourceUrl: 'javascript:alert(1)' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an invalid source type', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Bad Type Co');

      const res = await createSource(agent, auth, leadId, { sourceType: 'FORUM' });
      expect(res.status).toBe(400);
    });

    it('rejects a forged createdById field', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Forged Owner Co');

      const res = await createSource(agent, auth, leadId, {
        createdById: '11111111-1111-1111-1111-111111111111',
      });
      expect(res.status).toBe(400);
    });

    it('rejects cross-lead source access', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Lead Alpha Co');
      const leadB = await createLead(agent, auth, 'Lead Beta Co');
      const created = await createSource(agent, auth, leadA);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .get(`/api/leads/${leadB}/sources/${sourceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SOURCE_NOT_FOUND');
    });

    it('rejects unauthenticated access to sources', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/leads/00000000-0000-0000-0000-000000000000/sources');
      expect(res.status).toBe(401);
    });

    it('returns 404 when the lead does not exist', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');

      const res = await agent
        .get('/api/leads/00000000-0000-0000-0000-000000000000/sources')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('LEAD_NOT_FOUND');
    });
  });

  describe('Source verification workflow', () => {
    it('marks a source verified with timestamp and verifier', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Verify Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.source.verificationStatus).toBe('VERIFIED');
      expect(res.body.data.source.verifiedAt).toBeTruthy();
      expect(res.body.data.source.verifiedBy.email).toBe('admin@example.com');
    });

    it('marks a source as needing review', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Review Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'NEEDS_REVIEW' });

      expect(res.status).toBe(200);
      expect(res.body.data.source.verificationStatus).toBe('NEEDS_REVIEW');
    });

    it('clears verification metadata when a source returns to unverified', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Reset Source Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'UNVERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.source.verificationStatus).toBe('UNVERIFIED');
      expect(res.body.data.source.verifiedAt).toBeNull();
      expect(res.body.data.source.verifiedById).toBeNull();
    });

    it('rejects an invalid verification status', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Bad Status Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'TRUSTED' });

      expect(res.status).toBe(400);
    });
  });

  describe('Research notes', () => {
    it('creates a note with GENERAL and UNVERIFIED defaults', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Note Defaults Co');

      const res = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Homepage review', content: 'The homepage has no clear service list.' });

      expect(res.status).toBe(201);
      expect(res.body.data.note.noteType).toBe('GENERAL');
      expect(res.body.data.note.verificationStatus).toBe('UNVERIFIED');
      expect(res.body.data.note.createdBy.email).toBe('admin@example.com');
    });

    it('lists and retrieves notes', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Note List Co');

      const created = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({
          title: 'Discovery call notes',
          content: 'Owner mentioned a planned website rebuild.',
          noteType: 'BUSINESS_OVERVIEW',
        });
      const noteId = created.body.data.note.id;

      const list = await agent
        .get(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(list.status).toBe(200);
      expect(list.body.data.notes).toHaveLength(1);

      const get = await agent
        .get(`/api/leads/${leadId}/notes/${noteId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(get.status).toBe(200);
      expect(get.body.data.note.noteType).toBe('BUSINESS_OVERVIEW');
    });

    it('edits a note and records the updating user', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Note Edit Co');

      const created = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Initial note', content: 'First version.' });
      const noteId = created.body.data.note.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/notes/${noteId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ content: 'Second version.', noteType: 'TECHNOLOGY_OBSERVATION' });

      expect(res.status).toBe(200);
      expect(res.body.data.note.content).toBe('Second version.');
      expect(res.body.data.note.noteType).toBe('TECHNOLOGY_OBSERVATION');
      expect(res.body.data.note.updatedBy.email).toBe('admin@example.com');
    });

    it('updates note verification status', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Note Verify Co');
      const created = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Verify this note', content: 'Needs a second look.' });
      const noteId = created.body.data.note.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/notes/${noteId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.note.verificationStatus).toBe('VERIFIED');
    });

    it('archives a note and hides it from the default list', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Note Archive Co');
      const created = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Temporary note', content: 'Archive me.' });
      const noteId = created.body.data.note.id;

      const res = await agent
        .delete(`/api/leads/${leadId}/notes/${noteId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.note.isArchived).toBe(true);

      const list = await agent
        .get(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(list.body.data.notes).toHaveLength(0);
    });

    it('rejects empty note content', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Empty Note Co');

      const res = await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'No content', content: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects cross-lead note access', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Notes Alpha Co');
      const leadB = await createLead(agent, auth, 'Notes Beta Co');
      const created = await agent
        .post(`/api/leads/${leadA}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Alpha note', content: 'Private to Alpha.' });
      const noteId = created.body.data.note.id;

      const res = await agent
        .get(`/api/leads/${leadB}/notes/${noteId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOTE_NOT_FOUND');
    });

    it('prevents a researcher from editing an admin research note', async () => {
      const adminAgent = appRequest();
      const adminAuth = await signIn(adminAgent, 'admin@example.com');
      const leadId = await createLead(adminAgent, adminAuth, 'Note Ownership Co');
      const created = await adminAgent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(adminAuth.token, adminAuth.cookies, adminAuth.xsrf))
        .send({ title: 'Admin note', content: 'Only the admin may change this.' });
      const noteId = created.body.data.note.id;

      const researcherAgent = appRequest();
      const researcherAuth = await signIn(researcherAgent, 'researcher@example.com');

      const res = await researcherAgent
        .patch(`/api/leads/${leadId}/notes/${noteId}`)
        .set(authHeaders(researcherAuth.token, researcherAuth.cookies, researcherAuth.xsrf))
        .send({ content: 'Researcher change.' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects unauthenticated note access', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/leads/00000000-0000-0000-0000-000000000000/notes');
      expect(res.status).toBe(401);
    });
  });

  describe('Ownership rules', () => {
    it('prevents a researcher from editing an admin research record', async () => {
      const adminAgent = appRequest();
      const adminAuth = await signIn(adminAgent, 'admin@example.com');
      const leadId = await createLead(adminAgent, adminAuth, 'Ownership Co');
      const created = await createSource(adminAgent, adminAuth, leadId);
      const sourceId = created.body.data.source.id;

      const researcherAgent = appRequest();
      const researcherAuth = await signIn(researcherAgent, 'researcher@example.com');

      const res = await researcherAgent
        .patch(`/api/leads/${leadId}/sources/${sourceId}`)
        .set(authHeaders(researcherAuth.token, researcherAuth.cookies, researcherAuth.xsrf))
        .send({ sourceName: 'Researcher change' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows a researcher to verify a source they created', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'researcher@example.com');
      const leadId = await createLead(agent, auth, 'Researcher Verify Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.source.verificationStatus).toBe('VERIFIED');
    });
  });

  describe('Service categorization', () => {
    it('lists the four standard service categories', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');

      const res = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.categories).toHaveLength(4);
      expect(res.body.data.categories.map((c: { slug: string }) => c.slug)).toEqual([
        'website-development',
        'ui-ux-design',
        'software-development',
        'ai-solutions',
      ]);
    });

    it('assigns a service category as unverified with LOW confidence by default', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Service Assign Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const categoryId = categories.body.data.categories[0].id;

      const res = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categoryId, assessment: 'The current site is hard to use on mobile.' });

      expect(res.status).toBe(201);
      expect(res.body.data.service.verificationStatus).toBe('UNVERIFIED');
      expect(res.body.data.service.confidence).toBe('LOW');
      expect(res.body.data.service.serviceCategory.slug).toBe('website-development');
      expect(res.body.data.service.createdBy.email).toBe('admin@example.com');
    });

    it('allows multiple category assignments for one lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Multi Service Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      for (const category of categories.body.data.categories.slice(0, 3)) {
        const res = await agent
          .post(`/api/leads/${leadId}/services`)
          .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
          .send({ serviceCategoryId: category.id });
        expect(res.status).toBe(201);
      }

      const list = await agent
        .get(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(list.body.data.services).toHaveLength(3);
    });

    it('prevents a duplicate category assignment', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Duplicate Service Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const categoryId = categories.body.data.categories[0].id;

      await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categoryId });

      const res = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categoryId });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SERVICE_ALREADY_ASSIGNED');
    });

    it('updates the assessment and confidence', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Service Update Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const created = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categories.body.data.categories[3].id });
      const serviceId = created.body.data.service.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/services/${serviceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ assessment: 'They asked about automating lead intake.', confidence: 'HIGH' });

      expect(res.status).toBe(200);
      expect(res.body.data.service.assessment).toBe('They asked about automating lead intake.');
      expect(res.body.data.service.confidence).toBe('HIGH');
    });

    it('updates service verification status', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Service Verify Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const created = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categories.body.data.categories[1].id });
      const serviceId = created.body.data.service.id;

      const res = await agent
        .patch(`/api/leads/${leadId}/services/${serviceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.service.verificationStatus).toBe('VERIFIED');
    });

    it('removes a service assignment', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Service Remove Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const created = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categories.body.data.categories[0].id });
      const serviceId = created.body.data.service.id;

      const res = await agent
        .delete(`/api/leads/${leadId}/services/${serviceId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.removed).toBe(true);

      const list = await agent
        .get(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(list.body.data.services).toHaveLength(0);
    });

    it('rejects an unknown service category', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Unknown Service Co');

      const res = await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: '00000000-0000-0000-0000-000000000000' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICE_CATEGORY_NOT_FOUND');
    });

    it('rejects cross-lead service updates', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Service Alpha Co');
      const leadB = await createLead(agent, auth, 'Service Beta Co');

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const created = await agent
        .post(`/api/leads/${leadA}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categories.body.data.categories[0].id });

      const res = await agent
        .patch(`/api/leads/${leadB}/services/${created.body.data.service.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ confidence: 'HIGH' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICE_NOT_FOUND');
    });

    it('rejects unauthenticated service category access', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/service-categories');
      expect(res.status).toBe(401);
    });
  });

  describe('Research summary and activity', () => {
    it('returns an empty summary for a lead without research', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Empty Research Co');

      const res = await agent
        .get(`/api/leads/${leadId}/research-summary`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.summary).toMatchObject({
        totalSources: 0,
        verifiedSources: 0,
        unverifiedSources: 0,
        sourcesNeedingReview: 0,
        totalNotes: 0,
        notesRequiringVerification: 0,
        assignedServiceCategories: 0,
        verifiedServiceCategories: 0,
        lastResearchActivity: null,
      });
    });

    it('counts mixed verification states accurately', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Mixed Research Co');

      const verified = await createSource(agent, auth, leadId, { sourceName: 'Verified source' });
      await createSource(agent, auth, leadId, { sourceName: 'Plain source' });
      const review = await createSource(agent, auth, leadId, { sourceName: 'Review source' });

      await agent
        .patch(`/api/leads/${leadId}/sources/${verified.body.data.source.id}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });
      await agent
        .patch(`/api/leads/${leadId}/sources/${review.body.data.source.id}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'NEEDS_REVIEW' });

      await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Pending note', content: 'Not checked yet.' });

      const categories = await agent
        .get('/api/service-categories')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      await agent
        .post(`/api/leads/${leadId}/services`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ serviceCategoryId: categories.body.data.categories[0].id });

      const res = await agent
        .get(`/api/leads/${leadId}/research-summary`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.summary).toMatchObject({
        totalSources: 3,
        verifiedSources: 1,
        unverifiedSources: 1,
        sourcesNeedingReview: 1,
        totalNotes: 1,
        notesRequiringVerification: 1,
        assignedServiceCategories: 1,
        verifiedServiceCategories: 0,
      });
      expect(res.body.data.summary.lastResearchActivity).toBeTruthy();
    });

    it('keeps summary counts isolated per lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Summary Alpha Co');
      const leadB = await createLead(agent, auth, 'Summary Beta Co');

      await createSource(agent, auth, leadA);
      await createSource(agent, auth, leadA);
      await agent
        .post(`/api/leads/${leadA}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Alpha only note', content: 'Belongs to Alpha.' });

      const res = await agent
        .get(`/api/leads/${leadB}/research-summary`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.summary.totalSources).toBe(0);
      expect(res.body.data.summary.totalNotes).toBe(0);
    });

    it('builds activity from stored records only', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Activity Co');
      const created = await createSource(agent, auth, leadId, { sourceName: 'Activity source' });
      await agent
        .patch(`/api/leads/${leadId}/sources/${created.body.data.source.id}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });
      await agent
        .post(`/api/leads/${leadId}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Activity note', content: 'Something observed.' });

      const res = await agent
        .get(`/api/leads/${leadId}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      const actions = res.body.data.activity.map((item: { action: string }) => item.action);
      expect(actions).toContain('SOURCE_CREATED');
      expect(actions).toContain('SOURCE_VERIFIED');
      expect(actions).toContain('NOTE_CREATED');
    });

    it('keeps the verification event after a source returns to unverified', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadId = await createLead(agent, auth, 'Activity History Co');
      const created = await createSource(agent, auth, leadId);
      const sourceId = created.body.data.source.id;

      await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });
      await agent
        .patch(`/api/leads/${leadId}/sources/${sourceId}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'UNVERIFIED' });

      const res = await agent
        .get(`/api/leads/${leadId}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const labels = res.body.data.activity.map((item: { label: string }) => item.label);
      expect(labels).toContain('Source verified: Company about page');
      expect(labels).toContain('Source reset to unverified: Company about page');
    });

    it('rejects unauthenticated summary access', async () => {
      const agent = appRequest();
      const res = await agent.get('/api/leads/00000000-0000-0000-0000-000000000000/research-summary');
      expect(res.status).toBe(401);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
