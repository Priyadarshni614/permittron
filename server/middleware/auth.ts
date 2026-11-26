import { NextFunction, Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { getApps, initializeApp, App as FirebaseAdminApp } from 'firebase-admin/app';
import { DecodedIdToken, getAuth } from 'firebase-admin/auth';
import { AuthenticationError } from './errorHandler.js';
import { isOriginAllowed, resolveRequestHost } from './cors.js';
import { logger } from '../utils/logger.js';
import bundledFirebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export interface FirebaseAuthDiagnostics {
  projectId: string;
  envOverrideMismatch: boolean;
}

let cachedAdminApp: FirebaseAdminApp | null = null;
let loggedProjectMismatch = false;

function readClientConfigProjectId(): string {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(raw) as { projectId?: string };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch (err) {
    logger.warn('Could not read firebase-applet-config.json from cwd for projectId', {
      error: err instanceof Error ? err : new Error(String(err)),
    });
  }

  const bundled = bundledFirebaseConfig as { projectId?: string };
  if (typeof bundled.projectId === 'string' && bundled.projectId.trim()) {
    return bundled.projectId.trim();
  }

  return '';
}

/**
 * Resolves the canonical Firebase project ID for server-side ID token verification.
 * Always aligns with `firebase-applet-config.json` (used by the compiled Vite frontend)
 * so client ID tokens (`aud`/`iss`) and server verification cannot drift when a stale
 * `FIREBASE_PROJECT_ID` environment variable is present in a published environment.
 */
export function resolveFirebaseProjectId(): string {
  const clientConfigProjectId = readClientConfigProjectId();
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';

  if (clientConfigProjectId) {
    if (envProjectId && envProjectId !== clientConfigProjectId) {
      if (!loggedProjectMismatch) {
        loggedProjectMismatch = true;
        logger.error(
          'FIREBASE_PROJECT_ID environment variable conflicts with firebase-applet-config.json; enforcing client config projectId to prevent token aud/iss mismatch.',
          {
            clientConfigProjectId,
            envProjectId,
          }
        );
      }
    }
    return clientConfigProjectId;
  }

  return envProjectId;
}

export function getFirebaseAuthDiagnostics(): FirebaseAuthDiagnostics {
  const clientConfigProjectId = readClientConfigIdSafe();
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
  const projectId = resolveFirebaseProjectId();
  return {
    projectId,
    envOverrideMismatch: Boolean(
      clientConfigProjectId && envProjectId && envProjectId !== clientConfigProjectId
    ),
  };
}

function readClientConfigIdSafe(): string {
  const bundled = bundledFirebaseConfig as { projectId?: string };
  if (typeof bundled.projectId === 'string' && bundled.projectId.trim()) {
    return bundled.projectId.trim();
  }
  return '';
}

function getFirebaseAdminApp(): FirebaseAdminApp {
  const projectId = resolveFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase projectId is not configured for token verification.');
  }

  if (cachedAdminApp) {
    return cachedAdminApp;
  }

  const existing = getApps();
  if (existing.length > 0) {
    const matching = existing.find((app) => app.options.projectId === projectId);
    if (matching) {
      cachedAdminApp = matching;
      return cachedAdminApp;
    }
    cachedAdminApp = initializeApp({ projectId }, `permittron-${projectId}`);
    return cachedAdminApp;
  }

  // Initialize with projectId ONLY (no service account or IAM-dependent calls)
  cachedAdminApp = initializeApp({ projectId });
  return cachedAdminApp;
}

/**
 * Validates decoded Firebase ID token audience (`aud`), issuer (`iss`), and subject (`uid`).
 */
export function assertTokenClaimsForProject(
  decoded: Pick<DecodedIdToken, 'aud' | 'iss' | 'uid'>,
  expectedProjectId: string
): void {
  if (!expectedProjectId) {
    throw new Error('Firebase projectId is not configured for claim verification.');
  }

  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (decoded.aud !== expectedProjectId) {
    throw new Error(
      `Firebase ID token audience mismatch: expected "${expectedProjectId}", got "${String(decoded.aud)}".`
    );
  }
  if (decoded.iss !== expectedIssuer) {
    throw new Error(
      `Firebase ID token issuer mismatch: expected "${expectedIssuer}", got "${String(decoded.iss)}".`
    );
  }
  if (typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
    throw new Error('Firebase ID token missing valid uid/sub claim.');
  }
}

/**
 * Default Firebase ID token verifier using `firebase-admin/auth`.
 * Uses stateless JWT signature verification (`verifyIdToken(token)` without `checkRevoked`)
 * so it requires no IAM permissions, then explicitly verifies `aud`, `iss`, and `uid`.
 */
export const verifyFirebaseIdToken: TokenVerifier = async (idToken: string) => {
  const projectId = resolveFirebaseProjectId();
  const adminApp = getFirebaseAdminApp();
  const decoded = await getAuth(adminApp).verifyIdToken(idToken);
  assertTokenClaimsForProject(decoded, projectId);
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
      const errCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      logger.warn('Firebase token verification failed', {
        path: req.path,
        firebaseProjectId: resolveFirebaseProjectId(),
        errorCode: errCode,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      next(new AuthenticationError('Your session token is invalid or expired. Please sign in again.'));
    }
  };
}

/**
 * Authenticates an incoming WebSocket upgrade request (`/live`) by verifying:
 * 1. Allowed request Origin header (resolving reverse-proxied host safely)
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
