import { z } from 'zod';

export const SOURCE_TYPES = [
  'COMPANY_WEBSITE',
  'LINKEDIN',
  'BUSINESS_DIRECTORY',
  'SEARCH_ENGINE',
  'SOCIAL_MEDIA',
  'NEWS_ARTICLE',
  'REFERRAL',
  'OTHER',
] as const;

export const VERIFICATION_STATUSES = ['UNVERIFIED', 'VERIFIED', 'NEEDS_REVIEW'] as const;

export const NOTE_TYPES = [
  'GENERAL',
  'BUSINESS_OVERVIEW',
  'WEBSITE_OBSERVATION',
  'TECHNOLOGY_OBSERVATION',
  'SERVICE_OPPORTUNITY',
  'VERIFICATION_REQUIRED',
] as const;

export const SERVICE_CONFIDENCES = ['LOW', 'MEDIUM', 'HIGH'] as const;

export const sourceTypeSchema = z.enum(SOURCE_TYPES);
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export const noteTypeSchema = z.enum(NOTE_TYPES);
export const serviceConfidenceSchema = z.enum(SERVICE_CONFIDENCES);

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Empty strings from HTML forms become null so optional fields stay optional. */
function emptyToNull(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? null : value;
}

const optionalUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(2048, 'URL must be at most 2048 characters')
    .refine(isHttpUrl, 'Enter a valid http or https URL')
    .nullable()
    .optional(),
);

function optionalText(max: number, message: string) {
  return z.preprocess(
    emptyToNull,
    z.string().trim().max(max, message).nullable().optional(),
  );
}

const optionalResearchDate = z.preprocess(
  emptyToNull,
  z.coerce.date({ message: 'Enter a valid research date' }).nullable().optional(),
);

export const sourceCreateSchema = z
  .object({
    sourceName: z
      .string()
      .trim()
      .min(2, 'Source name must be at least 2 characters')
      .max(200, 'Source name must be at most 200 characters'),
    sourceType: sourceTypeSchema,
    sourceUrl: optionalUrl,
    description: optionalText(2000, 'Description must be at most 2000 characters'),
    researchedAt: optionalResearchDate,
  })
  .strict();

export const sourceUpdateSchema = z
  .object({
    sourceName: z.string().trim().min(2).max(200).optional(),
    sourceType: sourceTypeSchema.optional(),
    sourceUrl: optionalUrl,
    description: optionalText(2000, 'Description must be at most 2000 characters'),
    researchedAt: optionalResearchDate,
  })
  .strict();

export const sourceVerificationSchema = z
  .object({
    verificationStatus: verificationStatusSchema,
  })
  .strict();

export const sourceListQuerySchema = z
  .object({
    includeArchived: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  })
  .strict();

export const noteCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(200, 'Title must be at most 200 characters'),
    content: z
      .string()
      .trim()
      .min(1, 'Note content is required')
      .max(20000, 'Note content must be at most 20000 characters'),
    noteType: noteTypeSchema.default('GENERAL'),
  })
  .strict();

export const noteUpdateSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200).optional(),
    content: z.string().trim().min(1, 'Note content is required').max(20000).optional(),
    noteType: noteTypeSchema.optional(),
    verificationStatus: verificationStatusSchema.optional(),
  })
  .strict();

export const serviceCreateSchema = z
  .object({
    serviceCategoryId: z.string().min(1, 'Choose a service category').max(64),
    assessment: optionalText(2000, 'Assessment must be at most 2000 characters'),
    confidence: serviceConfidenceSchema.default('LOW'),
  })
  .strict();

export const serviceUpdateSchema = z
  .object({
    assessment: optionalText(2000, 'Assessment must be at most 2000 characters'),
    confidence: serviceConfidenceSchema.optional(),
    verificationStatus: verificationStatusSchema.optional(),
  })
  .strict();

export type SourceCreateData = z.output<typeof sourceCreateSchema>;
export type SourceUpdateData = z.output<typeof sourceUpdateSchema>;
export type NoteCreateData = z.output<typeof noteCreateSchema>;
export type NoteUpdateData = z.output<typeof noteUpdateSchema>;
export type ServiceCreateData = z.output<typeof serviceCreateSchema>;
export type ServiceUpdateData = z.output<typeof serviceUpdateSchema>;
export type VerificationStatusValue = z.output<typeof verificationStatusSchema>;
