import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request } from 'express';
import { AuthenticatedRequest } from './auth.js';

function resolveClientKey(req: Request): string {
  const authed = (req as AuthenticatedRequest).user;
  if (authed?.uid) {
    return `uid:${authed.uid}`;
  }
  return `ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`;
}

export interface ApiRateLimiters {
  generalApiLimiter: ReturnType<typeof rateLimit>;
  analyzeLimiter: ReturnType<typeof rateLimit>;
  aiFeaturesLimiter: ReturnType<typeof rateLimit>;
}

export function createRateLimiters(disabled = false): ApiRateLimiters {
  const noopSkip = () => disabled;

  const generalApiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: noopSkip,
    message: {
      error: 'Too many API requests. Please wait before retrying.',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });

  const analyzeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    keyGenerator: resolveClientKey,
    standardHeaders: true,
    legacyHeaders: false,
    skip: noopSkip,
    message: {
      error: 'Analysis rate limit reached. Please wait a minute before starting another feasibility analysis.',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });

  const aiFeaturesLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    keyGenerator: resolveClientKey,
    standardHeaders: true,
    legacyHeaders: false,
    skip: noopSkip,
    message: {
      error: 'AI feature rate limit reached. Please wait a moment before sending another request.',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });

  return {
    generalApiLimiter,
    analyzeLimiter,
    aiFeaturesLimiter,
  };
}
