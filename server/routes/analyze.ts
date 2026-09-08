import { Router, Request, Response } from 'express';
import {
  ProductionInput,
  AnalysisResponse,
  ParallelSearchResultItem,
} from '../types.js';
import { searchProductionRequirements, isParallelConfigured } from '../services/parallelSearch.js';
import { generateContentWithRetry } from '../services/gemini.js';
import { runUnifiedResearchAgent } from '../agents/unifiedResearchAgent.js';
import { runTimelineAgent } from '../agents/timelineAgent.js';
import { runFeasibilityAgent } from '../agents/feasibilityAgent.js';
import { runAlternativeAgent } from '../agents/alternativeAgent.js';
import { runFeeEstimationAgent } from '../agents/feeEstimationAgent.js';
import { runMappingAgent } from '../agents/mappingAgent.js';
import { runDocumentGenerationAgent } from '../agents/documentGenerationAgent.js';

export const analyzeRouter = Router();

/**
 * Health check & configuration status
 */
analyzeRouter.get('/health', (req: Request, res: Response) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const parallelConfigured = isParallelConfigured();

  res.json({
    status: 'ok',
    service: 'PERMITTRON API',
    integrations: {
      gemini: {
        configured: geminiConfigured,
        model: 'gemini-3.8-flash',
      },
      parallel: {
        configured: parallelConfigured,
        sdk: 'parallel-web',
      },
    },
  });
});

/**
 * Dynamically discover authoritative municipal portals, film offices, and regulatory references
 * for any location using the Gemini API.
 */
async function discoverMunicipalSourcesWithGemini(
  input: ProductionInput
): Promise<ParallelSearchResultItem[]> {
  try {
    const prompt = `Identify 3 to 4 authoritative official municipal and film commission websites, permit offices, and regulatory references for commercial filming at "${input.location}".
Requirements:
- Target specific city/county film office, park district, or state film commission
- Cite real domain names and portals
Return ONLY a valid JSON array matching this schema:
[
  {
    "query": "${input.location} official film permit office regulations",
    "title": "Official Portal Name",
    "url": "https://official-url.org",
    "snippet": "Factual description of permit requirements and review lead times.",
    "source": "domain.org"
  }
]`;

    const jsonStr = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
      temperature: 0.1,
    });

    const parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item: any) => ({
        query: String(item.query || `${input.location} film permit`),
        title: String(item.title || `${input.location} Filming Authority`),
        url: String(item.url || 'https://www.filmoffice.org'),
        snippet: String(item.snippet || 'Official filming jurisdiction requirements and municipal guidelines.'),
        source: String(item.source || 'filmoffice.org'),
      }));
    }
  } catch (err) {
    console.warn('Gemini dynamic source discovery error:', err);
  }
  return [];
}

/**
 * Core workflow runner with optional progress callback
 */
export async function executePermittronWorkflow(
  input: ProductionInput,
  onProgress?: (event: { type: string; data: any }) => void
): Promise<AnalysisResponse> {
  const allSources: ParallelSearchResultItem[] = [];

  const emit = (type: string, data: any) => {
    if (onProgress) {
      try {
        onProgress({ type, data });
      } catch (err) {
        console.warn('Progress emission notice:', err);
      }
    }
  };

  emit('step', {
    step: 'detecting_jurisdictions',
    label: 'Formulating targeted research queries...',
    detail: `Analyzing location "${input.location}" across municipal and regional jurisdictions`,
  });

  // 1. Build targeted Parallel search queries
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
    detail: `Dispatching ${queriesToRun.length} targeted queries to Parallel API`,
  });

  // Execute Parallel searches
  const parallelConfigured = isParallelConfigured();

  if (parallelConfigured) {
    // Run parallel searches concurrently
    await Promise.all(
      queriesToRun.map(async (q) => {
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
              });
            }
          }
        } catch (err: any) {
          console.warn(`Parallel query failed for "${q}":`, err.message);
        }
      })
    );
  } else {
    emit('step', {
      step: 'searching_parallel',
      label: 'Researching municipal film offices with Gemini AI...',
      detail: `Discovering verified government portals, film commissions, and city permits for "${input.location}"`,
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
        });
      }
    }
  }

  // Step 2-5: Run Location, Permit, Regulation, and Insurance research
  emit('step', {
    step: 'permit_agent',
    label: 'Analyzing Permits, Jurisdictions, Regulations & Insurance...',
    detail: 'Synthesizing municipal databases and permit office requirements with Gemini',
  });

  const {
    location,
    jurisdictions,
    permits: rawPermits,
    regulations,
    insurance_requirements: insuranceRequirements,
    alternatives: researchedAlternatives,
  } = await runUnifiedResearchAgent(input, allSources);

  // Step 6: Deterministic Timeline Engine (JavaScript date arithmetic - no LLM hallucinations)
  emit('step', {
    step: 'timeline_engine',
    label: 'Timeline Engine calculating permit deadlines...',
    detail: 'Executing precise calendar arithmetic for available days vs required authority review lead times',
  });
  const { timeline, updatedPermits } = runTimelineAgent(rawPermits, input.shootDate);

  // Step 7: Deterministic Feasibility Engine
  emit('step', {
    step: 'feasibility_engine',
    label: 'Feasibility Engine computing risk score & primary blocker...',
    detail: 'Assessing readiness across 4 risk pillars: Timeline, Permits, Regulations, and Insurance',
  });
  const { feasibility, risks } = runFeasibilityAgent(updatedPermits, timeline, regulations, insuranceRequirements);

  // Step 8: Alternative Location Agent (if AT_RISK or NOT_FEASIBLE)
  let alternatives: any[] = [];
  if (feasibility.status !== 'FEASIBLE' || feasibility.feasibility_score < 75) {
    emit('step', {
      step: 'alternative_agent',
      label: 'Alternative Location Agent evaluating nearby options...',
      detail: `Location is ${feasibility.status}. Providing shootable alternatives with faster lead times`,
    });
    if (researchedAlternatives && researchedAlternatives.length > 0) {
      alternatives = researchedAlternatives;
    } else {
      const altResult = await runAlternativeAgent(input, feasibility, allSources);
      alternatives = altResult.alternatives;
      if (altResult.newSources.length > 0) {
        for (const s of altResult.newSources) {
          if (!allSources.some((item) => item.url === s.url)) {
            allSources.push(s);
          }
        }
      }
    }
  }

  // Step 9: Fee Estimator, Interactive Mapping & Permit Document Generator
  emit('step', {
    step: 'logistics_and_budget',
    label: 'Calculating municipal fees, GIS mapping, and document generation...',
    detail: 'Generating itemized fee budget, airspace coordinates, and official permit package',
  });

  const [feeEstimate, mappingData] = await Promise.all([
    runFeeEstimationAgent(input, updatedPermits),
    runMappingAgent(input),
  ]);

  const documentPackage = runDocumentGenerationAgent(input, updatedPermits, insuranceRequirements);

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
  };

  emit('step', {
    step: 'completed',
    label: 'Analysis complete!',
    detail: `Feasibility Score: ${feasibility.feasibility_score}% (${feasibility.status})`,
  });

  return responsePayload;
}

/**
 * POST /api/analyze - Standard JSON response
 */
analyzeRouter.post('/analyze', async (req: Request, res: Response) => {
  try {
    const input: ProductionInput = req.body;
    if (!input || !input.location || !input.shootDate) {
      res.status(400).json({ error: 'Missing required parameters: location and shootDate are required.' });
      return;
    }

    const result = await executePermittronWorkflow(input);
    res.json(result);
  } catch (error: any) {
    console.warn('Notice during PERMITTRON analysis:', error?.message || error);
    res.status(500).json({
      error: error?.message || 'AI analysis failed. Please retry.',
      details: String(error),
    });
  }
});

/**
 * POST /api/analyze/stream - Server-Sent Events (SSE) for live research UI
 */
analyzeRouter.post('/analyze/stream', async (req: Request, res: Response) => {
  const input: ProductionInput = req.body;

  if (!input || !input.location || !input.shootDate) {
    res.status(400).json({ error: 'Missing required parameters: location and shootDate are required.' });
    return;
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (eventName: string, data: any) => {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await executePermittronWorkflow(input, (evt) => {
      sendEvent(evt.type, evt.data);
    });

    sendEvent('complete', result);
    res.write('event: done\ndata: {}\n\n');
    res.end();
  } catch (error: any) {
    console.warn('SSE Workflow notice:', error?.message || error);
    sendEvent('error', {
      message: error?.message || 'PERMITTRON analysis encountered an unexpected error.',
    });
    res.end();
  }
});
