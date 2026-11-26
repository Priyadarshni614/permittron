import { z } from 'zod';
import { generateContentWithRetry } from '../services/gemini.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import {
  ProductionInput,
  LocationInfo,
  JurisdictionItem,
  PermitItem,
  RegulationItem,
  InsuranceItem,
  AlternativeLocationItem,
  ParallelSearchResultItem,
} from '../types.js';
import {
  parseAndValidateAiJson,
  UnifiedResearchResponseSchema,
} from '../validation/schemas.js';
import {
  buildSourcePromptContext,
  normalizeAlternatives,
  normalizeInsurance,
  normalizeJurisdictions,
  normalizeLocationInfo,
  normalizePermits,
  normalizeRegulations,
} from './provenance.js';
import { logger } from '../utils/logger.js';

export interface UnifiedResearchResult {
  location: LocationInfo;
  jurisdictions: JurisdictionItem[];
  permits: PermitItem[];
  regulations: RegulationItem[];
  insurance_requirements: InsuranceItem[];
  alternatives: AlternativeLocationItem[];
}

export async function runUnifiedResearchAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<UnifiedResearchResult> {
  const sourcesText = buildSourcePromptContext(searchResults);

  const requirementsSummary = [
    `Shoot Type: ${input.shootType}`,
    `Crew Size: ${input.crewSize} people`,
    `Duration: ${input.shootDurationDays} day(s)`,
    input.requirements.drone ? 'Drone / UAS Aerial Filming Required' : null,
    input.requirements.nightShoot ? 'Night Filming (after curfew / sound hours)' : null,
    input.requirements.roadUsage ? 'Road or Curb Usage / Rolling Closures / Parking' : null,
    input.requirements.publicSpace ? 'Public Park / Public Right-of-Way Usage' : null,
    input.requirements.largeEquipment ? 'Large Generator / Heavy Grip Trucks' : null,
    input.requirements.specialEffects ? 'Special Effects / Pyrotechnics / Smoke' : null,
    input.requirements.stunts ? 'Stunts / Action Sequences' : null,
    input.requirements.notes ? `Production Notes: ${input.requirements.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n- ');

  const prompt = `You are PERMITTRON, an expert Film Production Permitting Research Engine.
Analyze the filming location and production requirements using the retrieved web research sources.
Prioritize official government (.gov), municipal film office, and park authority sources.
NEVER fabricate official citations, municipal codes, URLs, or review lead times.

LOCATION: "${input.location}"
SHOOT SPECIFICATIONS:
- ${requirementsSummary}

RETRIEVED RESEARCH SOURCES:
${sourcesText}

CRITICAL RULES:
1. "processing_days": Extract the stated minimum review/processing turnaround time as an integer number of business days (e.g. 3, 5, 14, 30). If not stated in the evidence or unknown, MUST set "processing_days": null. Never guess exact lead times.
2. "source_url": Must be copied verbatim from one of the retrieved research sources above when applicable, or left as empty string "" if unverified.
3. "evidence": Quote or summarize the factual basis from the retrieved source, or clearly state that direct municipal confirmation is required.
4. Include permits relevant to the shoot requirements (Primary film permit, Park/Public space permit, FAA/Drone authorization if drone=true, Traffic/ITC/Police permit if roadUsage=true or crew > 30, Fire/SFX if applicable).
5. Include regulations with restriction_level strictly in: "PERMITTED" | "RESTRICTED" | "PROHIBITED" | "REQUIRES_PERMIT".
6. Include commercial filming insurance requirements (General Liability, Auto Liability, Workers' Comp, Aviation/UAS if drone=true).

Return ONLY a valid JSON object strictly matching this schema:
{
  "location": {
    "raw_input": "${input.location.replace(/"/g, '\\"')}",
    "formatted_name": "Full location and administrative city/state",
    "country": "Country",
    "state_province": "State or Province",
    "city": "City",
    "local_authority": "Primary film office / municipal agency",
    "jurisdictions": ["City of ...", "County of ..."],
    "special_areas": ["Any special historic/landmark zone if applicable"],
    "protected_areas": ["Any protected park/conservation zone if applicable"]
  },
  "jurisdictions": [
    {
      "name": "Jurisdiction name",
      "level": "City",
      "authority": "Authority agency",
      "website": "https://..."
    }
  ],
  "permits": [
    {
      "id": "permit-1",
      "name": "Permit Title",
      "authority": "Issuing Authority",
      "required": true,
      "processing_days": 5,
      "required_documents": ["Certificate of Insurance", "Site Plan"],
      "application_url": "https://...",
      "source_url": "https://...",
      "evidence": "Factual basis or direct source excerpt"
    }
  ],
  "regulations": [
    {
      "category": "night_shooting",
      "title": "Night Filming Curfew",
      "rule": "Explanation of the rule and hours",
      "restriction_level": "RESTRICTED",
      "evidence": "Factual basis from retrieved source or note requiring confirmation",
      "source_url": "https://..."
    }
  ],
  "insurance_requirements": [
    {
      "coverage_type": "Commercial General Liability",
      "minimum_amount": "$2,000,000 per occurrence",
      "additional_insured_entity": "Exact entity name for certificate endorsement",
      "notes": "Endorsement requirements",
      "source_url": "https://..."
    }
  ],
  "alternatives": []
}`;

  const rawJson = await generateContentWithRetry(prompt, {
    responseMimeType: 'application/json',
  });

  try {
    const parsed = parseAndValidateAiJson(rawJson, UnifiedResearchResponseSchema);

    return {
      location: normalizeLocationInfo(input.location, parsed.location, searchResults),
      jurisdictions: normalizeJurisdictions(parsed.jurisdictions),
      permits: normalizePermits(parsed.permits, searchResults),
      regulations: normalizeRegulations(parsed.regulations, searchResults),
      insurance_requirements: normalizeInsurance(parsed.insurance_requirements, searchResults),
      alternatives: normalizeAlternatives(parsed.alternatives, searchResults),
    };
  } catch (err) {
    logger.error('Unified research agent failed schema validation', {
      location: input.location,
      error: err instanceof z.ZodError ? new Error(err.message) : err instanceof Error ? err : new Error(String(err)),
    });
    throw new ExternalServiceError(
      'gemini',
      'AI research response could not be validated against permitting schemas. Please try again.',
      502
    );
  }
}
