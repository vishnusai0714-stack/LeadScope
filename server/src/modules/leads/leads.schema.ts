import { z } from 'zod';
import type { LeadStatus } from './leads.service.js';

const LEAD_STATUS_ENUM = z.enum([
  'NEW',
  'RESEARCHING',
  'REVIEWED',
  'CONTACTED',
  'FOLLOW_UP_REQUIRED',
  'CONVERTED',
  'NOT_RELEVANT',
]);

export const LEAD_PRIORITY_ENUM = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

const BUSINESS_NAME_MIN = 3;
const BUSINESS_NAME_MAX = 300;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalWebsite = z
  .union([
    z
      .string()
      .trim()
      .max(500, 'Website must be at most 500 characters')
      .refine(isHttpUrl, 'Enter a valid http or https website URL'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((value) => (value === '' ? null : value));

export const leadCreateSchema = z.object({
  businessName: z
    .string()
    .min(BUSINESS_NAME_MIN, `Business name must be at least ${BUSINESS_NAME_MIN} characters`)
    .max(BUSINESS_NAME_MAX, `Business name must be at most ${BUSINESS_NAME_MAX} characters`),
  website: optionalWebsite,
  industry: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  description: z.string().max(5000).optional(),
  status: LEAD_STATUS_ENUM.optional(),
  priority: LEAD_PRIORITY_ENUM.optional(),
  // Set only after the user explicitly continues past a duplicate warning.
  allowDuplicate: z.boolean().optional(),
});

export const leadUpdateSchema = z.object({
  businessName: z.string().min(BUSINESS_NAME_MIN).max(BUSINESS_NAME_MAX).nullable().optional(),
  website: optionalWebsite,
  industry: z.string().max(200).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  status: LEAD_STATUS_ENUM.nullable().optional(),
  priority: LEAD_PRIORITY_ENUM.nullable().optional(),
  priorityReason: z.string().trim().max(500).nullable().optional(),
  // Set only after the user explicitly continues past a duplicate warning.
  allowDuplicate: z.boolean().optional(),
});

export const updateLeadStatusSchema = z
  .object({
    status: LEAD_STATUS_ENUM,
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateLeadPrioritySchema = z
  .object({
    priority: LEAD_PRIORITY_ENUM,
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const listLeadsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().max(500).optional(),
  status: LEAD_STATUS_ENUM.optional(),
  priority: LEAD_PRIORITY_ENUM.optional(),
  industry: z.string().max(200).optional(),
  location: z.string().max(200).optional(),
  sort: z.enum(['newest', 'oldest', 'priority', 'name']).optional(),
  includeArchived: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
});

// Shared type helpers used by both schema and controller.
// The service function params must expose the exact field types
// (nullable for updates, optional for filters). We mirror those here so the
// controller can construct the call without type narrowing workarounds.
export interface LeadUpdateDto {
  businessName?: string | null;
  website?: string | null;
  industry?: string | null;
  location?: string | null;
  description?: string | null;
  status?: string | null;
  priority?: string | null;
  priorityReason?: string | null;
  allowDuplicate?: boolean | null;
}

export interface ListLeadsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: LeadStatus;
  priority?: string;
  industry?: string;
  location?: string;
  sort?: 'newest' | 'oldest' | 'priority' | 'name';
  includeArchived?: boolean;
}

// Input types for schema output (used by handlers that destructure parsed.data).
export type LeadCreateInput = z.input<typeof leadCreateSchema>;
export type LeadStatusInput = z.input<typeof LEAD_STATUS_ENUM>;
export type LeadPriorityValue = z.infer<typeof LEAD_PRIORITY_ENUM>;
