import {
  Archive,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  Flame,
  Globe,
  Link2,
  Percent,
  ShieldCheck,
  Timer,
  TriangleAlert,
} from 'lucide-react';
import type { KpiOverview } from '../../lib/analytics.js';
import { Card } from '../ui/card.js';
import { Skeleton } from '../ui/skeleton.js';
import { cn } from '../../lib/utils.js';

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ElementType;
  tone?: 'default' | 'accent' | 'warning' | 'danger';
}) {
  return (
    <Card padding="none" className="min-w-0 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase leading-4 tracking-[0.16em] text-muted">
            {label}
          </p>
          <p className="mt-1.5 font-display text-[24px] leading-none text-ink">{value}</p>
        </div>
        <span
          className={cn(
            'rounded-lg p-2',
            tone === 'accent'
              ? 'bg-accent/10 text-accent'
              : tone === 'warning'
                ? 'bg-warning/10 text-warning'
                : tone === 'danger'
                  ? 'bg-danger/10 text-danger'
                  : 'bg-surface-strong text-muted',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-4 text-muted">{detail}</p>
    </Card>
  );
}

export function KpiGrid({
  overview,
  loading,
}: {
  overview: KpiOverview | null;
  loading: boolean;
}) {
  if (loading || !overview) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, index) => (
          <Skeleton key={index} className="h-[108px] rounded-xl" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Total leads',
      value: overview.totalLeads,
      detail: `${overview.activeLeads} active · ${overview.archivedLeads} archived`,
      icon: Globe,
    },
    {
      label: 'Active leads',
      value: overview.activeLeads,
      detail: 'Not archived',
      icon: ClipboardList,
      tone: 'accent' as const,
    },
    {
      label: 'Archived leads',
      value: overview.archivedLeads,
      detail: 'Included in total leads',
      icon: Archive,
    },
    {
      label: 'Converted leads',
      value: overview.convertedLeads,
      detail: 'Current status is Converted',
      icon: BadgeCheck,
      tone: 'accent' as const,
    },
    {
      label: 'Conversion rate',
      value: `${overview.conversionRate}%`,
      detail: 'Converted ÷ total leads',
      icon: Percent,
      tone: 'accent' as const,
    },
    {
      label: 'High / urgent',
      value: overview.highPriorityLeads,
      detail: 'Priority High or Urgent',
      icon: Flame,
      tone: 'warning' as const,
    },
    {
      label: 'Pending follow-ups',
      value: overview.pendingFollowUps,
      detail: 'Status is Pending',
      icon: CalendarClock,
    },
    {
      label: 'Overdue follow-ups',
      value: overview.overdueFollowUps,
      detail: 'Pending and past due',
      icon: TriangleAlert,
      tone: 'danger' as const,
    },
    {
      label: 'Completed follow-ups',
      value: overview.completedFollowUps,
      detail: 'Status is Completed',
      icon: CheckCircle2,
    },
    {
      label: 'Research sources',
      value: overview.totalSources,
      detail: 'All source records',
      icon: Link2,
    },
    {
      label: 'Verified sources',
      value: overview.verifiedSources,
      detail: 'Verification is Verified',
      icon: ShieldCheck,
      tone: 'accent' as const,
    },
    {
      label: 'Research notes',
      value: overview.totalNotes,
      detail: 'All research notes',
      icon: FileText,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {cards.map((card) => (
        <KpiCard key={card.label} {...card} />
      ))}
      <span className="sr-only">
        <Timer aria-hidden="true" /> Metrics use actual database records.
      </span>
    </div>
  );
}
