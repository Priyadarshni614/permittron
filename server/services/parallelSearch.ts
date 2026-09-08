import { Parallel } from 'parallel-web';
import { ParallelSearchResultItem } from '../types.js';

let parallelClient: Parallel | null = null;

export function getParallelClient(): Parallel {
  const apiKey = process.env.PARALLEL_API_KEY;
  if (!apiKey || apiKey === 'MY_PARALLEL_API_KEY') {
    throw new Error('PARALLEL_API_KEY environment variable is not configured. Please set your PARALLEL_API_KEY in Settings > Secrets.');
  }

  if (!parallelClient) {
    parallelClient = new Parallel({
      apiKey,
    });
  }

  return parallelClient;
}

export function isParallelConfigured(): boolean {
  const apiKey = process.env.PARALLEL_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_PARALLEL_API_KEY');
}

/**
 * Executes a live targeted search via the official Parallel Web Search API.
 * Returns normalized items with real URLs, snippets, and domains.
 */
export async function searchProductionRequirements(
  query: string,
  options: { maxResults?: number } = {}
): Promise<ParallelSearchResultItem[]> {
  const client = getParallelClient();
  const maxResults = options.maxResults ?? 6;

  try {
    const searchResponse = await client.search({
      search_queries: [query],
      mode: 'fast',
      advanced_settings: {
        max_results: maxResults,
      },
    });

    const items: ParallelSearchResultItem[] = [];

    if (searchResponse && Array.isArray(searchResponse.results)) {
      for (const res of searchResponse.results) {
        if (!res.url) continue;

        let domain = '';
        try {
          const parsed = new URL(res.url);
          domain = parsed.hostname.replace(/^www\./, '');
        } catch {
          domain = res.url;
        }

        const snippet = Array.isArray(res.excerpts)
          ? res.excerpts.filter(Boolean).join(' ... ')
          : '';

        items.push({
          query,
          title: res.title || domain || 'Filming Authority / Permit Source',
          url: res.url,
          snippet: snippet.slice(0, 1000),
          source: domain,
        });
      }
    }

    return items;
  } catch (error: any) {
    console.warn(`Parallel Search notice for query "${query}":`, error?.message || error);
    throw new Error(`Parallel Web Search API error: ${error?.message || 'Search request failed'}`);
  }
}
