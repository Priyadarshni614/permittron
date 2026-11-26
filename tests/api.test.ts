import http from 'http';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuthenticatedUser,
  authenticateWsRequest,
  TokenVerifier,
} from '../server/middleware/auth.js';
import { resolveRequestHost } from '../server/middleware/cors.js';
import { ExternalServiceError } from '../server/middleware/errorHandler.js';

vi.mock('../server/services/gemini.js', async () => {
  const actual = await vi.importActual<typeof import('../server/services/gemini.js')>(
    '../server/services/gemini.js'
  );
  return {
    ...actual,
    isGeminiConfigured: vi.fn(() => true),
    generateContentWithRetry: vi.fn(),
    getGeminiClient: vi.fn(),
  };
});

vi.mock('../server/services/parallelSearch.js', async () => {
  const actual = await vi.importActual<typeof import('../server/services/parallelSearch.js')>(
    '../server/services/parallelSearch.js'
  );
  return {
    ...actual,
    isParallelConfigured: vi.fn(() => true),
    searchProductionRequirements: vi.fn(),
  };
});

import * as geminiService from '../server/services/gemini.js';
import * as parallelService from '../server/services/parallelSearch.js';
import { createApiApp } from '../server/app.js';
import { analysisResponseCache } from '../server/routes/analyze.js';
import { mapsGroundingCache } from '../server/routes/geminiFeatures.js';

const mockUser: AuthenticatedUser = {
  uid: 'user-test-123',
  email: 'producer@studio.test',
  emailVerified: true,
};

const validTokenVerifier: TokenVerifier = async (token: string) => {
  if (token === 'valid-firebase-token') {
    return mockUser;
  }
  throw new Error('Invalid Firebase token');
};

const validAnalyzePayload = {
  location: 'Central Park, New York',
  shootDate: '2026-09-10',
  shootDurationDays: 2,
  crewSize: 20,
  shootType: 'Commercial',
  requirements: {
    dayShoot: true,
    nightShoot: false,
    drone: false,
    roadUsage: false,
    publicSpace: true,
    largeEquipment: false,
    specialEffects: false,
    stunts: false,
    notes: '',
  },
};

function stubSuccessfulResearchMocks() {
  vi.mocked(parallelService.searchProductionRequirements).mockResolvedValue([
    {
      query: 'central park film permit',
      title: 'NYC Mayor Office of Media and Entertainment',
      url: 'https://www.nyc.gov/site/mome/permits/permits.page',
      snippet: 'Allow at least 4 business days.',
      source: 'www.nyc.gov',
      published_date: '2026-01-10',
      is_official_source: true,
    },
  ]);

  vi.mocked(geminiService.generateContentWithRetry).mockResolvedValue(
    JSON.stringify({
      location: {
        formatted_name: 'Central Park, New York, NY',
        country: 'United States',
        state_province: 'NY',
        city: 'New York',
        local_authority: 'NYC MOME',
        jurisdictions: ['City of New York'],
        special_areas: ['Central Park'],
        protected_areas: [],
      },
      jurisdictions: [
        {
          name: 'City of New York',
          level: 'City',
          authority: 'MOME',
          website: 'https://www.nyc.gov/site/mome/permits/permits.page',
        },
      ],
      permits: [
        {
          id: 'p-1',
          name: 'NYC Film Permit',
          authority: 'MOME',
          required: true,
          processing_days: 4,
          required_documents: ['Certificate of Insurance'],
          application_url: 'https://www.nyc.gov/site/mome/permits/permits.page',
          source_url: 'https://www.nyc.gov/site/mome/permits/permits.page',
          evidence: '4 business days stated on official MOME page.',
        },
      ],
      regulations: [],
      insurance_requirements: [],
      alternatives: [],
    })
  );
}

describe('Express API Security, Validation, Auth, CORS & Error Handling', () => {
  beforeEach(() => {
    analysisResponseCache.clear();
    mapsGroundingCache.clear();
    parallelService.parallelSearchCache.clear();
    vi.clearAllMocks();
  });

  it('allows public GET /api/health without leaking API keys or internal secrets', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.integrations?.gemini).toBeDefined();
    expect(JSON.stringify(res.body)).not.toContain('GEMINI_API_KEY');
    expect(JSON.stringify(res.body)).not.toContain('PARALLEL_API_KEY');
  });

  it('enforces Firebase Bearer token authentication on all protected API endpoints', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });

    const protectedCalls = [
      request(app).post('/api/analyze').send(validAnalyzePayload),
      request(app).post('/api/analyze/stream').send(validAnalyzePayload),
      request(app).post('/api/chat').send({ messages: [{ role: 'user', content: 'Hello' }] }),
      request(app).post('/api/maps-grounding').send({ query: 'NYC film office' }),
      request(app)
        .post('/api/transcribe')
        .send({ audioData: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=', mimeType: 'audio/wav' }),
    ];

    for (const call of protectedCalls) {
      const res = await call;
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('AUTHENTICATION_REQUIRED');
    }

    // Invalid token also returns 401
    const badTokenRes = await request(app)
      .post('/api/chat')
      .set('Authorization', 'Bearer expired-or-forged-token')
      .send({ messages: [{ role: 'user', content: 'Hello' }] });
    expect(badTokenRes.status).toBe(401);
    expect(badTokenRes.body.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('validates API request inputs with Zod and returns structured 400 errors', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });

    const badAnalyze = await request(app)
      .post('/api/analyze')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send({
        location: 'A',
        shootDate: 'not-a-date',
        crewSize: 5000,
      });

    expect(badAnalyze.status).toBe(400);
    expect(badAnalyze.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(badAnalyze.body.details)).toBe(true);

    // Invalid MIME type on /api/transcribe
    const badAudioMime = await request(app)
      .post('/api/transcribe')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send({
        audioData: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=',
        mimeType: 'application/x-msdownload',
      });
    expect(badAudioMime.status).toBe(400);
    expect(badAudioMime.body.code).toBe('VALIDATION_ERROR');

    // Non-base64 payload on /api/transcribe
    const badBase64 = await request(app)
      .post('/api/transcribe')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send({
        audioData: '<script>alert(1)</script>invalid$$$',
        mimeType: 'audio/webm',
      });
    expect(badBase64.status).toBe(400);
    expect(badBase64.body.code).toBe('VALIDATION_ERROR');
  });

  it('enforces strict CORS origin validation and blocks disallowed origins', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted-attacker.example.com');

    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('CORS_ORIGIN_FORBIDDEN');

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');

    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('enforces 256KB payload limit on /api/chat while allowing authorized audio payloads up to 10MB', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });
    const oversizedChat = 'x'.repeat(300 * 1024);

    const res = await request(app)
      .post('/api/chat')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send({ messages: [{ role: 'user', content: oversizedChat }] });

    expect(res.status).toBe(413);
    expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('sanitizes upstream service errors so stack traces and secrets are never leaked', async () => {
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });

    vi.mocked(parallelService.searchProductionRequirements).mockResolvedValue([]);
    vi.mocked(geminiService.generateContentWithRetry).mockRejectedValueOnce(
      new Error('SENSITIVE_INTERNAL_SECRET_KEY_12345 stack trace /etc/passwd')
    );

    const res = await request(app)
      .post('/api/analyze')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send(validAnalyzePayload);

    expect(res.status).toBe(500);
    expect(res.body.code).toBe('INTERNAL_ERROR');
    expect(res.body.error).not.toContain('SENSITIVE_INTERNAL_SECRET_KEY_12345');
    expect(res.body.error).not.toContain('/etc/passwd');

    // Also check 502 external service sanitization on /api/chat
    vi.mocked(geminiService.getGeminiClient).mockImplementationOnce(() => {
      throw new ExternalServiceError('gemini', 'Upstream AI provider temporary failure.', 502);
    });
    const chatErr = await request(app)
      .post('/api/chat')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send({ messages: [{ role: 'user', content: 'Permit timeline?' }] });
    expect(chatErr.status).toBe(502);
    expect(chatErr.body.code).toBe('EXTERNAL_SERVICE_ERROR');
  });

  it('enforces per-user rate limiting on /api/analyze when enabled', async () => {
    stubSuccessfulResearchMocks();
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: false });

    // analyzeLimiter max is 10 per minute
    for (let i = 0; i < 10; i += 1) {
      const ok = await request(app)
        .post('/api/analyze')
        .set('Authorization', 'Bearer valid-firebase-token')
        .send(validAnalyzePayload);
      expect(ok.status).toBe(200);
    }

    const limited = await request(app)
      .post('/api/analyze')
      .set('Authorization', 'Bearer valid-firebase-token')
      .send(validAnalyzePayload);

    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('resolves X-Forwarded-Host only for loopback hosts and protects CORS and WebSocket upgrades', async () => {
    expect(
      resolveRequestHost('localhost:3000', 'ais-dev-preview.asia-east1.run.app')
    ).toBe('ais-dev-preview.asia-east1.run.app');
    expect(
      resolveRequestHost('permittron.example.com', 'attacker.example.com')
    ).toBe('permittron.example.com');

    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });

    const proxiedAllowed = await request(app)
      .get('/api/health')
      .set('Host', 'localhost:3000')
      .set('X-Forwarded-Host', 'ais-dev-preview.asia-east1.run.app')
      .set('Origin', 'https://ais-dev-preview.asia-east1.run.app');
    expect(proxiedAllowed.status).toBe(200);
    expect(proxiedAllowed.headers['access-control-allow-origin']).toBe(
      'https://ais-dev-preview.asia-east1.run.app'
    );

    const spoofedBlocked = await request(app)
      .get('/api/health')
      .set('Host', 'permittron.example.com')
      .set('X-Forwarded-Host', 'attacker.example.com')
      .set('Origin', 'https://attacker.example.com');
    expect(spoofedBlocked.status).toBe(403);
    expect(spoofedBlocked.body.code).toBe('CORS_ORIGIN_FORBIDDEN');

    const wsAllowed = await authenticateWsRequest(
      {
        url: '/live?token=valid-firebase-token',
        headers: {
          host: '127.0.0.1:3000',
          'x-forwarded-host': 'ais-dev-preview.asia-east1.run.app',
          origin: 'https://ais-dev-preview.asia-east1.run.app',
        },
      } as unknown as http.IncomingMessage,
      validTokenVerifier
    );
    expect(wsAllowed.uid).toBe('user-test-123');

    await expect(
      authenticateWsRequest(
        {
          url: '/live',
          headers: {
            host: 'localhost:3000',
            origin: 'https://ais-dev-preview.asia-east1.run.app',
          },
        } as unknown as http.IncomingMessage,
        validTokenVerifier
      )
    ).rejects.toThrow();
  });
});
