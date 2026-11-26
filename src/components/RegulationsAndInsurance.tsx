import React from 'react';
import {
  Moon,
  Plane,
  Volume2,
  Car,
  Trees,
  FileCheck,
  ExternalLink,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { RegulationItem, InsuranceItem } from '../types.js';
import { ProvenanceBadge } from './ProvenanceBadge.js';
import { sanitizeUrl } from '../utils/url.js';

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
        return <Moon className="h-4 w-4 text-indigo-400" aria-hidden="true" />;
      case 'drone':
        return <Plane className="h-4 w-4 text-blue-400" aria-hidden="true" />;
      case 'noise':
        return <Volume2 className="h-4 w-4 text-orange-400" aria-hidden="true" />;
      case 'road_closure':
        return <Car className="h-4 w-4 text-emerald-400" aria-hidden="true" />;
      case 'environmental':
      case 'public_space':
      default:
        return <Trees className="h-4 w-4 text-emerald-400" aria-hidden="true" />;
    }
  };

  const getRestrictionBadge = (level: string) => {
    switch (level) {
      case 'PROHIBITED':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-red-300">
            <AlertOctagon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>PROHIBITED</span>
          </span>
        );
      case 'RESTRICTED':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-amber-300">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>RESTRICTED</span>
          </span>
        );
      case 'REQUIRES_PERMIT':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-blue-300">
            <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>REQUIRES PERMIT</span>
          </span>
        );
      case 'PERMITTED':
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-emerald-300">
            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>PERMITTED</span>
          </span>
        );
    }
  };

  return (
    <section
      id="regulations-and-insurance"
      aria-label="Filming regulations and required insurance"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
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
            <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-300">
              {regulations.length} Rules
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {regulations.length === 0 ? (
              <p className="text-xs text-zinc-400 italic">No special restrictions identified.</p>
            ) : (
              regulations.map((reg, idx) => {
                const safeUrl = sanitizeUrl(reg.source_url);
                return (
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

                    <div className="mt-2">
                      <ProvenanceBadge
                        status={reg.verification_status}
                        isOfficialSource={reg.is_official_source}
                        sourceDate={reg.source_date}
                        compact
                      />
                    </div>

                    <p className="mt-2.5 text-xs text-zinc-300 leading-relaxed">{reg.rule}</p>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-900 pt-2 text-[11px] text-zinc-400">
                      <span className="italic truncate max-w-[260px]">"{reg.evidence}"</span>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 font-mono text-amber-400 hover:underline shrink-0"
                        >
                          <span>Evidence</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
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
            <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-300">
              {insurance.length} Policies
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {insurance.length === 0 ? (
              <p className="text-xs text-zinc-400 italic">Standard municipal filming insurance required.</p>
            ) : (
              insurance.map((ins, idx) => {
                const safeUrl = sanitizeUrl(ins.source_url);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-colors hover:border-zinc-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="rounded-lg bg-zinc-900 p-1.5 border border-zinc-800">
                          <FileCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-xs text-white sm:text-sm">{ins.coverage_type}</h3>
                          <span className="font-mono text-xs font-bold text-amber-400">
                            {ins.minimum_amount}
                          </span>
                        </div>
                      </div>
                      <ProvenanceBadge
                        status={ins.verification_status}
                        isOfficialSource={ins.is_official_source}
                        sourceDate={ins.source_date}
                        compact
                      />
                    </div>

                    <div className="mt-3 rounded-lg border border-zinc-800/60 bg-zinc-900/50 p-2.5 text-xs">
                      <span className="font-mono text-[10px] uppercase text-zinc-400 block mb-0.5">
                        Required Additional Insured Entity:
                      </span>
                      <span className="font-mono text-zinc-200 text-[11px] block">
                        "{ins.additional_insured_entity}"
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-zinc-300 leading-relaxed">{ins.notes}</p>

                    {safeUrl && (
                      <div className="mt-3 flex justify-end border-t border-zinc-900 pt-2 text-[11px]">
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 font-mono text-amber-400 hover:underline"
                        >
                          <span>Official Insurance Specification</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
