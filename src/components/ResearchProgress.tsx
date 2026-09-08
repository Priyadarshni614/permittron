import React from 'react';
import { CheckCircle2, Loader2, Globe, Search, Terminal, ArrowUpRight } from 'lucide-react';

export interface ProgressStepItem {
  id: string;
  label: string;
  sublabel: string;
}

const ALL_STEPS: ProgressStepItem[] = [
  { id: 'location', label: 'Identifying Location & Boundaries', sublabel: 'Resolving coordinates & geographic hierarchy' },
  { id: 'jurisdictions', label: 'Detecting Jurisdictions', sublabel: 'City, County, State, and Park authority mapping' },
  { id: 'permits', label: 'Searching Filming Permits', sublabel: 'Querying official permit offices & application portals' },
  { id: 'regulations', label: 'Checking Local Regulations', sublabel: 'Scanning curfews, noise limits, drone & road restrictions' },
  { id: 'insurance', label: 'Checking Insurance Requirements', sublabel: 'Extracting commercial liability minimums & endorsements' },
  { id: 'timeline', label: 'Calculating Permit Timeline', sublabel: 'Deterministic date arithmetic for lead times vs shoot date' },
  { id: 'feasibility', label: 'Evaluating Feasibility & Blockers', sublabel: 'Scoring 4 risk pillars and computing primary bottlenecks' },
  { id: 'alternatives', label: 'Finding Nearby Alternatives', sublabel: 'Researching streamlined locations via Parallel Search' },
];

interface ResearchProgressProps {
  currentStepIndex: number;
  activeQueries: string[];
  discoveredSources: Array<{ title: string; url: string; source: string }>;
  activeDetail?: string;
}

export const ResearchProgress: React.FC<ResearchProgressProps> = ({
  currentStepIndex,
  activeQueries,
  discoveredSources,
  activeDetail,
}) => {
  return (
    <div id="live-research-ui" className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-2xl backdrop-blur-md">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" />
            </span>
            <div>
              <h3 className="font-mono text-sm font-bold tracking-wider text-zinc-100">
                LIVE PRODUCTION FEASIBILITY ENGINE ACTIVE
              </h3>
              <p className="text-xs text-zinc-400">
                Multi-agent inquiry powered by Gemini 3.8 Flash &amp; Parallel Web Search SDK
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-mono font-semibold text-emerald-400">
            <Globe className="h-3.5 w-3.5 animate-pulse" />
            LIVE WEB RESEARCH
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          {/* Steps Column */}
          <div className="lg:col-span-7">
            <div className="space-y-3">
              {ALL_STEPS.map((step, idx) => {
                const isCompleted = idx < currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                const isPending = idx > currentStepIndex;

                return (
                  <div
                    key={step.id}
                    className={`flex items-start gap-3.5 rounded-xl border p-3 transition-all ${
                      isCurrent
                        ? 'border-amber-500/60 bg-amber-500/10 text-white shadow-md'
                        : isCompleted
                        ? 'border-zinc-800/80 bg-zinc-950/40 text-zinc-300'
                        : 'border-zinc-900 bg-zinc-950/20 text-zinc-600 opacity-60'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isCompleted ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : isCurrent ? (
                        <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
                      ) : (
                        <div className="h-5 w-5 rounded-full border border-zinc-700 bg-zinc-800/50 text-center font-mono text-[10px] leading-5 text-zinc-500">
                          {idx + 1}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-xs font-bold ${
                            isCurrent ? 'text-amber-300' : isCompleted ? 'text-zinc-200' : 'text-zinc-500'
                          }`}
                        >
                          {step.label}
                        </span>
                        {isCurrent && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono font-medium text-amber-300">
                            IN PROGRESS
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate">{step.sublabel}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeDetail && (
              <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-xs text-zinc-300">
                <span className="font-mono text-amber-400 font-semibold mr-2">CURRENT ACTION:</span>
                {activeDetail}
              </div>
            )}
          </div>

          {/* Live Evidence & Terminal Column */}
          <div className="flex flex-col lg:col-span-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-zinc-400">
                <Terminal className="h-3.5 w-3.5 text-amber-400" />
                <span>PARALLEL SEARCH EVIDENCE LOG</span>
              </div>
              <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-mono text-zinc-400">
                {discoveredSources.length} sources
              </span>
            </div>

            {/* Queries Stream */}
            <div className="mb-3 space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Active Search Queries</div>
              <div className="max-h-24 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-[11px] font-mono space-y-1 text-zinc-400">
                {activeQueries.length === 0 ? (
                  <div className="text-zinc-600 italic">Initializing search queries...</div>
                ) : (
                  activeQueries.map((q, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-zinc-300 truncate">
                      <Search className="h-3 w-3 shrink-0 text-amber-400" />
                      <span className="truncate">{q}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Live Sources Log */}
            <div className="flex-1 flex flex-col min-h-[160px]">
              <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Discovered Official URLs</div>
              <div className="flex-1 max-h-48 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950 p-2 space-y-2">
                {discoveredSources.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-zinc-600 italic">
                    Waiting for first search results from Parallel...
                  </div>
                ) : (
                  discoveredSources.slice(-6).map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block rounded-md border border-zinc-800/80 bg-zinc-900/60 p-2 text-left transition-colors hover:border-amber-500/40 hover:bg-zinc-850"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-300">
                        <span className="font-semibold text-amber-400 truncate">{src.source}</span>
                        <ArrowUpRight className="h-3 w-3 text-zinc-500 group-hover:text-amber-400 shrink-0" />
                      </div>
                      <div className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{src.title}</div>
                    </a>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
