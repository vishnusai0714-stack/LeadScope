import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PriorityBadge } from '../src/components/pipeline/PriorityBadge.tsx';
import { FollowUpStatusBadge } from '../src/components/followups/FollowUpStatusBadge.tsx';
import { StatusHistoryList } from '../src/components/leads/StatusHistoryList.tsx';
import { StatusUpdateDialog } from '../src/components/leads/StatusUpdateDialog.tsx';
import { PriorityDialog } from '../src/components/leads/PriorityDialog.tsx';
import { FollowUpsPanel } from '../src/components/followups/FollowUpsPanel.tsx';
import { FollowUpDialog } from '../src/components/followups/FollowUpDialog.tsx';
import { PipelineBoard } from '../src/components/pipeline/PipelineBoard.tsx';
import { ActivitySection } from '../src/components/research/ActivitySection.tsx';
import FollowUpsPage from '../src/pages/FollowUpsPage.tsx';
import { api } from '../src/lib/api.ts';
import type {
  FollowUp,
  PipelineData,
  StatusHistoryEntry,
} from '../src/lib/pipeline.ts';
import type { ResearchActivityItem } from '../src/lib/research.ts';

vi.mock(import('../src/lib/api.ts'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      del: vi.fn(),
    },
  };
});

const getMock = api.get as unknown as ReturnType<typeof vi.fn>;
const postMock = api.post as unknown as ReturnType<typeof vi.fn>;
const patchMock = api.patch as unknown as ReturnType<typeof vi.fn>;
const delMock = api.del as unknown as ReturnType<typeof vi.fn>;

const noop = () => undefined;

const activeUser = {
  id: 'admin-1',
  email: 'admin@example.com',
  fullName: 'Admin User',
  role: 'ADMIN',
  isActive: true,
};

const lead = {
  id: 'lead-1',
  businessName: 'Northstar Studio',
  status: 'NEW',
  priority: 'HIGH' as const,
  isArchived: false,
};

function makeFollowUp(overrides: Partial<FollowUp> = {}): FollowUp {
  return {
    id: 'follow-up-1',
    leadId: 'lead-1',
    title: 'Call the owner',
    description: 'Ask about the website rebuild.',
    dueAt: new Date(Date.now() + 86_400_000).toISOString(),
    status: 'PENDING',
    priority: 'MEDIUM',
    assignedToId: 'admin-1',
    createdById: 'admin-1',
    completedAt: null,
    completedById: null,
    isArchived: false,
    archivedAt: null,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    lead,
    assignedTo: activeUser,
    createdBy: activeUser,
    completedBy: null,
    ...overrides,
  };
}

const history: StatusHistoryEntry[] = [
  {
    id: 'history-2',
    leadId: 'lead-1',
    previousStatus: 'RESEARCHING',
    newStatus: 'CONTACTED',
    reason: 'Owner replied to the first email.',
    changedAt: '2026-12-10T10:00:00.000Z',
    changedById: 'admin-1',
    changedBy: { id: 'admin-1', email: 'admin@example.com', fullName: 'Admin User' },
  },
  {
    id: 'history-1',
    leadId: 'lead-1',
    previousStatus: 'NEW',
    newStatus: 'RESEARCHING',
    reason: null,
    changedAt: '2026-12-09T10:00:00.000Z',
    changedById: 'admin-1',
    changedBy: { id: 'admin-1', email: 'admin@example.com', fullName: 'Admin User' },
  },
];

const pipeline: PipelineData = {
  totalActive: 2,
  stages: [
    {
      status: 'NEW',
      count: 1,
      leads: [
        {
          id: 'lead-1',
          businessName: 'Northstar Studio',
          industry: 'Technology',
          location: 'Berlin',
          status: 'NEW',
          priority: 'HIGH',
          updatedAt: '2026-12-10T10:00:00.000Z',
          services: [{ id: 'service-1', name: 'Website Development', slug: 'website-development' }],
          nextFollowUp: {
            id: 'follow-up-1',
            title: 'Call the owner',
            dueAt: new Date(Date.now() - 86_400_000).toISOString(),
            priority: 'HIGH',
          },
          openFollowUpCount: 1,
          hasOverdueFollowUp: true,
        },
      ],
    },
    { status: 'RESEARCHING', count: 0, leads: [] },
    {
      status: 'REVIEWED',
      count: 1,
      leads: [
        {
          id: 'lead-2',
          businessName: 'Harbor Legal',
          industry: 'Legal',
          location: null,
          status: 'REVIEWED',
          priority: 'MEDIUM',
          updatedAt: '2026-12-09T10:00:00.000Z',
          services: [],
          nextFollowUp: null,
          openFollowUpCount: 0,
          hasOverdueFollowUp: false,
        },
      ],
    },
    { status: 'CONTACTED', count: 0, leads: [] },
    { status: 'FOLLOW_UP_REQUIRED', count: 0, leads: [] },
    { status: 'CONVERTED', count: 0, leads: [] },
    { status: 'NOT_RELEVANT', count: 0, leads: [] },
  ],
  priorityDistribution: [
    { priority: 'LOW', count: 0 },
    { priority: 'MEDIUM', count: 1 },
    { priority: 'HIGH', count: 1 },
    { priority: 'URGENT', count: 0 },
  ],
  overdueFollowUps: 1,
  dueTodayFollowUps: 0,
};

const summary = {
  totalPending: 2,
  dueToday: 1,
  upcoming: 1,
  overdue: 1,
  completedRecently: 3,
};

function mockListData(followUps: FollowUp[] = [makeFollowUp()]) {
  getMock.mockImplementation((path: string) => {
    if (path === '/follow-ups/assignees') {
      return Promise.resolve({ data: { users: [activeUser] } });
    }
    if (path === '/follow-ups/summary') {
      return Promise.resolve({ data: { summary } });
    }
    if (path.startsWith('/follow-ups?')) {
      return Promise.resolve({
        data: {
          followUps,
          pagination: { page: 1, limit: 15, total: followUps.length, totalPages: 1 },
        },
      });
    }
    if (path.startsWith('/leads?')) {
      return Promise.resolve({
        data: {
          leads: [{ id: 'lead-1', businessName: 'Northstar Studio' }],
          pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
        },
      });
    }
    return Promise.resolve({ data: {} });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  postMock.mockResolvedValue({ data: { followUp: makeFollowUp() } });
  patchMock.mockResolvedValue({ data: { followUp: makeFollowUp() } });
  delMock.mockResolvedValue({ data: { followUp: makeFollowUp({ isArchived: true }) } });
  mockListData();
});

describe('Phase 4 pipeline and follow-up UI', () => {
  it('renders priority badges for all levels', () => {
    render(
      <div>
        <PriorityBadge priority="LOW" />
        <PriorityBadge priority="MEDIUM" />
        <PriorityBadge priority="HIGH" />
        <PriorityBadge priority="URGENT" />
      </div>,
    );
    expect(screen.getByText('Low')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Urgent')).toBeInTheDocument();
  });

  it('shows an overdue label on pending follow-ups only', () => {
    render(
      <div>
        <FollowUpStatusBadge
          followUp={makeFollowUp({ dueAt: new Date(Date.now() - 3_600_000).toISOString() })}
        />
        <FollowUpStatusBadge
          followUp={makeFollowUp({ id: 'done', status: 'COMPLETED', completedAt: new Date().toISOString() })}
        />
      </div>,
    );
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('shows status history with previous status, actor and reason', () => {
    render(<StatusHistoryList history={history} loading={false} error={null} />);
    expect(screen.getByText('Owner replied to the first email.')).toBeInTheDocument();
    expect(screen.getAllByText(/Admin User/).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Status: Contacted').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Researching → Contacted').length).toBeGreaterThan(0);
  });

  it('shows the empty status history state', () => {
    render(<StatusHistoryList history={[]} loading={false} error={null} />);
    expect(screen.getByText('No status changes yet')).toBeInTheDocument();
  });

  it('changes lead status with a reason through the dialog', async () => {
    const onChanged = vi.fn();
    render(
      <StatusUpdateDialog
        leadId="lead-1"
        businessName="Northstar Studio"
        currentStatus="NEW"
        onChanged={onChanged}
        toast={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Change status' }));
    fireEvent.change(screen.getByLabelText('New status'), { target: { value: 'CONTACTED' } });
    fireEvent.change(screen.getByLabelText('Reason (optional)'), {
      target: { value: 'Owner replied.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }));

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith('/leads/lead-1/status', {
        status: 'CONTACTED',
        reason: 'Owner replied.',
      }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('changes lead priority with an optional reason', async () => {
    const onChanged = vi.fn();
    render(
      <PriorityDialog
        leadId="lead-1"
        businessName="Northstar Studio"
        currentPriority="MEDIUM"
        currentReason={null}
        onChanged={onChanged}
        toast={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Change priority' }));
    fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'URGENT' } });
    fireEvent.change(screen.getByLabelText('Reason (optional)'), {
      target: { value: 'Proposal due this week.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update priority' }));

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith('/leads/lead-1/priority', {
        priority: 'URGENT',
        reason: 'Proposal due this week.',
      }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('lists lead follow-ups and completes one after confirmation', async () => {
    const onChanged = vi.fn();
    render(
      <FollowUpsPanel
        leadId="lead-1"
        followUps={[makeFollowUp()]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        toast={noop}
      />,
    );
    expect(screen.getByText('Call the owner')).toBeInTheDocument();
    expect(screen.getByText(/1 pending/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Complete' }));

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith('/follow-ups/follow-up-1/complete'),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('cancels a follow-up after confirmation', async () => {
    const onChanged = vi.fn();
    render(
      <FollowUpsPanel
        leadId="lead-1"
        followUps={[makeFollowUp()]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        toast={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel follow-up' }));

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith('/follow-ups/follow-up-1/cancel'),
    );
  });

  it('shows an empty follow-up panel state', () => {
    render(
      <FollowUpsPanel
        leadId="lead-1"
        followUps={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        toast={noop}
      />,
    );
    expect(screen.getByText('No active follow-ups')).toBeInTheDocument();
  });

  it('creates a follow-up from the dialog with validation', async () => {
    const onSaved = vi.fn();
    render(
      <MemoryRouter>
        <FollowUpDialog
          isOpen
          onClose={noop}
          leadId="lead-1"
          leadName="Northstar Studio"
          onSaved={onSaved}
          toast={noop}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create follow-up' }));
    expect(await screen.findByText('Title must be at least 3 characters.')).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Send proposal' } });
    fireEvent.change(screen.getByLabelText('Description (optional)'), {
      target: { value: 'Include the pricing table.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create follow-up' }));

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock.mock.calls[0]?.[0]).toBe('/leads/lead-1/follow-ups');
    expect(postMock.mock.calls[0]?.[1]).toMatchObject({
      title: 'Send proposal',
      description: 'Include the pricing table.',
      priority: 'MEDIUM',
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it('renders the pipeline stages and moves a lead with the status selector', () => {
    const onStatusChange = vi.fn();
    render(
      <MemoryRouter>
        <PipelineBoard data={pipeline} onStatusChange={onStatusChange} updatingId={null} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Northstar Studio')).toBeInTheDocument();
    expect(screen.getByText('Harbor Legal')).toBeInTheDocument();
    expect(screen.queryByText('1 overdue follow-up')).not.toBeInTheDocument();
    expect(screen.getAllByText(/Overdue/).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Change status for Northstar Studio'), {
      target: { value: 'CONTACTED' },
    });
    expect(onStatusChange).toHaveBeenCalledWith('lead-1', 'CONTACTED');
  });

  it('renders status, priority and follow-up events in the activity timeline', () => {
    const activity: ResearchActivityItem[] = [
      {
        id: 'activity-1',
        kind: 'STATUS',
        action: 'STATUS_CHANGED',
        label: 'Status changed from New to Contacted',
        detail: 'CONTACTED',
        actorEmail: 'admin@example.com',
        occurredAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 'activity-2',
        kind: 'PRIORITY',
        action: 'PRIORITY_CHANGED',
        label: 'Priority changed from Medium to Urgent',
        detail: 'URGENT',
        actorEmail: 'admin@example.com',
        occurredAt: '2026-12-10T09:00:00.000Z',
      },
      {
        id: 'activity-3',
        kind: 'FOLLOW_UP',
        action: 'FOLLOW_UP_CREATED',
        label: 'Follow-up created: Call the owner',
        detail: 'MEDIUM',
        actorEmail: 'admin@example.com',
        occurredAt: '2026-12-10T08:00:00.000Z',
      },
    ];
    render(
      <ActivitySection activity={activity} loading={false} error={null} onRetry={noop} />,
    );
    expect(screen.getByText('Status changed from New to Contacted')).toBeInTheDocument();
    expect(screen.getByText('Priority changed from Medium to Urgent')).toBeInTheDocument();
    expect(screen.getByText('Follow-up created: Call the owner')).toBeInTheDocument();
    expect(screen.getByText(/Status: Contacted/)).toBeInTheDocument();
    expect(screen.getByText(/Priority: Urgent/)).toBeInTheDocument();
  });

  it('loads the follow-ups dashboard with real summary cards and rows', async () => {
    render(
      <MemoryRouter>
        <FollowUpsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Call the owner')).toBeInTheDocument();
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0);
    const completedLabel = screen.getByText('Completed (7d)');
    expect(within(completedLabel.parentElement as HTMLElement).getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Northstar Studio')).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(expect.stringContaining('/follow-ups?'));
  });

  it('filters the dashboard by overdue timing', async () => {
    render(
      <MemoryRouter>
        <FollowUpsPage />
      </MemoryRouter>,
    );
    await screen.findByText('Call the owner');
    fireEvent.change(screen.getByLabelText('Timing'), { target: { value: 'overdue' } });

    await waitFor(() =>
      expect(getMock).toHaveBeenCalledWith(expect.stringContaining('overdue=true')),
    );
  });

  it('completes a follow-up from the dashboard', async () => {
    render(
      <MemoryRouter>
        <FollowUpsPage />
      </MemoryRouter>,
    );
    await screen.findByText('Call the owner');
    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Complete' }));

    await waitFor(() =>
      expect(patchMock).toHaveBeenCalledWith('/follow-ups/follow-up-1/complete'),
    );
  });

  it('shows a dashboard error state with a retry action', async () => {
    getMock.mockRejectedValue(new Error('Network error'));
    render(
      <MemoryRouter>
        <FollowUpsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Could not load follow-ups.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows loading skeletons before follow-ups arrive', () => {
    getMock.mockReturnValue(new Promise(() => undefined));
    render(
      <MemoryRouter>
        <FollowUpsPage />
      </MemoryRouter>,
    );
    expect(screen.queryByText('No follow-ups match these filters')).not.toBeInTheDocument();
  });
});
