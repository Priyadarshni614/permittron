import React from 'react';
import {
  ShieldAlert,
  Moon,
  Plane,
  Volume2,
  Car,
  Trees,
  FileCheck,
  ExternalLink,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';
import { RegulationItem, InsuranceItem } from '../types.js';

interface RegulationsAndInsuranceProps {
  regulations: RegulationItem[];
  insurance: InsuranceItem[];
}

export const RegulationsAndInsurance: React.FC<RegulationsAndInsuranceProps> = ({
  regulations,
  insurance,
}) => {
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'night_shooting':
        return <Moon className="h-4 w-4 text-indigo-400" />;
      case 'drone':
        return <Plane className="h-4 w-4 text-blue-400" />;
      case 'noise':
        return <Volume2 className="h-4 w-4 text-orange-400" />;
      case 'road_closure':
        return <Car className="h-4 w-4 text-emerald-400" />;
      case 'environmental':
      case 'public_space':
      default:
        return <Trees className="h-4 w-4 text-emerald-400" />;
    }
  };

  const getRestrictionBadge = (level: string) => {
    switch (level) {
      case 'PROHIBITED':
        return (
          <span className="rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-red-400">
            PROHIBITED
          </span>
        );
      case 'RESTRICTED':
        return (
          <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-amber-400">
            RESTRICTED
          </span>
        );
      case 'REQUIRES_PERMIT':
        return (
          <span className="rounded border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-blue-400">
            REQUIRES PERMIT
          </span>
        );
      case 'PERMITTED':
      default:
        return (
          <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-emerald-400">
            PERMITTED
          </span>
        );
    }
  };

  return (
    <div id="regulations-and-insurance" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Regulations Panel */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <h2 className="font-mono text-lg font-bold text-white sm:text-xl">
                Filming Regulations &amp; Ordinances
              </h2>
              <p className="text-xs text-zinc-400">
                Extracted curfews, sound restrictions, drone bans, and public access mandates.
              </p>
            </div>
            <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-400">
              {regulations.length} Rules
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {regulations.length === 0 ? (
              <p className="text-xs text-zinc-500 italic">No special restrictions identified.</p>
            ) : (
              regulations.map((reg, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-colors hover:border-zinc-700"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-zinc-900 p-1.5 border border-zinc-800">
                        {getCategoryIcon(reg.category)}
                      </div>
                      <h3 className="font-semibold text-xs text-white sm:text-sm">{reg.title}</h3>
                    </div>
                    {getRestrictionBadge(reg.restriction_level)}
                  </div>

                  <p className="mt-2.5 text-xs text-zinc-300 leading-relaxed">{reg.rule}</p>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-900 pt-2 text-[11px] text-zinc-500">
                    <span className="italic truncate max-w-[260px]">"{reg.evidence}"</span>
                    {reg.source_url && (
                      <a
                        href={reg.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-mono text-amber-400 hover:underline shrink-0"
                      >
                        <span>Evidence</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Insurance Panel */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <h2 className="font-mono text-lg font-bold text-white sm:text-xl">
                Required Insurance &amp; Endorsements
              </h2>
              <p className="text-xs text-zinc-400">
                Minimum commercial liability coverage and required certificate language.
              </p>
            </div>
            <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-400">
              {insurance.length} Policies
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {insurance.length === 0 ? (
              <p className="text-xs text-zinc-500 italic">Standard municipal filming insurance required.</p>
            ) : (
              insurance.map((ins, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-colors hover:border-zinc-700"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-zinc-900 p-1.5 border border-zinc-800">
                        <FileCheck className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-xs text-white sm:text-sm">{ins.coverage_type}</h3>
                        <span className="font-mono text-xs font-bold text-amber-400">
                          {ins.minimum_amount}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg border border-zinc-800/60 bg-zinc-900/50 p-2.5 text-xs">
                    <span className="font-mono text-[10px] uppercase text-zinc-500 block mb-0.5">
                      Required Additional Insured Entity:
                    </span>
                    <span className="font-mono text-zinc-200 text-[11px] block">
                      "{ins.additional_insured_entity}"
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed">{ins.notes}</p>

                  {ins.source_url && (
                    <div className="mt-3 flex justify-end border-t border-zinc-900 pt-2 text-[11px]">
                      <a
                        href={ins.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-mono text-amber-400 hover:underline"
                      >
                        <span>Official Insurance Specification</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
