import { z } from 'zod';

export const ANALYTICS_RANGES = [
  '7d',
  '30d',
  '90d',
  'this_month',
  'prev_month',
  'this_year',
  'all',
  'custom',
] as const;

export const ANALYTICS_RANGE_LABELS: Record<(typeof ANALYTICS_RANGES)[number], string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  this_month: 'This month',
  prev_month: 'Previous month',
  this_year: 'This year',
  all: 'All time',
  custom: 'Custom range',
};

const LEAD_STATUS_ENUM = z.enum([
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
]);

const LEAD_PRIORITY_ENUM = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
const FOLLOW_UP_STATUS_ENUM = z.enum(['PENDING', 'COMPLETED', 'CANCELLED']);

export const analyticsFilterShape = {
  range: z.enum(ANALYTICS_RANGES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  industry: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  status: LEAD_STATUS_ENUM.optional(),
  priority: LEAD_PRIORITY_ENUM.optional(),
  serviceCategoryId: z.string().trim().min(1).max(100).optional(),
  researcherId: z.string().trim().min(1).max(100).optional(),
  followUpStatus: FOLLOW_UP_STATUS_ENUM.optional(),
};

function validateRange(
  data: { range?: string; from?: Date; to?: Date },
  ctx: z.RefinementCtx,
): void {
  if (data.range === 'custom') {
    if (!data.from || !data.to) {
      ctx.addIssue({
        code: 'custom',
        message: 'A custom range needs both a start and an end date',
        path: ['from'],
      });
      return;
    }
    if (data.from.getTime() > data.to.getTime()) {
      ctx.addIssue({
        code: 'custom',
        message: 'The start date must be before the end date',
        path: ['to'],
      });
    }
    return;
  }

  if (data.from || data.to) {
    ctx.addIssue({
      code: 'custom',
      message: 'Use range=custom when sending from and to dates',
      path: ['range'],
    });
  }
}

export const analyticsFiltersSchema = z
  .object(analyticsFilterShape)
  .strict()
  .superRefine(validateRange);

export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;

export const analyticsExportQuerySchema = z
  .object({
    ...analyticsFilterShape,
    ids: z.string().max(20_000).optional(),
  })
  .strict()
  .superRefine(validateRange);

export const reportTypes = [
  'LEAD_SUMMARY',
  'PIPELINE_PERFORMANCE',
  'FOLLOW_UP',
  'RESEARCH_ACTIVITY',
  'LEAD_DETAILS',
] as const;

export const reportPdfSchema = z
  .object({
    reportType: z.enum(reportTypes),
    filters: analyticsFiltersSchema.optional(),
    leadId: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reportType === 'LEAD_DETAILS' && !data.leadId) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose a lead for the Lead Details report',
        path: ['leadId'],
      });
    }
  });

export type ReportPdfInput = z.infer<typeof reportPdfSchema>;
