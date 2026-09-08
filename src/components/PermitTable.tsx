import React, { useState } from 'react';
import { ExternalLink, Info, Check, AlertCircle, Clock, ShieldAlert } from 'lucide-react';
import { PermitItem } from '../types.js';
import { PermitModal } from './PermitModal.js';

interface PermitTableProps {
  permits: PermitItem[];
}

export const PermitTable: React.FC<PermitTableProps> = ({ permits }) => {
  const [selectedPermit, setSelectedPermit] = useState<PermitItem | null>(null);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'ON_TIME':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            ON TIME
          </span>
        );
      case 'AT_RISK':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            AT RISK
          </span>
        );
      case 'TOO_LATE':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] font-mono font-bold text-red-400">
            <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
            TOO LATE
          </span>
        );
      case 'NEEDS_CONFIRMATION':
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-mono font-medium text-zinc-400">
            NEEDS CONFIRMATION
          </span>
        );
    }
  };

  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return 'Official Source';
    }
  };

  return (
    <div id="permit-roster" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-2xl backdrop-blur-md">
        {/* Table Title Bar */}
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-800 bg-zinc-950/60 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-mono text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl">
              Filming Permit Requirements Roster
            </h2>
            <p className="text-xs text-zinc-400">
              Click any permit row to view required filing documents, official application links, and evidence citations.
            </p>
          </div>
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1 font-mono text-xs text-zinc-400">
            {permits.length} Required Filings Identified
          </span>
        </div>

        {/* Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-300">
            <thead className="border-b border-zinc-800 bg-zinc-950/90 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="py-3.5 pr-4 pl-6">Permit</th>
                <th className="px-4 py-3.5">Issuing Authority</th>
                <th className="px-4 py-3.5 text-center">Required</th>
                <th className="px-4 py-3.5">Processing Time</th>
                <th className="px-4 py-3.5">Deadline</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="py-3.5 pr-6 pl-4 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {permits.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setSelectedPermit(p)}
                  className="cursor-pointer transition-colors hover:bg-zinc-850/80"
                >
                  {/* Permit Name */}
                  <td className="py-4 pr-4 pl-6 font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <span>{p.name}</span>
                      <Info className="h-3.5 w-3.5 text-zinc-500 hover:text-amber-400" />
                    </div>
                  </td>

                  {/* Authority */}
                  <td className="px-4 py-4 text-xs font-mono text-zinc-300">
                    {p.authority}
                  </td>

                  {/* Required */}
                  <td className="px-4 py-4 text-center">
                    {p.required ? (
                      <span className="inline-flex rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono font-bold text-amber-400">
                        YES
                      </span>
                    ) : (
                      <span className="text-zinc-500 text-xs">CONDITIONAL</span>
                    )}
                  </td>

                  {/* Processing Time */}
                  <td className="px-4 py-4 font-mono text-xs">
                    {p.processing_days !== null ? (
                      <span className="font-bold text-zinc-200">
                        {p.processing_days} days
                      </span>
                    ) : (
                      <span className="text-zinc-500 italic">Unstated</span>
                    )}
                  </td>

                  {/* Recommended Deadline */}
                  <td className="px-4 py-4 font-mono text-xs text-amber-300">
                    {p.recommended_submission_date || 'ASAP'}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-4">
                    {getStatusBadge(p.status)}
                  </td>

                  {/* Source link */}
                  <td className="py-4 pr-6 pl-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <a
                      href={p.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-mono text-zinc-400 hover:border-amber-500/50 hover:text-amber-300"
                    >
                      <span>{getDomain(p.source_url)}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <PermitModal permit={selectedPermit} onClose={() => setSelectedPermit(null)} />
    </div>
  );
};
