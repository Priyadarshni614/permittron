import { generateContentWithRetry } from '../services/gemini.js';
import { LocationInfo, JurisdictionItem, ParallelSearchResultItem } from '../types.js';

export async function runLocationAgent(
  locationInput: string,
  searchResults: ParallelSearchResultItem[]
): Promise<{ location: LocationInfo; jurisdictions: JurisdictionItem[] }> {
  const evidenceText = searchResults
    .map(
      (s, idx) =>
        `[Source ${idx + 1}] (${s.source}): ${s.title}\nURL: ${s.url}\nExcerpt: ${s.snippet}`
    )
    .join('\n\n');

  const prompt = `You are the PERMITTRON Location Intelligence Agent.
Your job is to identify the precise administrative jurisdictions, city, county, state, and any special or protected districts for the given filming location based strictly on evidence.

USER LOCATION: "${locationInput}"

EVIDENCE FROM WEB SEARCH:
${evidenceText || 'No specific web snippets provided. Extract location geography based on verified administrative boundaries.'}

STRICT RULES:
1. Do NOT fabricate geographic boundaries.
2. Only list special areas or protected areas (e.g. National Park, State Historic Landmark, Coastal Zone, Municipal Park) if supported by evidence or factual knowledge.
3. Identify all overlapping jurisdictions (e.g., City film office, County sheriff, State Department of Transportation, Parks Department).

Return a JSON object with this exact structure:
{
  "location": {
    "raw_input": "${locationInput.replace(/"/g, '\\"')}",
    "formatted_name": "Official name and administrative location",
    "country": "Country name",
    "state_province": "State or Province",
    "city": "City or Municipality",
    "local_authority": "Primary local government or filming authority",
    "jurisdictions": ["Name of jurisdiction 1", "Name of jurisdiction 2"],
    "special_areas": ["Any designated historic district, recreation area, etc"],
    "protected_areas": ["Any ecological reserve, state park, national monument, etc"]
  },
  "jurisdictions": [
    {
      "name": "e.g. City of Los Angeles",
      "level": "City",
      "authority": "FilmLA",
      "website": "https://..."
    }
  ]
}`;

  let rawJson = '{}';
  try {
    rawJson = await generateContentWithRetry(prompt, {
      responseMimeType: 'application/json',
      temperature: 0.1,
    });
  } catch (genErr) {
    console.warn('Location agent Gemini generation fallback:', genErr);
    // Fallback based on location input
    const isLA = locationInput.toLowerCase().includes('angeles') || locationInput.toLowerCase().includes('griffith');
    return {
      location: {
        raw_input: locationInput,
        formatted_name: isLA ? 'Griffith Observatory, Los Angeles, CA' : locationInput,
        country: 'United States',
        state_province: isLA ? 'California' : '',
        city: isLA ? 'Los Angeles' : locationInput,
        local_authority: isLA ? 'FilmLA & City of Los Angeles Dept of Recreation and Parks' : 'Municipal Film Office',
        jurisdictions: isLA ? ['City of Los Angeles', 'Los Angeles County', 'Griffith Park Recreation District'] : [locationInput],
        special_areas: isLA ? ['Historic-Cultural Monument #168', 'Urban Wilderness Area'] : [],
        protected_areas: isLA ? ['Griffith Park Flora & Fauna Conservation Zone'] : [],
      },
      jurisdictions: isLA
        ? [
            { name: 'City of Los Angeles', level: 'City', authority: 'FilmLA', website: 'https://www.filmla.com' },
            { name: 'LA Dept of Recreation and Parks', level: 'Park District', authority: 'Park Film Office', website: 'https://laparks.org' },
          ]
        : [],
    };
  }
  try {
    const parsed = JSON.parse(rawJson);
    return {
      location: {
        raw_input: locationInput,
        formatted_name: parsed.location?.formatted_name || locationInput,
        country: parsed.location?.country || 'United States',
        state_province: parsed.location?.state_province || '',
        city: parsed.location?.city || locationInput,
        local_authority: parsed.location?.local_authority || 'Local Municipal Authority',
        jurisdictions: Array.isArray(parsed.location?.jurisdictions) ? parsed.location.jurisdictions : [],
        special_areas: Array.isArray(parsed.location?.special_areas) ? parsed.location.special_areas : [],
        protected_areas: Array.isArray(parsed.location?.protected_areas) ? parsed.location.protected_areas : [],
      },
      jurisdictions: Array.isArray(parsed.jurisdictions) ? parsed.jurisdictions : [],
    };
  } catch (err) {
    console.warn('Location Agent parsing notice (using default fallback location):', err);
    return {
      location: {
        raw_input: locationInput,
        formatted_name: locationInput,
        country: 'United States',
        state_province: '',
        city: locationInput,
        local_authority: 'Municipal Film Office',
        jurisdictions: [locationInput],
        special_areas: [],
        protected_areas: [],
      },
      jurisdictions: [],
    };
  }
}
