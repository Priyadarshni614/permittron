import React, { useState } from 'react';
import {
  MapPin,
  Clock,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Scale,
} from 'lucide-react';
import { AlternativeLocationItem, AnalysisResponse } from '../types.js';

interface AlternativeLocationsProps {
  alternatives: AlternativeLocationItem[];
  originalData: AnalysisResponse;
  onSelectAlternative: (locationName: string) => void;
}

export const AlternativeLocations: React.FC<AlternativeLocationsProps> = ({
  alternatives,
  originalData,
  onSelectAlternative,
}) => {
  const [comparingAlt, setComparingAlt] = useState<AlternativeLocationItem | null>(null);

  if (!alternatives || alternatives.length === 0) {
    return null;
  }

  const { feasibility, location, timeline } = originalData;
  const longestOriginalProcessing = Math.max(...timeline.map((t) => t.processing_days || 0), 0);

  return (
    <div id="alternative-locations" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-emerald-400">
                PARALLEL SEARCH DISCOVERY
              </span>
              <span className="text-xs text-zinc-500">Fast-Track Locations</span>
            </div>
            <h2 className="mt-2 font-mono text-xl font-bold text-white sm:text-2xl">
              Recommended Shootable Alternatives
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Because your target location faces approval deficits, our agent discovered nearby alternatives with streamlined permitting.
            </p>
          </div>

          <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1 font-mono text-xs text-zinc-400">
            Top {alternatives.length} Pre-Screened
          </span>
        </div>

        {/* Alternatives Cards Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {alternatives.map((alt, idx) => (
            <div
              key={alt.id}
              className={`relative flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                alt.is_recommended
                  ? 'border-emerald-500/60 bg-gradient-to-b from-emerald-950/30 to-zinc-950/80 shadow-lg shadow-emerald-950/40'
                  : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
              }`}
            >
              {alt.is_recommended && (
                <div className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500 px-3 py-0.5 text-[10px] font-mono font-black uppercase tracking-wider text-zinc-950 shadow-sm">
                  <Sparkles className="h-3 w-3 fill-zinc-950 text-zinc-950" />
                  RECOMMENDED ALTERNATIVE
                </div>
              )}

              <div>
                {/* Score & Risk Badge */}
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-extrabold text-emerald-400">
                    {alt.feasibility_score}%{' '}
                    <span className="text-xs font-medium uppercase tracking-widest text-emerald-500/90">
                      FEASIBLE
                    </span>
                  </span>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400">
                    {alt.risk_level} RISK
                  </span>
                </div>

                <h3 className="mt-3 font-mono text-lg font-bold text-white line-clamp-2">
                  {alt.name}
                </h3>

                <div className="mt-2 flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <MapPin className="h-3.5 w-3.5 text-amber-400" />
                  <span>{alt.distance}</span>
                </div>

                {/* Turnaround Badge */}
                <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Processing Window:</span>
                    <strong className="font-mono text-emerald-400">
                      {alt.processing_days} DAY CLEARANCE
                    </strong>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-zinc-400">Permit Complexity:</span>
                    <strong className="font-mono text-zinc-200">
                      {alt.permit_count} Permit Required
                    </strong>
                  </div>
                </div>

                {/* Why Better narrative */}
                <p className="mt-4 text-xs text-zinc-300 leading-relaxed">
                  {alt.why_better}
                </p>

                {/* Key differences bullets */}
                <div className="mt-4 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Key Feasibility Advantages</div>
                  {alt.key_differences.map((diff, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs text-zinc-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{diff}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col gap-2 pt-4 border-t border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setComparingAlt(alt)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 px-4 text-xs font-semibold text-zinc-200 hover:bg-zinc-750 hover:text-white"
                >
                  <Scale className="h-3.5 w-3.5 text-amber-400" />
                  <span>COMPARE VS ORIGINAL</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectAlternative(alt.name)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 px-4 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  <span>ANALYZE THIS LOCATION</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Side-by-side Comparison Modal */}
      {comparingAlt && (
        <div
          id="location-comparison-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setComparingAlt(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
                  HEAD-TO-HEAD LOCATION AUDIT
                </span>
                <h2 className="mt-1 font-mono text-xl font-bold text-white sm:text-2xl">
                  Original Location vs. Recommended Alternative
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setComparingAlt(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Comparison Matrix */}
            <div className="mt-6 grid grid-cols-2 gap-4">
              {/* Original Location Column */}
              <div className="rounded-xl border border-red-500/40 bg-red-950/20 p-5">
                <span className="inline-block rounded bg-red-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-red-400 uppercase">
                  ORIGINAL TARGET
                </span>
                <h3 className="mt-2 font-mono text-base font-bold text-white line-clamp-1">
                  {location.formatted_name || originalData.input.location}
                </h3>

                <div className="mt-4 space-y-3 font-mono text-xs">
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Feasibility:</span>
                    <strong className="text-red-400 font-bold">{feasibility.feasibility_score}% ({feasibility.status})</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Risk Assessment:</span>
                    <strong className="text-red-400">{feasibility.risk_level}</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Permit Count:</span>
                    <strong className="text-zinc-200">{originalData.permits.length} Permits</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Longest Lead-Time:</span>
                    <strong className="text-red-400">
                      {longestOriginalProcessing > 0 ? `${longestOriginalProcessing} business days` : 'Unstated'}
                    </strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Timeline Shortfall:</span>
                    <strong className="text-red-400">
                      {feasibility.primary_blocker ? `-${feasibility.primary_blocker.shortfall_days} days` : 'None'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Alternative Location Column */}
              <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/20 p-5">
                <span className="inline-block rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400 uppercase">
                  RECOMMENDED ALTERNATIVE
                </span>
                <h3 className="mt-2 font-mono text-base font-bold text-white line-clamp-1">
                  {comparingAlt.name}
                </h3>

                <div className="mt-4 space-y-3 font-mono text-xs">
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Feasibility:</span>
                    <strong className="text-emerald-400 font-bold">{comparingAlt.feasibility_score}% (FEASIBLE)</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Risk Assessment:</span>
                    <strong className="text-emerald-400">{comparingAlt.risk_level}</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Permit Count:</span>
                    <strong className="text-emerald-400">{comparingAlt.permit_count} Permit</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Longest Lead-Time:</span>
                    <strong className="text-emerald-400">{comparingAlt.processing_days} business days</strong>
                  </div>
                  <div className="flex justify-between border-b border-zinc-800 pb-2">
                    <span className="text-zinc-400">Proximity:</span>
                    <strong className="text-amber-300">{comparingAlt.distance}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Switch Action */}
            <div className="mt-6 flex justify-end gap-3 border-t border-zinc-800 pt-4">
              <button
                type="button"
                onClick={() => setComparingAlt(null)}
                className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700"
              >
                Close Comparison
              </button>
              <button
                type="button"
                onClick={() => {
                  setComparingAlt(null);
                  onSelectAlternative(comparingAlt.name);
                }}
                className="rounded-xl bg-amber-500 px-5 py-2.5 font-mono text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                APPLY &amp; RUN FULL ANALYSIS ON THIS ALTERNATIVE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
