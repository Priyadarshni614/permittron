import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  ProductionInput,
  AnalysisResponse,
  ParallelSearchResultItem,
} from '../types.js';
import { searchProductionRequirements, isParallelConfigured } from '../services/parallelSearch.js';
import { generateContentWithRetry, isGeminiConfigured } from '../services/gemini.js';
import { runUnifiedResearchAgent } from '../agents/unifiedResearchAgent.js';
import { runTimelineAgent } from '../agents/timelineAgent.js';
import { runFeasibilityAgent } from '../agents/feasibilityAgent.js';
import { runAlternativeAgent } from '../agents/alternativeAgent.js';
import { runFeeEstimationAgent } from '../agents/feeEstimationAgent.js';
import { runMappingAgent } from '../agents/mappingAgent.js';
import { runDocumentGenerationAgent } from '../agents/documentGenerationAgent.js';
import {
  getSafePublicErrorMessage,
  validateBody,
} from '../middleware/errorHandler.js';
import {
  DiscoveredSourceSchema,
  ProductionInputSchema,
  parseAndValidateAiJson,
} from '../validation/schemas.js';
import { mapWithConcurrency, TtlCache } from '../utils/concurrency.js';
import { extractDomain, isOfficialSourceUrl, sanitizeHttpUrl } from '../utils/url.js';
import { logger } from '../utils/logger.js';

export const analyzeRouter = Router();

// 10-minute response cache and in-flight deduplication map for identical analysis requests
export const analysisResponseCache = new TtlCache<AnalysisResponse>(10 * 60 * 1000, 100);
const inFlightAnalyses = new Map<string, Promise<AnalysisResponse>>();

function buildAnalysisCacheKey(input: ProductionInput): string {
  return JSON.stringify({
    location: input.location.trim().toLowerCase(),
    shootDate: input.shootDate,
    shootDurationDays: input.shootDurationDays,
    crewSize: input.crewSize,
    shootType: input.shootType,
    requirements: input.requirements,
    holidays: input.holidays ? [...input.holidays].sort() : [],
  });
}

/**
 * Dynamically discover authoritative municipal portals, film offices, and regulatory references
 * for a location using Gemini when Parallel Web Search is not configured.
 */
async function discoverMunicipalSourcesWithGemini(
  input: ProductionInput
): Promise<ParallelSearchResultItem[]> {
  if (!isGeminiConfigured()) {
    return [];
  }

  try {
    const prompt = `Identify 3 to 4 real, official municipal film commission websites, permit portals, or park authority references for commercial filming at "${input.location}".
Never invent non-existent domains. Prioritize .gov and official film commission domains.
Return ONLY a valid JSON array matching this schema:
[
  {
    "query": "${input.location.replace(/"/g, '\\"')} official film permit office regulations",
    "title": "Official Portal Name",
    "url": "https://official-portal.gov",
    "snippet": "Brief factual description of permit jurisdiction.",
    "source": "official-portal.gov"
  }
]`;

    const jsonStr = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
    });

    const parsed = parseAndValidateAiJson(jsonStr, z.array(DiscoveredSourceSchema));
    const discovered: ParallelSearchResultItem[] = [];
    for (const item of parsed) {
      const safeUrl = sanitizeHttpUrl(item.url);
      if (!safeUrl) continue;
      const domain = extractDomain(safeUrl) || item.source || 'official-portal';
      discovered.push({
        query: item.query || `${input.location} film permit`,
        title: item.title,
        url: safeUrl,
        snippet: item.snippet.slice(0, 600),
        source: domain,
        is_official_source: isOfficialSourceUrl(safeUrl),
      });
    }

    discovered.sort(
      (a, b) => Number(Boolean(b.is_official_source)) - Number(Boolean(a.is_official_source))
    );
    return discovered;
  } catch (err) {
    logger.warn('Gemini dynamic source discovery failed', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    return [];
  }
}

export type ProgressCallback = (event: { type: string; data: Record<string, unknown> }) => void;

/**
 * Core workflow runner with bounded concurrency, deduplication, caching,
 * provenance tracking, and secondary agent failure isolation.
 */
export async function executePermittronWorkflow(
  input: ProductionInput,
  onProgress?: ProgressCallback,
  options: { skipCache?: boolean } = {}
): Promise<AnalysisResponse> {
  const cacheKey = buildAnalysisCacheKey(input);
  if (!options.skipCache) {
    const cached = analysisResponseCache.get(cacheKey);
    if (cached) {
      onProgress?.({
        type: 'step',
        data: {
          step: 'completed',
          label: 'Loaded cached feasibility report',
          detail: `Feasibility Score: ${cached.feasibility.feasibility_score}% (${cached.feasibility.status})`,
        },
      });
      return cached;
    }

    const existingInFlight = inFlightAnalyses.get(cacheKey);
    if (existingInFlight) {
      return existingInFlight;
    }
  }

  const runPromise = (async (): Promise<AnalysisResponse> => {
    const allSources: ParallelSearchResultItem[] = [];
    const warnings: string[] = [];

    const addWarning = (msg: string) => {
      if (!warnings.includes(msg)) {
        warnings.push(msg);
        emit('warning', { message: msg });
      }
    };

    const emit = (type: string, data: Record<string, unknown>) => {
      if (onProgress) {
        try {
          onProgress({ type, data });
        } catch (err) {
          logger.warn('SSE progress callback warning', {
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      }
    };

    emit('step', {
      step: 'detecting_jurisdictions',
      label: 'Formulating targeted research queries...',
      detail: `Analyzing location "${input.location}" across municipal and regional jurisdictions`,
    });

    const queriesToRun: string[] = [
      `${input.location} film permit filming application office`,
      `${input.location} filming permit processing time business days`,
    ];

    if (input.requirements.drone) {
      queriesToRun.push(`${input.location} drone commercial filming regulations FAA park airspace permit`);
    }
    if (input.requirements.nightShoot) {
      queriesToRun.push(`${input.location} night filming curfew noise permit residential neighborhood`);
    }
    if (input.requirements.publicSpace) {
      queriesToRun.push(`${input.location} public park recreation commercial filming permit requirements`);
    }
    if (input.requirements.roadUsage || input.crewSize > 30) {
      queriesToRun.push(`${input.location} traffic control rolling street closure filming permit DOT`);
    }
    queriesToRun.push(`${input.location} commercial filming insurance certificate additional insured liability`);

    emit('step', {
      step: 'searching_parallel',
      label: 'Executing live Parallel Web Search queries...',
      detail: `Dispatching ${queriesToRun.length} targeted queries (bounded concurrency)`,
    });

    const parallelConfigured = isParallelConfigured();

    if (parallelConfigured) {
      let failedQueryCount = 0;

      // Bounded concurrency (max 3 simultaneous search requests)
      await mapWithConcurrency(queriesToRun, 3, async (q) => {
        emit('query_dispatched', { query: q });
        try {
          const results = await searchProductionRequirements(q, { maxResults: 3 });
          for (const item of results) {
            if (!allSources.some((s) => s.url === item.url)) {
              allSources.push(item);
              emit('source_found', {
                title: item.title,
                url: item.url,
                source: item.source,
                snippet: item.snippet.slice(0, 150),
                is_official_source: item.is_official_source,
                published_date: item.published_date,
              });
            }
          }
        } catch (err) {
          failedQueryCount += 1;
          logger.warn('Parallel search query failed', {
            query: q,
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      });

      if (failedQueryCount === queriesToRun.length) {
        addWarning(
          'Live Parallel Web Search queries failed; regulatory items are marked as AI synthesis until verified.'
        );
      } else if (failedQueryCount > 0) {
        addWarning(
          `${failedQueryCount} of ${queriesToRun.length} live search queries timed out; partial source coverage retrieved.`
        );
      }
    } else {
      addWarning(
        'Parallel Web Search API key is not configured; discovering municipal portals with Gemini AI.'
      );
      emit('step', {
        step: 'searching_parallel',
        label: 'Discovering municipal film offices with Gemini AI...',
        detail: `Identifying authoritative government portals and city film commissions for "${input.location}"`,
      });
      const discovered = await discoverMunicipalSourcesWithGemini(input);
      for (const s of discovered) {
        if (!allSources.some((item) => item.url === s.url)) {
          allSources.push(s);
          emit('source_found', {
            title: s.title,
            url: s.url,
            source: s.source,
            snippet: s.snippet.slice(0, 150),
            is_official_source: s.is_official_source,
          });
        }
      }
    }

    // Prioritize official sources first in combined evidence list
    allSources.sort(
      (a, b) => Number(Boolean(b.is_official_source)) - Number(Boolean(a.is_official_source))
    );

    // Core Research Step (throws ExternalServiceError cleanly if Gemini fails or schema invalid)
    emit('step', {
      step: 'permit_agent',
      label: 'Analyzing Permits, Jurisdictions, Regulations & Insurance...',
      detail: 'Validating municipal rules and distinguishing verified sources from AI synthesis',
    });

    const {
      location,
      jurisdictions,
      permits: rawPermits,
      regulations,
      insurance_requirements: insuranceRequirements,
      alternatives: researchedAlternatives,
    } = await runUnifiedResearchAgent(input, allSources);

    // Deterministic Business-Day Timeline Engine
    emit('step', {
      step: 'timeline_engine',
      label: 'Timeline Engine calculating business-day permit deadlines...',
      detail: 'Computing business days available (excluding weekends and holidays) vs required review lead times',
    });
    const { timeline, updatedPermits } = runTimelineAgent(
      rawPermits,
      input.shootDate,
      undefined,
      input.holidays ? { holidays: input.holidays } : {}
    );

    // Deterministic Feasibility Engine
    emit('step', {
      step: 'feasibility_engine',
      label: 'Feasibility Engine computing risk score & primary blocker...',
      detail: 'Evaluating readiness across Timeline, Permits, Regulations, and Insurance pillars',
    });
    const { feasibility, risks } = runFeasibilityAgent(
      updatedPermits,
      timeline,
      regulations,
      insuranceRequirements
    );

    // Secondary Agents (Isolated: failures emit warnings without aborting core analysis)
    let alternatives = researchedAlternatives;
    if (feasibility.status !== 'FEASIBLE' || feasibility.feasibility_score < 75) {
      emit('step', {
        step: 'alternative_agent',
        label: 'Alternative Location Agent evaluating nearby options...',
        detail: `Location is ${feasibility.status}. Searching for shootable nearby alternatives with faster lead times`,
      });
      if (alternatives.length === 0) {
        const altResult = await runAlternativeAgent(input, feasibility, allSources, addWarning);
        alternatives = altResult.alternatives;
        for (const s of altResult.newSources) {
          if (!allSources.some((item) => item.url === s.url)) {
            allSources.push(s);
          }
        }
      }
    }

    emit('step', {
      step: 'logistics_and_budget',
      label: 'Calculating municipal fees, GIS mapping, and document templates...',
      detail: 'Generating modeled fee estimate, airspace logistics, and permit filing checklists',
    });

    const [feeEstimate, mappingData] = await Promise.all([
      runFeeEstimationAgent(input, updatedPermits, addWarning),
      runMappingAgent(input, addWarning),
    ]);

    const documentPackage = runDocumentGenerationAgent(
      input,
      updatedPermits,
      insuranceRequirements
    );

    const allProvenanceItems = [
      ...updatedPermits,
      ...regulations,
      ...insuranceRequirements,
    ];
    const sourceSummary = {
      total_sources: allSources.length,
      official_sources: allSources.filter((s) => s.is_official_source).length,
      verified_items: allProvenanceItems.filter(
        (i) => i.verification_status === 'VERIFIED_SOURCE'
      ).length,
      ai_synthesized_items: allProvenanceItems.filter(
        (i) => i.verification_status === 'AI_SYNTHESIS'
      ).length,
      unconfirmed_items: allProvenanceItems.filter(
        (i) => i.verification_status === 'UNCONFIRMED'
      ).length,
    };

    const responsePayload: AnalysisResponse = {
      id: `perm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      input,
      location,
      jurisdictions,
      permits: updatedPermits,
      regulations,
      insurance_requirements: insuranceRequirements,
      timeline,
      risks,
      feasibility,
      alternatives,
      sources: allSources,
      fee_estimate: feeEstimate,
      mapping_data: mappingData,
      document_package: documentPackage,
      ...(warnings.length > 0 ? { warnings } : {}),
      source_summary: sourceSummary,
    };

    if (!options.skipCache) {
      analysisResponseCache.set(cacheKey, responsePayload);
    }

    emit('step', {
      step: 'completed',
      label: 'Analysis complete!',
      detail: `Feasibility Score: ${feasibility.feasibility_score}% (${feasibility.status})`,
    });

    return responsePayload;
  })();

  if (!options.skipCache) {
    inFlightAnalyses.set(cacheKey, runPromise);
  }

  try {
    return await runPromise;
  } finally {
    inFlightAnalyses.delete(cacheKey);
  }
}

/**
 * POST /api/analyze - Standard JSON response (Zod validated)
 */
analyzeRouter.post(
  '/analyze',
  validateBody(ProductionInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body as ProductionInput;
      const result = await executePermittronWorkflow(input);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/analyze/stream - Server-Sent Events (SSE) for live research UI (Zod validated)
 */
analyzeRouter.post(
  '/analyze/stream',
  validateBody(ProductionInputSchema),
  async (req: Request, res: Response) => {
    const input = req.body as ProductionInput;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (eventName: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const result = await executePermittronWorkflow(input, (evt) => {
        sendEvent(evt.type, evt.data);
      });

      sendEvent('complete', result);
      if (!res.writableEnded) {
        res.write('event: done\ndata: {}\n\n');
        res.end();
      }
    } catch (error) {
      const safe = getSafePublicErrorMessage(error);
      logger.error('SSE workflow failed', {
        location: input.location,
        code: safe.code,
        error: error instanceof Error ? error : new Error(String(error)),
      });
      sendEvent('error', {
        code: safe.code,
        message: safe.message,
      });
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
);
