import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Download,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsFiltersBar } from '../components/analytics/AnalyticsFiltersBar.js';
import { ChartCard } from '../components/analytics/ChartCard.js';
import { ExportPanel } from '../components/analytics/ExportPanel.js';
import { KpiGrid } from '../components/analytics/KpiGrid.js';
import { PriorityBadge } from '../components/pipeline/PriorityBadge.js';
import { ToastStack } from '../components/research/ToastStack.js';
import { Button } from '../components/ui/button.js';
import { Card } from '../components/ui/card.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { useAnalytics, useAnalyticsFilterOptions } from '../hooks/useAnalytics.js';
import { useToast } from '../hooks/useToast.js';
import {
  CHART_COLORS,
  CHART_TOOLTIP_STYLE,
  STATUS_COLORS,
  formatBucket,
  formatDate,
  formatPercent,
  statusLabel,
  typeLabel,
  type AnalyticsFilters,
} from '../lib/analytics.js';
import { leadStatusClass } from '../lib/utils.js';
import { priorityLabel } from '../lib/pipeline.js';

const DEFAULT_FILTERS: AnalyticsFilters = { range: '30d' };

const axisTick = { fill: '#969696', fontSize: 11 };
const tooltipProps = {
  contentStyle: { ...CHART_TOOLTIP_STYLE },
  labelStyle: { color: '#ffffff' },
  itemStyle: { color: '#969696' },
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${leadStatusClass(status)}`}
    >
      {statusLabel(status)}
    </span>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h2 className="font-display text-[18px] leading-tight text-ink">{title}</h2>
      <p className="mt-1 text-[13px] text-muted">{description}</p>
    </div>
  );
}

function ConversionList({
  rows,
}: {
  rows: Array<{ from: string; to: string; numerator: number; denominator: number; rate: number }>;
}) {
  if (rows.length === 0) {
    return <p className="text-[12px] text-muted">No stage history in this period.</p>;
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={`${row.from}-${row.to}`}>
          <div className="flex items-baseline justify-between gap-3 text-[12px]">
            <span className="text-ink">
              {statusLabel(row.from)} <span className="text-muted">→</span> {statusLabel(row.to)}
            </span>
            <span className="font-mono text-[12px] text-accent">{formatPercent(row.rate)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-strong">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${Math.min(100, row.rate)}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-muted">
            {row.numerator} of {row.denominator} leads reached the target stage
          </p>
        </div>
      ))}
    </div>
  );
}

function MetricNote() {
  return (
    <details className="rounded-xl border border-border-strong bg-surface p-4">
      <summary className="cursor-pointer font-display text-[13px] text-ink">
        How these metrics are calculated
      </summary>
      <ul className="mt-3 grid gap-2 text-[12px] leading-5 text-muted md:grid-cols-2">
        <li>
          Date ranges use UTC calendar days and include the end date. Lead metrics use lead
          creation dates. Follow-ups and research use their own creation dates.
        </li>
        <li>
          Conversion rate = leads whose current status is Converted ÷ total leads in the range ×
          100. A rate is 0 when there are no leads.
        </li>
        <li>
          Archived leads stay in total and distribution counts. The pipeline excludes archived
          leads.
        </li>
        <li>
          Stage conversions and average stage time use LeadStatusHistory. Leads with no stored
          history are excluded, so earlier records are not given invented history.
        </li>
        <li>
          Follow-up completion rate = completed follow-ups ÷ all follow-ups created in the range.
          Overdue means pending with a due date before now.
        </li>
        <li>
          A lead can have several service categories. It counts once in each category, so category
          totals can be larger than the lead total.
        </li>
        <li>
          “Lead owner” means the user who created the lead, because the app has no separate lead
          assignee.
        </li>
        <li>
          Research totals include archived source and note records. Source and note counts use
          records created in the range on leads that match the lead filters.
        </li>
      </ul>
    </details>
  );
}

export default function AnalyticsPage() {
  const [filters, setFilters] = useState<AnalyticsFilters>(DEFAULT_FILTERS);
  const { data, loading, error, reload } = useAnalytics(filters);
  const options = useAnalyticsFilterOptions();
  const { toast, toasts, dismiss } = useToast();

  const leadTrend = useMemo(() => data?.leads.trend ?? [], [data]);
  const stageRows = useMemo(
    () =>
      (data?.pipeline.byStage ?? []).map((row) => ({
        ...row,
        name: statusLabel(row.status),
        fill: STATUS_COLORS[row.status] ?? CHART_COLORS[0],
      })),
    [data],
  );
  const priorityStageRows = useMemo(
    () =>
      (data?.pipeline.highPriorityByStage ?? []).map((row) => ({
        ...row,
        name: statusLabel(row.status),
        fill: STATUS_COLORS[row.status] ?? CHART_COLORS[0],
      })),
    [data],
  );
  const followUpStatusRows = useMemo(
    () =>
      data
        ? [
            { name: 'Pending', count: data.followUps.pending, fill: '#b01e0a' },
            { name: 'Completed', count: data.followUps.completed, fill: '#969696' },
            { name: 'Cancelled', count: data.followUps.cancelled, fill: '#78716c' },
          ]
        : [],
    [data],
  );

  return (
    <div className="space-y-6">
      <ToastStack toasts={toasts} onDismiss={dismiss} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">Analytics</p>
          <h1 className="mt-1 font-display text-[24px] leading-tight text-ink">
            Analytics and reports
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] text-muted">
            Real totals from leads, follow-ups and research. Use one date range and filter set
            across every chart.
          </p>
        </div>
        <Button size="sm" variant="secondary" asChild>
          <a href="#exports">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export a report
          </a>
        </Button>
      </div>

      <AnalyticsFiltersBar filters={filters} options={options} onChange={setFilters} />

      {error ? (
        <Card>
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2 text-danger">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <p className="text-[14px]">{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {loading || !data ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading analytics">
          <KpiGrid overview={null} loading />
          <div className="grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-[330px] rounded-xl" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <KpiGrid overview={data.overview} loading={false} />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border/60 bg-surface/60 px-3 py-2 text-[11px] text-muted">
            <span>
              Range: <span className="text-ink">{data.overview.range.label}</span>
            </span>
            <span>
              Leads: <span className="text-ink">{data.overview.totalLeads}</span>
            </span>
            <span>
              Follow-ups: <span className="text-ink">{data.overview.totalFollowUps}</span>
            </span>
            <span>
              Research records:{' '}
              <span className="text-ink">
                {data.research.totalSources + data.research.totalNotes + data.research.totalServices}
              </span>
            </span>
          </div>

          <section className="space-y-4" aria-labelledby="lead-analytics-heading">
            <div id="lead-analytics-heading">
              <SectionHeading
                title="Lead analytics"
                description="Distribution and creation trend for leads created in the selected range."
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Leads created and converted"
                description="Created uses lead creation dates. Converted uses the first stored Converted status change."
                empty={leadTrend.length === 0}
                table={{
                  caption: 'Leads created and converted by period',
                  headers: ['Period', 'Created', 'Converted'],
                  rows: leadTrend.map((row) => [
                    formatBucket(row.bucket),
                    row.created,
                    row.converted,
                  ]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={leadTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.4} vertical={false} />
                    <XAxis
                      dataKey="bucket"
                      tickFormatter={formatBucket}
                      tick={axisTick}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={20}
                    />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      {...tooltipProps}
                      labelFormatter={(value) => formatBucket(String(value))}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#969696' }} />
                    <Line
                      type="monotone"
                      dataKey="created"
                      name="Created"
                      stroke="#da291c"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="converted"
                      name="Converted"
                      stroke="#969696"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Leads by status"
                description="Every filtered lead, including archived leads."
                empty={(data.leads.totalLeads ?? 0) === 0}
                table={{
                  caption: 'Lead count by status',
                  headers: ['Status', 'Leads'],
                  rows: data.leads.byStatus.map((row) => [statusLabel(row.status), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.leads.byStatus.map((row) => ({
                      name: statusLabel(row.status),
                      count: row.count,
                      fill: STATUS_COLORS[row.status],
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={105}
                      tick={axisTick}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" radius={[0, 0, 0, 0]} barSize={14} isAnimationActive={false}>
                      {data.leads.byStatus.map((row) => (
                        <Cell key={row.status} fill={STATUS_COLORS[row.status]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Leads by priority"
                description="Priority distribution for filtered leads."
                empty={(data.leads.totalLeads ?? 0) === 0}
                table={{
                  caption: 'Lead count by priority',
                  headers: ['Priority', 'Leads'],
                  rows: data.leads.byPriority.map((row) => [priorityLabel(row.priority), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leads.byPriority.map((row) => ({ ...row, name: priorityLabel(row.priority) }))} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" fill="#da291c" radius={[0, 0, 0, 0]} barSize={38} isAnimationActive={false}>
                      {data.leads.byPriority.map((row, index) => (
                        <Cell key={row.priority} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Leads by industry"
                description="Top industries for filtered leads."
                empty={data.leads.byIndustry.length === 0}
                table={{
                  caption: 'Lead count by industry',
                  headers: ['Industry', 'Leads'],
                  rows: data.leads.byIndustry.map((row) => [row.name, row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leads.byIndustry.slice(0, 9)} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={100} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" fill="#969696" radius={[0, 0, 0, 0]} barSize={13} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Leads by service category"
                description="A lead can appear in more than one category."
                empty={data.leads.byServiceCategory.length === 0}
                table={{
                  caption: 'Lead count by service category',
                  headers: ['Service category', 'Leads'],
                  rows: data.leads.byServiceCategory.map((row) => [row.name, row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leads.byServiceCategory.slice(0, 9)} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" fill="#b01e0a" radius={[0, 0, 0, 0]} barSize={13} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Leads by location"
                description="Top locations for filtered leads."
                empty={data.leads.byLocation.length === 0}
                table={{
                  caption: 'Lead count by location',
                  headers: ['Location', 'Leads'],
                  rows: data.leads.byLocation.map((row) => [row.name, row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leads.byLocation.slice(0, 9)} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={100} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" fill="#666666" radius={[0, 0, 0, 0]} barSize={13} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            <Card padding="none">
              <div className="flex flex-col gap-1 border-b border-border-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-display text-[14px] text-ink">Recent filtered leads</h3>
                  <p className="mt-0.5 text-[12px] text-muted">The eight newest leads in this range.</p>
                </div>
                <Link to="/leads" className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline">
                  Open leads <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border-strong text-muted">
                      <th className="px-4 py-2.5 font-medium">Business</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Priority</th>
                      <th className="px-4 py-2.5 font-medium">Industry</th>
                      <th className="px-4 py-2.5 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.leads.recentLeads.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-muted">
                          No leads match these filters.
                        </td>
                      </tr>
                    ) : (
                      data.leads.recentLeads.map((lead) => (
                        <tr key={lead.id} className="border-b border-border/50 hover:bg-surface-strong/50">
                          <td className="px-4 py-2.5">
                            <Link to={`/leads/${lead.id}`} className="text-ink hover:text-accent">
                              {lead.businessName}
                            </Link>
                            {lead.isArchived ? (
                              <span className="ml-2 rounded-full border border-border-strong px-1.5 py-0.5 text-[10px] text-muted">
                                Archived
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-2.5"><StatusBadge status={lead.status} /></td>
                          <td className="px-4 py-2.5"><PriorityBadge priority={lead.priority} /></td>
                          <td className="px-4 py-2.5 text-muted">{lead.industry ?? '—'}</td>
                          <td className="px-4 py-2.5 text-muted">{formatDate(lead.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>

          <section className="space-y-4" aria-labelledby="pipeline-analytics-heading">
            <div id="pipeline-analytics-heading">
              <SectionHeading
                title="Pipeline performance"
                description="Active leads by stage, plus historical conversion and stage timing. Archived leads are excluded."
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Active leads by stage"
                description="Current stage counts for active filtered leads."
                empty={(data.pipeline.activeLeads ?? 0) === 0}
                table={{
                  caption: 'Active leads by pipeline stage',
                  headers: ['Stage', 'Leads', 'Share'],
                  rows: data.pipeline.byStage.map((row) => [
                    statusLabel(row.status),
                    row.count,
                    formatPercent(row.percentage),
                  ]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageRows} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Leads" radius={[0, 0, 0, 0]} barSize={14} isAnimationActive={false}>
                      {stageRows.map((row) => (
                        <Cell key={row.status} fill={row.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="High-priority leads by stage"
                description="High or Urgent priority only."
                empty={(data.overview.highPriorityLeads ?? 0) === 0}
                table={{
                  caption: 'High-priority leads by stage',
                  headers: ['Stage', 'High / urgent leads'],
                  rows: data.pipeline.highPriorityByStage.map((row) => [statusLabel(row.status), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityStageRows} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="High / urgent" radius={[0, 0, 0, 0]} barSize={14} isAnimationActive={false}>
                      {priorityStageRows.map((row) => (
                        <Cell key={row.status} fill={row.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card padding="sm">
                <h3 className="font-display text-[14px] text-ink">Stage conversion</h3>
                <p className="mt-1 text-[12px] leading-5 text-muted">
                  Based on stored status history. Leads without history are excluded.
                </p>
                <div className="mt-4">
                  <ConversionList rows={data.pipeline.stageConversions} />
                </div>
              </Card>

              <Card padding="none">
                <div className="border-b border-border-strong p-4">
                  <h3 className="font-display text-[14px] text-ink">Average time in stage</h3>
                  <p className="mt-1 text-[12px] text-muted">
                    Time until the next status change, or until now for the current stage.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border-strong text-muted">
                        <th className="px-4 py-2.5 font-medium">Stage</th>
                        <th className="px-4 py-2.5 font-medium">Average</th>
                        <th className="px-4 py-2.5 font-medium">Samples</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.pipeline.stageDurations.map((row) => (
                        <tr key={row.status} className="border-b border-border/50">
                          <td className="px-4 py-2.5 text-ink">{statusLabel(row.status)}</td>
                          <td className="px-4 py-2.5 text-muted">
                            {row.averageDays === null ? 'Not enough history' : `${row.averageDays} days`}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-muted">{row.samples}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </section>

          <section className="space-y-4" aria-labelledby="followup-analytics-heading">
            <div id="followup-analytics-heading">
              <SectionHeading
                title="Follow-up performance"
                description="Follow-ups created in the range, grouped by status, priority and assignee."
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Card padding="sm" className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    Completion rate
                  </p>
                  <p className="mt-1 font-display text-[22px] leading-none text-accent">
                    {formatPercent(data.followUps.completionRate)}
                  </p>
                </div>
                <TrendingUp className="h-5 w-5 text-accent" aria-hidden="true" />
              </Card>
              <Card padding="sm">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  Overdue
                </p>
                <p className="mt-1 font-display text-[22px] leading-none text-danger">
                  {data.followUps.overdue}
                </p>
              </Card>
              <Card padding="sm">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                  Upcoming
                </p>
                <p className="mt-1 font-display text-[22px] leading-none text-ink">
                  {data.followUps.upcoming}
                </p>
              </Card>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Follow-ups by status"
                description="Pending, completed and cancelled in this range."
                empty={(data.followUps.total ?? 0) === 0}
                table={{
                  caption: 'Follow-up count by status',
                  headers: ['Status', 'Follow-ups'],
                  rows: followUpStatusRows.map((row) => [row.name, row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={followUpStatusRows} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Follow-ups" radius={[0, 0, 0, 0]} barSize={42} isAnimationActive={false}>
                      {followUpStatusRows.map((row) => (
                        <Cell key={row.name} fill={row.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Follow-ups by priority"
                description="All follow-ups in the filtered set."
                empty={(data.followUps.total ?? 0) === 0}
                table={{
                  caption: 'Follow-up count by priority',
                  headers: ['Priority', 'Follow-ups'],
                  rows: data.followUps.byPriority.map((row) => [priorityLabel(row.priority), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.followUps.byPriority.map((row) => ({ ...row, name: priorityLabel(row.priority) }))} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Follow-ups" fill="#b01e0a" radius={[0, 0, 0, 0]} barSize={42} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Follow-ups by assignee"
                description="Top assignees. Unassigned work is shown as its own group."
                empty={(data.followUps.total ?? 0) === 0}
                table={{
                  caption: 'Follow-up count by assignee',
                  headers: ['Assignee', 'Follow-ups'],
                  rows: data.followUps.byAssignee.map((row) => [row.name, row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.followUps.byAssignee.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Follow-ups" fill="#da291c" radius={[0, 0, 0, 0]} barSize={13} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Follow-up activity over time"
                description="Created by creation date. Completed by completion date."
                empty={data.followUps.trend.length === 0}
                table={{
                  caption: 'Follow-ups created and completed by period',
                  headers: ['Period', 'Created', 'Completed'],
                  rows: data.followUps.trend.map((row) => [
                    formatBucket(row.bucket),
                    row.created,
                    row.completed,
                  ]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.followUps.trend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.4} vertical={false} />
                    <XAxis dataKey="bucket" tickFormatter={formatBucket} tick={axisTick} tickLine={false} axisLine={false} minTickGap={20} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} labelFormatter={(value) => formatBucket(String(value))} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#969696' }} />
                    <Line type="monotone" dataKey="created" name="Created" stroke="#da291c" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="completed" name="Completed" stroke="#969696" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </section>

          <section className="space-y-4" aria-labelledby="research-analytics-heading">
            <div id="research-analytics-heading">
              <SectionHeading
                title="Research insights"
                description="Sources, notes and service categories created in the range."
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Sources by type"
                description="All source records in the filtered set."
                empty={(data.research.totalSources ?? 0) === 0}
                table={{
                  caption: 'Source count by type',
                  headers: ['Source type', 'Sources'],
                  rows: data.research.sourcesByType.map((row) => [typeLabel(row.type), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.research.sourcesByType.map((row) => ({ ...row, name: typeLabel(row.type) }))} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Sources" fill="#969696" radius={[0, 0, 0, 0]} barSize={12} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Source verification"
                description="Verified, unverified and needing review."
                empty={(data.research.totalSources ?? 0) === 0}
                table={{
                  caption: 'Source count by verification status',
                  headers: ['Verification', 'Sources'],
                  rows: data.research.sourceVerification.map((row) => [typeLabel(row.status), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.research.sourceVerification.map((row) => ({ ...row, name: typeLabel(row.status) }))} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Sources" fill="#969696" radius={[0, 0, 0, 0]} barSize={42} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Research notes by type"
                description="Note types in the filtered set."
                empty={(data.research.totalNotes ?? 0) === 0}
                table={{
                  caption: 'Research note count by type',
                  headers: ['Note type', 'Notes'],
                  rows: data.research.notesByType.map((row) => [typeLabel(row.type), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.research.notesByType.map((row) => ({ ...row, name: typeLabel(row.type) }))} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} horizontal={false} />
                    <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={axisTick} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Notes" fill="#666666" radius={[0, 0, 0, 0]} barSize={12} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Service confidence"
                description="Confidence for assigned service categories."
                empty={(data.research.totalServices ?? 0) === 0}
                table={{
                  caption: 'Service category count by confidence',
                  headers: ['Confidence', 'Categories'],
                  rows: data.research.serviceConfidence.map((row) => [typeLabel(row.confidence), row.count]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.research.serviceConfidence.map((row) => ({ ...row, name: typeLabel(row.confidence) }))} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} tickLine={false} axisLine={false} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Categories" fill="#b01e0a" radius={[0, 0, 0, 0]} barSize={42} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Research activity over time"
                description="Created sources, notes and service assignments by period."
                empty={data.research.trend.length === 0}
                table={{
                  caption: 'Research records created by period',
                  headers: ['Period', 'Sources', 'Notes', 'Services'],
                  rows: data.research.trend.map((row) => [
                    formatBucket(row.bucket),
                    row.sources,
                    row.notes,
                    row.services,
                  ]),
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.research.trend} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#3c3c3c" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="bucket" tickFormatter={formatBucket} tick={axisTick} tickLine={false} axisLine={false} minTickGap={20} />
                    <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tooltipProps} labelFormatter={(value) => formatBucket(String(value))} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#969696' }} />
                    <Bar dataKey="sources" name="Sources" stackId="research" fill="#969696" isAnimationActive={false} />
                    <Bar dataKey="notes" name="Notes" stackId="research" fill="#666666" isAnimationActive={false} />
                    <Bar dataKey="services" name="Services" stackId="research" fill="#b01e0a" radius={[0, 0, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <Card padding="none">
                <div className="border-b border-border-strong p-4">
                  <h3 className="font-display text-[14px] text-ink">Service verification</h3>
                  <p className="mt-1 text-[12px] text-muted">Verification state for assigned categories.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border-strong text-muted">
                        <th className="px-4 py-2.5 font-medium">Verification</th>
                        <th className="px-4 py-2.5 font-medium">Categories</th>
                        <th className="px-4 py-2.5 font-medium">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.research.serviceVerification.map((row) => (
                        <tr key={row.status} className="border-b border-border/50">
                          <td className="px-4 py-2.5 text-ink">{typeLabel(row.status)}</td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-muted">{row.count}</td>
                          <td className="px-4 py-2.5 text-muted">
                            {formatPercent(
                              data.research.totalServices === 0
                                ? 0
                                : (row.count / data.research.totalServices) * 100,
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </section>

          <MetricNote />

          <ExportPanel
            filters={filters}
            options={options}
            overview={data.overview}
            leads={data.leads}
            pipeline={data.pipeline}
            followUps={data.followUps}
            research={data.research}
            toast={toast}
          />
        </>
      )}
    </div>
  );
}
