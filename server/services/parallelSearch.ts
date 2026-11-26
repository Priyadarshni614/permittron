import { Parallel } from 'parallel-web';
import { ParallelSearchResultItem } from '../types.js';
import { ExternalServiceError } from '../middleware/errorHandler.js';
import { TtlCache, withTimeout } from '../utils/concurrency.js';
import { extractDomain, isOfficialSourceUrl, sanitizeHttpUrl } from '../utils/url.js';
import { logger } from '../utils/logger.js';

let parallelClient: Parallel | null = null;

// 15-minute TTL cache for repeatable regulatory web queries
export const parallelSearchCache = new TtlCache<ParallelSearchResultItem[]>(15 * 60 * 1000, 200);

export function getParallelClient(): Parallel {
  const apiKey = process.env.PARALLEL_API_KEY;
  if (!apiKey || apiKey === 'MY_PARALLEL_API_KEY') {
    throw new ExternalServiceError(
      'parallel',
      'Parallel Web Search integration is not configured on the server.',
      503
    );
  }

  if (!parallelClient) {
    parallelClient = new Parallel({ apiKey });
  }

  return parallelClient;
}

export function isParallelConfigured(): boolean {
  const apiKey = process.env.PARALLEL_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_PARALLEL_API_KEY');
}

interface RawParallelResult {
  url?: string;
  title?: string | null;
  excerpts?: string[] | null;
  publish_date?: string | null;
}

/**
 * Executes a live targeted search via the official Parallel Web Search API with caching,
 * strict timeout, retries, URL sanitization, and official source prioritization.
 */
export async function searchProductionRequirements(
  query: string,
  options: { maxResults?: number; timeoutMs?: number; skipCache?: boolean } = {}
): Promise<ParallelSearchResultItem[]> {
  const maxResults = options.maxResults ?? 6;
  const timeoutMs = options.timeoutMs ?? 12_000;
  const cacheKey = `${query.trim().toLowerCase()}::${maxResults}`;

  if (!options.skipCache) {
    const cached = parallelSearchCache.get(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const client = getParallelClient();
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const searchResponse = await withTimeout(
        client.search({
          search_queries: [query],
          mode: 'fast',
          advanced_settings: {
            max_results: maxResults,
          },
        }),
        timeoutMs,
        `Parallel search (${query.slice(0, 60)})`
      );

      const items: ParallelSearchResultItem[] = [];
      const results = (searchResponse?.results || []) as RawParallelResult[];

      for (const res of results) {
        const safeUrl = sanitizeHttpUrl(res.url);
        if (!safeUrl) continue;

        const domain = extractDomain(safeUrl) || 'unknown-source';
        const snippet = Array.isArray(res.excerpts)
          ? res.excerpts.filter(Boolean).join(' ... ').slice(0, 1000)
          : '';
        const publishedDate =
          typeof res.publish_date === 'string' && res.publish_date.trim()
            ? res.publish_date.trim()
            : undefined;

        items.push({
          query,
          title: res.title?.trim() || domain || 'Filming Authority / Permit Source',
          url: safeUrl,
          snippet,
          source: domain,
          ...(publishedDate ? { published_date: publishedDate } : {}),
          is_official_source: isOfficialSourceUrl(safeUrl),
        });
      }

      // Prioritize official government / municipal / film commission sources first
      items.sort((a, b) => Number(Boolean(b.is_official_source)) - Number(Boolean(a.is_official_source)));

      if (!options.skipCache) {
        parallelSearchCache.set(cacheKey, items);
      }

      return items;
    } catch (err) {
      lastError = err;
      logger.warn('Parallel search attempt failed', {
        query,
        attempt: attempt + 1,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }

  if (lastError instanceof ExternalServiceError) {
    throw lastError;
  }

  throw new ExternalServiceError(
    'parallel',
    'Parallel Web Search request failed or timed out.',
    502
  );
}
