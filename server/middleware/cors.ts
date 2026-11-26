import { NextFunction, Request, Response } from 'express';

function parseConfiguredOrigins(): Set<string> {
  const raw = process.env.ALLOWED_ORIGINS || '';
  const origins = raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return new Set(origins);
}

export function isOriginAllowed(originHeader: string | undefined, hostHeader?: string): boolean {
  if (!originHeader) {
    return true;
  }

  const normalizedOrigin = originHeader.trim().replace(/\/$/, '');
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(normalizedOrigin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return false;
  }

  // Allow exact same-host requests (including AI Studio proxied host)
  if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase()) {
    return true;
  }

  // Allow explicitly configured origins from ALLOWED_ORIGINS
  const configured = parseConfiguredOrigins();
  if (configured.has(normalizedOrigin)) {
    return true;
  }

  // Allow localhost origins during local development
  if (
    process.env.NODE_ENV !== 'production' &&
    (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

export function resolveRequestHost(
  hostHeader: string | undefined,
  forwardedHostHeader: string | string[] | undefined
): string | undefined {
  const rawHost = hostHeader?.trim();
  const rawForwarded = Array.isArray(forwardedHostHeader)
    ? forwardedHostHeader[0]
    : forwardedHostHeader;
  const forwarded = rawForwarded?.split(',')[0]?.trim();

  if (
    forwarded &&
    (!rawHost ||
      rawHost.startsWith('localhost:') ||
      rawHost.startsWith('127.0.0.1:') ||
      rawHost.startsWith('0.0.0.0:') ||
      rawHost === 'localhost' ||
      rawHost === '127.0.0.1')
  ) {
    return forwarded;
  }
  return rawHost;
}

/**
 * Origin-validated CORS & security headers middleware for `/api/*`.
 * Never sets wildcard `*` on Access-Control-Allow-Origin.
 * Omits X-Frame-Options so AI Studio preview iframe embeds cleanly.
 */
export function apiCorsAndSecurityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');

  const origin = req.headers.origin;
  const host = resolveRequestHost(req.headers.host, req.headers['x-forwarded-host']);

  if (origin) {
    if (!isOriginAllowed(origin, host)) {
      res.status(403).json({
        error: 'Origin not allowed by CORS policy.',
        code: 'CORS_ORIGIN_FORBIDDEN',
      });
      return;
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}
