import type { RequestHandler } from 'express';
import type { ZodSchema, ZodTypeAny } from 'zod';
import { AppError } from './app-error.js';

export function parseInput(schema: ZodTypeAny): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const path = issue.path.join('.') || 'body';
        (details[path] ??= []).push(issue.message);
      }
      throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', true, details);
    }

    req.body = result.data;
    next();
  };
}

// Type helper so route handlers can reference inferred input type.
export type InferInput<T extends ZodSchema<any>> = T extends ZodSchema<infer O>
  ? O
  : never;
