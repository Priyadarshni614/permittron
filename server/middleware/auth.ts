import { NextFunction, Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { getApps, initializeApp, App as FirebaseAdminApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AuthenticationError } from './errorHandler.js';
import { isOriginAllowed, resolveRequestHost } from './cors.js';
import { logger } from '../utils/logger.js';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

let cachedAdminApp: FirebaseAdminApp | null = null;

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }

  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(raw) as { projectId?: string };
      if (parsed.projectId) {
        return parsed.projectId;
      }
    }
  } catch (err) {
    logger.warn('Could not read firebase-applet-config.json for projectId', {
      error: err instanceof Error ? err : new Error(String(err)),
    });
  }

  return '';
}

function getFirebaseAdminApp(): FirebaseAdminApp {
  if (cachedAdminApp) return cachedAdminApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedAdminApp = existing[0];
    return cachedAdminApp;
  }

  const projectId = resolveFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase projectId is not configured for token verification.');
  }

  // Initialize with projectId ONLY (no service account or IAM-dependent calls)
  cachedAdminApp = initializeApp({ projectId });
  return cachedAdminApp;
}

/**
 * Default Firebase ID token verifier using `firebase-admin/auth`.
 * Uses stateless JWT signature verification (`verifyIdToken(token)` without `checkRevoked`)
 * so it requires no IAM permissions.
 */
export const verifyFirebaseIdToken: TokenVerifier = async (idToken: string) => {
  const adminApp = getFirebaseAdminApp();
  const decoded = await getAuth(adminApp).verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    email: decoded.email,
    emailVerified: decoded.email_verified,
  };
};

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : null;
}

/**
 * Express middleware that requires a valid Firebase ID token in the
 * `Authorization: Bearer <token>` header.
 */
export function createAuthMiddleware(verifier: TokenVerifier = verifyFirebaseIdToken) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      next(new AuthenticationError('Authentication required. Please sign in with Google to run this request.'));
      return;
    }

    try {
      const user = await verifier(token);
      (req as AuthenticatedRequest).user = user;
      next();
    } catch (err) {
      logger.warn('Firebase token verification failed', {
        path: req.path,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      next(new AuthenticationError('Your session token is invalid or expired. Please sign in again.'));
    }
  };
}

/**
 * Authenticates an incoming WebSocket upgrade request (`/live`) by verifying:
 * 1. Allowed request Origin header
 * 2. Valid Firebase ID token via Authorization header or `?token=` query parameter
 */
export async function authenticateWsRequest(
  req: http.IncomingMessage,
  verifier: TokenVerifier = verifyFirebaseIdToken
): Promise<AuthenticatedUser> {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const hostHeader = resolveRequestHost(
    typeof req.headers.host === 'string' ? req.headers.host : undefined,
    req.headers['x-forwarded-host']
  );

  if (!originHeader || !isOriginAllowed(originHeader, hostHeader)) {
    throw new AuthenticationError('WebSocket origin rejected.');
  }

  let token = extractBearerToken(req.headers.authorization);
  if (!token && req.url) {
    try {
      const parsed = new URL(req.url, `http://${hostHeader || 'localhost'}`);
      token = parsed.searchParams.get('token');
    } catch {
      token = null;
    }
  }

  if (!token) {
    throw new AuthenticationError('WebSocket authentication token is required.');
  }

  return verifier(token);
}
