import React from 'react';
import { ArrowRight, MapPin, FileCheck2, CalendarClock, ShieldAlert, Sparkles, Cloud, Globe2 } from 'lucide-react';

interface HeroSectionProps {
  onScrollToForm: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onScrollToForm }) => {
  return (
    <section id="hero-section" className="relative overflow-hidden pt-12 pb-16 text-center lg:pt-16 lg:pb-20">
      {/* Subtle Background Glow */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[450px] w-[750px] rounded-full bg-amber-500/5 blur-[120px]" />
        <div className="h-[350px] w-[600px] rounded-full bg-blue-500/5 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Header Badge */}
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs text-zinc-300 shadow-inner">
          <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="font-semibold text-zinc-200">Autonomous Cinema AI</span>
          <span className="text-zinc-600">|</span>
          <span className="text-amber-400 font-medium">Production Feasibility Engine</span>
        </div>

        {/* Hero Title */}
        <h1 className="font-mono text-4xl font-extrabold tracking-tight text-white sm:text-6xl sm:leading-tight">
          Is this location <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-amber-200 bg-clip-text text-transparent">
            actually shootable?
          </span>
        </h1>

        {/* Description */}
        <p className="mx-auto mt-6 max-w-2xl text-base text-zinc-400 sm:text-lg sm:leading-relaxed">
          Grounded with live web evidence via <strong className="text-zinc-200">Parallel Search API</strong> and analyzed by <strong className="text-zinc-200">Gemini AI</strong> to verify municipal film permits, city regulations, and approval timelines before your production commits budget.
        </p>

        {/* Action Buttons */}
        <div className="mt-8 flex items-center justify-center">
          <button
            id="btn-check-location"
            type="button"
            onClick={onScrollToForm}
            className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-8 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 hover:shadow-amber-500/30"
          >
            <span>CHECK LOCATION FEASIBILITY</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Pipeline Step Visualizer */}
        <div className="mt-12 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 backdrop-blur-sm sm:p-6">
          <div className="text-[11px] font-mono font-semibold uppercase tracking-widest text-zinc-400 mb-4">
            Autonomous Feasibility Pipeline
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 text-center">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs font-bold text-zinc-200">LOCATION</span>
              <span className="text-[11px] text-zinc-400">Jurisdiction &amp; Parks</span>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 text-center">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs font-bold text-zinc-200">PERMITS</span>
              <span className="text-[11px] text-zinc-400">City, Police, Drone</span>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 text-center">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs font-bold text-zinc-200">TIMELINE</span>
              <span className="text-[11px] text-zinc-400">Business Days vs Dates</span>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 text-center">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-mono text-xs font-bold text-zinc-200">FEASIBILITY</span>
              <span className="text-[11px] text-zinc-400">Blockers &amp; Alternatives</span>
            </div>
          </div>
        </div>

        {/* Technology Badges */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400">
          <span className="text-zinc-400 font-mono text-[11px] uppercase tracking-wider">Engine Power:</span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-zinc-200 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            Gemini 4 Hydrogen
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-zinc-200 font-medium">
            <Cloud className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Google Cloud
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-zinc-200 font-medium">
            <Globe2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Parallel Web Search SDK
          </span>
        </div>
      </div>
    </section>
  );
};
