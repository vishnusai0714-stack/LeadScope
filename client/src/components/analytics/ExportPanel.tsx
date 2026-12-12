import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { api, ApiErrorClass } from '../../lib/api.js';
import {
  REPORT_TYPES,
  analyticsQuery,
  filterSummary,
  type AnalyticsFilterOptions,
  type AnalyticsFilters,
  type FollowUpAnalytics,
  type KpiOverview,
  type LeadAnalytics,
  type PipelineAnalytics,
  type ReportType,
  type ResearchAnalytics,
} from '../../lib/analytics.js';
import type { ToastInput } from '../../hooks/useToast.js';
import { Button } from '../ui/button.js';
import { Card } from '../ui/card.js';

const inputClass =
  'h-9 w-full rounded-md border border-border-strong bg-surface px-2.5 text-[12px] text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent';

function triggerDownload(blob: Blob, filename: string): void {
  if (typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function csvPath(reportType: ReportType): string {
  if (reportType === 'FOLLOW_UP') return '/reports/follow-ups.csv';
  if (reportType === 'RESEARCH_ACTIVITY') return '/reports/research.csv';
  return '/reports/leads.csv';
}

export function ExportPanel({
  filters,
  options,
  overview,
  leads,
  pipeline,
  followUps,
  research,
  toast,
}: {
  filters: AnalyticsFilters;
  options: AnalyticsFilterOptions | null;
  overview: KpiOverview | null;
  leads: LeadAnalytics | null;
  pipeline: PipelineAnalytics | null;
  followUps: FollowUpAnalytics | null;
  research: ResearchAnalytics | null;
  toast: (input: ToastInput) => void;
}) {
  const [reportType, setReportType] = useState<ReportType>('LEAD_SUMMARY');
  const [selected, setSelected] = useState<string[]>([]);
  const [leadId, setLeadId] = useState('');
  const [working, setWorking] = useState<'CSV' | 'PDF' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const query = analyticsQuery(filters);
  const recentLeads = leads?.recentLeads ?? [];
  const usesLeadSelection =
    reportType === 'LEAD_SUMMARY' ||
    reportType === 'PIPELINE_PERFORMANCE' ||
    reportType === 'LEAD_DETAILS';

  useEffect(() => {
    setSelected([]);
  }, [query]);

  useEffect(() => {
    setLeadId((current) => {
      if (current && recentLeads.some((lead) => lead.id === current)) return current;
      return recentLeads[0]?.id ?? '';
    });
  }, [recentLeads]);

  const matchingCount = useMemo(() => {
    if (reportType === 'FOLLOW_UP') return followUps?.total ?? 0;
    if (reportType === 'RESEARCH_ACTIVITY') {
      return (research?.totalSources ?? 0) + (research?.totalNotes ?? 0) + (research?.totalServices ?? 0);
    }
    if (reportType === 'PIPELINE_PERFORMANCE') return pipeline?.activeLeads ?? 0;
    if (reportType === 'LEAD_DETAILS') return leadId ? 1 : 0;
    return overview?.totalLeads ?? 0;
  }, [reportType, overview, pipeline, followUps, research, leadId]);

  const activeFilters = filterSummary(filters, options);
  const noRecords = matchingCount === 0;
  const selectedCsvCount =
    usesLeadSelection && reportType !== 'LEAD_DETAILS' ? selected.length : 0;

  function toggleLead(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  const previewRows = useMemo(() => {
    if (reportType === 'FOLLOW_UP') {
      return [
        ['Follow-ups in scope', String(followUps?.total ?? 0)],
        ['Pending', String(followUps?.pending ?? 0)],
        ['Completed', String(followUps?.completed ?? 0)],
        ['Overdue', String(followUps?.overdue ?? 0)],
      ];
    }
    if (reportType === 'RESEARCH_ACTIVITY') {
      return [
        ['Sources', String(research?.totalSources ?? 0)],
        ['Verified sources', String(research?.verifiedSources ?? 0)],
        ['Research notes', String(research?.totalNotes ?? 0)],
        ['Service categories', String(research?.totalServices ?? 0)],
      ];
    }
    if (reportType === 'PIPELINE_PERFORMANCE') {
      return [
        ['Active leads', String(pipeline?.activeLeads ?? 0)],
        ['Archived excluded', String(pipeline?.archivedExcluded ?? 0)],
        ['Leads with history', String(pipeline?.historicalLeads ?? 0)],
      ];
    }
    if (reportType === 'LEAD_DETAILS') {
      const selectedLead = recentLeads.find((lead) => lead.id === leadId);
      return [
        ['Lead', selectedLead?.businessName ?? 'Choose a lead'],
        ['Status', selectedLead?.status ?? '—'],
        ['Priority', selectedLead?.priority ?? '—'],
        ['Created', selectedLead ? new Date(selectedLead.createdAt).toLocaleDateString() : '—'],
      ];
    }
    return [
      ['Total leads', String(overview?.totalLeads ?? 0)],
      ['Active', String(overview?.activeLeads ?? 0)],
      ['Archived', String(overview?.archivedLeads ?? 0)],
      ['Converted', String(overview?.convertedLeads ?? 0)],
    ];
  }, [reportType, overview, pipeline, followUps, research, recentLeads, leadId]);

  async function runDownload(format: 'CSV' | 'PDF') {
    if (noRecords || working) return;
    setWorking(format);
    setError(null);
    const csvIds =
      reportType === 'LEAD_DETAILS'
        ? leadId
          ? [leadId]
          : undefined
        : selectedCsvCount > 0
          ? selected
          : undefined;
    const downloadCount = format === 'CSV' && csvIds ? csvIds.length : matchingCount;

    try {
      let result;
      if (format === 'CSV') {
        const params = new URLSearchParams(query);
        if (csvIds && csvIds.length > 0) params.set('ids', csvIds.join(','));
        result = await api.download(`${csvPath(reportType)}?${params.toString()}`);
      } else {
        result = await api.download('/reports/pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reportType,
            filters,
            ...(reportType === 'LEAD_DETAILS' && leadId ? { leadId } : {}),
          }),
        });
      }
      triggerDownload(result.blob, result.filename);
      toast({
        title: format === 'PDF' ? 'PDF report ready' : 'CSV export ready',
        description: `${downloadCount} record${downloadCount === 1 ? '' : 's'} included. ${activeFilters}`,
        variant: 'success',
      });
    } catch (err: unknown) {
      const message =
        err instanceof ApiErrorClass ? err.message : 'The download could not be created.';
      setError(message);
      toast({
        title: 'Export failed',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setWorking(null);
    }
  }

  return (
    <Card padding="md" id="exports" className="scroll-mt-24">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-[17px] leading-tight text-ink">Reports and exports</h2>
          <p className="mt-1 text-[13px] text-muted">
            Every download uses the filters above. Select leads only when you want a smaller
            export.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border-strong bg-surface-strong px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          {matchingCount} matching record{matchingCount === 1 ? '' : 's'}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label
              htmlFor="report-type"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted"
            >
              Report type
            </label>
            <select
              id="report-type"
              className={inputClass}
              value={reportType}
              onChange={(event) => setReportType(event.target.value as ReportType)}
            >
              {REPORT_TYPES.map((report) => (
                <option key={report.value} value={report.value}>
                  {report.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-muted">
              {REPORT_TYPES.find((report) => report.value === reportType)?.description}
            </p>
          </div>

          {reportType === 'LEAD_DETAILS' ? (
            <div>
              <label
                htmlFor="report-lead"
                className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-muted"
              >
                Lead
              </label>
              <select
                id="report-lead"
                className={inputClass}
                value={leadId}
                onChange={(event) => setLeadId(event.target.value)}
              >
                {recentLeads.length === 0 ? <option value="">No leads in scope</option> : null}
                {recentLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.businessName}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-muted">
                Choose from the latest filtered leads.
              </p>
            </div>
          ) : null}

          {usesLeadSelection && reportType !== 'LEAD_DETAILS' ? (
            <fieldset>
              <legend className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                Selected leads (CSV only, optional)
              </legend>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-border-strong p-2">
                {recentLeads.length === 0 ? (
                  <p className="p-2 text-[12px] text-muted">No leads in scope.</p>
                ) : (
                  recentLeads.map((lead) => (
                    <label
                      key={lead.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[12px] text-ink/90 hover:bg-surface-strong"
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-[var(--accent)]"
                        checked={selected.includes(lead.id)}
                        onChange={() => toggleLead(lead.id)}
                      />
                      <span className="min-w-0 flex-1 truncate">{lead.businessName}</span>
                      <span className="font-mono text-[10px] text-muted">{lead.status}</span>
                    </label>
                  ))
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-muted">
                Selection applies to CSV. Leave all unchecked to export every matching lead.
              </p>
            </fieldset>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={noRecords || working !== null}
              onClick={() => void runDownload('CSV')}
            >
              {working === 'CSV' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )}
              Download CSV
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={noRecords || working !== null || (reportType === 'LEAD_DETAILS' && !leadId)}
              onClick={() => void runDownload('PDF')}
            >
              {working === 'PDF' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              Download PDF
            </Button>
          </div>
          {noRecords ? (
            <p className="text-[12px] text-warning" role="status">
              No records match these filters. Change the filters to export.
            </p>
          ) : null}
          {error ? (
            <p className="text-[12px] text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="rounded-lg border border-border/70 bg-surface-strong/30 p-3">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3 className="font-display text-[13px] text-ink">Export preview</h3>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-muted">Filters: {activeFilters}</p>
          <dl className="mt-3 divide-y divide-border/50">
            {previewRows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[12px] text-muted">{label}</dt>
                <dd className="truncate text-[12px] font-medium text-ink">{value}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 py-1.5">
              <dt className="text-[12px] text-muted">Matching records</dt>
              <dd className="text-[12px] font-medium text-accent">{matchingCount}</dd>
            </div>
            {selectedCsvCount > 0 ? (
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[12px] text-muted">Selected for CSV</dt>
                <dd className="text-[12px] font-medium text-ink">{selectedCsvCount}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-3 border-t border-border/50 pt-2 text-[10px] leading-4 text-muted">
            CSV files use UTF-8 and protect cells from spreadsheet formulas. PDF files include the
            report title, filters, generation date and page numbers.
          </p>
        </div>
      </div>
    </Card>
  );
}
