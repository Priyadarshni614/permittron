import React from 'react';
import { Globe, ExternalLink, ShieldCheck, Search } from 'lucide-react';
import { ParallelSearchResultItem } from '../types.js';

interface SourceTransparencyProps {
  sources: ParallelSearchResultItem[];
}

export const SourceTransparency: React.FC<SourceTransparencyProps> = ({ sources }) => {
  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return 'Official Document';
    }
  };

  return (
    <div id="sources-evidence" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-emerald-400">
                PARALLEL WEB SEARCH EVIDENCE
              </span>
              <span className="text-xs text-zinc-500">Official Municipal Grounding</span>
            </div>
            <h2 className="mt-2 font-mono text-xl font-bold text-white sm:text-2xl">
              Verified Government Sources &amp; Audit Trail
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              All permit timelines, fees, insurance limits, and restriction levels were extracted directly from these live web citations.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-xs font-mono text-zinc-400">
            <Globe className="h-4 w-4 text-emerald-400" />
            <span>{sources.length} Verified Sources Grounded</span>
          </div>
        </div>

        {/* Source cards grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {sources.length === 0 ? (
            <div className="col-span-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-500 italic">
              No live search citations available.
            </div>
          ) : (
            sources.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-all hover:border-zinc-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-400 uppercase">
                      {item.source || getDomain(item.url)}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] font-mono text-zinc-300 hover:border-amber-500/50 hover:text-amber-300 shrink-0"
                    >
                      <span>Open Source</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <h3 className="mt-2 text-xs font-semibold text-white line-clamp-1">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-xs text-zinc-400 line-clamp-3 leading-relaxed">
                    "{item.snippet}"
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-900 pt-2 text-[10px] font-mono text-zinc-500">
                  <span className="truncate max-w-[280px]">{getDomain(item.url)}</span>
                  {item.query && (
                    <span className="truncate text-zinc-600 max-w-[180px]">Query: {item.query}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
