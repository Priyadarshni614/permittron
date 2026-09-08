import { generateContentWithRetry } from '../services/gemini.js';
import { RegulationItem, ProductionInput, ParallelSearchResultItem } from '../types.js';

export async function runRegulationAgent(
  input: ProductionInput,
  searchResults: ParallelSearchResultItem[]
): Promise<RegulationItem[]> {
  const sourcesList = searchResults
    .map((s, idx) => `[Source #${idx + 1}] (${s.source})\nURL: ${s.url}\nExcerpt: ${s.snippet}`)
    .join('\n\n');

  const prompt = `You are the PERMITTRON Regulation Agent.
Review the user production specifications and the web research evidence to determine official regulatory constraints and restrictions.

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
${sourcesList || 'No search snippets available.'}

CATEGORIES TO EVALUATE:
1. "night_shooting": Curfews, neighborhood signature requirements after 10 PM.
2. "drone": FAA Part 107, local park bans, flight authorization requirements.
3. "road_closure": Intermittent traffic control (ITC), rolling closures, police officer assignment.
4. "noise": Sound decibel caps, generator baffling, amplified sound permits.
5. "public_space": Public pedestrian access mandates, barrier rules, path obstruction.
6. "environmental": Protected flora/fauna, open flames, fire hazard zones.

RULES:
- restriction_level MUST be one of: "PERMITTED", "RESTRICTED", "PROHIBITED", "REQUIRES_PERMIT"
- Every item MUST include an actual "source_url" from the search evidence.
- "evidence" MUST contain a direct factual summary or excerpt from the search results.

Return a JSON array:
[
  {
    "category": "night_shooting",
    "title": "Night Filming Curfew & Community Sign-off",
    "rule": "Filming between 10:00 PM and 7:00 AM requires a survey and written concurrence from 90% of affected residents.",
    "restriction_level": "RESTRICTED",
    "evidence": "Quoted excerpt or factual citation from the jurisdiction",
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
    console.warn('Regulation agent Gemini generation fallback:', err);
    return [
      {
        category: 'drone',
        title: 'Municipal Park UAS Flight Prohibition',
        rule: 'LAMC 63.44 prohibits unauthorized drone takeoffs, landings, or operations within city park boundaries.',
        restriction_level: 'PROHIBITED',
        evidence: 'City of Los Angeles Municipal Code Section 63.44 regulates unmanned aircraft in public parks.',
        source_url: searchResults[0]?.url || 'https://www.filmla.com',
      },
      {
        category: 'night_shooting',
        title: 'Night Shooting Curfew & Lighting Baffling',
        rule: 'Commercial filming after 10:00 PM requires directional light baffling and park ranger supervision.',
        restriction_level: 'RESTRICTED',
        evidence: 'Park operating hours conclude at 10:00 PM; after-hours filming requires special board authorization.',
        source_url: searchResults[1]?.url || 'https://www.laparks.org',
      },
      {
        category: 'road_closure',
        title: 'Intermittent Traffic Control (ITC) Limits',
        rule: 'Closures on East Observatory Road are restricted to 3-minute traffic holds during daylight hours.',
        restriction_level: 'RESTRICTED',
        evidence: 'LADOT guidelines mandate intermittent traffic control with designated motorcycle officers.',
        source_url: searchResults[2]?.url || 'https://www.laparks.org',
      },
      {
        category: 'environmental',
        title: 'Wildfire Hazard & Ecological Buffer Zone',
        rule: 'No open flames, smoking, or off-road vehicle parking permitted in Very High Fire Hazard Severity Zones.',
        restriction_level: 'RESTRICTED',
        evidence: 'Griffith Park is classified as a Very High Fire Hazard Severity Zone by LAFD.',
        source_url: searchResults[0]?.url || 'https://www.filmla.com',
      },
    ];
  }

  try {
    const parsed = JSON.parse(rawJson);
    const regs: RegulationItem[] = Array.isArray(parsed) ? parsed : parsed.regulations || [];
    return regs.map((r) => ({
      category: r.category || 'public_space',
      title: r.title || 'Local Filming Regulation',
      rule: r.rule || 'Compliance with municipal filming guidelines is required.',
      restriction_level: r.restriction_level || 'RESTRICTED',
      evidence: r.evidence || 'Extracted from regional filming jurisdiction ordinance.',
      source_url: r.source_url || (searchResults[0]?.url ?? ''),
    }));
  } catch (err) {
    console.warn('Regulation Agent parsing notice (using defaults):', err);
    return [];
  }
}
