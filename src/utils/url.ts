/**
 * Sanitizes an external URL on the client to permit only http: and https: protocols.
 * Returns empty string for invalid or unsafe URIs (e.g., javascript:, data:).
 */
export function sanitizeUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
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
 * Extracts a clean hostname from a sanitized http(s) URL.
 */
export function getSafeHostname(rawUrl?: string | null, fallback = 'Official Source'): string {
  const safe = sanitizeUrl(rawUrl);
  if (!safe) return fallback;
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}
