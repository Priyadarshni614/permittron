import React from 'react';
import { ShieldCheck, Sparkles, Calculator, HelpCircle, Landmark } from 'lucide-react';
import { VerificationStatus } from '../types.js';

interface ProvenanceBadgeProps {
  status?: VerificationStatus;
  isOfficialSource?: boolean;
  sourceDate?: string;
  compact?: boolean;
}

export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({
  status = 'AI_SYNTHESIS',
  isOfficialSource = false,
  sourceDate,
  compact = false,
}) => {
  const renderStatus = () => {
    switch (status) {
      case 'VERIFIED_SOURCE':
        return {
          label: 'Verified Source',
          icon: ShieldCheck,
          classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
        };
      case 'ESTIMATE':
        return {
          label: 'Modeled Estimate',
          icon: Calculator,
          classes: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
        };
      case 'UNCONFIRMED':
        return {
          label: 'Unconfirmed — Verify Locally',
          icon: HelpCircle,
          classes: 'border-red-500/40 bg-red-500/10 text-red-300',
        };
      case 'AI_SYNTHESIS':
      default:
        return {
          label: 'AI Synthesis',
          icon: Sparkles,
          classes: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
        };
    }
  };

  const config = renderStatus();
  const Icon = config.icon;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${config.classes}`}
      >
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{compact && status === 'UNCONFIRMED' ? 'Unconfirmed' : config.label}</span>
      </span>

      {isOfficialSource && (
        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-300">
          <Landmark className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
          <span>Official Portal</span>
        </span>
      )}

      {sourceDate && !compact && (
        <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
          Dated {sourceDate}
        </span>
      )}
    </span>
  );
};
