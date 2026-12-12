import { z } from 'zod';

export const FOLLOW_UP_STATUS_ENUM = z.enum(['PENDING', 'COMPLETED', 'CANCELLED']);
export const FOLLOW_UP_PRIORITY_ENUM = z.enum(['LOW', 'MEDIUM', 'HIGH']);

const optionalDescription = z.string().trim().max(2000).nullable().optional();
const optionalAssignee = z.string().trim().min(1).max(100).nullable().optional();

export const followUpCreateSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    description: optionalDescription,
    dueAt: z.coerce.date({ message: 'Enter a valid due date' }),
    priority: FOLLOW_UP_PRIORITY_ENUM.default('MEDIUM'),
    assignedToId: optionalAssignee,
  })
  .strict();

export const followUpUpdateSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200).optional(),
    description: optionalDescription,
    dueAt: z.coerce.date({ message: 'Enter a valid due date' }).optional(),
    priority: FOLLOW_UP_PRIORITY_ENUM.optional(),
    assignedToId: optionalAssignee,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const followUpListSchema = z
  .object({
    status: FOLLOW_UP_STATUS_ENUM.optional(),
    priority: FOLLOW_UP_PRIORITY_ENUM.optional(),
    assignedToId: z.string().trim().min(1).max(100).optional(),
    leadId: z.string().trim().min(1).max(100).optional(),
    upcoming: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    overdue: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    includeArchived: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
  })
  .strict()
  .refine((data) => !(data.upcoming && data.overdue), {
    message: 'Choose upcoming or overdue, not both',
    path: ['upcoming'],
  })
  .refine((data) => !(data.from && data.to) || data.from <= data.to, {
    message: 'The start date must be before the end date',
    path: ['to'],
  });

export type FollowUpCreateData = z.infer<typeof followUpCreateSchema>;
export type FollowUpUpdateData = z.infer<typeof followUpUpdateSchema>;
export type FollowUpListParams = z.infer<typeof followUpListSchema>;
