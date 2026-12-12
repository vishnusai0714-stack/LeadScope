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
      website: `https://${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example.com`,
      ...overrides,
    });
  return res.body.data.lead;
}

async function createFollowUp(
  agent: SuperTest<Test>,
  auth: Auth,
  leadId: string,
  overrides: Record<string, unknown> = {},
) {
  return agent
    .post(`/api/leads/${leadId}/follow-ups`)
    .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
    .send({
      title: 'Call the owner',
      description: 'Ask about the website rebuild.',
      dueAt: new Date(Date.now() + DAY_MS).toISOString(),
      priority: 'MEDIUM',
      ...overrides,
    });
}

function dueTodayAtNoon(): Date {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0);
  return new Date(Math.min(end.getTime(), now.getTime() + 60_000));
}

describe('Lead pipeline and follow-up management — Phase 4', () => {
  beforeEach(async () => {
    await createUserInDb('admin@example.com', 'ADMIN');
    await createUserInDb('researcher@example.com', 'RESEARCHER');
  });

  describe('Lead status history', () => {
    it('changes status and records previous status, new status, actor, timestamp and reason', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Status History Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'CONTACTED', reason: 'Owner replied to the first email.' });

      expect(res.status).toBe(200);
      expect(res.body.data.changed).toBe(true);
      expect(res.body.data.lead.status).toBe('CONTACTED');
      expect(res.body.data.history.previousStatus).toBe('NEW');
      expect(res.body.data.history.newStatus).toBe('CONTACTED');
      expect(res.body.data.history.reason).toBe('Owner replied to the first email.');
      expect(res.body.data.history.changedBy.email).toBe('admin@example.com');
      expect(res.body.data.history.changedAt).toBeTruthy();

      const history = await agent
        .get(`/api/leads/${lead.id}/status-history`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(history.status).toBe(200);
      expect(history.body.data.history).toHaveLength(1);
      expect(history.body.data.history[0].changedAt).toBeTruthy();
    });

    it('does not create a history entry when the status has not changed', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Unchanged Status Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'NEW' });

      expect(res.status).toBe(200);
      expect(res.body.data.changed).toBe(false);
      expect(res.body.data.history).toBeNull();

      const history = await agent
        .get(`/api/leads/${lead.id}/status-history`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(history.body.data.history).toHaveLength(0);
    });

    it('rejects an invalid status value', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Invalid Status Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'QUALIFIED' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects unauthenticated status changes', async () => {
      const agent = appRequest();
      const res = await agent
        .patch('/api/leads/00000000-0000-0000-0000-000000000000/status')
        .send({ status: 'CONTACTED' });
      expect(res.status).toBe(401);
    });

    it('keeps history when the general lead update changes status', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'General Update Status Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'REVIEWED' });

      expect(res.status).toBe(200);
      expect(res.body.data.lead.status).toBe('REVIEWED');

      const history = await agent
        .get(`/api/leads/${lead.id}/status-history`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(history.body.data.history).toHaveLength(1);
      expect(history.body.data.history[0].previousStatus).toBe('NEW');
      expect(history.body.data.history[0].newStatus).toBe('REVIEWED');
    });

    it('returns history newest first and isolates it per lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'History Alpha Co');
      const leadB = await createLead(agent, auth, 'History Beta Co');

      await agent
        .patch(`/api/leads/${leadA.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'RESEARCHING' });
      await agent
        .patch(`/api/leads/${leadA.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'CONTACTED' });

      const history = await agent
        .get(`/api/leads/${leadA.id}/status-history`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(history.body.data.history.map((entry: { newStatus: string }) => entry.newStatus)).toEqual([
        'CONTACTED',
        'RESEARCHING',
      ]);

      const other = await agent
        .get(`/api/leads/${leadB.id}/status-history`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(other.body.data.history).toHaveLength(0);
    });

    it('returns 404 for status history of a missing lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const res = await agent
        .get('/api/leads/00000000-0000-0000-0000-000000000000/status-history')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('LEAD_NOT_FOUND');
    });

    it('allows a researcher to change a lead status', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'researcher@example.com');
      const lead = await createLead(agent, auth, 'Researcher Status Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'FOLLOW_UP_REQUIRED' });

      expect(res.status).toBe(200);
      expect(res.body.data.lead.status).toBe('FOLLOW_UP_REQUIRED');
    });
  });

  describe('Lead priority', () => {
    it('defaults new leads to MEDIUM priority', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Default Priority Co');
      expect(lead.priority).toBe('MEDIUM');
    });

    it('updates priority with a reason and records activity', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Priority Update Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/priority`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ priority: 'URGENT', reason: 'They asked for a proposal this week.' });

      expect(res.status).toBe(200);
      expect(res.body.data.lead.priority).toBe('URGENT');
      expect(res.body.data.lead.priorityReason).toBe('They asked for a proposal this week.');

      const activity = await agent
        .get(`/api/leads/${lead.id}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const priorityEvents = activity.body.data.activity.filter(
        (item: { action: string }) => item.action === 'PRIORITY_CHANGED',
      );
      expect(priorityEvents).toHaveLength(1);
      expect(priorityEvents[0].kind).toBe('PRIORITY');
    });

    it('rejects an invalid priority', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Invalid Priority Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/priority`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ priority: 'CRITICAL' });

      expect(res.status).toBe(400);
    });

    it('filters and sorts the lead list by priority', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      await createLead(agent, auth, 'Low Priority Co', { priority: 'LOW' });
      await createLead(agent, auth, 'High Priority Co', { priority: 'HIGH' });
      await createLead(agent, auth, 'Urgent Priority Co', { priority: 'URGENT' });

      const filtered = await agent
        .get('/api/leads?priority=HIGH')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(filtered.status).toBe(200);
      expect(filtered.body.data.leads).toHaveLength(1);
      expect(filtered.body.data.leads[0].businessName).toBe('High Priority Co');

      const sorted = await agent
        .get('/api/leads?sort=priority')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(sorted.body.data.leads[0].priority).toBe('URGENT');
    });

    it('allows a researcher to update priority and rejects unauthenticated changes', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'researcher@example.com');
      const lead = await createLead(agent, auth, 'Researcher Priority Co');

      const res = await agent
        .patch(`/api/leads/${lead.id}/priority`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ priority: 'HIGH' });
      expect(res.status).toBe(200);

      const anonymous = await agent
        .patch(`/api/leads/${lead.id}/priority`)
        .send({ priority: 'LOW' });
      expect(anonymous.status).toBe(401);
    });
  });

  describe('Follow-up lifecycle', () => {
    it('creates a pending follow-up with the authenticated creator', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Create Co');

      const res = await createFollowUp(agent, auth, lead.id, {
        title: 'Send the proposal',
        priority: 'HIGH',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.followUp.title).toBe('Send the proposal');
      expect(res.body.data.followUp.status).toBe('PENDING');
      expect(res.body.data.followUp.priority).toBe('HIGH');
      expect(res.body.data.followUp.completedAt).toBeNull();
      expect(res.body.data.followUp.createdBy.email).toBe('admin@example.com');
      expect(res.body.data.followUp.lead.businessName).toBe('Follow-up Create Co');
    });

    it('rejects a forged createdById field', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Forged Follow-up Co');

      const res = await createFollowUp(agent, auth, lead.id, {
        createdById: '11111111-1111-1111-1111-111111111111',
      });
      expect(res.status).toBe(400);
    });

    it('lists follow-ups per lead and keeps other leads isolated', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Follow-up Alpha Co');
      const leadB = await createLead(agent, auth, 'Follow-up Beta Co');
      await createFollowUp(agent, auth, leadA.id, { title: 'Alpha first' });
      await createFollowUp(agent, auth, leadA.id, { title: 'Alpha second' });

      const listA = await agent
        .get(`/api/leads/${leadA.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(listA.body.data.followUps).toHaveLength(2);

      const listB = await agent
        .get(`/api/leads/${leadB.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(listB.body.data.followUps).toHaveLength(0);
    });

    it('retrieves a follow-up and returns 404 for an unknown id', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Get Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const followUpId = created.body.data.followUp.id;

      const res = await agent
        .get(`/api/follow-ups/${followUpId}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.followUp.id).toBe(followUpId);

      const missing = await agent
        .get('/api/follow-ups/00000000-0000-0000-0000-000000000000')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('FOLLOW_UP_NOT_FOUND');
    });

    it('edits a pending follow-up and records the activity', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Edit Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const id = created.body.data.followUp.id;
      const newDue = new Date(Date.now() + 3 * DAY_MS).toISOString();

      const res = await agent
        .patch(`/api/follow-ups/${id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Call again next week', priority: 'HIGH', dueAt: newDue });

      expect(res.status).toBe(200);
      expect(res.body.data.followUp.title).toBe('Call again next week');
      expect(res.body.data.followUp.priority).toBe('HIGH');
      expect(new Date(res.body.data.followUp.dueAt).toISOString()).toBe(newDue);

      const activity = await agent
        .get(`/api/leads/${lead.id}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(
        activity.body.data.activity.some(
          (item: { action: string }) => item.action === 'FOLLOW_UP_UPDATED',
        ),
      ).toBe(true);
    });

    it('completes a follow-up with an explicit actor and timestamp', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Complete Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const id = created.body.data.followUp.id;

      const res = await agent
        .patch(`/api/follow-ups/${id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.followUp.status).toBe('COMPLETED');
      expect(res.body.data.followUp.completedAt).toBeTruthy();
      expect(res.body.data.followUp.completedBy.email).toBe('admin@example.com');

      const history = await agent
        .get(`/api/follow-ups/${id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(history.body.data.followUp.completedAt).toBeTruthy();
    });

    it('rejects completing a cancelled or already completed follow-up', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Transition Co');

      const cancelled = await createFollowUp(agent, auth, lead.id, { title: 'Cancelled task' });
      await agent
        .patch(`/api/follow-ups/${cancelled.body.data.followUp.id}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const cancelComplete = await agent
        .patch(`/api/follow-ups/${cancelled.body.data.followUp.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(cancelComplete.status).toBe(409);
      expect(cancelComplete.body.error.code).toBe('INVALID_STATUS_TRANSITION');

      const completed = await createFollowUp(agent, auth, lead.id, { title: 'Completed task' });
      const completedId = completed.body.data.followUp.id;
      await agent
        .patch(`/api/follow-ups/${completedId}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const secondComplete = await agent
        .patch(`/api/follow-ups/${completedId}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(secondComplete.status).toBe(409);
    });

    it('cancels a pending follow-up and rejects cancelling a completed one', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Cancel Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const id = created.body.data.followUp.id;

      const res = await agent
        .patch(`/api/follow-ups/${id}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.followUp.status).toBe('CANCELLED');
      expect(res.body.data.followUp.completedAt).toBeNull();

      const leadFollowUps = await agent
        .get(`/api/leads/${lead.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(leadFollowUps.body.data.followUps[0].status).toBe('CANCELLED');

      const completed = await createFollowUp(agent, auth, lead.id, { title: 'Already done' });
      const completedId = completed.body.data.followUp.id;
      await agent
        .patch(`/api/follow-ups/${completedId}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const cancelCompleted = await agent
        .patch(`/api/follow-ups/${completedId}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(cancelCompleted.status).toBe(409);
    });

    it('archives, hides and restores a follow-up', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Archive Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const id = created.body.data.followUp.id;

      const archive = await agent
        .delete(`/api/follow-ups/${id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(archive.status).toBe(200);
      expect(archive.body.data.followUp.isArchived).toBe(true);

      const list = await agent
        .get(`/api/leads/${lead.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(list.body.data.followUps).toHaveLength(0);

      const archivedList = await agent
        .get(`/api/leads/${lead.id}/follow-ups?includeArchived=true`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(archivedList.body.data.followUps).toHaveLength(1);

      const restore = await agent
        .patch(`/api/follow-ups/${id}/restore`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(restore.status).toBe(200);
      expect(restore.body.data.followUp.isArchived).toBe(false);
    });

    it('does not allow editing a completed follow-up', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Locked Co');
      const created = await createFollowUp(agent, auth, lead.id);
      const id = created.body.data.followUp.id;
      await agent
        .patch(`/api/follow-ups/${id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await agent
        .patch(`/api/follow-ups/${id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Change after completion' });
      expect(res.status).toBe(409);
    });

    it('validates the due date and required title', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Follow-up Validation Co');

      const badDate = await createFollowUp(agent, auth, lead.id, { dueAt: 'not-a-date' });
      expect(badDate.status).toBe(400);

      const missingTitle = await agent
        .post(`/api/leads/${lead.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ dueAt: new Date().toISOString() });
      expect(missingTitle.status).toBe(400);

      const emptyUpdate = await createFollowUp(agent, auth, lead.id);
      const res = await agent
        .patch(`/api/follow-ups/${emptyUpdate.body.data.followUp.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({});
      expect(res.status).toBe(400);
    });

    it('rejects creation for a missing lead', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const res = await createFollowUp(agent, auth, '00000000-0000-0000-0000-000000000000');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('LEAD_NOT_FOUND');
    });

    it('rejects unknown and inactive assignees', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Invalid Assignee Co');

      const unknown = await createFollowUp(agent, auth, lead.id, {
        assignedToId: '00000000-0000-0000-0000-000000000000',
      });
      expect(unknown.status).toBe(400);

      const inactive = await prisma.user.create({
        data: {
          fullName: 'Inactive User',
          email: 'inactive-assignee@example.com',
          emailLower: 'inactive-assignee@example.com',
          passwordHash: 'not-used',
          role: 'RESEARCHER',
          isActive: false,
        },
      });
      const inactiveRes = await createFollowUp(agent, auth, lead.id, {
        assignedToId: inactive.id,
      });
      expect(inactiveRes.status).toBe(400);
      expect(inactiveRes.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    it('keeps an existing assignment when the assigned user is deactivated', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Inactive Assignment Co');
      const researcher = await prisma.user.findUniqueOrThrow({
        where: { email: 'researcher@example.com' },
      });
      const created = await createFollowUp(agent, auth, lead.id, {
        assignedToId: researcher.id,
      });
      await prisma.user.update({
        where: { id: researcher.id },
        data: { isActive: false },
      });

      const res = await agent
        .patch(`/api/follow-ups/${created.body.data.followUp.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ title: 'Call again after the break' });

      expect(res.status).toBe(200);
      expect(res.body.data.followUp.assignedTo.email).toBe('researcher@example.com');
      expect(res.body.data.followUp.assignedTo.isActive).toBe(false);
    });

    it('rejects unauthenticated follow-up requests', async () => {
      const agent = appRequest();
      expect((await agent.get('/api/follow-ups')).status).toBe(401);
      expect((await agent.get('/api/follow-ups/summary')).status).toBe(401);
      expect(
        (await agent.post('/api/leads/00000000-0000-0000-0000-000000000000/follow-ups')).status,
      ).toBe(401);
      expect(
        (await agent.patch('/api/follow-ups/00000000-0000-0000-0000-000000000000/complete')).status,
      ).toBe(401);
    });

    it('allows a researcher to complete a follow-up created by an admin', async () => {
      const adminAgent = appRequest();
      const adminAuth = await signIn(adminAgent, 'admin@example.com');
      const lead = await createLead(adminAgent, adminAuth, 'Team Follow-up Co');
      const created = await createFollowUp(adminAgent, adminAuth, lead.id);

      const researcherAgent = appRequest();
      const researcherAuth = await signIn(researcherAgent, 'researcher@example.com');
      const res = await researcherAgent
        .patch(`/api/follow-ups/${created.body.data.followUp.id}/complete`)
        .set(authHeaders(researcherAuth.token, researcherAuth.cookies, researcherAuth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.followUp.completedBy.email).toBe('researcher@example.com');
    });
  });

  describe('Follow-up filters, pagination and summary', () => {
    it('filters upcoming and overdue follow-ups', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Filter Timing Co');
      await createFollowUp(agent, auth, lead.id, {
        title: 'Overdue task',
        dueAt: new Date(Date.now() - 2 * DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Upcoming task',
        dueAt: new Date(Date.now() + 2 * DAY_MS).toISOString(),
      });

      const overdue = await agent
        .get('/api/follow-ups?overdue=true')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(overdue.status).toBe(200);
      expect(overdue.body.data.followUps).toHaveLength(1);
      expect(overdue.body.data.followUps[0].title).toBe('Overdue task');

      const upcoming = await agent
        .get('/api/follow-ups?upcoming=true')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(upcoming.body.data.followUps).toHaveLength(1);
      expect(upcoming.body.data.followUps[0].title).toBe('Upcoming task');

      const invalid = await agent
        .get('/api/follow-ups?overdue=true&upcoming=true')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(invalid.status).toBe(400);
    });

    it('filters by status, priority, assignee, lead and date range', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const leadA = await createLead(agent, auth, 'Filter Alpha Co');
      const leadB = await createLead(agent, auth, 'Filter Beta Co');
      const researcher = await prisma.user.findUniqueOrThrow({
        where: { email: 'researcher@example.com' },
      });

      const target = await createFollowUp(agent, auth, leadA.id, {
        title: 'Target task',
        priority: 'HIGH',
        assignedToId: researcher.id,
        dueAt: new Date(Date.now() + 2 * DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, leadB.id, {
        title: 'Other task',
        priority: 'LOW',
        dueAt: new Date(Date.now() + 20 * DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, leadA.id, {
        title: 'Cancelled task',
        dueAt: new Date(Date.now() + 10 * DAY_MS).toISOString(),
      });
      const cancelledList = await agent
        .get(`/api/leads/${leadA.id}/follow-ups`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const cancelledId = cancelledList.body.data.followUps.find(
        (item: { title: string }) => item.title === 'Cancelled task',
      ).id;
      await agent
        .patch(`/api/follow-ups/${cancelledId}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const byStatus = await agent
        .get('/api/follow-ups?status=PENDING')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(byStatus.body.data.followUps).toHaveLength(2);

      const byPriority = await agent
        .get('/api/follow-ups?priority=HIGH')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(byPriority.body.data.followUps).toHaveLength(1);
      expect(byPriority.body.data.followUps[0].id).toBe(target.body.data.followUp.id);

      const byAssignee = await agent
        .get(`/api/follow-ups?assignedToId=${researcher.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(byAssignee.body.data.followUps).toHaveLength(1);

      const byLead = await agent
        .get(`/api/follow-ups?leadId=${leadB.id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(byLead.body.data.followUps).toHaveLength(1);
      expect(byLead.body.data.followUps[0].lead.businessName).toBe('Filter Beta Co');

      const from = new Date(Date.now() + DAY_MS).toISOString();
      const to = new Date(Date.now() + 5 * DAY_MS).toISOString();
      const byRange = await agent
        .get(`/api/follow-ups?from=${from}&to=${to}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(byRange.body.data.followUps).toHaveLength(1);
      expect(byRange.body.data.followUps[0].title).toBe('Target task');
    });

    it('paginates follow-up results', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Paging Follow-ups Co');
      for (const title of ['First', 'Second', 'Third']) {
        await createFollowUp(agent, auth, lead.id, { title });
      }

      const page1 = await agent
        .get('/api/follow-ups?limit=2&page=1')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(page1.body.data.followUps).toHaveLength(2);
      expect(page1.body.data.pagination).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });

      const page2 = await agent
        .get('/api/follow-ups?limit=2&page=2')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(page2.body.data.followUps).toHaveLength(1);
    });

    it('returns summary counts from stored rows', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Summary Follow-ups Co');

      await createFollowUp(agent, auth, lead.id, {
        title: 'Overdue',
        dueAt: new Date(Date.now() - 2 * DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Due today',
        dueAt: dueTodayAtNoon().toISOString(),
      });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Upcoming',
        dueAt: new Date(Date.now() + 3 * DAY_MS).toISOString(),
      });
      const completed = await createFollowUp(agent, auth, lead.id, { title: 'Completed' });
      await agent
        .patch(`/api/follow-ups/${completed.body.data.followUp.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await agent
        .get('/api/follow-ups/summary')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.summary.totalPending).toBe(3);
      expect(res.body.data.summary.overdue).toBe(1);
      expect(res.body.data.summary.dueToday).toBe(1);
      expect(res.body.data.summary.upcoming).toBe(2);
      expect(res.body.data.summary.completedRecently).toBe(1);
    });

    it('lists active assignees only', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      await prisma.user.create({
        data: {
          fullName: 'Inactive Person',
          email: 'inactive-list@example.com',
          emailLower: 'inactive-list@example.com',
          passwordHash: 'not-used',
          role: 'RESEARCHER',
          isActive: false,
        },
      });

      const res = await agent
        .get('/api/follow-ups/assignees')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(res.status).toBe(200);
      expect(res.body.data.users).toHaveLength(2);
      expect(res.body.data.users.map((user: { email: string }) => user.email)).not.toContain(
        'inactive-list@example.com',
      );
      expect(res.body.data.users[0]).not.toHaveProperty('passwordHash');
    });
  });

  describe('Activity tracking', () => {
    it('records status, priority, follow-up creation, completion and cancellation', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Full Activity Co');

      await agent
        .patch(`/api/leads/${lead.id}/status`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ status: 'CONTACTED' });
      await agent
        .patch(`/api/leads/${lead.id}/priority`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf))
        .send({ priority: 'HIGH' });

      const completed = await createFollowUp(agent, auth, lead.id, { title: 'Complete me' });
      await agent
        .patch(`/api/follow-ups/${completed.body.data.followUp.id}/complete`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const cancelled = await createFollowUp(agent, auth, lead.id, { title: 'Cancel me' });
      await agent
        .patch(`/api/follow-ups/${cancelled.body.data.followUp.id}/cancel`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await agent
        .get(`/api/leads/${lead.id}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      const actions = res.body.data.activity.map((item: { action: string }) => item.action);
      expect(actions).toContain('STATUS_CHANGED');
      expect(actions).toContain('PRIORITY_CHANGED');
      expect(actions).toContain('FOLLOW_UP_CREATED');
      expect(actions).toContain('FOLLOW_UP_COMPLETED');
      expect(actions).toContain('FOLLOW_UP_CANCELLED');
    });

    it('keeps follow-up activity after the record is archived', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Persistent Activity Co');
      const created = await createFollowUp(agent, auth, lead.id, { title: 'Archive after create' });
      const id = created.body.data.followUp.id;

      await agent
        .delete(`/api/follow-ups/${id}`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await agent
        .get(`/api/leads/${lead.id}/research-activity`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      expect(
        res.body.data.activity.some(
          (item: { action: string; label: string }) =>
            item.action === 'FOLLOW_UP_ARCHIVED' && item.label.includes('Archive after create'),
        ),
      ).toBe(true);
    });
  });

  describe('Pipeline', () => {
    it('groups active leads by stage with accurate counts', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      await createLead(agent, auth, 'Pipeline New Co');
      await createLead(agent, auth, 'Pipeline Research Co', { status: 'RESEARCHING' });
      await createLead(agent, auth, 'Pipeline Converted Co', { status: 'CONVERTED' });

      const res = await agent
        .get('/api/pipeline')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      expect(res.status).toBe(200);
      expect(res.body.data.pipeline.totalActive).toBe(3);
      const stages = res.body.data.pipeline.stages as Array<{
        status: string;
        count: number;
        leads: Array<{ businessName: string }>;
      }>;
      expect(stages).toHaveLength(7);
      expect(stages.find((stage) => stage.status === 'NEW')?.count).toBe(1);
      expect(stages.find((stage) => stage.status === 'RESEARCHING')?.count).toBe(1);
      expect(stages.find((stage) => stage.status === 'CONVERTED')?.count).toBe(1);
      expect(stages.find((stage) => stage.status === 'CONTACTED')?.count).toBe(0);
    });

    it('excludes archived leads from stage counts', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const active = await createLead(agent, auth, 'Pipeline Active Co');
      const archived = await createLead(agent, auth, 'Pipeline Archived Co');
      await agent
        .patch(`/api/leads/${archived.id}/archive`)
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));

      const res = await agent
        .get('/api/pipeline')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const ids = res.body.data.pipeline.stages.flatMap((stage: { leads: Array<{ id: string }> }) =>
        stage.leads.map((lead) => lead.id),
      );
      expect(ids).toContain(active.id);
      expect(ids).not.toContain(archived.id);
      expect(res.body.data.pipeline.totalActive).toBe(1);
    });

    it('returns priority distribution and next follow-up details with overdue flag', async () => {
      const agent = appRequest();
      const auth = await signIn(agent, 'admin@example.com');
      const lead = await createLead(agent, auth, 'Pipeline Priority Co', { priority: 'HIGH' });
      await createLead(agent, auth, 'Pipeline Urgent Co', { priority: 'URGENT' });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Overdue pipeline task',
        dueAt: new Date(Date.now() - DAY_MS).toISOString(),
      });
      await createFollowUp(agent, auth, lead.id, {
        title: 'Later task',
        dueAt: new Date(Date.now() + 4 * DAY_MS).toISOString(),
      });

      const res = await agent
        .get('/api/pipeline')
        .set(authHeaders(auth.token, auth.cookies, auth.xsrf));
      const pipeline = res.body.data.pipeline;
      const high = pipeline.priorityDistribution.find(
        (item: { priority: string }) => item.priority === 'HIGH',
      );
      const urgent = pipeline.priorityDistribution.find(
        (item: { priority: string }) => item.priority === 'URGENT',
      );
      expect(high.count).toBe(1);
      expect(urgent.count).toBe(1);

      const card = pipeline.stages
        .flatMap((stage: { leads: Array<Record<string, unknown>> }) => stage.leads)
        .find((item: { businessName: string }) => item.businessName === 'Pipeline Priority Co');
      expect(card.nextFollowUp.title).toBe('Overdue pipeline task');
      expect(card.hasOverdueFollowUp).toBe(true);
      expect(card.openFollowUpCount).toBe(2);
      expect(pipeline.overdueFollowUps).toBe(1);
    });

    it('rejects unauthenticated pipeline access', async () => {
      const agent = appRequest();
      expect((await agent.get('/api/pipeline')).status).toBe(401);
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
