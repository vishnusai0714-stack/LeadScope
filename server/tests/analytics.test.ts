import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { SuperTest, Test } from 'supertest';

const STRONG_PASSWORD = 'SecurePass1!';
const DAY_MS = 24 * 60 * 60 * 1000;

function appRequest(): SuperTest<Test> {
  const request = require('supertest');
  return request(createApp()) as unknown as SuperTest<Test>;
}

function cookiesOf(res: { headers: Record<string, string | string[] | undefined> }): string[] {
  const value = res.headers['set-cookie'];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function csrfTokenFrom(
  res: { headers: Record<string, string | string[] | undefined> },
): string | undefined {
  for (const cookie of cookiesOf(res)) {
    const match = cookie.match(/^XSRF-TOKEN=([^;]+)/);
    if (match) return match[1];
  }
  return undefined;
}

async function signIn(agent: SuperTest<Test>, email = 'admin@example.com') {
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

async function createLead(
  agent: SuperTest<Test>,
  auth: Auth,
  name: string,
  overrides: Record<string, unknown> = {},
) {
  const res = await agent
    .post('/api/leads')
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({
      businessName: name,
      website: `https://${name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'lead'}.example.com`,
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data.lead as { id: string; businessName: string; status: string };
}

async function createFollowUp(
  agent: SuperTest<Test>,
  auth: Auth,
  leadId: string,
  overrides: Record<string, unknown> = {},
) {
  const res = await agent
    .post(`/api/leads/${leadId}/follow-ups`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({
      title: 'Call the owner',
      dueAt: new Date(Date.now() + DAY_MS).toISOString(),
      priority: 'MEDIUM',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data.followUp as { id: string };
}

async function createSource(
  agent: SuperTest<Test>,
  auth: Auth,
  leadId: string,
  overrides: Record<string, unknown> = {},
) {
  const res = await agent
    .post(`/api/leads/${leadId}/sources`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({
      sourceName: 'Company website',
      sourceType: 'COMPANY_WEBSITE',
      sourceUrl: 'https://example.com',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data.source as { id: string };
}

async function getAnalytics(agent: SuperTest<Test>, auth: Auth, path: string) {
  return agent
    .get(`/api/analytics/${path}`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
}

async function getCategories(agent: SuperTest<Test>, auth: Auth) {
  const res = await agent
    .get('/api/service-categories')
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
  return res.body.data.categories as Array<{ id: string; slug: string; name: string }>;
}

async function createService(
  agent: SuperTest<Test>,
  auth: Auth,
  leadId: string,
  categoryId: string,
  overrides: Record<string, unknown> = {},
) {
  const res = await agent
    .post(`/api/leads/${leadId}/services`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({ serviceCategoryId: categoryId, ...overrides });
  expect(res.status).toBe(201);
  return res.body.data.service as { id: string };
}

describe('Analytics and reporting — Phase 5', () => {
  beforeEach(async () => {
    const { createUser } = await import('./setup.js');
    await createUser('admin@example.com', 'ADMIN');
    await createUser('researcher@example.com', 'RESEARCHER');
  });

  describe('Authentication and filter validation', () => {
    it('rejects unauthenticated analytics and report requests', async () => {
      const agent = appRequest();
      expect((await agent.get('/api/analytics/overview')).status).toBe(401);
      expect((await agent.get('/api/analytics/leads')).status).toBe(401);
      expect((await agent.get('/api/analytics/pipeline')).status).toBe(401);
      expect((await agent.get('/api/analytics/follow-ups')).status).toBe(401);
      expect((await agent.get('/api/analytics/research')).status).toBe(401);
      expect((await agent.get('/api/analytics/filters')).status).toBe(401);
      expect((await agent.get('/api/reports/leads.csv')).status).toBe(401);
      expect(
        (await agent.post('/api/reports/pdf').send({ reportType: 'LEAD_SUMMARY' })).status,
      ).toBe(401);
    });

    it('allows researchers to read analytics and download a CSV', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'researcher@example.com');
      expect((await getAnalytics(agent, auth, 'overview?range=all')).status).toBe(200);
      const csv = await agent
        .get('/api/reports/leads.csv?range=all')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(csv.status).toBe(200);
      expect(csv.headers['content-type']).toContain('text/csv');
    });

    it('rejects invalid ranges and unknown filters', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      let res = await getAnalytics(agent, auth, 'overview?range=custom');
      expect(res.status).toBe(400);

      res = await getAnalytics(
        agent,
        auth,
        'overview?range=custom&from=2026-12-10&to=2026-12-01',
      );
      expect(res.status).toBe(400);

      res = await getAnalytics(agent, auth, 'overview?from=2026-12-01');
      expect(res.status).toBe(400);

      res = await getAnalytics(agent, auth, 'overview?status=QUALIFIED');
      expect(res.status).toBe(400);

      res = await getAnalytics(agent, auth, 'overview?unknown=value');
      expect(res.status).toBe(400);
    });
  });

  describe('KPI overview', () => {
    it('counts leads, conversion, priority, follow-ups and research from stored rows', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const alpha = await createLead(agent, auth, 'Alpha Overview', {
        industry: 'Technology',
        location: 'Berlin',
        priority: 'HIGH',
      });
      const beta = await createLead(agent, auth, 'Beta Overview', {
        industry: 'Legal',
        location: 'London',
        status: 'NEW',
      });
      await createLead(agent, auth, 'Gamma Overview', {
        industry: 'Technology',
        location: 'Berlin',
        priority: 'URGENT',
      });
      const archived = await createLead(agent, auth, 'Delta Overview', {
        industry: 'Finance',
        location: 'Paris',
        priority: 'LOW',
      });
      await agent
        .patch(`/api/leads/${archived.id}/archive`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      await agent
        .patch(`/api/leads/${beta.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'CONVERTED' });

      await createFollowUp(agent, auth, alpha.id, {
        title: 'Overdue',
        dueAt: new Date(Date.now() - DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, alpha.id, {
        title: 'Upcoming',
        dueAt: new Date(Date.now() + 3 * DAY_MS).toISOString(),
      });
      const completed = await createFollowUp(agent, auth, alpha.id, { title: 'Completed' });
      await agent
        .patch(`/api/follow-ups/${completed.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const cancelled = await createFollowUp(agent, auth, alpha.id, { title: 'Cancelled' });
      await agent
        .patch(`/api/follow-ups/${cancelled.id}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const source = await createSource(agent, auth, alpha.id);
      await createSource(agent, auth, alpha.id, { sourceName: 'Second source' });
      await agent
        .patch(`/api/leads/${alpha.id}/sources/${source.id}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });
      await agent
        .post(`/api/leads/${alpha.id}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Overview note', content: 'A real note.' });

      const res = await getAnalytics(agent, auth, 'overview?range=all');
      expect(res.status).toBe(200);
      const overview = res.body.data;
      expect(overview).toMatchObject({
        totalLeads: 4,
        activeLeads: 3,
        archivedLeads: 1,
        convertedLeads: 1,
        conversionRate: 25,
        highPriorityLeads: 2,
        totalFollowUps: 4,
        pendingFollowUps: 2,
        overdueFollowUps: 1,
        upcomingFollowUps: 1,
        completedFollowUps: 1,
        cancelledFollowUps: 1,
        totalSources: 2,
        verifiedSources: 1,
        totalNotes: 1,
      });
      expect(overview.range.label).toBe('All time');
    });

    it('returns zeroed KPIs for an empty dataset', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const res = await getAnalytics(agent, auth, 'overview?range=all');
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        totalLeads: 0,
        activeLeads: 0,
        archivedLeads: 0,
        convertedLeads: 0,
        conversionRate: 0,
        highPriorityLeads: 0,
        pendingFollowUps: 0,
        overdueFollowUps: 0,
        completedFollowUps: 0,
        totalSources: 0,
        verifiedSources: 0,
        totalNotes: 0,
      });
    });

    it('applies status, priority, industry, location and owner filters', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const researcher = await prisma.user.findUniqueOrThrow({
        where: { email: 'researcher@example.com' },
      });
      await createLead(agent, auth, 'Filter High Tech', {
        industry: 'Technology',
        location: 'Berlin',
        priority: 'HIGH',
      });
      await createLead(agent, auth, 'Filter Low Legal', {
        industry: 'Legal',
        location: 'London',
        priority: 'LOW',
        status: 'CONTACTED',
      });
      const researcherAgent = appRequest();
      const researcherAuth = await signIn(researcherAgent, 'researcher@example.com');
      await createLead(researcherAgent, researcherAuth, 'Filter Researcher Tech', {
        industry: 'Technology',
        location: 'Berlin',
        priority: 'HIGH',
      });

      let res = await getAnalytics(
        agent,
        auth,
        'overview?range=all&status=CONTACTED',
      );
      expect(res.body.data.totalLeads).toBe(1);

      res = await getAnalytics(agent, auth, 'overview?range=all&priority=HIGH');
      expect(res.body.data.totalLeads).toBe(2);

      res = await getAnalytics(agent, auth, 'overview?range=all&industry=Technology');
      expect(res.body.data.totalLeads).toBe(2);

      res = await getAnalytics(agent, auth, 'overview?range=all&location=London');
      expect(res.body.data.totalLeads).toBe(1);

      res = await getAnalytics(
        agent,
        auth,
        `overview?range=all&researcherId=${researcher.id}`,
      );
      expect(res.body.data.totalLeads).toBe(1);
    });

    it('filters leads by service category without duplicate KPI counts', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const categories = await getCategories(agent, auth);
      const lead = await createLead(agent, auth, 'Service KPI Lead');
      await createService(agent, auth, lead.id, categories[0]!.id);
      await createService(agent, auth, lead.id, categories[1]!.id);
      await createLead(agent, auth, 'No Service KPI Lead');

      const res = await getAnalytics(
        agent,
        auth,
        `overview?range=all&serviceCategoryId=${categories[0]!.id}`,
      );
      expect(res.body.data.totalLeads).toBe(1);
    });
  });

  describe('Lead analytics', () => {
    it('reports status, priority, industry, location and service distributions', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const categories = await getCategories(agent, auth);
      const a = await createLead(agent, auth, 'Dist Alpha', {
        industry: 'Technology',
        location: 'Berlin',
        priority: 'HIGH',
      });
      await createLead(agent, auth, 'Dist Beta', {
        industry: 'Legal',
        location: 'London',
        priority: 'LOW',
      });
      await createLead(agent, auth, 'Dist Gamma', {
        industry: 'Technology',
        location: 'Berlin',
        status: 'CONTACTED',
      });
      await createService(agent, auth, a.id, categories[0]!.id);

      const res = await getAnalytics(agent, auth, 'leads?range=all');
      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.totalLeads).toBe(3);
      const statusTotal = data.byStatus.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      );
      expect(statusTotal).toBe(3);
      expect(data.byStatus.find((row: { status: string }) => row.status === 'CONTACTED').count).toBe(1);
      expect(data.byPriority.find((row: { priority: string }) => row.priority === 'HIGH').count).toBe(1);
      expect(data.byIndustry).toContainEqual({ name: 'Technology', count: 2 });
      expect(data.byLocation).toContainEqual({ name: 'Berlin', count: 2 });
      expect(data.byServiceCategory).toHaveLength(1);
      expect(data.byServiceCategory[0].name).toBe(categories[0]!.name);
      expect(data.byServiceCategory[0].count).toBe(1);
    });

    it('includes archived leads in lead analytics', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const archived = await createLead(agent, auth, 'Archived Analytics Lead');
      await agent
        .patch(`/api/leads/${archived.id}/archive`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await getAnalytics(agent, auth, 'leads?range=all');
      expect(res.body.data.totalLeads).toBe(1);
      expect(res.body.data.recentLeads[0].isArchived).toBe(true);
    });

    it('counts conversions from real history and does not invent pre-history conversions', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const converted = await createLead(agent, auth, 'Converted With History');
      await createLead(agent, auth, 'Converted Without History', { status: 'CONVERTED' });
      await agent
        .patch(`/api/leads/${converted.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'CONVERTED' });

      const res = await getAnalytics(agent, auth, 'leads?range=all');
      const convertedTotal = res.body.data.trend.reduce(
        (sum: number, row: { converted: number }) => sum + row.converted,
        0,
      );
      expect(convertedTotal).toBe(1);
    });

    it('supports 7, 30 and 90 day ranges plus a custom range', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const recent = await createLead(agent, auth, 'Recent Date Lead');
      const old = await createLead(agent, auth, 'Forty Day Date Lead');
      const older = await createLead(agent, auth, 'Hundred Day Date Lead');
      await prisma.lead.update({
        where: { id: old.id },
        data: { createdAt: new Date(Date.now() - 40 * DAY_MS) },
      });
      await prisma.lead.update({
        where: { id: older.id },
        data: { createdAt: new Date(Date.now() - 100 * DAY_MS) },
      });

      let res = await getAnalytics(agent, auth, 'leads?range=7d');
      expect(res.body.data.totalLeads).toBe(1);
      res = await getAnalytics(agent, auth, 'leads?range=30d');
      expect(res.body.data.totalLeads).toBe(1);
      res = await getAnalytics(agent, auth, 'leads?range=90d');
      expect(res.body.data.totalLeads).toBe(2);
      res = await getAnalytics(agent, auth, 'leads?range=all');
      expect(res.body.data.totalLeads).toBe(3);

      const from = new Date(Date.now() - 50 * DAY_MS).toISOString().slice(0, 10);
      const to = new Date(Date.now() - 35 * DAY_MS).toISOString().slice(0, 10);
      res = await getAnalytics(
        agent,
        auth,
        `leads?range=custom&from=${from}&to=${to}`,
      );
      expect(res.status).toBe(200);
      expect(res.body.data.totalLeads).toBe(1);
      expect(res.body.data.recentLeads[0].businessName).toBe('Forty Day Date Lead');
      expect(recent.id).toBeTruthy();
    });
  });

  describe('Pipeline analytics', () => {
    it('groups active leads by stage and excludes archived leads', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      await createLead(agent, auth, 'Pipeline New Analytics');
      const active = await createLead(agent, auth, 'Pipeline Active Analytics');
      const archived = await createLead(agent, auth, 'Pipeline Archived Analytics');
      await agent
        .patch(`/api/leads/${active.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'RESEARCHING' });
      await agent
        .patch(`/api/leads/${archived.id}/archive`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await getAnalytics(agent, auth, 'pipeline?range=all');
      expect(res.body.data.activeLeads).toBe(2);
      expect(res.body.data.archivedExcluded).toBe(1);
      expect(
        res.body.data.byStage.find((row: { status: string }) => row.status === 'RESEARCHING')
          .count,
      ).toBe(1);
      expect(
        res.body.data.byStage.find((row: { status: string }) => row.status === 'NEW').count,
      ).toBe(1);
    });

    it('calculates stage conversion and stage duration from status history', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const lead = await createLead(agent, auth, 'Stage History Analytics');
      for (const status of ['RESEARCHING', 'REVIEWED', 'CONTACTED']) {
        await agent
          .patch(`/api/leads/${lead.id}/status`)
          .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
          .send({ status });
      }

      const res = await getAnalytics(agent, auth, 'pipeline?range=all');
      const data = res.body.data;
      expect(data.historicalLeads).toBe(1);
      expect(data.stageConversions[0]).toMatchObject({
        from: 'NEW',
        to: 'RESEARCHING',
        numerator: 1,
        denominator: 1,
        rate: 100,
      });
      expect(data.stageConversions[1]).toMatchObject({
        from: 'RESEARCHING',
        to: 'REVIEWED',
        numerator: 1,
        denominator: 1,
      });
      expect(data.stageConversions[2]).toMatchObject({
        from: 'REVIEWED',
        to: 'CONTACTED',
        numerator: 1,
        denominator: 1,
      });
      const contactedDuration = data.stageDurations.find(
        (row: { status: string }) => row.status === 'CONTACTED',
      );
      expect(contactedDuration.samples).toBe(1);
      expect(contactedDuration.averageDays).toBeGreaterThanOrEqual(0);
    });

    it('returns zero conversions when no lead has status history', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      await createLead(agent, auth, 'No History Pipeline');
      const res = await getAnalytics(agent, auth, 'pipeline?range=all');
      expect(res.body.data.historicalLeads).toBe(0);
      expect(res.body.data.stageConversions.every((row: { rate: number }) => row.rate === 0)).toBe(
        true,
      );
    });
  });

  describe('Follow-up analytics', () => {
    it('classifies statuses and calculates the completion rate', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const lead = await createLead(agent, auth, 'Follow-up Analytics Lead');
      await createFollowUp(agent, auth, lead.id, {
        title: 'Overdue analytics',
        dueAt: new Date(Date.now() - DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Upcoming analytics',
        dueAt: new Date(Date.now() + 4 * DAY_MS).toISOString(),
        priority: 'HIGH',
      });
      const completed = await createFollowUp(agent, auth, lead.id, { title: 'Completed analytics' });
      await agent
        .patch(`/api/follow-ups/${completed.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const cancelled = await createFollowUp(agent, auth, lead.id, { title: 'Cancelled analytics' });
      await agent
        .patch(`/api/follow-ups/${cancelled.id}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await getAnalytics(agent, auth, 'follow-ups?range=all');
      expect(res.body.data).toMatchObject({
        total: 4,
        pending: 2,
        completed: 1,
        cancelled: 1,
        overdue: 1,
        upcoming: 1,
        completionRate: 25,
      });
      expect(res.body.data.byPriority.find((row: { priority: string }) => row.priority === 'HIGH'))
        .toMatchObject({ count: 1 });
      expect(res.body.data.byAssignee).toHaveLength(1);
      expect(res.body.data.byAssignee[0].name).toBe('Unassigned');
    });

    it('filters follow-up status and lead attributes', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const tech = await createLead(agent, auth, 'Tech Follow-up Filter', {
        industry: 'Technology',
      });
      const legal = await createLead(agent, auth, 'Legal Follow-up Filter', {
        industry: 'Legal',
      });
      await createFollowUp(agent, auth, tech.id, { title: 'Tech pending' });
      await createFollowUp(agent, auth, legal.id, { title: 'Legal pending' });
      const completed = await createFollowUp(agent, auth, tech.id, { title: 'Tech completed' });
      await agent
        .patch(`/api/follow-ups/${completed.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      let res = await getAnalytics(agent, auth, 'follow-ups?range=all&followUpStatus=PENDING');
      expect(res.body.data.total).toBe(2);

      res = await getAnalytics(agent, auth, 'follow-ups?range=all&industry=Technology');
      expect(res.body.data.total).toBe(2);
      expect(res.body.data.completed).toBe(1);

      res = await getAnalytics(agent, auth, 'follow-ups?range=all&followUpStatus=COMPLETED');
      expect(res.body.data.total).toBe(1);
      expect(res.body.data.pending).toBe(0);
    });
  });

  describe('Research analytics', () => {
    it('reports source types, verification, notes and service confidence', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const categories = await getCategories(agent, auth);
      const lead = await createLead(agent, auth, 'Research Analytics Lead', {
        industry: 'Technology',
      });
      const source = await createSource(agent, auth, lead.id, { sourceType: 'LINKEDIN' });
      await createSource(agent, auth, lead.id, {
        sourceName: 'News source',
        sourceType: 'NEWS_ARTICLE',
      });
      await agent
        .patch(`/api/leads/${lead.id}/sources/${source.id}/verification`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ verificationStatus: 'VERIFIED' });
      await agent
        .post(`/api/leads/${lead.id}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({
          title: 'Research analytics note',
          content: 'A stored observation.',
          noteType: 'TECHNOLOGY_OBSERVATION',
        });
      const service = await createService(agent, auth, lead.id, categories[0]!.id);
      await agent
        .patch(`/api/leads/${lead.id}/services/${service.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ confidence: 'HIGH', verificationStatus: 'VERIFIED' });

      const res = await getAnalytics(agent, auth, 'research?range=all');
      expect(res.body.data).toMatchObject({
        totalSources: 2,
        verifiedSources: 1,
        totalNotes: 1,
        totalServices: 1,
      });
      expect(
        res.body.data.sourcesByType.find((row: { type: string }) => row.type === 'LINKEDIN')
          .count,
      ).toBe(1);
      expect(
        res.body.data.sourceVerification.find(
          (row: { status: string }) => row.status === 'VERIFIED',
        ).count,
      ).toBe(1);
      expect(
        res.body.data.notesByType.find(
          (row: { type: string }) => row.type === 'TECHNOLOGY_OBSERVATION',
        ).count,
      ).toBe(1);
      expect(
        res.body.data.serviceConfidence.find(
          (row: { confidence: string }) => row.confidence === 'HIGH',
        ).count,
      ).toBe(1);
      expect(
        res.body.data.serviceVerification.find(
          (row: { status: string }) => row.status === 'VERIFIED',
        ).count,
      ).toBe(1);
    });

    it('filters research by lead industry', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const tech = await createLead(agent, auth, 'Tech Research Filter', {
        industry: 'Technology',
      });
      const legal = await createLead(agent, auth, 'Legal Research Filter', {
        industry: 'Legal',
      });
      await createSource(agent, auth, tech.id, { sourceName: 'Tech source' });
      await createSource(agent, auth, legal.id, { sourceName: 'Legal source' });

      const res = await getAnalytics(agent, auth, 'research?range=all&industry=Technology');
      expect(res.body.data.totalSources).toBe(1);
    });

    it('returns empty research analytics when no records exist', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const res = await getAnalytics(agent, auth, 'research?range=all');
      expect(res.body.data.totalSources).toBe(0);
      expect(res.body.data.trend).toEqual([]);
      expect(res.body.data.sourcesByType).toHaveLength(8);
    });
  });

  describe('Filter options', () => {
    it('returns real industries, locations, categories and researchers', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      await createLead(agent, auth, 'Filter Option Lead', {
        industry: 'Technology',
        location: 'Berlin',
      });
      const res = await getAnalytics(agent, auth, 'filters');
      expect(res.status).toBe(200);
      expect(res.body.data.industries).toContain('Technology');
      expect(res.body.data.locations).toContain('Berlin');
      expect(res.body.data.serviceCategories).toHaveLength(4);
      expect(res.body.data.ranges).toHaveLength(8);
      expect(res.body.data.researchers.map((user: { email: string }) => user.email)).toContain(
        'admin@example.com',
      );
    });
  });

  describe('CSV exports', () => {
    it('escapes commas, quotes, newlines and formula cells', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      await createLead(agent, auth, 'Formula, "Quoted"', {
        description: '=HYPERLINK("https://example.com","Click")',
      });
      const res = await agent
        .get('/api/reports/leads.csv?range=all')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.text.startsWith('\uFEFF')).toBe(true);
      expect(res.text).toContain('Business name');
      expect(res.text).toContain('"Formula, ""Quoted"""');
      expect(res.text).toContain("'=HYPERLINK");
      expect(res.text).not.toContain('passwordHash');
    });

    it('exports only selected leads and respects the active filter', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const selected = await createLead(agent, auth, 'Selected CSV Lead', {
        industry: 'Technology',
      });
      await createLead(agent, auth, 'Other CSV Lead', { industry: 'Legal' });

      let res = await agent
        .get(`/api/reports/leads.csv?range=all&ids=${selected.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.text).toContain('Selected CSV Lead');
      expect(res.text).not.toContain('Other CSV Lead');

      res = await agent
        .get('/api/reports/leads.csv?range=all&industry=Legal')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.text).toContain('Other CSV Lead');
      expect(res.text).not.toContain('Selected CSV Lead');

      res = await agent
        .get('/api/reports/leads.csv?range=all&ids=not-a-uuid')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(400);
    });

    it('exports follow-up and research records with correct headers', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const lead = await createLead(agent, auth, 'CSV Related Lead');
      await createFollowUp(agent, auth, lead.id, { title: 'CSV follow-up task' });
      await createSource(agent, auth, lead.id, { sourceName: 'CSV source record' });
      await agent
        .post(`/api/leads/${lead.id}/notes`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'CSV note record', content: 'Export me.' });

      const followUps = await agent
        .get('/api/reports/follow-ups.csv?range=all')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(followUps.status).toBe(200);
      expect(followUps.text).toContain('Follow-up title');
      expect(followUps.text).toContain('CSV follow-up task');
      expect(followUps.text).not.toContain('passwordHash');

      const research = await agent
        .get('/api/reports/research.csv?range=all')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(research.status).toBe(200);
      expect(research.text).toContain('Record type');
      expect(research.text).toContain('CSV source record');
      expect(research.text).toContain('CSV note record');
    });

    it('returns headers only for an empty CSV export', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const res = await agent
        .get('/api/reports/leads.csv?range=all')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      const lines = res.text.trim().split('\r\n');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('Business name');
    });
  });

  describe('PDF reports', () => {
    async function generatePdf(
      agent: SuperTest<Test>,
      auth: Auth,
      body: Record<string, unknown>,
    ) {
      return agent
        .post('/api/reports/pdf')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send(body);
    }

    it('generates every report type from stored data', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const lead = await createLead(agent, auth, 'PDF Report Lead');
      await createFollowUp(agent, auth, lead.id);
      await createSource(agent, auth, lead.id);

      const types = [
        'LEAD_SUMMARY',
        'PIPELINE_PERFORMANCE',
        'FOLLOW_UP',
        'RESEARCH_ACTIVITY',
      ];
      for (const reportType of types) {
        const res = await generatePdf(agent, auth, {
          reportType,
          filters: { range: 'all' },
        });
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toContain('application/pdf');
        expect(Buffer.isBuffer(res.body)).toBe(true);
        expect(res.body.subarray(0, 4).toString()).toBe('%PDF');
        expect(res.body.length).toBeGreaterThan(1000);
      }

      const details = await generatePdf(agent, auth, {
        reportType: 'LEAD_DETAILS',
        filters: { range: 'all' },
        leadId: lead.id,
      });
      expect(details.status).toBe(200);
      expect(details.body.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('handles empty filtered data in a PDF', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      const res = await generatePdf(agent, auth, {
        reportType: 'LEAD_SUMMARY',
        filters: { range: 'custom', from: '2000-01-01', to: '2000-01-31' },
      });
      expect(res.status).toBe(200);
      expect(res.body.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('validates report type, lead details selection and lead filters', async () => {
      const agent = appRequest();
      const auth = await signIn(agent);
      let res = await generatePdf(agent, auth, { reportType: 'UNKNOWN' });
      expect(res.status).toBe(400);

      res = await generatePdf(agent, auth, { reportType: 'LEAD_DETAILS' });
      expect(res.status).toBe(400);

      res = await generatePdf(agent, auth, {
        reportType: 'LEAD_DETAILS',
        leadId: '00000000-0000-0000-0000-000000000000',
      });
      expect(res.status).toBe(404);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
