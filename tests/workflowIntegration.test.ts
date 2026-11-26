import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TokenVerifier } from '../server/middleware/auth.js';
import { ExternalServiceError } from '../server/middleware/errorHandler.js';
import { ProductionInput } from '../server/types.js';

vi.mock('../server/services/gemini.js', async () => {
  const actual = await vi.importActual<typeof import('../server/services/gemini.js')>(
    '../server/services/gemini.js'
  );
  return {
    ...actual,
    isGeminiConfigured: vi.fn(() => true),
    generateContentWithRetry: vi.fn(),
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
import { analysisResponseCache, executePermittronWorkflow } from '../server/routes/analyze.js';

const validTokenVerifier: TokenVerifier = async () => ({
  uid: 'integration-user-1',
  email: 'lineproducer@permittron.test',
  emailVerified: true,
});

function futureDateISO(daysAhead: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('End-to-end PERMITTRON workflow integration', () => {
  beforeEach(() => {
    analysisResponseCache.clear();
    parallelService.parallelSearchCache.clear();
    vi.clearAllMocks();
  });

  it('orchestrates search prioritization, provenance resolution, business-day timeline, feasibility, caching & warning isolation', async () => {
    const input: ProductionInput = {
      location: 'Santa Monica Pier, CA',
      shootDate: futureDateISO(5), // Short window -> triggers TOO_LATE and alternative research
      shootDurationDays: 2,
      crewSize: 35,
      shootType: 'Commercial',
      requirements: {
        dayShoot: true,
        nightShoot: false,
        drone: true,
        roadUsage: true,
        publicSpace: true,
        largeEquipment: false,
        specialEffects: false,
        stunts: false,
        notes: 'Aerial pier establishing shot',
      },
      holidays: [],
    };

    vi.mocked(parallelService.searchProductionRequirements).mockImplementation(async (query) => {
      if (query.includes('alternative')) {
        return [
          {
            query,
            title: 'Venice Beach Film Permits',
            url: 'https://film.lacity.gov/venice',
            snippet: '3 business day processing.',
            source: 'film.lacity.gov',
            published_date: '2026-04-01',
            is_official_source: true,
          },
        ];
      }
      return [
        {
          query,
          title: 'Santa Monica Community Filming Guide (Blog)',
          url: 'https://filming-blog.example.com/sm',
          snippet: 'General blog notes.',
          source: 'filming-blog.example.com',
          is_official_source: false,
        },
        {
          query,
          title: 'City of Santa Monica Official Film Office',
          url: 'https://www.santamonica.gov/film-permits',
          snippet: 'Pier filming permits require 15 business days minimum.',
          source: 'www.santamonica.gov',
          published_date: '2026-02-15',
          is_official_source: true,
        },
      ];
    });

    vi.mocked(geminiService.generateContentWithRetry).mockImplementation(async (prompt) => {
      if (prompt.includes('PERMITTRON, an expert Film Production Permitting Research Engine')) {
        return JSON.stringify({
          location: {
            formatted_name: 'Santa Monica Pier, Santa Monica, CA',
            country: 'United States',
            state_province: 'CA',
            city: 'Santa Monica',
            local_authority: 'City of Santa Monica Film Office',
            jurisdictions: ['City of Santa Monica'],
            special_areas: ['Santa Monica Pier'],
            protected_areas: ['California Coastal Commission Zone'],
          },
          jurisdictions: [
            {
              name: 'City of Santa Monica',
              level: 'City',
              authority: 'Santa Monica Film Office',
              website: 'https://www.santamonica.gov/film-permits',
            },
          ],
          permits: [
            {
              id: 'sm-pier-1',
              name: 'Pier Commercial Film Permit',
              authority: 'City of Santa Monica Film Office',
              required: true,
              processing_days: 15,
              required_documents: ['COI', 'Site Plan', 'Drone Waiver'],
              application_url: 'https://www.santamonica.gov/film-permits',
              source_url: 'https://www.santamonica.gov/film-permits',
              evidence: 'Pier filming permits require 15 business days minimum.',
            },
          ],
          regulations: [
            {
              category: 'drone',
              title: 'Pier Coastal UAS Restriction',
              rule: 'Requires city pier waiver and FAA LAANC.',
              restriction_level: 'RESTRICTED',
              evidence: 'Coastal ordinance.',
              source_url: 'https://www.santamonica.gov/film-permits',
            },
          ],
          insurance_requirements: [
            {
              coverage_type: 'Commercial General Liability',
              minimum_amount: '$2,000,000',
              additional_insured_entity: 'City of Santa Monica',
              notes: 'Required before permit issuance.',
              source_url: 'https://www.santamonica.gov/film-permits',
            },
          ],
          alternatives: [],
        });
      }

      if (prompt.includes('Alternative Location Agent')) {
        return JSON.stringify([
          {
            id: 'alt-1',
            name: 'Dockweiler State Beach Lot',
            distance: '6 miles south',
            feasibility_score: 86,
            risk_level: 'LOW',
            processing_days: 3,
            permit_count: 1,
            why_better: 'Faster film turnaround.',
            key_differences: ['Standard parking lot'],
            restrictions: ['Wind check'],
            source_url: 'https://film.lacity.gov/venice',
            is_recommended: true,
          },
        ]);
      }

      if (prompt.includes('Line Producer advising on municipal filming permit budgets')) {
        // Simulate secondary fee AI failure -> should isolate and emit warning instead of failing workflow
        throw new ExternalServiceError('gemini', 'Budget refinement unavailable', 502);
      }

      // Mapping agent
      return JSON.stringify({
        latitude: 34.0099,
        longitude: -118.496,
        formattedAddress: 'Santa Monica Pier, CA 90401',
        jurisdictionZoneName: 'Santa Monica Pier District',
        airspace: {
          classification: 'Class D (SMO Proximity)',
          status: 'RESTRICTED',
          ceilingFeet: 200,
          bufferRadiusMeters: 1200,
          description: 'Close to Santa Monica Municipal Airport.',
          notices: ['LAANC required'],
          faaWaiverRequired: true,
        },
        nearestHospital: {
          name: 'UCLA Santa Monica Medical Center',
          distanceMiles: 1.4,
          driveTimeMinutes: 5,
          traumaLevel: 'Emergency',
          emergencyPhone: '911',
          address: '1250 16th St',
        },
      });
    });

    const events: string[] = [];
    const firstRun = await executePermittronWorkflow(input, (evt) => events.push(evt.type));

    // Official source sorted first ahead of blog
    expect(firstRun.sources[0].is_official_source).toBe(true);
    expect(firstRun.sources[0].url).toBe('https://www.santamonica.gov/film-permits');
    expect(firstRun.sources[0].published_date).toBe('2026-02-15');

    // Timeline & Feasibility blocker detected cleanly
    expect(firstRun.timeline[0].business_days_used).toBe(true);
    expect(firstRun.timeline[0].status).toBe('TOO_LATE');
    expect(firstRun.feasibility.status).toBe('NOT_FEASIBLE');
    expect(firstRun.feasibility.primary_blocker?.permit_name).toBe('Pier Commercial Film Permit');

    // Alternatives & Documents populated
    expect(firstRun.alternatives).toHaveLength(1);
    expect(firstRun.alternatives[0].verification_status).toBe('VERIFIED_SOURCE');
    expect(firstRun.document_package?.documents.length).toBeGreaterThanOrEqual(4);

    // Secondary Fee Agent failure isolated cleanly via warnings[]
    expect(firstRun.fee_estimate?.verification_status).toBe('ESTIMATE');
    expect(firstRun.warnings?.some((w) => w.includes('AI fee context refinement was unavailable'))).toBe(true);
    expect(firstRun.source_summary?.official_sources).toBeGreaterThanOrEqual(1);
    expect(events).toContain('warning');

    // Identical second request hits TTL cache without re-invoking Gemini or Parallel Search
    const geminiCallCountAfterFirst = vi.mocked(geminiService.generateContentWithRetry).mock.calls.length;
    const cachedRun = await executePermittronWorkflow(input);
    expect(cachedRun.id).toBe(firstRun.id);
    expect(vi.mocked(geminiService.generateContentWithRetry).mock.calls.length).toBe(
      geminiCallCountAfterFirst
    );

    // SSE /api/analyze/stream endpoint returns valid SSE frames including complete & done
    const app = createApiApp({ tokenVerifier: validTokenVerifier, disableRateLimiting: true });
    const sseRes = await request(app)
      .post('/api/analyze/stream')
      .set('Authorization', 'Bearer any-valid-mock')
      .send(input);

    expect(sseRes.status).toBe(200);
    expect(sseRes.headers['content-type']).toContain('text/event-stream');
    expect(sseRes.text).toContain('event: complete');
    expect(sseRes.text).toContain('event: done');
  });
});
