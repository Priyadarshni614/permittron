import React, { useState } from 'react';
import {
  ExternalLink,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
} from 'lucide-react';
import { PermitItem } from '../types.js';
import { PermitModal } from './PermitModal.js';
import { ProvenanceBadge } from './ProvenanceBadge.js';
import { getSafeHostname, sanitizeUrl } from '../utils/url.js';

interface PermitTableProps {
  permits: PermitItem[];
}

export const PermitTable: React.FC<PermitTableProps> = ({ permits }) => {
  const [selectedPermit, setSelectedPermit] = useState<PermitItem | null>(null);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'ON_TIME':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-emerald-300">
            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>ON TIME</span>
          </span>
        );
      case 'AT_RISK':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-amber-300">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>AT RISK</span>
          </span>
        );
      case 'TOO_LATE':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-red-300">
            <AlertOctagon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>TOO LATE</span>
          </span>
        );
      case 'NEEDS_CONFIRMATION':
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-mono font-medium text-zinc-300">
            <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>NEEDS CONFIRMATION</span>
          </span>
        );
    }
  };

  return (
    <section
      id="permit-roster"
      aria-labelledby="permit-roster-heading"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-2xl backdrop-blur-md">
        {/* Table Title Bar */}
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-800 bg-zinc-950/60 p-6 sm:flex-row sm:items-center">
          <div>
            <h2
              id="permit-roster-heading"
              className="font-mono text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl"
            >
              Filming Permit Requirements Roster
            </h2>
            <p className="text-xs text-zinc-400">
              Select any permit row to view required filing documents, official application links, and source verification status.
            </p>
          </div>
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-xs text-zinc-300">
            {permits.length} Required Filings Identified
          </span>
        </div>

        {/* Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-300">
            <caption className="sr-only">
              Identified filming permits, issuing authorities, business-day processing windows, and source verification
            </caption>
            <thead className="border-b border-zinc-800 bg-zinc-950/90 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
              <tr>
                <th scope="col" className="py-3.5 pr-4 pl-6">Permit &amp; Provenance</th>
                <th scope="col" className="px-4 py-3.5">Issuing Authority</th>
                <th scope="col" className="px-4 py-3.5 text-center">Required</th>
                <th scope="col" className="px-4 py-3.5">Processing Time</th>
                <th scope="col" className="px-4 py-3.5">Deadline</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="py-3.5 pr-6 pl-4 text-right">Source &amp; Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {permits.map((p) => {
                const safeSourceUrl = sanitizeUrl(p.source_url);
                return (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    onClick={() => setSelectedPermit(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedPermit(p);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-zinc-800/50 focus-visible:bg-zinc-800/70"
                  >
                    {/* Permit Name & Provenance */}
                    <td className="py-4 pr-4 pl-6 font-semibold text-white">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span>{p.name}</span>
                        </div>
                        <ProvenanceBadge
                          status={p.verification_status}
                          isOfficialSource={p.is_official_source}
                          sourceDate={p.source_date}
                          compact
                        />
                      </div>
                    </td>

                    {/* Authority */}
                    <td className="px-4 py-4 text-xs font-mono text-zinc-300">
                      {p.authority}
                    </td>

                    {/* Required */}
                    <td className="px-4 py-4 text-center">
                      {p.required ? (
                        <span className="inline-flex rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono font-bold text-amber-300">
                          YES
                        </span>
                      ) : (
                        <span className="text-zinc-400 text-xs">CONDITIONAL</span>
                      )}
                    </td>

                    {/* Processing Time */}
                    <td className="px-4 py-4 font-mono text-xs">
                      {p.processing_days !== null ? (
                        <span className="font-bold text-zinc-200">
                          {p.processing_days} bus. days
                        </span>
                      ) : (
                        <span className="text-zinc-400 italic">Unstated</span>
                      )}
                    </td>

                    {/* Recommended Deadline */}
                    <td className="px-4 py-4 font-mono text-xs text-amber-300">
                      {p.recommended_submission_date || 'ASAP'}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">{getStatusBadge(p.status)}</td>

                    {/* Source link & keyboard-accessible details button */}
                    <td
                      className="py-4 pr-6 pl-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPermit(p)}
                          aria-label={`View filing details for ${p.name}`}
                          className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-mono text-zinc-200 hover:border-amber-500/50 hover:text-amber-300"
                        >
                          <Info className="h-3 w-3" aria-hidden="true" />
                          <span>Details</span>
                        </button>
                        {safeSourceUrl && (
                          <a
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open source ${getSafeHostname(safeSourceUrl)} for ${p.name}`}
                            className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-mono text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
                          >
                            <span>{getSafeHostname(safeSourceUrl)}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <PermitModal permit={selectedPermit} onClose={() => setSelectedPermit(null)} />
    </section>
  );
};
