import React from 'react';
import { AlertOctagon, ArrowRight, ShieldAlert } from 'lucide-react';
import { PrimaryBlocker } from '../types.js';

interface KillerAlertProps {
  blocker: PrimaryBlocker;
  onScrollToAlternatives: () => void;
}

export const KillerAlert: React.FC<KillerAlertProps> = ({ blocker, onScrollToAlternatives }) => {
  return (
    <div
      id="killer-alert-banner"
      role="alert"
      aria-labelledby="killer-alert-heading"
      className="relative overflow-hidden rounded-2xl border-2 border-red-500/80 bg-gradient-to-r from-red-950/90 via-zinc-900/90 to-red-950/60 p-6 shadow-2xl shadow-red-950/50 backdrop-blur-md"
    >
      {/* Background Warning Watermark */}
      <div className="pointer-events-none absolute -right-6 -bottom-6 opacity-10" aria-hidden="true">
        <AlertOctagon className="h-64 w-64 text-red-500" />
      </div>

      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-red-500/50 bg-red-500/20 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-red-300">
            <ShieldAlert className="h-4 w-4 text-red-400 animate-pulse" aria-hidden="true" />
            <span>CRITICAL PRODUCTION BLOCKER IDENTIFIED</span>
          </div>

          {/* Alert Headline */}
          <h2 id="killer-alert-heading" className="font-mono text-2xl font-black text-white sm:text-3xl">
            {blocker.shortfall_days > 0 ? (
              <>
                Your shoot date is{' '}
                <span className="underline decoration-red-500 underline-offset-4 text-red-400">
                  {blocker.shortfall_days} business days earlier
                </span>{' '}
                than the estimated permit approval timeline.
              </>
            ) : (
              <>
                Strict Regulatory Prohibition: <span className="text-red-400">{blocker.permit_name}</span>
              </>
            )}
          </h2>

          <p className="max-w-2xl text-sm text-red-200/90 leading-relaxed">
            {blocker.reason}
          </p>

          {/* Shortfall Breakdown Grid */}
          <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4 max-w-xl">
            <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-3">
              <span className="block text-[11px] font-mono uppercase text-red-200/80">Permit Name</span>
              <span className="font-semibold text-xs text-white line-clamp-1">{blocker.permit_name}</span>
            </div>

            <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-3">
              <span className="block text-[11px] font-mono uppercase text-red-200/80">Estimated Processing</span>
              <span className="font-mono font-bold text-sm text-white">
                {blocker.estimated_processing_days > 0
                  ? `${blocker.estimated_processing_days} bus. days`
                  : 'Immediate Ban'}
              </span>
            </div>

            <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-3">
              <span className="block text-[11px] font-mono uppercase text-red-200/80">Business Days Left</span>
              <span className="font-mono font-bold text-sm text-amber-300">
                {blocker.days_available} bus. days
              </span>
            </div>

            <div className="rounded-xl border border-red-500/80 bg-red-600/20 p-3">
              <span className="block text-[11px] font-mono uppercase text-red-200">Timeline Shortfall</span>
              <span className="font-mono font-extrabold text-sm text-red-300">
                {blocker.shortfall_days > 0 ? `-${blocker.shortfall_days} bus. days` : 'UNVIABLE'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="shrink-0 pt-2 lg:pt-0">
          <button
            id="btn-find-feasible-alternative"
            type="button"
            onClick={onScrollToAlternatives}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 px-6 py-4 font-mono text-sm font-bold uppercase tracking-wider text-white shadow-xl shadow-red-500/30 transition-all hover:bg-red-400 hover:shadow-red-500/40 sm:w-auto"
          >
            <span>FIND FEASIBLE ALTERNATIVE</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
