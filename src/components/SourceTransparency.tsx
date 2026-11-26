import React from 'react';
import { Globe, ExternalLink, Landmark, Calendar } from 'lucide-react';
import { ParallelSearchResultItem } from '../types.js';
import { getSafeHostname, sanitizeUrl } from '../utils/url.js';

interface SourceTransparencyProps {
  sources: ParallelSearchResultItem[];
}

export const SourceTransparency: React.FC<SourceTransparencyProps> = ({ sources }) => {
  const officialCount = sources.filter((s) => s.is_official_source).length;

  return (
    <section
      id="sources-evidence"
      aria-labelledby="sources-audit-heading"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                SOURCE PROVENANCE AUDIT TRAIL
              </span>
              <span className="text-xs text-zinc-400">Official Municipal Grounding</span>
            </div>
            <h2 id="sources-audit-heading" className="mt-2 font-mono text-xl font-bold text-white sm:text-2xl">
              Retrieved Web Sources &amp; Official Citations
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Official government and film commission domains are prioritized above general web results. Dates reflect retrieved publication metadata when available.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2 text-xs font-mono text-emerald-300">
              <Landmark className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>{officialCount} Official Portals</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-mono text-zinc-300">
              <Globe className="h-4 w-4 text-blue-400" aria-hidden="true" />
              <span>{sources.length} Total Sources</span>
            </div>
          </div>
        </div>

        {/* Source cards grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {sources.length === 0 ? (
            <div className="col-span-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400 italic">
              No live web citations retrieved; regulatory items above reflect AI synthesis requiring local film office confirmation.
            </div>
          ) : (
            sources.map((item, idx) => {
              const safeUrl = sanitizeUrl(item.url);
              const domain = getSafeHostname(safeUrl, item.source || 'External Source');

              return (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-all hover:border-zinc-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-400 uppercase">
                          {item.source || domain}
                        </span>
                        {item.is_official_source && (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 uppercase">
                            <Landmark className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Official Portal</span>
                          </span>
                        )}
                        {item.published_date && (
                          <span className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                            <Calendar className="h-2.5 w-2.5 text-zinc-400" aria-hidden="true" />
                            <span>{item.published_date}</span>
                          </span>
                        )}
                      </div>

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open source ${item.title} at ${domain}`}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] font-mono text-zinc-200 hover:border-amber-500/50 hover:text-amber-300 shrink-0"
                        >
                          <span>Open Source</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    <h3 className="mt-2 text-xs font-semibold text-white line-clamp-1">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-xs text-zinc-300 line-clamp-3 leading-relaxed">
                      "{item.snippet}"
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-900 pt-2 text-[10px] font-mono text-zinc-400">
                    <span className="truncate max-w-[280px]">{domain}</span>
                    {item.query && (
                      <span className="truncate text-zinc-400 max-w-[200px]">Query: {item.query}</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};
