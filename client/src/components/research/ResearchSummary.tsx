import { Card } from '../ui/card.js';
import { Skeleton } from '../ui/skeleton.js';
import { formatActivityDate, type ResearchSummary as Summary } from '../../lib/research.js';

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-[110px]">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-[20px] leading-none text-ink">{value}</p>
      <p className="mt-1 text-[12px] leading-4 text-muted">{hint}</p>
    </div>
  );
}

export function ResearchSummaryStrip({
  summary,
  loading,
}: {
  summary: Summary | null;
  loading: boolean;
}) {
  if (loading || !summary) {
    return (
      <Card padding="none">
        <div className="flex flex-wrap gap-8 p-5">
          <Skeleton className="h-12 w-24" />
          <Skeleton className="h-12 w-24" />
          <Skeleton className="h-12 w-24" />
          <Skeleton className="h-12 w-32" />
        </div>
      </Card>
    );
  }

  const progress =
    summary.totalSources > 0
      ? Math.round((summary.verifiedSources / summary.totalSources) * 100)
      : 0;

  return (
    <Card padding="none">
      <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Metric
            label="Sources"
            value={String(summary.totalSources)}
            hint={`${summary.verifiedSources} verified · ${summary.sourcesNeedingReview} need review`}
          />
          <Metric
            label="Notes"
            value={String(summary.totalNotes)}
            hint={
              summary.totalNotes === 0
                ? 'No notes yet'
                : `${summary.notesRequiringVerification} need verification`
            }
          />
          <Metric
            label="Services"
            value={String(summary.assignedServiceCategories)}
            hint={`${summary.verifiedServiceCategories} verified ${
              summary.verifiedServiceCategories === 1 ? 'opportunity' : 'opportunities'
            }`}
          />
          <Metric
            label="Last activity"
            value={
              summary.lastResearchActivity
                ? formatActivityDate(summary.lastResearchActivity)
                : 'None'
            }
            hint={summary.lastResearchActivity ? 'Research updated' : 'No research recorded'}
          />
        </div>

        <div className="w-full lg:w-[220px]">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
              Source verification
            </p>
            <p className="font-mono text-[11px] text-ink">{progress}%</p>
          </div>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-strong"
            role="progressbar"
            aria-label="Verified sources"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-[12px] text-muted">
            {summary.verifiedSources} of {summary.totalSources}{' '}
            {summary.totalSources === 1 ? 'source' : 'sources'} verified
          </p>
        </div>
      </div>
    </Card>
  );
}
