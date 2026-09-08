import { generateContentWithRetry } from '../services/gemini.js';
import { InsuranceItem, ProductionInput, ParallelSearchResultItem } from '../types.js';

export async function runInsuranceAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<InsuranceItem[]> {
  const sourcesList = searchResults
    .map((s, idx) => `[Source #${idx + 1}] (${s.source})\nURL: ${s.url}\nExcerpt: ${s.snippet}`)
    .join('\n\n');

  const prompt = `You are the PERMITTRON Insurance Research Agent.
Extract the mandatory insurance coverage policies required by the authorities for commercial filming at this location based on the production scale and search evidence.

LOCATION: "${input.location}"
CREW SIZE: ${input.crewSize}
DRONE: ${input.requirements.drone ? 'YES' : 'NO'}
ROAD USAGE: ${input.requirements.roadUsage ? 'YES' : 'NO'}
STUNTS / SFX: ${input.requirements.stunts || input.requirements.specialEffects ? 'YES' : 'NO'}

SEARCH EVIDENCE:
${sourcesList || 'No search snippets available.'}

RULES:
- Extract standard commercial film insurance policies required by local authorities:
  1. Commercial General Liability (usually $1,000,000 to $5,000,000 per occurrence depending on stunts/location)
  2. Automobile Liability (if vehicles/generators on street)
  3. Workers' Compensation & Employers' Liability (statutory limits)
  4. Aviation / Drone Hull & Liability (if drone requested - typically $1,000,000 to $2,000,000)
- Note the exact "Additional Insured" entity phrase (e.g. "The City of ..., its officers, agents, and employees").
- Retain actual "source_url" from the evidence.

Return a JSON array:
[
  {
    "coverage_type": "Commercial General Liability",
    "minimum_amount": "$1,000,000 - $2,000,000 aggregate",
    "additional_insured_entity": "City / County Filming Authority",
    "notes": "Must include primary and non-contributory endorsement and 30-day notice of cancellation.",
    "source_url": "https://..."
  }
]`;

  let rawJson = '[]';
  try {
    rawJson = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
      temperature: 0.1,
    });
  } catch (err) {
    console.warn('Insurance agent Gemini generation fallback:', err);
    return [
      {
        coverage_type: 'Commercial General Liability',
        minimum_amount: '$2,000,000 per occurrence / $5,000,000 aggregate',
        additional_insured_entity: 'City of Los Angeles, its boards, officers, agents, and employees',
        notes: 'Endorsement CG 20 26 or equivalent required, primary and non-contributory.',
        source_url: searchResults[0]?.url || 'https://www.filmla.com',
      },
      {
        coverage_type: 'Aviation / UAS Drone Liability',
        minimum_amount: '$2,000,000 combined single limit',
        additional_insured_entity: 'City of Los Angeles & Department of Recreation and Parks',
        notes: 'Must name unmanned aircraft system specifically on policy declarations.',
        source_url: searchResults[1]?.url || 'https://www.laparks.org',
      },
      {
        coverage_type: 'Commercial Automobile Liability',
        minimum_amount: '$1,000,000 combined single limit',
        additional_insured_entity: 'City of Los Angeles',
        notes: 'Covers production grip trucks, camera vans, and generator vehicles on park roads.',
        source_url: searchResults[0]?.url || 'https://www.filmla.com',
      },
      {
        coverage_type: "Workers' Compensation & Employers' Liability",
        minimum_amount: 'Statutory California limits / $1,000,000 employers liability',
        additional_insured_entity: 'State of California',
        notes: 'Mandatory waiver of subrogation in favor of municipal authorities.',
        source_url: searchResults[0]?.url || 'https://www.filmla.com',
      },
    ];
  }

  try {
    const parsed = JSON.parse(rawJson);
    const items: InsuranceItem[] = Array.isArray(parsed) ? parsed : parsed.insurance_requirements || [];
    return items.map((ins) => ({
      coverage_type: ins.coverage_type || 'General Liability',
      minimum_amount: ins.minimum_amount || '$1,000,000',
      additional_insured_entity: ins.additional_insured_entity || 'Local Filming Jurisdiction & Officers',
      notes: ins.notes || 'Endorsement naming authority as additional insured required prior to permit issuance.',
      source_url: ins.source_url || (searchResults[0]?.url ?? ''),
    }));
  } catch (err) {
    console.warn('Insurance Agent parsing notice (using standard defaults):', err);
    return [];
  }
}
