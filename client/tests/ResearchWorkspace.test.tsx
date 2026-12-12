import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { SourcesSection } from '../src/components/research/SourcesSection.tsx';
import { NotesSection } from '../src/components/research/NotesSection.tsx';
import { ServicesSection } from '../src/components/research/ServicesSection.tsx';
import { ActivitySection } from '../src/components/research/ActivitySection.tsx';
import { ResearchSummaryStrip } from '../src/components/research/ResearchSummary.tsx';
import { api } from '../src/lib/api.ts';
import type {
  LeadService,
  LeadSource,
  ResearchActivityItem,
  ResearchNote,
  ResearchSummary,
  ServiceCategory,
} from '../src/lib/research.ts';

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

const postMock = api.post as unknown as ReturnType<typeof vi.fn>;
const patchMock = api.patch as unknown as ReturnType<typeof vi.fn>;
const delMock = api.del as unknown as ReturnType<typeof vi.fn>;

const ADMIN = { id: 'admin-1', role: 'ADMIN' };
const noop = () => undefined;

const user = { id: 'admin-1', email: 'admin@example.com', fullName: 'Admin', role: 'ADMIN' as const };

const source: LeadSource = {
  id: 'source-1',
  leadId: 'lead-1',
  sourceName: 'Company about page',
  sourceType: 'COMPANY_WEBSITE',
  sourceUrl: 'https://acme.example.com/about',
  description: 'Lists three services.',
  researchedAt: '2026-12-01T09:30:00.000Z',
  verificationStatus: 'UNVERIFIED',
  verifiedAt: null,
  verifiedById: null,
  createdById: 'admin-1',
  isArchived: false,
  archivedAt: null,
  createdAt: '2026-12-01T09:30:00.000Z',
  updatedAt: '2026-12-01T09:30:00.000Z',
  createdBy: user,
  verifiedBy: null,
};

const note: ResearchNote = {
  id: 'note-1',
  leadId: 'lead-1',
  title: 'Homepage has no service list',
  content: 'The homepage describes the company but not the services it sells.',
  noteType: 'WEBSITE_OBSERVATION',
  verificationStatus: 'UNVERIFIED',
  createdById: 'admin-1',
  updatedById: null,
  isArchived: false,
  archivedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  createdBy: user,
  updatedBy: null,
};

const categories: ServiceCategory[] = [
  {
    id: 'cat-1',
    name: 'Website Development',
    slug: 'website-development',
    description: 'Build or rebuild a business website.',
    isActive: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'cat-2',
    name: 'UI/UX Design',
    slug: 'ui-ux-design',
    description: 'Design or improve a digital interface.',
    isActive: true,
    createdAt: '2026-12-01T09:00:01.000Z',
    updatedAt: '2026-12-01T09:00:01.000Z',
  },
  {
    id: 'cat-3',
    name: 'Software Development',
    slug: 'software-development',
    description: 'Build custom software.',
    isActive: true,
    createdAt: '2026-12-01T09:00:02.000Z',
    updatedAt: '2026-12-01T09:00:02.000Z',
  },
  {
    id: 'cat-4',
    name: 'AI Solutions',
    slug: 'ai-solutions',
    description: 'Apply AI tools to a business process.',
    isActive: true,
    createdAt: '2026-12-01T09:00:03.000Z',
    updatedAt: '2026-12-01T09:00:03.000Z',
  },
];

const service: LeadService = {
  id: 'service-1',
  leadId: 'lead-1',
  serviceCategoryId: 'cat-1',
  assessment: 'The mobile site is hard to use.',
  confidence: 'MEDIUM',
  verificationStatus: 'UNVERIFIED',
  createdById: 'admin-1',
  createdAt: '2026-12-01T11:00:00.000Z',
  updatedAt: '2026-12-01T11:00:00.000Z',
  createdBy: user,
  serviceCategory: categories[0],
};

const summary: ResearchSummary = {
  leadId: 'lead-1',
  totalSources: 3,
  verifiedSources: 1,
  unverifiedSources: 1,
  sourcesNeedingReview: 1,
  totalNotes: 2,
  notesRequiringVerification: 2,
  assignedServiceCategories: 1,
  verifiedServiceCategories: 0,
  lastResearchActivity: '2026-12-01T11:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Sources section', () => {
  it('shows a source with type, status and URL', () => {
    render(
      <SourcesSection
        leadId="lead-1"
        sources={[source]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    expect(screen.getByText('Company about page')).toBeInTheDocument();
    expect(screen.getByText(/Company website/)).toBeInTheDocument();
    expect(screen.getByText('Unverified')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /acme.example.com\/about/ })).toBeInTheDocument();
  });

  it('shows an empty state when there are no sources', () => {
    render(
      <SourcesSection
        leadId="lead-1"
        sources={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    expect(screen.getByText('No sources yet')).toBeInTheDocument();
  });

  it('adds a source through the form', async () => {
    postMock.mockResolvedValue({ data: { source } });
    const onChanged = vi.fn();
    const toast = vi.fn();

    render(
      <SourcesSection
        leadId="lead-1"
        sources={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={toast}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add source/i }));
    fireEvent.change(screen.getByLabelText('Source name'), {
      target: { value: 'LinkedIn company page' },
    });
    fireEvent.change(screen.getByLabelText('Source type'), {
      target: { value: 'LINKEDIN' },
    });
    fireEvent.change(screen.getByLabelText('Source URL'), {
      target: { value: 'https://linkedin.com/company/acme' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith(
        '/leads/lead-1/sources',
        expect.objectContaining({
          sourceName: 'LinkedIn company page',
          sourceType: 'LINKEDIN',
          sourceUrl: 'https://linkedin.com/company/acme',
        }),
      );
    });
    expect(onChanged).toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Source added' }));
  });

  it('shows an inline error for an invalid URL', async () => {
    render(
      <SourcesSection
        leadId="lead-1"
        sources={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add source/i }));
    fireEvent.change(screen.getByLabelText('Source name'), { target: { value: 'Bad link' } });
    fireEvent.change(screen.getByLabelText('Source URL'), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));

    expect(screen.getByText('Enter a valid http or https URL.')).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it('edits a source', async () => {
    patchMock.mockResolvedValue({ data: { source } });
    const onChanged = vi.fn();

    render(
      <SourcesSection
        leadId="lead-1"
        sources={[source]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText('Source name'), {
      target: { value: 'Updated about page' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));

    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith(
        '/leads/lead-1/sources/source-1',
        expect.objectContaining({ sourceName: 'Updated about page' }),
      );
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('verifies a source and marks it for review', async () => {
    patchMock.mockResolvedValue({ data: { source } });
    const onChanged = vi.fn();

    render(
      <SourcesSection
        leadId="lead-1"
        sources={[source]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Verify/i }));
    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith('/leads/lead-1/sources/source-1/verification', {
        verificationStatus: 'VERIFIED',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Needs review/i }));
    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith('/leads/lead-1/sources/source-1/verification', {
        verificationStatus: 'NEEDS_REVIEW',
      });
    });
    expect(onChanged).toHaveBeenCalledTimes(2);
  });

  it('archives a source after confirmation', async () => {
    delMock.mockResolvedValue({ data: { source } });
    const onChanged = vi.fn();

    render(
      <SourcesSection
        leadId="lead-1"
        sources={[source]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Archive/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));

    await waitFor(() => {
      expect(delMock).toHaveBeenCalledWith('/leads/lead-1/sources/source-1');
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('hides edit controls for records created by another user', () => {
    render(
      <SourcesSection
        leadId="lead-1"
        sources={[source]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={{ id: 'researcher-2', role: 'RESEARCHER' }}
        toast={noop}
      />,
    );

    expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Verify/i })).not.toBeInTheDocument();
  });

  it('renders loading and error states', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <SourcesSection
        leadId="lead-1"
        sources={[]}
        loading
        error={null}
        onRetry={onRetry}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );
    expect(screen.queryByText('No sources yet')).not.toBeInTheDocument();

    rerender(
      <SourcesSection
        leadId="lead-1"
        sources={[]}
        loading={false}
        error="Could not load sources."
        onRetry={onRetry}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );
    expect(screen.getByText('Could not load sources.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('Research notes section', () => {
  it('lists a note with type, author and status', () => {
    render(
      <NotesSection
        leadId="lead-1"
        notes={[note]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    expect(screen.getByText('Homepage has no service list')).toBeInTheDocument();
    expect(screen.getByText(/Website observation/)).toBeInTheDocument();
    expect(screen.getByText(/By Admin/)).toBeInTheDocument();
  });

  it('shows an empty state', () => {
    render(
      <NotesSection
        leadId="lead-1"
        notes={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );
    expect(screen.getByText('No research notes yet')).toBeInTheDocument();
  });

  it('adds a note', async () => {
    postMock.mockResolvedValue({ data: { note } });
    const onChanged = vi.fn();

    render(
      <NotesSection
        leadId="lead-1"
        notes={[]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add note/i }));
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'New observation' },
    });
    fireEvent.change(screen.getByLabelText('Note type'), {
      target: { value: 'TECHNOLOGY_OBSERVATION' },
    });
    fireEvent.change(screen.getByLabelText('Content'), {
      target: { value: 'The site runs on an older platform.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/leads/lead-1/notes', {
        title: 'New observation',
        content: 'The site runs on an older platform.',
        noteType: 'TECHNOLOGY_OBSERVATION',
      });
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('edits a note and changes verification', async () => {
    patchMock.mockResolvedValue({ data: { note } });
    const onChanged = vi.fn();

    render(
      <NotesSection
        leadId="lead-1"
        notes={[note]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText('Content'), {
      target: { value: 'A clearer description of the gap.' },
    });
    fireEvent.change(screen.getByLabelText('Verification'), {
      target: { value: 'VERIFIED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));

    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith(
        '/leads/lead-1/notes/note-1',
        expect.objectContaining({
          content: 'A clearer description of the gap.',
          verificationStatus: 'VERIFIED',
        }),
      );
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('marks a note for review', async () => {
    patchMock.mockResolvedValue({ data: { note } });
    render(
      <NotesSection
        leadId="lead-1"
        notes={[note]}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Needs review/i }));
    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith('/leads/lead-1/notes/note-1', {
        verificationStatus: 'NEEDS_REVIEW',
      });
    });
  });
});

describe('Services section', () => {
  it('lists all four categories and the assigned state', () => {
    render(
      <ServicesSection
        leadId="lead-1"
        services={[service]}
        categories={categories}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={noop}
        user={ADMIN}
        toast={noop}
      />,
    );

    for (const category of categories) {
      expect(screen.getAllByText(category.name).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Potential opportunity')).toBeInTheDocument();
    expect(screen.getByText('The mobile site is hard to use.')).toBeInTheDocument();
  });

  it('assigns a category with confidence and assessment', async () => {
    postMock.mockResolvedValue({ data: { service } });
    const onChanged = vi.fn();

    render(
      <ServicesSection
        leadId="lead-1"
        services={[]}
        categories={categories}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Assign' })[0]);
    fireEvent.change(screen.getByLabelText('Service category'), {
      target: { value: 'cat-1' },
    });
    fireEvent.change(screen.getByLabelText('Confidence'), {
      target: { value: 'HIGH' },
    });
    fireEvent.change(screen.getByLabelText('Assessment'), {
      target: { value: 'Strong fit for a rebuild.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Assign category' }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith('/leads/lead-1/services', {
        serviceCategoryId: 'cat-1',
        assessment: 'Strong fit for a rebuild.',
        confidence: 'HIGH',
      });
    });
    expect(onChanged).toHaveBeenCalled();
  });

  it('updates confidence and verification', async () => {
    patchMock.mockResolvedValue({ data: { service } });
    const onChanged = vi.fn();

    render(
      <ServicesSection
        leadId="lead-1"
        services={[service]}
        categories={categories}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText('Confidence'), {
      target: { value: 'HIGH' },
    });
    fireEvent.change(screen.getByLabelText('Verification'), {
      target: { value: 'VERIFIED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith(
        '/leads/lead-1/services/service-1',
        expect.objectContaining({ confidence: 'HIGH', verificationStatus: 'VERIFIED' }),
      );
    });
  });

  it('removes an assignment after confirmation', async () => {
    delMock.mockResolvedValue({ data: { removed: true } });
    const onChanged = vi.fn();

    render(
      <ServicesSection
        leadId="lead-1"
        services={[service]}
        categories={categories}
        loading={false}
        error={null}
        onRetry={noop}
        onChanged={onChanged}
        user={ADMIN}
        toast={noop}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    await waitFor(() => {
      expect(delMock).toHaveBeenCalledWith('/leads/lead-1/services/service-1');
    });
    expect(onChanged).toHaveBeenCalled();
  });
});

describe('Research summary', () => {
  it('shows real counts and verification progress', () => {
    render(<ResearchSummaryStrip summary={summary} loading={false} />);

    expect(screen.getByText('Sources')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('1 verified · 1 need review')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('1 of 3 sources verified')).toBeInTheDocument();
  });

  it('shows an empty summary without activity', () => {
    render(
      <ResearchSummaryStrip
        summary={{
          ...summary,
          totalSources: 0,
          verifiedSources: 0,
          unverifiedSources: 0,
          sourcesNeedingReview: 0,
          totalNotes: 0,
          notesRequiringVerification: 0,
          assignedServiceCategories: 0,
          verifiedServiceCategories: 0,
          lastResearchActivity: null,
        }}
        loading={false}
      />,
    );

    expect(screen.getByText('No research recorded')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });
});

describe('Research activity', () => {
  const activity: ResearchActivityItem[] = [
    {
      id: 'a1',
      kind: 'SOURCE',
      action: 'SOURCE_CREATED',
      label: 'Source added: Company about page',
      detail: 'COMPANY_WEBSITE',
      actorEmail: 'admin@example.com',
      occurredAt: '2026-12-01T09:30:00.000Z',
    },
    {
      id: 'a2',
      kind: 'NOTE',
      action: 'NOTE_CREATED',
      label: 'Note added: Homepage has no service list',
      detail: 'WEBSITE_OBSERVATION',
      actorEmail: 'admin@example.com',
      occurredAt: '2026-12-01T10:00:00.000Z',
    },
  ];

  it('lists derived events', () => {
    render(
      <ActivitySection activity={activity} loading={false} error={null} onRetry={noop} />,
    );

    expect(screen.getByText('Source added: Company about page')).toBeInTheDocument();
    expect(screen.getByText('Note added: Homepage has no service list')).toBeInTheDocument();
    expect(screen.getAllByText(/admin@example.com/).length).toBe(2);
  });

  it('shows an empty state', () => {
    render(<ActivitySection activity={[]} loading={false} error={null} onRetry={noop} />);
    expect(screen.getByText('No research activity yet')).toBeInTheDocument();
  });
});
