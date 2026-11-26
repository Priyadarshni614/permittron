import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { InsuranceItem, ProductionInput, ParallelSearchResultItem } from '../types.js';
import { AiInsuranceSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { buildSourcePromptContext, normalizeInsurance } from './provenance.js';
import { logger } from '../utils/logger.js';

const InsuranceArrayOrObjectSchema = z.union([
  z.array(AiInsuranceSchema),
  z.object({ insurance_requirements: z.array(AiInsuranceSchema) }),
]);

export async function runInsuranceAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<InsuranceItem[]> {
  const sourcesList = buildSourcePromptContext(searchResults);

  const prompt = `You are the PERMITTRON Insurance Research Agent.
Extract commercial filming insurance requirements for this location based on production scale and retrieved evidence.

LOCATION: "${input.location}"
CREW SIZE: ${input.crewSize}
DRONE: ${input.requirements.drone ? 'YES' : 'NO'}
ROAD USAGE: ${input.requirements.roadUsage ? 'YES' : 'NO'}
STUNTS / SFX: ${input.requirements.stunts || input.requirements.specialEffects ? 'YES' : 'NO'}

SEARCH EVIDENCE:
${sourcesList}

RULES:
- Extract commercial filming insurance coverage policies (General Liability, Auto Liability, Workers' Comp, Aviation/UAS if drone=true).
- Note exact Additional Insured phrasing when present in evidence; otherwise indicate municipal verification is required.
- Retain actual "source_url" from the evidence or leave empty string "".

Return ONLY a JSON array:
[
  {
    "coverage_type": "Commercial General Liability",
    "minimum_amount": "$1,000,000 - $2,000,000 aggregate",
    "additional_insured_entity": "City / County Filming Authority",
    "notes": "Endorsement requirements",
    "source_url": "https://..."
  }
]`;

  const rawJson = await generateContentWithRetry(prompt, {
    responseMimeType: 'application/json',
  });

  try {
    const parsed = parseAndValidateAiJson(rawJson, InsuranceArrayOrObjectSchema);
    const list = Array.isArray(parsed) ? parsed : parsed.insurance_requirements;
    return normalizeInsurance(list, searchResults);
  } catch (err) {
    logger.error('Insurance agent failed schema validation', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    throw new ExternalServiceError(
      'gemini',
      'Unable to validate insurance requirements from AI response.',
      502
    );
  }
}
