import type { ErrorRequestHandler, Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/app-error.js';

export interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
  };
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  const requestId = (_req as Request & { requestId?: string }).requestId;

  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const path = issue.path.join('.') || 'request';
      (details[path] ??= []).push(issue.message);
    }
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details,
        ...(requestId ? { requestId } : {}),
      },
    } as ErrorBody);
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    } as ErrorBody);
    return;
  }

  const isOperational = err instanceof AppError && err.isOperational;
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const code = err instanceof AppError ? err.code : 'INTERNAL_SERVER_ERROR';
  const message = isOperational ? err.message : 'An unexpected error occurred';

  console.error('[LeadScope] Unhandled error:', err);

  if (!isOperational) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message,
        ...(requestId ? { requestId } : {}),
      },
    } as ErrorBody);
    return;
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(requestId ? { requestId } : {}),
    },
  } as ErrorBody);
}

export function notFoundHandler(_req: Request, res: Response) {
  const requestId = (_req as Request & { requestId?: string }).requestId;
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found',
      ...(requestId ? { requestId } : {}),
    },
  } as ErrorBody);
}
