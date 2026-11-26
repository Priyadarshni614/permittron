const OFFICIAL_HOST_SUFFIXES = [
  '.gov',
  '.gov.uk',
  '.gov.ca',
  '.gov.au',
  '.gc.ca',
  '.edu',
  '.mil',
];

const OFFICIAL_DOMAIN_KEYWORDS = [
  'filmla.com',
  'nyc.gov',
  'laparks.org',
  'lapdonline.org',
  'faa.gov',
  'nps.gov',
  'ca.gov',
  'filmsantaclarita.com',
  'filmcommission',
  'film.ny.gov',
  'chicago.gov',
  'santamonica.gov',
  'mrca.ca.gov',
];

/**
 * Sanitizes an untrusted URL to permit only http: and https: protocols.
 * Returns empty string for invalid, relative, or dangerous URLs (e.g. javascript:, data:).
 */
export function sanitizeHttpUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Extracts clean hostname without leading www.
 */
export function extractDomain(rawUrl: string): string {
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) return '';
  try {
    return new URL(safeUrl).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Determines whether a URL belongs to an official government, municipal,
 * park district, or recognized film commission portal.
 */
export function isOfficialSourceUrl(rawUrl: string): boolean {
  const domain = extractDomain(rawUrl);
  if (!domain) return false;

  if (OFFICIAL_HOST_SUFFIXES.some((suffix) => domain.endsWith(suffix))) {
    return true;
  }

  return OFFICIAL_DOMAIN_KEYWORDS.some(
    (keyword) => domain === keyword || domain.endsWith(`.${keyword}`) || domain.includes(keyword)
  );
}
