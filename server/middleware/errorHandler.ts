import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodType } from 'zod';
import { logger } from '../utils/logger.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required. Please sign in to continue.') {
    super(401, 'AUTHENTICATION_REQUIRED', message);
    this.name = 'AuthenticationError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied.') {
    super(403, 'FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests. Please wait a moment before retrying.') {
    super(429, 'RATE_LIMIT_EXCEEDED', message);
    this.name = 'RateLimitError';
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    public readonly service: 'gemini' | 'parallel' | 'firebase',
    message: string,
    statusCode = 502
  ) {
    super(statusCode, 'EXTERNAL_SERVICE_ERROR', message);
    this.name = 'ExternalServiceError';
  }
}

/**
 * Validates `req.body` against a Zod schema and replaces `req.body` with the parsed value.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      next(new ValidationError(issues[0]?.message || 'Invalid request payload.', issues));
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Returns a safe, user-facing error message without leaking stack traces,
 * internal file paths, API keys, or raw SDK errors.
 */
export function getSafePublicErrorMessage(err: unknown): {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
} {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      ...(err instanceof ValidationError && err.details ? { details: err.details } : {}),
    };
  }

  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({
      path: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: issues[0]?.message || 'Invalid request payload.',
      details: issues,
    };
  }

  const syntaxErr = err as { type?: string; status?: number };
  if (syntaxErr?.type === 'entity.too.large' || syntaxErr?.status === 413) {
    return {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds the maximum allowed size.',
    };
  }

  if (err instanceof SyntaxError && syntaxErr?.status === 400) {
    return {
      statusCode: 400,
      code: 'MALFORMED_JSON',
      message: 'Malformed JSON in request body.',
    };
  }

  return {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected server error occurred. Please try again.',
  };
}

/**
 * Express centralized error handler. Logs structured details internally
 * and sends a sanitized JSON response to the client.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const safe = getSafePublicErrorMessage(err);

  logger.error('Request failed', {
    method: req.method,
    path: req.path,
    statusCode: safe.statusCode,
    code: safe.code,
    error: err instanceof Error ? err : new Error(String(err)),
  });

  if (res.headersSent) {
    return;
  }

  res.status(safe.statusCode).json({
    error: safe.message,
    code: safe.code,
    ...(safe.details ? { details: safe.details } : {}),
  });
}
