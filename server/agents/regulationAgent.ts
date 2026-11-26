import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { RegulationItem, ProductionInput, ParallelSearchResultItem } from '../types.js';
import { AiRegulationSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { buildSourcePromptContext, normalizeRegulations } from './provenance.js';
import { logger } from '../utils/logger.js';

const RegulationArrayOrObjectSchema = z.union([
  z.array(AiRegulationSchema),
  z.object({ regulations: z.array(AiRegulationSchema) }),
]);

export async function runRegulationAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<RegulationItem[]> {
  const sourcesList = buildSourcePromptContext(searchResults);

  const prompt = `You are the PERMITTRON Regulation Agent.
Review the production specifications and retrieved web research evidence to identify official regulatory constraints.

LOCATION: "${input.location}"
PRODUCTION PARAMETERS:
- Shoot Type: ${input.shootType}
- Crew Size: ${input.crewSize}
- Drone: ${input.requirements.drone ? 'YES' : 'NO'}
- Night Shoot: ${input.requirements.nightShoot ? 'YES' : 'NO'}
- Road Usage: ${input.requirements.roadUsage ? 'YES' : 'NO'}
- Public Space: ${input.requirements.publicSpace ? 'YES' : 'NO'}
- Large Equipment: ${input.requirements.largeEquipment ? 'YES' : 'NO'}

SEARCH EVIDENCE:
${sourcesList}

RULES:
- "category" must be one of: "night_shooting", "drone", "road_closure", "noise", "public_space", "special_effects", "environmental"
- "restriction_level" must be one of: "PERMITTED", "RESTRICTED", "PROHIBITED", "REQUIRES_PERMIT"
- "source_url" must come from the retrieved evidence or be empty string "".
- Never fabricate citations or municipal ordinance numbers.

Return ONLY a JSON array:
[
  {
    "category": "night_shooting",
    "title": "Night Filming Curfew",
    "rule": "Explanation of curfew rule",
    "restriction_level": "RESTRICTED",
    "evidence": "Factual basis from source",
    "source_url": "https://..."
  }
]`;

  const rawJson = await generateContentWithRetry(prompt, {
    responseMimeType: 'application/json',
  });

  try {
    const parsed = parseAndValidateAiJson(rawJson, RegulationArrayOrObjectSchema);
    const list = Array.isArray(parsed) ? parsed : parsed.regulations;
    return normalizeRegulations(list, searchResults);
  } catch (err) {
    logger.error('Regulation agent failed schema validation', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    throw new ExternalServiceError(
      'gemini',
      'Unable to validate regulatory constraints from AI response.',
      502
    );
  }
}
