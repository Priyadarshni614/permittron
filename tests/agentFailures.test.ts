import { beforeEach, describe, expect, it, vi } from 'vitest';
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
import { runUnifiedResearchAgent } from '../server/agents/unifiedResearchAgent.js';
import { runFeeEstimationAgent } from '../server/agents/feeEstimationAgent.js';
import { runMappingAgent } from '../server/agents/mappingAgent.js';
import { runAlternativeAgent } from '../server/agents/alternativeAgent.js';
import { analysisResponseCache, executePermittronWorkflow } from '../server/routes/analyze.js';

const sampleInput: ProductionInput = {
  location: 'Griffith Park, Los Angeles',
  shootDate: '2026-08-20',
  shootDurationDays: 2,
  crewSize: 25,
  shootType: 'Commercial',
  requirements: {
    dayShoot: true,
    nightShoot: false,
    drone: true,
    roadUsage: false,
    publicSpace: true,
    largeEquipment: false,
    specialEffects: false,
    stunts: false,
    notes: '',
  },
};

describe('Gemini & Parallel Search failure isolation and reliability', () => {
  beforeEach(() => {
    analysisResponseCache.clear();
    parallelService.parallelSearchCache.clear();
    vi.clearAllMocks();
  });

  it('throws ExternalServiceError when Gemini research service fails without fabricating mock data', async () => {
    vi.mocked(geminiService.generateContentWithRetry).mockRejectedValueOnce(
      new ExternalServiceError('gemini', 'Gemini AI upstream outage', 502)
    );

    await expect(runUnifiedResearchAgent(sampleInput, [])).rejects.toThrow(ExternalServiceError);
  });

  it('throws ExternalServiceError when Gemini returns malformed non-JSON or schema-invalid JSON', async () => {
    vi.mocked(geminiService.generateContentWithRetry).mockResolvedValueOnce(
      'I cannot provide permits in JSON right now.'
    );

    await expect(runUnifiedResearchAgent(sampleInput, [])).rejects.toThrow(ExternalServiceError);

    vi.mocked(geminiService.generateContentWithRetry).mockResolvedValueOnce(
      JSON.stringify({ permits: [{ wrongField: true }] })
    );

    await expect(runUnifiedResearchAgent(sampleInput, [])).rejects.toThrow(ExternalServiceError);
  });

  it('isolates failures in secondary agents (feeEstimation, mapping, alternative) and emits warnings', async () => {
    vi.mocked(geminiService.generateContentWithRetry).mockRejectedValue(
      new ExternalServiceError('gemini', 'Secondary model timeout', 502)
    );
    vi.mocked(parallelService.searchProductionRequirements).mockRejectedValue(
      new ExternalServiceError('parallel', 'Parallel search timeout', 502)
    );

    const warnings: string[] = [];
    const onWarning = (msg: string) => warnings.push(msg);

    const fees = await runFeeEstimationAgent(sampleInput, [], onWarning);
    expect(fees.verification_status).toBe('ESTIMATE');
    expect(fees.subtotal_fees).toBeGreaterThan(0);

    const mapping = await runMappingAgent(sampleInput, onWarning);
    expect(mapping.center.latitude).toBeDefined();
    expect(['ESTIMATE', 'UNCONFIRMED']).toContain(mapping.verification_status);

    const alts = await runAlternativeAgent(
      sampleInput,
      {
        feasibility_score: 30,
        risk_level: 'HIGH',
        status: 'NOT_FEASIBLE',
        permit_risk_score: 40,
        timeline_risk_score: 20,
        regulation_risk_score: 60,
        insurance_risk_score: 80,
        summary: 'Blocked',
        primary_blocker: null,
      },
      [],
      onWarning
    );
    expect(alts.alternatives).toEqual([]);
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('completes workflow with AI_SYNTHESIS provenance and warning when all Parallel Search queries fail', async () => {
    vi.mocked(parallelService.searchProductionRequirements).mockRejectedValue(
      new ExternalServiceError('parallel', 'Parallel outage', 502)
    );

    vi.mocked(geminiService.generateContentWithRetry).mockResolvedValue(
      JSON.stringify({
        location: {
          formatted_name: 'Griffith Park, Los Angeles, CA',
          country: 'United States',
          state_province: 'California',
          city: 'Los Angeles',
          local_authority: 'FilmLA / LA Dept of Recreation and Parks',
          jurisdictions: ['City of Los Angeles'],
          special_areas: ['Griffith Park'],
          protected_areas: [],
        },
        jurisdictions: [
          {
            name: 'City of Los Angeles',
            level: 'City',
            authority: 'FilmLA',
            website: 'https://filmlosangeles.com',
          },
        ],
        permits: [
          {
            id: 'permit-1',
            name: 'Park Filming Permit',
            authority: 'FilmLA',
            required: true,
            processing_days: 5,
            required_documents: ['Certificate of Insurance'],
            application_url: '',
            source_url: '',
            evidence: 'Synthesized lead time pending portal confirmation.',
          },
        ],
        regulations: [],
        insurance_requirements: [],
        alternatives: [],
      })
    );

    const result = await executePermittronWorkflow(sampleInput, undefined, { skipCache: true });

    expect(result.sources).toEqual([]);
    expect(result.permits[0].verification_status).toBe('AI_SYNTHESIS');
    expect(result.warnings?.some((w) => w.includes('Parallel Web Search queries failed'))).toBe(true);
    expect(result.source_summary?.total_sources).toBe(0);
    expect(result.source_summary?.ai_synthesized_items).toBeGreaterThanOrEqual(1);
  });
});
