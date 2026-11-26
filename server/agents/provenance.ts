import {
  AlternativeLocationItem,
  InsuranceItem,
  JurisdictionItem,
  LocationInfo,
  ParallelSearchResultItem,
  PermitItem,
  RegulationItem,
  VerificationStatus,
} from '../types.js';
import { extractDomain, isOfficialSourceUrl, sanitizeHttpUrl } from '../utils/url.js';

export interface ResolvedProvenance {
  source_url: string;
  source_date?: string;
  is_official_source: boolean;
  verification_status: VerificationStatus;
}

export function resolveProvenance(
  rawUrl: unknown,
  searchResults: ParallelSearchResultItem[],
  options: { isUnconfirmed?: boolean } = {}
): ResolvedProvenance {
  const candidateUrl = sanitizeHttpUrl(rawUrl);
  const candidateDomain = candidateUrl ? extractDomain(candidateUrl) : '';

  const matchedSource =
    searchResults.find((s) => candidateUrl && s.url === candidateUrl) ||
    searchResults.find((s) => candidateDomain && s.source === candidateDomain) ||
    (searchResults.length > 0 && !candidateUrl ? searchResults[0] : undefined);

  const finalUrl = candidateUrl || matchedSource?.url || '';
  const isOfficial =
    Boolean(matchedSource?.is_official_source) || (finalUrl ? isOfficialSourceUrl(finalUrl) : false);

  let verificationStatus: VerificationStatus = 'AI_SYNTHESIS';
  if (options.isUnconfirmed) {
    verificationStatus = 'UNCONFIRMED';
  } else if (matchedSource && (matchedSource.is_official_source || candidateUrl === matchedSource.url)) {
    verificationStatus = 'VERIFIED_SOURCE';
  }

  return {
    source_url: finalUrl,
    ...(matchedSource?.published_date ? { source_date: matchedSource.published_date } : {}),
    is_official_source: isOfficial,
    verification_status: verificationStatus,
  };
}

export function normalizeLocationInfo(
  rawInput: string,
  parsedLocation: Partial<LocationInfo> | undefined,
  searchResults: ParallelSearchResultItem[]
): LocationInfo {
  const hasOfficialSources = searchResults.some((s) => s.is_official_source);
  return {
    raw_input: rawInput,
    formatted_name: parsedLocation?.formatted_name?.trim() || rawInput,
    country: parsedLocation?.country?.trim() || 'United States',
    state_province: parsedLocation?.state_province?.trim() || '',
    city: parsedLocation?.city?.trim() || rawInput,
    local_authority: parsedLocation?.local_authority?.trim() || 'Municipal Film Office',
    jurisdictions: Array.isArray(parsedLocation?.jurisdictions) && parsedLocation.jurisdictions.length > 0
      ? parsedLocation.jurisdictions
      : [rawInput],
    special_areas: Array.isArray(parsedLocation?.special_areas) ? parsedLocation.special_areas : [],
    protected_areas: Array.isArray(parsedLocation?.protected_areas) ? parsedLocation.protected_areas : [],
    verification_status: hasOfficialSources ? 'VERIFIED_SOURCE' : 'AI_SYNTHESIS',
  };
}

export function normalizeJurisdictions(
  items: Array<Partial<JurisdictionItem>>
): JurisdictionItem[] {
  return items.map((j) => {
    const safeWebsite = sanitizeHttpUrl(j.website);
    return {
      name: j.name?.trim() || 'Municipal District',
      level: j.level || 'City',
      authority: j.authority?.trim() || 'Local Authority',
      website: safeWebsite,
      is_official_source: safeWebsite ? isOfficialSourceUrl(safeWebsite) : false,
    };
  });
}

export function normalizePermits(
  items: Array<Partial<PermitItem>>,
  searchResults: ParallelSearchResultItem[]
): PermitItem[] {
  return items.map((p, idx) => {
    const processingDays =
      typeof p.processing_days === 'number' && Number.isFinite(p.processing_days)
        ? Math.max(0, Math.round(p.processing_days))
        : null;
    const prov = resolveProvenance(p.source_url, searchResults, {
      isUnconfirmed: processingDays === null,
    });
    const safeAppUrl = sanitizeHttpUrl(p.application_url);

    return {
      id: p.id?.trim() || `permit-${idx + 1}`,
      name: p.name?.trim() || 'Filming Permit',
      authority: p.authority?.trim() || 'Local Filming Authority',
      required: p.required !== false,
      processing_days: processingDays,
      required_documents: Array.isArray(p.required_documents) ? p.required_documents : [],
      application_url: safeAppUrl,
      source_url: prov.source_url,
      ...(prov.source_date ? { source_date: prov.source_date } : {}),
      is_official_source: prov.is_official_source,
      verification_status: prov.verification_status,
      evidence: p.evidence?.trim() || 'Verify requirements directly with the issuing municipal office.',
    };
  });
}

export function normalizeRegulations(
  items: Array<Partial<RegulationItem>>,
  searchResults: ParallelSearchResultItem[]
): RegulationItem[] {
  return items.map((r) => {
    const prov = resolveProvenance(r.source_url, searchResults);
    return {
      category: r.category || 'public_space',
      title: r.title?.trim() || 'Filming Regulation',
      rule: r.rule?.trim() || 'Compliance with jurisdiction filming protocols is required.',
      restriction_level: r.restriction_level || 'RESTRICTED',
      evidence: r.evidence?.trim() || 'Verify municipal ordinance directly with the local film office.',
      source_url: prov.source_url,
      ...(prov.source_date ? { source_date: prov.source_date } : {}),
      is_official_source: prov.is_official_source,
      verification_status: prov.verification_status,
    };
  });
}

export function normalizeInsurance(
  items: Array<Partial<InsuranceItem>>,
  searchResults: ParallelSearchResultItem[]
): InsuranceItem[] {
  return items.map((ins) => {
    const prov = resolveProvenance(ins.source_url, searchResults);
    return {
      coverage_type: ins.coverage_type?.trim() || 'Commercial General Liability',
      minimum_amount: ins.minimum_amount?.trim() || '$1,000,000',
      additional_insured_entity: ins.additional_insured_entity?.trim() || 'Local Municipal Filming Authority',
      notes: ins.notes?.trim() || 'Endorsement naming issuing authority as additional insured required.',
      source_url: prov.source_url,
      ...(prov.source_date ? { source_date: prov.source_date } : {}),
      is_official_source: prov.is_official_source,
      verification_status: prov.verification_status,
    };
  });
}

export function normalizeAlternatives(
  items: Array<Partial<AlternativeLocationItem>>,
  searchResults: ParallelSearchResultItem[]
): AlternativeLocationItem[] {
  return items.slice(0, 3).map((alt, idx) => {
    const prov = resolveProvenance(alt.source_url, searchResults);
    return {
      id: alt.id?.trim() || `alt-${idx + 1}`,
      name: alt.name?.trim() || `Alternative Filming Site ${idx + 1}`,
      distance: alt.distance?.trim() || 'Regional vicinity',
      feasibility_score:
        typeof alt.feasibility_score === 'number'
          ? Math.max(0, Math.min(100, Math.round(alt.feasibility_score)))
          : 85,
      risk_level: alt.risk_level || 'LOW',
      processing_days:
        typeof alt.processing_days === 'number' ? Math.max(0, Math.round(alt.processing_days)) : 5,
      permit_count:
        typeof alt.permit_count === 'number' ? Math.max(0, Math.round(alt.permit_count)) : 1,
      why_better: alt.why_better?.trim() || 'Potentially faster turnaround and fewer overlapping authorities.',
      key_differences: Array.isArray(alt.key_differences) ? alt.key_differences : [],
      restrictions: Array.isArray(alt.restrictions) ? alt.restrictions : [],
      source_url: prov.source_url,
      is_official_source: prov.is_official_source,
      verification_status: prov.verification_status,
      is_recommended: alt.is_recommended ?? idx === 0,
    };
  });
}

export function buildSourcePromptContext(searchResults: ParallelSearchResultItem[]): string {
  if (searchResults.length === 0) {
    return 'No live web search results were retrieved. Distinguish clearly between confirmed public rules and estimates; set "processing_days" to null when unknown.';
  }

  return searchResults
    .map(
      (s, idx) =>
        `[Source #${idx + 1}${s.is_official_source ? ' - OFFICIAL' : ''}]
Domain: ${s.source}
Title: ${s.title}
URL: ${s.url}
${s.published_date ? `Published: ${s.published_date}\n` : ''}Snippet: ${s.snippet}`
    )
    .join('\n\n');
}
