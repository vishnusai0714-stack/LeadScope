import PDFDocument from 'pdfkit';
import { describeFilters, type FollowUpAnalytics, type KpiOverview, type LeadAnalytics, type PipelineAnalytics, type ResearchAnalytics, type ResolvedRange } from '../analytics/analytics.service.js';
import type { AnalyticsFilters } from '../analytics/analytics.schema.js';
import type { reportTypes } from '../analytics/analytics.schema.js';

export interface LeadDetailPdfData {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  description: string | null;
  status: string;
  priority: string;
  isArchived: boolean;
  ownerName: string;
  ownerEmail: string;
  createdAt: Date;
  updatedAt: Date;
  services: string[];
  sources: Array<{ name: string; type: string; verification: string; date: string }>;
  notes: Array<{ title: string; type: string; verification: string; date: string }>;
  followUps: Array<{ title: string; status: string; priority: string; dueAt: string }>;
  history: Array<{
    previousStatus: string | null;
    newStatus: string;
    reason: string | null;
    changedAt: string;
    changedBy: string;
  }>;
}

export interface PdfReportContext {
  reportType: (typeof reportTypes)[number];
  filters: AnalyticsFilters;
  range: ResolvedRange;
  overview: KpiOverview;
  leadAnalytics?: LeadAnalytics;
  pipelineAnalytics?: PipelineAnalytics;
  followUpAnalytics?: FollowUpAnalytics;
  researchAnalytics?: ResearchAnalytics;
  leadDetail?: LeadDetailPdfData;
}

const INK = '#292524';
const MUTED = '#78716c';
const LINE = '#e7e5e4';
const FILL = '#f5f5f4';
const ACCENT = '#0f766e';
const PAGE_BOTTOM = 758;
const LEFT = 40;
const CONTENT_WIDTH = 515;

const TITLES: Record<(typeof reportTypes)[number], string> = {
  LEAD_SUMMARY: 'Lead Summary Report',
  PIPELINE_PERFORMANCE: 'Pipeline Performance Report',
  FOLLOW_UP: 'Follow-up Report',
  RESEARCH_ACTIVITY: 'Research Activity Report',
  LEAD_DETAILS: 'Lead Details Report',
};

function dateTime(value: string | Date): string {
  return new Date(value).toLocaleString('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function dateOnly(value: string | Date): string {
  return new Date(value).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function text(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

function label(value: string): string {
  return value.replaceAll('_', ' ');
}

function ensureSpace(doc: PDFKit.PDFDocument, y: number, needed: number): number {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  return 40;
}

function section(doc: PDFKit.PDFDocument, y: number, title: string): number {
  y = ensureSpace(doc, y, 34);
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(12).text(title, LEFT, y);
  y += 20;
  doc.moveTo(LEFT, y).lineTo(LEFT + CONTENT_WIDTH, y).strokeColor(LINE).lineWidth(1).stroke();
  return y + 12;
}

function paragraph(doc: PDFKit.PDFDocument, y: number, value: string, color = MUTED): number {
  y = ensureSpace(doc, y, 14);
  doc.fillColor(color).font('Helvetica').fontSize(8.5).text(value, LEFT, y, {
    width: CONTENT_WIDTH,
    lineGap: 2,
  });
  return doc.y + 8;
}

function metrics(
  doc: PDFKit.PDFDocument,
  y: number,
  items: Array<{ label: string; value: string | number }>,
): number {
  const columns = 3;
  const gap = 8;
  const width = (CONTENT_WIDTH - gap * (columns - 1)) / columns;
  const height = 44;
  const rows = Math.ceil(items.length / columns);
  for (let row = 0; row < rows; row += 1) {
    y = ensureSpace(doc, y, height + gap);
    for (let column = 0; column < columns; column += 1) {
      const item = items[row * columns + column];
      if (!item) continue;
      const x = LEFT + column * (width + gap);
      doc.save();
      doc.roundedRect(x, y, width, height, 4).fillColor(FILL).fill();
      doc.restore();
      doc.fillColor(MUTED).font('Helvetica').fontSize(7).text(item.label.toUpperCase(), x + 8, y + 7, {
        width: width - 16,
        ellipsis: true,
      });
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(14).text(String(item.value), x + 8, y + 21, {
        width: width - 16,
        ellipsis: true,
      });
    }
    y += height + gap;
  }
  return y;
}

function tableHeader(doc: PDFKit.PDFDocument, y: number, headers: string[], widths: number[]): number {
  doc.save();
  doc.rect(LEFT, y, CONTENT_WIDTH, 20).fillColor(INK).fill();
  doc.restore();
  let x = LEFT;
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.5);
  headers.forEach((header, index) => {
    const width = widths[index] ?? 0;
    doc.text(header, x + 4, y + 6, { width: width - 8, ellipsis: true, lineBreak: false });
    x += width;
  });
  return y + 20;
}

function drawTable(
  doc: PDFKit.PDFDocument,
  y: number,
  headers: string[],
  widths: number[],
  rows: Array<Array<string | number | null | undefined>>,
): number {
  y = ensureSpace(doc, y, 48);
  y = tableHeader(doc, y, headers, widths);
  if (rows.length === 0) {
    doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(
      'No matching records for this report.',
      LEFT + 4,
      y + 8,
    );
    return y + 28;
  }
  let rowIndex = 0;
  for (const row of rows) {
    if (y + 21 > PAGE_BOTTOM) {
      doc.addPage();
      y = 40;
      y = tableHeader(doc, y, headers, widths);
    }
    if (rowIndex % 2 === 1) {
      doc.save();
      doc.rect(LEFT, y, CONTENT_WIDTH, 20).fillColor(FILL).fill();
      doc.restore();
    }
    let x = LEFT;
    doc.fillColor(INK).font('Helvetica').fontSize(7.5);
    row.forEach((cell, index) => {
      const width = widths[index] ?? 0;
      doc.text(text(cell), x + 4, y + 6, {
        width: width - 8,
        height: 12,
        ellipsis: true,
        lineBreak: false,
      });
      x += width;
    });
    doc.moveTo(LEFT, y + 20).lineTo(LEFT + CONTENT_WIDTH, y + 20).strokeColor(LINE).lineWidth(0.5).stroke();
    y += 20;
    rowIndex += 1;
  }
  return y + 10;
}

function bars(
  doc: PDFKit.PDFDocument,
  y: number,
  rows: Array<{ label: string; value: number }>,
): number {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const labelWidth = 130;
  const barWidth = 300;
  for (const row of rows) {
    y = ensureSpace(doc, y, 18);
    doc.fillColor(INK).font('Helvetica').fontSize(8).text(label(row.label), LEFT, y + 3, {
      width: labelWidth,
      ellipsis: true,
      lineBreak: false,
    });
    doc.save();
    doc.rect(LEFT + labelWidth, y + 4, barWidth, 9).fillColor(FILL).fill();
    doc.rect(LEFT + labelWidth, y + 4, Math.max(1, (row.value / max) * barWidth), 9).fillColor(ACCENT).fill();
    doc.restore();
    doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(String(row.value), LEFT + labelWidth + barWidth + 8, y + 3);
    y += 18;
  }
  return y + 8;
}

function empty(doc: PDFKit.PDFDocument, y: number): number {
  return paragraph(doc, y, 'No records match the applied date range and filters.');
}

function renderLeadSummary(doc: PDFKit.PDFDocument, ctx: PdfReportContext, startY: number): void {
  let y = startY;
  const leads = ctx.leadAnalytics;
  y = metrics(doc, y, [
    { label: 'Total leads', value: ctx.overview.totalLeads },
    { label: 'Active', value: ctx.overview.activeLeads },
    { label: 'Archived', value: ctx.overview.archivedLeads },
    { label: 'Converted', value: ctx.overview.convertedLeads },
    { label: 'Conversion rate', value: `${ctx.overview.conversionRate}%` },
    { label: 'High / urgent', value: ctx.overview.highPriorityLeads },
  ]);
  y = section(doc, y, 'Lead distribution');
  if (!leads || leads.totalLeads === 0) {
    y = empty(doc, y);
  } else {
    const half = Math.floor((CONTENT_WIDTH - 20) / 2);
    y = tableHeader(doc, y, ['Status', 'Leads'], [half, CONTENT_WIDTH - half]);
    for (const row of leads.byStatus) {
      if (y + 20 > PAGE_BOTTOM) {
        doc.addPage();
        y = tableHeader(doc, 40, ['Status', 'Leads'], [half, CONTENT_WIDTH - half]);
      }
      doc.fillColor(INK).font('Helvetica').fontSize(8).text(label(row.status), LEFT + 4, y + 6);
      doc.text(String(row.count), LEFT + half + 4, y + 6);
      y += 20;
    }
    y += 12;
    y = tableHeader(doc, y, ['Priority', 'Leads'], [half, CONTENT_WIDTH - half]);
    for (const row of leads.byPriority) {
      if (y + 20 > PAGE_BOTTOM) {
        doc.addPage();
        y = tableHeader(doc, 40, ['Priority', 'Leads'], [half, CONTENT_WIDTH - half]);
      }
      doc.fillColor(INK).font('Helvetica').fontSize(8).text(label(row.priority), LEFT + 4, y + 6);
      doc.text(String(row.count), LEFT + half + 4, y + 6);
      y += 20;
    }
    y += 12;
    y = section(doc, y, 'Leads by industry');
    y = drawTable(
      doc,
      y,
      ['Industry', 'Leads'],
      [CONTENT_WIDTH - 80, 80],
      leads.byIndustry.map((row) => [row.name, row.count]),
    );
  }

  y = section(doc, y, 'Recent leads');
  y = drawTable(
    doc,
    y,
    ['Business', 'Status', 'Priority', 'Industry', 'Created'],
    [200, 85, 65, 100, 65],
    (leads?.recentLeads ?? []).map((lead) => [
      lead.businessName,
      label(lead.status),
      lead.priority,
      lead.industry,
      dateOnly(lead.createdAt),
    ]),
  );
}

function renderPipeline(doc: PDFKit.PDFDocument, ctx: PdfReportContext, startY: number): void {
  const data = ctx.pipelineAnalytics;
  let y = startY;
  y = metrics(doc, y, [
    { label: 'Active leads', value: data?.activeLeads ?? 0 },
    { label: 'Archived excluded', value: data?.archivedExcluded ?? 0 },
    { label: 'Leads with history', value: data?.historicalLeads ?? 0 },
  ]);
  y = section(doc, y, 'Stage distribution');
  if (!data || data.activeLeads === 0) {
    y = empty(doc, y);
  } else {
    y = bars(
      doc,
      y,
      data.byStage.map((row) => ({ label: label(row.status), value: row.count })),
    );
    y = section(doc, y, 'Stage performance');
    y = drawTable(
      doc,
      y,
      ['Stage', 'Leads', 'Share', 'High / urgent', 'Avg days', 'Samples'],
      [155, 55, 55, 85, 80, 60],
      data.byStage.map((row) => {
        const duration = data.stageDurations.find((item) => item.status === row.status);
        const high = data.highPriorityByStage.find((item) => item.status === row.status);
        return [
          label(row.status),
          row.count,
          `${row.percentage}%`,
          high?.count ?? 0,
          duration?.averageDays === null || duration?.averageDays === undefined
            ? '—'
            : duration.averageDays,
          duration?.samples ?? 0,
        ];
      }),
    );
  }

  y = section(doc, y, 'Conversion between stages');
  y = paragraph(
    doc,
    y,
    'Rates use LeadStatusHistory. A lead counts as reaching a stage when a stored history row entered it. Leads without history are excluded, so no historical data is invented.',
  );
  y = drawTable(
    doc,
    y,
    ['From', 'To', 'Reached target', 'Reached source', 'Rate'],
    [130, 130, 90, 90, 75],
    (data?.stageConversions ?? []).map((row) => [
      label(row.from),
      label(row.to),
      row.numerator,
      row.denominator,
      `${row.rate}%`,
    ]),
  );
}

function renderFollowUps(doc: PDFKit.PDFDocument, ctx: PdfReportContext, startY: number): void {
  const data = ctx.followUpAnalytics;
  let y = startY;
  y = metrics(doc, y, [
    { label: 'Follow-ups', value: data?.total ?? 0 },
    { label: 'Pending', value: data?.pending ?? 0 },
    { label: 'Overdue', value: data?.overdue ?? 0 },
    { label: 'Completed', value: data?.completed ?? 0 },
    { label: 'Cancelled', value: data?.cancelled ?? 0 },
    { label: 'Completion rate', value: `${data?.completionRate ?? 0}%` },
  ]);
  y = section(doc, y, 'Status overview');
  y = bars(doc, y, [
    { label: 'Pending', value: data?.pending ?? 0 },
    { label: 'Completed', value: data?.completed ?? 0 },
    { label: 'Cancelled', value: data?.cancelled ?? 0 },
    { label: 'Overdue', value: data?.overdue ?? 0 },
  ]);
  y = section(doc, y, 'Follow-ups by priority');
  y = drawTable(
    doc,
    y,
    ['Priority', 'Follow-ups'],
    [CONTENT_WIDTH - 80, 80],
    (data?.byPriority ?? []).map((row) => [label(row.priority), row.count]),
  );
  y = section(doc, y, 'Follow-ups by assignee');
  y = drawTable(
    doc,
    y,
    ['Assignee', 'Email', 'Follow-ups'],
    [170, 265, 80],
    (data?.byAssignee ?? []).map((row) => [row.name, row.email, row.count]),
  );
  y = section(doc, y, 'Activity over time');
  y = paragraph(doc, y, 'Created uses the follow-up creation date. Completed uses the stored completion date.');
  y = drawTable(
    doc,
    y,
    ['Period', 'Created', 'Completed'],
    [CONTENT_WIDTH - 160, 80, 80],
    (data?.trend ?? []).map((row) => [row.bucket, row.created, row.completed]),
  );
}

function renderResearch(doc: PDFKit.PDFDocument, ctx: PdfReportContext, startY: number): void {
  const data = ctx.researchAnalytics;
  let y = startY;
  y = metrics(doc, y, [
    { label: 'Sources', value: data?.totalSources ?? 0 },
    { label: 'Verified sources', value: data?.verifiedSources ?? 0 },
    { label: 'Research notes', value: data?.totalNotes ?? 0 },
    { label: 'Service categories', value: data?.totalServices ?? 0 },
  ]);
  y = section(doc, y, 'Source types');
  y = bars(
    doc,
    y,
    (data?.sourcesByType ?? []).map((row) => ({ label: label(row.type), value: row.count })),
  );
  y = section(doc, y, 'Sources by type');
  y = drawTable(
    doc,
    y,
    ['Source type', 'Sources'],
    [CONTENT_WIDTH - 80, 80],
    (data?.sourcesByType ?? []).map((row) => [label(row.type), row.count]),
  );
  y = section(doc, y, 'Source verification');
  y = drawTable(
    doc,
    y,
    ['Verification', 'Sources'],
    [CONTENT_WIDTH - 80, 80],
    (data?.sourceVerification ?? []).map((row) => [label(row.status), row.count]),
  );
  y = section(doc, y, 'Research notes by type');
  y = drawTable(
    doc,
    y,
    ['Note type', 'Notes'],
    [CONTENT_WIDTH - 80, 80],
    (data?.notesByType ?? []).map((row) => [label(row.type), row.count]),
  );
  y = section(doc, y, 'Service confidence');
  y = drawTable(
    doc,
    y,
    ['Confidence', 'Categories'],
    [CONTENT_WIDTH - 80, 80],
    (data?.serviceConfidence ?? []).map((row) => [label(row.confidence), row.count]),
  );
  y = section(doc, y, 'Research activity over time');
  y = drawTable(
    doc,
    y,
    ['Period', 'Sources', 'Notes', 'Services'],
    [CONTENT_WIDTH - 180, 60, 60, 60],
    (data?.trend ?? []).map((row) => [row.bucket, row.sources, row.notes, row.services]),
  );
}

function renderLeadDetails(doc: PDFKit.PDFDocument, ctx: PdfReportContext, startY: number): void {
  const lead = ctx.leadDetail;
  if (!lead) {
    empty(doc, startY);
    return;
  }
  let y = startY;
  y = section(doc, y, 'Lead information');
  y = drawTable(
    doc,
    y,
    ['Field', 'Value'],
    [150, CONTENT_WIDTH - 150],
    [
      ['Business name', lead.businessName],
      ['Website', lead.website],
      ['Industry', lead.industry],
      ['Location', lead.location],
      ['Status', label(lead.status)],
      ['Priority', lead.priority],
      ['Archived', lead.isArchived ? 'Yes' : 'No'],
      ['Owner', `${lead.ownerName} (${lead.ownerEmail})`],
      ['Created', dateTime(lead.createdAt)],
      ['Updated', dateTime(lead.updatedAt)],
      ['Description', lead.description],
    ],
  );
  y = section(doc, y, 'Service categories');
  y = drawTable(doc, y, ['Category'], [CONTENT_WIDTH], lead.services.map((name) => [name]));
  y = section(doc, y, 'Research sources');
  y = drawTable(
    doc,
    y,
    ['Source', 'Type', 'Verification', 'Date'],
    [220, 115, 90, 90],
    lead.sources.slice(0, 20).map((source) => [
      source.name,
      label(source.type),
      label(source.verification),
      dateOnly(source.date),
    ]),
  );
  y = section(doc, y, 'Research notes');
  y = drawTable(
    doc,
    y,
    ['Note', 'Type', 'Verification', 'Date'],
    [220, 115, 90, 90],
    lead.notes.slice(0, 20).map((note) => [
      note.title,
      label(note.type),
      label(note.verification),
      dateOnly(note.date),
    ]),
  );
  y = section(doc, y, 'Follow-ups');
  y = drawTable(
    doc,
    y,
    ['Title', 'Status', 'Priority', 'Due'],
    [260, 90, 75, 90],
    lead.followUps.map((followUp) => [
      followUp.title,
      followUp.status,
      followUp.priority,
      dateTime(followUp.dueAt),
    ]),
  );
  y = section(doc, y, 'Status history');
  y = drawTable(
    doc,
    y,
    ['From', 'To', 'Changed by', 'Changed at', 'Reason'],
    [95, 95, 140, 110, 75],
    lead.history.map((entry) => [
      entry.previousStatus ? label(entry.previousStatus) : '—',
      label(entry.newStatus),
      entry.changedBy,
      dateTime(entry.changedAt),
      entry.reason,
    ]),
  );
}

function render(doc: PDFKit.PDFDocument, ctx: PdfReportContext): void {
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(22).text(TITLES[ctx.reportType], LEFT, 40, {
    width: CONTENT_WIDTH,
  });
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(9).text('LEADSCOPE ANALYTICS', LEFT, 70);
  doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(
    `Generated ${dateTime(new Date())} UTC`,
    LEFT,
    86,
  );
  doc.moveTo(LEFT, 104).lineTo(LEFT + CONTENT_WIDTH, 104).strokeColor(ACCENT).lineWidth(2).stroke();
  let y = 112;
  y = paragraph(doc, y, `Date range and filters: ${describeFilters(ctx.filters, ctx.range)}`);

  if (ctx.reportType === 'LEAD_SUMMARY') renderLeadSummary(doc, { ...ctx }, y);
  else if (ctx.reportType === 'PIPELINE_PERFORMANCE') renderPipeline(doc, { ...ctx }, y);
  else if (ctx.reportType === 'FOLLOW_UP') renderFollowUps(doc, { ...ctx }, y);
  else if (ctx.reportType === 'RESEARCH_ACTIVITY') renderResearch(doc, { ...ctx }, y);
  else renderLeadDetails(doc, { ...ctx }, y);
}

export async function generatePdfReport(ctx: PdfReportContext): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
    bufferPages: true,
    info: {
      Title: TITLES[ctx.reportType],
      Author: 'LeadScope',
      Subject: 'LeadScope analytics report',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  render(doc, ctx);

  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index += 1) {
    doc.switchToPage(range.start + index);
    doc.moveTo(LEFT, 785).lineTo(LEFT + CONTENT_WIDTH, 785).strokeColor(LINE).lineWidth(0.5).stroke();
    doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
      `LeadScope · ${TITLES[ctx.reportType]} · Page ${index + 1} of ${range.count}`,
      LEFT,
      790,
      { width: CONTENT_WIDTH, align: 'center', lineBreak: false },
    );
  }

  doc.end();
  return finished;
}
