import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { searchProductionRequirements, isParallelConfigured } from '../services/parallelSearch.js';
import {
  AlternativeLocationItem,
  ProductionInput,
  FeasibilityResult,
  ParallelSearchResultItem,
} from '../types.js';
import { AiAlternativeSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { buildSourcePromptContext, normalizeAlternatives } from './provenance.js';
import { logger } from '../utils/logger.js';

const AlternativesArrayOrObjectSchema = z.union([
  z.array(AiAlternativeSchema),
  z.object({ alternatives: z.array(AiAlternativeSchema) }),
]);

export async function runAlternativeAgent(
  input: ProductionInput,
  feasibility: FeasibilityResult,
  existingSources: ParallelSearchResultItem[],
  onWarning?: (message: string) => void
): Promise<{ alternatives: AlternativeLocationItem[]; newSources: ParallelSearchResultItem[] }> {
  const newSources: ParallelSearchResultItem[] = [];
  const altQuery = `${input.location} nearby alternative film locations studios parks faster permit processing`;

  let altResults: ParallelSearchResultItem[] = [];
  if (isParallelConfigured()) {
    try {
      altResults = await searchProductionRequirements(altQuery, { maxResults: 5 });
      newSources.push(...altResults);
    } catch (err) {
      logger.warn('Alternative locations Parallel search failed; using existing sources', {
        location: input.location,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      altResults = existingSources.slice(0, 4);
      onWarning?.('Live search for alternative locations encountered an error; alternatives use available session context.');
    }
  } else {
    altResults = existingSources.slice(0, 4);
  }

  const sourcesList = buildSourcePromptContext(altResults);

  const prompt = `You are the PERMITTRON Alternative Location Agent.
The production team wants to shoot at "${input.location}", but the feasibility analysis resulted in "${feasibility.status}" (${feasibility.feasibility_score}% feasibility) due to:
${feasibility.primary_blocker ? feasibility.primary_blocker.reason : feasibility.summary}.

Identify and rank up to 3 real, nearby alternative filming locations, studios, or municipal districts within the same region that typically offer faster permit processing or lower regulatory friction.

PRODUCTION SPECS:
- Location: ${input.location}
- Shoot Date: ${input.shootDate}
- Shoot Type: ${input.shootType}
- Crew: ${input.crewSize}
- Drone: ${input.requirements.drone ? 'YES' : 'NO'}
- Road Usage: ${input.requirements.roadUsage ? 'YES' : 'NO'}

WEB RESEARCH SOURCES:
${sourcesList}

CRITICAL RULES:
1. NEVER fabricate non-existent locations, studios, or municipal websites.
2. "source_url" must match a retrieved URL above or be empty string "".
3. Tag the top option with "is_recommended": true.

Return ONLY a JSON array of up to 3 alternatives:
[
  {
    "id": "alt-1",
    "name": "Specific real alternative location or studio lot",
    "distance": "e.g. 12 miles northwest",
    "feasibility_score": 90,
    "risk_level": "LOW",
    "processing_days": 3,
    "permit_count": 1,
    "why_better": "Reason why permit path is faster",
    "key_differences": ["Difference 1"],
    "restrictions": ["Restriction 1"],
    "source_url": "https://...",
    "is_recommended": true
  }
]`;

  try {
    const rawJson = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
    });
    const parsed = parseAndValidateAiJson(rawJson, AlternativesArrayOrObjectSchema);
    const list = Array.isArray(parsed) ? parsed : parsed.alternatives;
    const combinedSources = [...altResults, ...existingSources];

    return {
      alternatives: normalizeAlternatives(list, combinedSources),
      newSources,
    };
  } catch (err) {
    logger.warn('Alternative location agent degraded gracefully', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    onWarning?.(
      'Alternative location recommendations could not be retrieved from AI at this time. Core permit analysis remains intact.'
    );
    return { alternatives: [], newSources };
  }
}
