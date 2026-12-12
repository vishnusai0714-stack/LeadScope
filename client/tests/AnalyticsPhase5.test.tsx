import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnalyticsPage from '../src/pages/AnalyticsPage.tsx';
import { api } from '../src/lib/api.ts';

vi.mock(import('../src/lib/api.ts'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn(),
      download: vi.fn(),
    },
  };
});

const getMock = api.get as unknown as ReturnType<typeof vi.fn>;
const downloadMock = api.download as unknown as ReturnType<typeof vi.fn>;

const recentLead = {
  id: '11111111-1111-4111-8111-111111111111',
  businessName: 'Formula Lead',
  status: 'NEW',
  priority: 'HIGH',
  industry: 'Technology',
  location: 'Berlin',
  isArchived: false,
  createdAt: '2026-12-09T10:00:00.000Z',
};

const overview = {
  range: { preset: '30d', from: null, to: null, label: 'Last 30 days' },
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
};

const leads = {
  range: overview.range,
  totalLeads: 4,
  byStatus: [
    { status: 'NEW', count: 2 },
    { status: 'RESEARCHING', count: 0 },
    { status: 'REVIEWED', count: 0 },
    { status: 'CONTACTED', count: 1 },
    { status: 'FOLLOW_UP_REQUIRED', count: 0 },
    { status: 'CONVERTED', count: 1 },
    { status: 'NOT_RELEVANT', count: 0 },
  ],
  byPriority: [
    { priority: 'LOW', count: 1 },
    { priority: 'MEDIUM', count: 1 },
    { priority: 'HIGH', count: 1 },
    { priority: 'URGENT', count: 1 },
  ],
  byIndustry: [
    { name: 'Technology', count: 2 },
    { name: 'Legal', count: 2 },
  ],
  byLocation: [{ name: 'Berlin', count: 3 }],
  byServiceCategory: [
    { id: 'category-1', name: 'Website Development', count: 2 },
  ],
  trend: [{ bucket: '2026-12', created: 4, converted: 1 }],
  recentLeads: [recentLead],
};

const pipeline = {
  range: overview.range,
  activeLeads: 3,
  archivedExcluded: 1,
  historicalLeads: 1,
  byStage: [
    { status: 'NEW', count: 1, percentage: 33.3 },
    { status: 'RESEARCHING', count: 1, percentage: 33.3 },
    { status: 'REVIEWED', count: 0, percentage: 0 },
    { status: 'CONTACTED', count: 1, percentage: 33.3 },
    { status: 'FOLLOW_UP_REQUIRED', count: 0, percentage: 0 },
    { status: 'CONVERTED', count: 0, percentage: 0 },
    { status: 'NOT_RELEVANT', count: 0, percentage: 0 },
  ],
  highPriorityByStage: [
    { status: 'NEW', count: 1 },
    { status: 'RESEARCHING', count: 0 },
    { status: 'REVIEWED', count: 0 },
    { status: 'CONTACTED', count: 1 },
    { status: 'FOLLOW_UP_REQUIRED', count: 0 },
    { status: 'CONVERTED', count: 0 },
    { status: 'NOT_RELEVANT', count: 0 },
  ],
  stageConversions: [
    { from: 'NEW', to: 'RESEARCHING', numerator: 1, denominator: 1, rate: 100 },
    { from: 'RESEARCHING', to: 'REVIEWED', numerator: 0, denominator: 1, rate: 0 },
    { from: 'REVIEWED', to: 'CONTACTED', numerator: 0, denominator: 0, rate: 0 },
    { from: 'CONTACTED', to: 'FOLLOW_UP_REQUIRED', numerator: 0, denominator: 1, rate: 0 },
    { from: 'FOLLOW_UP_REQUIRED', to: 'CONVERTED', numerator: 0, denominator: 0, rate: 0 },
  ],
  stageDurations: [
    { status: 'NEW', averageDays: 1.2, samples: 1 },
    { status: 'RESEARCHING', averageDays: 0.5, samples: 1 },
    { status: 'REVIEWED', averageDays: null, samples: 0 },
    { status: 'CONTACTED', averageDays: 2, samples: 1 },
    { status: 'FOLLOW_UP_REQUIRED', averageDays: null, samples: 0 },
    { status: 'CONVERTED', averageDays: null, samples: 0 },
    { status: 'NOT_RELEVANT', averageDays: null, samples: 0 },
  ],
};

const followUps = {
  range: overview.range,
  total: 4,
  pending: 2,
  completed: 1,
  cancelled: 1,
  overdue: 1,
  upcoming: 1,
  completionRate: 25,
  byPriority: [
    { priority: 'LOW', count: 1 },
    { priority: 'MEDIUM', count: 2 },
    { priority: 'HIGH', count: 1 },
  ],
  byAssignee: [
    { userId: null, name: 'Unassigned', email: null, count: 3 },
    { userId: 'user-1', name: 'Admin User', email: 'admin@example.com', count: 1 },
  ],
  trend: [{ bucket: '2026-12', created: 4, completed: 1 }],
};

const research = {
  range: overview.range,
  totalSources: 2,
  verifiedSources: 1,
  totalNotes: 1,
  totalServices: 1,
  sourcesByType: [
    { type: 'COMPANY_WEBSITE', count: 1 },
    { type: 'LINKEDIN', count: 1 },
  ],
  sourceVerification: [
    { status: 'VERIFIED', count: 1 },
    { status: 'UNVERIFIED', count: 1 },
    { status: 'NEEDS_REVIEW', count: 0 },
  ],
  notesByType: [{ type: 'TECHNOLOGY_OBSERVATION', count: 1 }],
  serviceConfidence: [{ confidence: 'HIGH', count: 1 }],
  serviceVerification: [
    { status: 'VERIFIED', count: 1 },
    { status: 'UNVERIFIED', count: 0 },
    { status: 'NEEDS_REVIEW', count: 0 },
  ],
  trend: [{ bucket: '2026-12', sources: 2, notes: 1, services: 1 }],
};

const options = {
  ranges: [{ value: '30d', label: 'Last 30 days' }],
  industries: ['Technology', 'Legal'],
  locations: ['Berlin', 'London'],
  serviceCategories: [{ id: 'category-1', name: 'Website Development' }],
  researchers: [{ id: 'user-1', fullName: 'Admin User', email: 'admin@example.com' }],
};

function response(data: unknown) {
  return Promise.resolve({ data });
}

function mockAnalytics(overrides: { empty?: boolean } = {}) {
  const empty = overrides.empty ?? false;
  getMock.mockImplementation((path: string) => {
    if (path === '/analytics/filters') return response(options);
    if (path.startsWith('/analytics/overview')) {
      return response(
        empty
          ? {
              ...overview,
              totalLeads: 0,
              activeLeads: 0,
              archivedLeads: 0,
              convertedLeads: 0,
              conversionRate: 0,
              highPriorityLeads: 0,
              totalFollowUps: 0,
              pendingFollowUps: 0,
              overdueFollowUps: 0,
              upcomingFollowUps: 0,
              completedFollowUps: 0,
              cancelledFollowUps: 0,
              totalSources: 0,
              verifiedSources: 0,
              totalNotes: 0,
            }
          : overview,
      );
    }
    if (path.startsWith('/analytics/leads')) {
      return response(
        empty
          ? {
              ...leads,
              totalLeads: 0,
              byStatus: leads.byStatus.map((row) => ({ ...row, count: 0 })),
              byPriority: leads.byPriority.map((row) => ({ ...row, count: 0 })),
              byIndustry: [],
              byLocation: [],
              byServiceCategory: [],
              trend: [],
              recentLeads: [],
            }
          : leads,
      );
    }
    if (path.startsWith('/analytics/pipeline')) {
      return response(
        empty
          ? {
              ...pipeline,
              activeLeads: 0,
              archivedExcluded: 0,
              historicalLeads: 0,
              byStage: pipeline.byStage.map((row) => ({ ...row, count: 0, percentage: 0 })),
              highPriorityByStage: pipeline.highPriorityByStage.map((row) => ({
                ...row,
                count: 0,
              })),
            }
          : pipeline,
      );
    }
    if (path.startsWith('/analytics/follow-ups')) {
      return response(
        empty
          ? {
              ...followUps,
              total: 0,
              pending: 0,
              completed: 0,
              cancelled: 0,
              overdue: 0,
              upcoming: 0,
              completionRate: 0,
              byPriority: followUps.byPriority.map((row) => ({ ...row, count: 0 })),
              byAssignee: [],
              trend: [],
            }
          : followUps,
      );
    }
    if (path.startsWith('/analytics/research')) {
      return response(
        empty
          ? {
              ...research,
              totalSources: 0,
              verifiedSources: 0,
              totalNotes: 0,
              totalServices: 0,
              sourcesByType: research.sourcesByType.map((row) => ({ ...row, count: 0 })),
              sourceVerification: research.sourceVerification.map((row) => ({ ...row, count: 0 })),
              notesByType: [],
              serviceConfidence: [],
              serviceVerification: research.serviceVerification.map((row) => ({
                ...row,
                count: 0,
              })),
              trend: [],
            }
          : research,
      );
    }
    return response({});
  });
}

async function renderPage() {
  render(
    <MemoryRouter>
      <AnalyticsPage />
    </MemoryRouter>,
  );
  await screen.findByText('Analytics and reports');
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAnalytics();
  downloadMock.mockResolvedValue({
    blob: new Blob(['test']),
    filename: 'leadscope-test.csv',
  });
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:test'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

describe('Phase 5 analytics UI', () => {
  it('loads analytics and renders KPI values and chart sections', async () => {
    await renderPage();
    expect(await screen.findByText('Conversion rate')).toBeInTheDocument();
    expect(screen.getAllByText('25%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Total leads').length).toBeGreaterThan(0);
    expect(screen.getByText('Lead analytics')).toBeInTheDocument();
    expect(screen.getByText('Pipeline performance')).toBeInTheDocument();
    expect(screen.getByText('Follow-up performance')).toBeInTheDocument();
    expect(screen.getByText('Research insights')).toBeInTheDocument();
    expect(screen.getByText('Leads created and converted')).toBeInTheDocument();
    expect(screen.getByText('Stage conversion')).toBeInTheDocument();
  });

  it('renders accessible chart data tables', async () => {
    await renderPage();
    await screen.findByText('Leads by status');
    const details = screen.getByText('Leads by status').closest('div')?.parentElement;
    expect(details).toBeTruthy();
    expect(screen.getAllByText('View data table').length).toBeGreaterThan(5);
    expect(screen.getAllByText('Researching').length).toBeGreaterThan(0);
    expect(screen.getAllByText('100%').length).toBeGreaterThan(0);
    expect(screen.getByText('1.2 days')).toBeInTheDocument();
  });

  it('changes the date range and requests new analytics', async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText('Date range'), { target: { value: '7d' } });
    await waitFor(() =>
      expect(getMock).toHaveBeenCalledWith(expect.stringContaining('/analytics/overview?range=7d')),
    );
    expect(getMock).toHaveBeenCalledWith(expect.stringContaining('/analytics/leads?range=7d'));
  });

  it('applies and validates a custom date range', async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText('Date range'), { target: { value: 'custom' } });
    expect(screen.getByLabelText('Start date')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Apply range' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a start date');

    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-05' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply range' }));
    expect(screen.getByRole('alert')).toHaveTextContent('start date must be before');

    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply range' }));
    await waitFor(() =>
      expect(getMock).toHaveBeenCalledWith(
        expect.stringContaining('range=custom&from=2026-12-05&to=2026-12-10'),
      ),
    );
  });

  it('renders filter options from the API', async () => {
    await renderPage();
    expect(screen.getByLabelText('Industry')).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Technology' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Website Development' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Admin User' })).toBeInTheDocument();
  });

  it('shows empty states and disables exports when no records match', async () => {
    mockAnalytics({ empty: true });
    await renderPage();
    expect(await screen.findByText('No leads match these filters.')).toBeInTheDocument();
    expect(screen.getByText('No records match these filters. Change the filters to export.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download CSV/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Download PDF/ })).toBeDisabled();
  });

  it('shows an error state and retries', async () => {
    getMock.mockRejectedValue(new Error('Network error'));
    render(
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Could not load analytics. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('downloads CSV for the active filters and selected leads', async () => {
    await renderPage();
    const checkbox = await screen.findByRole('checkbox', { name: /Formula Lead/ });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Download CSV/ }));

    await waitFor(() => expect(downloadMock).toHaveBeenCalled());
    const path = downloadMock.mock.calls[0]?.[0] as string;
    expect(path).toContain('/reports/leads.csv?range=30d');
    expect(path).toContain(`ids=${recentLead.id}`);
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('downloads a PDF with report type and filters', async () => {
    await renderPage();
    fireEvent.change(await screen.findByLabelText('Report type'), {
      target: { value: 'PIPELINE_PERFORMANCE' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Download PDF/ }));

    await waitFor(() => expect(downloadMock).toHaveBeenCalled());
    expect(downloadMock.mock.calls[0]?.[0]).toBe('/reports/pdf');
    const init = downloadMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(init.body)) as {
      reportType: string;
      filters: { range: string };
    };
    expect(body.reportType).toBe('PIPELINE_PERFORMANCE');
    expect(body.filters.range).toBe('30d');
  });

  it('defaults the Lead Details report to the first filtered lead', async () => {
    await renderPage();
    fireEvent.change(await screen.findByLabelText('Report type'), {
      target: { value: 'LEAD_DETAILS' },
    });
    expect(screen.getByLabelText('Lead')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Download PDF/ }));
    await waitFor(() => expect(downloadMock).toHaveBeenCalled());
    const body = JSON.parse(String((downloadMock.mock.calls[0]?.[1] as RequestInit).body)) as {
      leadId: string;
    };
    expect(body.leadId).toBe(recentLead.id);
  });

  it('renders at a mobile viewport without losing sections', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    await renderPage();
    expect(await screen.findByText('Analytics and reports')).toBeInTheDocument();
    expect(screen.getByLabelText('Analytics filters')).toBeInTheDocument();
    expect(screen.getByText('Recent filtered leads')).toBeInTheDocument();
    expect(screen.getByText('Reports and exports')).toBeInTheDocument();
  });
});
