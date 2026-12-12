import { z } from 'zod';

const PASSWORD_ERROR =
  'Password must be at least 12 characters and include uppercase, lowercase, a number and a symbol';

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must not exceed 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address')
    .max(255, 'Email must not exceed 255 characters'),
  password: z
    .string()
    .min(12, 'Password must be at least 12 characters')
    .max(128, 'Password must not exceed 128 characters')
    .regex(/[A-Z]/, PASSWORD_ERROR)
    .regex(/[a-z]/, PASSWORD_ERROR)
    .regex(/[0-9]/, PASSWORD_ERROR)
    .regex(/[^A-Za-z0-9]/, PASSWORD_ERROR),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address'),
  password: z.string(),
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().optional(),
});
