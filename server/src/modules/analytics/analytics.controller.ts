import type { Request, Response, NextFunction } from 'express';
import { analyticsFiltersSchema, analyticsExportQuerySchema, reportPdfSchema } from './analytics.schema.js';
import {
  getFilterOptions,
  getFollowUpAnalytics,
  getLeadAnalytics,
  getOverview,
  getPipelineAnalytics,
  getResearchAnalytics,
} from './analytics.service.js';
import {
  createCsvExport,
  createPdfReport,
  parseSelectedIds,
} from '../reports/reports.service.js';

function parseFilters(req: Request) {
  return analyticsFiltersSchema.parse(req.query);
}

export async function overviewHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getOverview(parseFilters(req)) });
  } catch (error) {
    next(error);
  }
}

export async function leadsAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getLeadAnalytics(parseFilters(req)) });
  } catch (error) {
    next(error);
  }
}

export async function pipelineAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getPipelineAnalytics(parseFilters(req)) });
  } catch (error) {
    next(error);
  }
}

export async function followUpsAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getFollowUpAnalytics(parseFilters(req)) });
  } catch (error) {
    next(error);
  }
}

export async function researchAnalyticsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getResearchAnalytics(parseFilters(req)) });
  } catch (error) {
    next(error);
  }
}

export async function filtersHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ data: await getFilterOptions() });
  } catch (error) {
    next(error);
  }
}

export async function csvExportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const query = analyticsExportQuerySchema.parse(req.query);
    const { ids: rawIds, ...filterFields } = query;
    const filters = analyticsFiltersSchema.parse(filterFields);
    const ids = parseSelectedIds(rawIds);
    const report =
      req.params.report === 'follow-ups.csv'
        ? 'follow-ups'
        : req.params.report === 'research.csv'
          ? 'research'
          : 'leads';
    const { csv, filename } = await createCsvExport(report, filters, ids);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  } catch (error) {
    next(error);
  }
}

export async function pdfExportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const input = reportPdfSchema.parse(req.body);
    const pdf = await createPdfReport(input);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="leadscope-${input.reportType.toLowerCase().replaceAll('_', '-')}.pdf"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  } catch (error) {
    next(error);
  }
}
