import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { LocationInfo, JurisdictionItem, ParallelSearchResultItem } from '../types.js';
import {
  AiJurisdictionSchema,
  AiLocationSchema,
  parseAndValidateAiJson,
} from '../validation/schemas.js';
import {
  buildSourcePromptContext,
  normalizeJurisdictions,
  normalizeLocationInfo,
} from './provenance.js';
import { logger } from '../utils/logger.js';

const LocationAgentResponseSchema = z.object({
  location: AiLocationSchema,
  jurisdictions: z.array(AiJurisdictionSchema).default([]),
});

export async function runLocationAgent(
  locationInput: string,
  searchResults: ParallelSearchResultItem[]
): Promise<{ location: LocationInfo; jurisdictions: JurisdictionItem[] }> {
  const evidenceText = buildSourcePromptContext(searchResults);

  const prompt = `You are the PERMITTRON Location Intelligence Agent.
Identify the precise administrative jurisdictions, city, county, state, and any special or protected districts for the given filming location strictly based on evidence.

USER LOCATION: "${locationInput}"

EVIDENCE FROM WEB SEARCH:
${evidenceText}

STRICT RULES:
1. Do NOT fabricate geographic boundaries or non-existent agencies.
2. Only list special areas or protected areas if supported by evidence or verified administrative classification.
3. Identify overlapping jurisdictions (City film office, County, Parks, State DOT).

Return ONLY a JSON object with this structure:
{
  "location": {
    "raw_input": "${locationInput.replace(/"/g, '\\"')}",
    "formatted_name": "Official name and administrative location",
    "country": "Country name",
    "state_province": "State or Province",
    "city": "City or Municipality",
    "local_authority": "Primary local government or filming authority",
    "jurisdictions": ["Name of jurisdiction 1"],
    "special_areas": [],
    "protected_areas": []
  },
  "jurisdictions": [
    {
      "name": "City of Los Angeles",
      "level": "City",
      "authority": "FilmLA",
      "website": "https://..."
    }
  ]
}`;

  const rawJson = await generateContentWithRetry(prompt, {
    responseMimeType: 'application/json',
  });

  try {
    const parsed = parseAndValidateAiJson(rawJson, LocationAgentResponseSchema);
    return {
      location: normalizeLocationInfo(locationInput, parsed.location, searchResults),
      jurisdictions: normalizeJurisdictions(parsed.jurisdictions),
    };
  } catch (err) {
    logger.error('Location agent failed schema validation', {
      locationInput,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    throw new ExternalServiceError(
      'gemini',
      'Unable to validate jurisdiction mapping from AI response.',
      502
    );
  }
}
