import express, { Express, NextFunction, Request, Response } from 'express';
import { analyzeRouter } from './routes/analyze.js';
import { geminiFeaturesRouter } from './routes/geminiFeatures.js';
import { isGeminiConfigured, PRIMARY_GEMINI_MODEL } from './services/gemini.js';
import { isParallelConfigured } from './services/parallelSearch.js';
import { apiCorsAndSecurityMiddleware } from './middleware/cors.js';
import {
  createAuthMiddleware,
  getFirebaseAuthDiagnostics,
  TokenVerifier,
  verifyFirebaseIdToken,
} from './middleware/auth.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';

export interface CreateApiAppOptions {
  tokenVerifier?: TokenVerifier;
  disableRateLimiting?: boolean;
}

/**
 * Creates and configures the Express API application with security middleware,
 * route-scoped payload limits, Firebase ID token verification, rate limiting,
 * and centralized error handling.
 */
export function createApiApp(options: CreateApiAppOptions = {}): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const verifyToken = options.tokenVerifier ?? verifyFirebaseIdToken;
  const requireAuth = createAuthMiddleware(verifyToken);
  const limiters = createRateLimiters(Boolean(options.disableRateLimiting));

  // CORS & Security Headers for all API endpoints
  app.use('/api', apiCorsAndSecurityMiddleware);

  // Route-scoped body size limits:
  // - /api/transcribe permits up to 10MB base64 audio payloads
  // - All other /api routes strictly enforce 256KB max payload
  const transcribeJsonParser = express.json({ limit: '10mb' });
  const defaultJsonParser = express.json({ limit: '256kb' });
  const defaultUrlEncodedParser = express.urlencoded({ limit: '256kb', extended: true });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/transcribe') {
      transcribeJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, (err) => {
      if (err) {
        next(err);
        return;
      }
      defaultUrlEncodedParser(req, res, next);
    });
  });

  // General API rate limit
  app.use('/api', limiters.generalApiLimiter);

  // Public health check endpoint (never exposes secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'PERMITTRON API',
      timestamp: new Date().toISOString(),
      firebase: getFirebaseAuthDiagnostics(),
      integrations: {
        gemini: {
          configured: isGeminiConfigured(),
          model: PRIMARY_GEMINI_MODEL,
        },
        parallel: {
          configured: isParallelConfigured(),
          sdk: 'parallel-web',
        },
      },
    });
  });

  // Protected AI & Permitting endpoints (require valid Firebase ID token)
  app.use('/api/analyze', requireAuth, limiters.analyzeLimiter);
  app.use('/api/analyze/stream', requireAuth, limiters.analyzeLimiter);
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') {
      next();
      return;
    }
    if (
      req.path === '/maps-grounding' ||
      req.path === '/chat' ||
      req.path === '/transcribe'
    ) {
      requireAuth(req, res, (authErr?: unknown) => {
        if (authErr) {
          next(authErr);
          return;
        }
        limiters.aiFeaturesLimiter(req, res, next);
      });
      return;
    }
    next();
  });

  app.use('/api', analyzeRouter);
  app.use('/api', geminiFeaturesRouter);

  // Return 404 JSON for unmatched API routes rather than falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API endpoint not found.',
      code: 'NOT_FOUND',
    });
  });

  // Centralized sanitized error handler
  app.use(errorHandler);

  return app;
}
