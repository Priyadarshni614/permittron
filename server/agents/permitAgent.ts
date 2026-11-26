import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { PermitItem, ProductionInput, ParallelSearchResultItem } from '../types.js';
import { AiPermitSchema, parseAndValidateAiJson } from '../validation/schemas.js';
import { buildSourcePromptContext, normalizePermits } from './provenance.js';
import { logger } from '../utils/logger.js';

const PermitArrayOrObjectSchema = z.union([
  z.array(AiPermitSchema),
  z.object({ permits: z.array(AiPermitSchema) }),
]);

export async function runPermitAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<PermitItem[]> {
  const sourcesList = buildSourcePromptContext(searchResults);

  const requirementsSummary = [
    `Shoot Type: ${input.shootType}`,
    `Crew Size: ${input.crewSize} people`,
    `Duration: ${input.shootDurationDays} day(s)`,
    input.requirements.drone ? 'Drone Aerial Filming Required' : null,
    input.requirements.nightShoot ? 'Night Filming (after curfew / sound hours)' : null,
    input.requirements.roadUsage ? 'Road or Curb Usage / Rolling Closures' : null,
    input.requirements.publicSpace ? 'Public Park / Public Right-of-Way Usage' : null,
    input.requirements.largeEquipment ? 'Large Generator / Heavy Grip Trucks' : null,
    input.requirements.specialEffects ? 'Special Effects / Pyrotechnics / Smoke' : null,
    input.requirements.stunts ? 'Stunts / Action Sequences' : null,
    input.requirements.notes ? `Production Notes: ${input.requirements.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n- ');

  const prompt = `You are the PERMITTRON Permit Research Agent.
Analyze the production requirements and retrieved web research sources to identify official permits required for filming at this location.

LOCATION: "${input.location}"
SHOOT SPECIFICATIONS:
- ${requirementsSummary}

WEB RESEARCH SOURCES:
${sourcesList}

CRITICAL RULES:
1. Do NOT fabricate permits, URLs, or lead times.
2. "processing_days": Extract the stated minimum turnaround in business days as an integer. If not stated in evidence, set "processing_days": null.
3. "source_url": Must match one of the retrieved source URLs above, or empty string "".
4. "evidence": Quote or summarize the factual basis from the source.

Return ONLY a JSON array of permit objects matching:
[
  {
    "id": "permit-1",
    "name": "City Commercial Filming Permit",
    "authority": "Municipal Film Office",
    "required": true,
    "processing_days": 3,
    "required_documents": ["Certificate of Insurance"],
    "application_url": "https://...",
    "source_url": "https://...",
    "evidence": "Factual statement from retrieved source"
  }
]`;

  const rawJson = await generateContentWithRetry(prompt, {
    responseMimeType: 'application/json',
  });

  try {
    const parsed = parseAndValidateAiJson(rawJson, PermitArrayOrObjectSchema);
    const list = Array.isArray(parsed) ? parsed : parsed.permits;
    return normalizePermits(list, searchResults);
  } catch (err) {
    logger.error('Permit agent failed schema validation', {
      location: input.location,
      error: err instanceof Error ? err : new Error(String(err)),
    });
    throw new ExternalServiceError(
      'gemini',
      'Unable to validate permit extraction from AI response.',
      502
    );
  }
}
