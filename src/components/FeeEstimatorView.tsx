import React, { useState } from 'react';
import { FeeEstimate, FeeCategory } from '../types.js';
import {
  DollarSign,
  ShieldCheck,
  TrendingDown,
  FileSpreadsheet,
  Printer,
  Info,
  Car,
  Users,
  Building,
  Landmark,
  Sparkles,
} from 'lucide-react';
import { ProvenanceBadge } from './ProvenanceBadge.js';

interface FeeEstimatorViewProps {
  feeEstimate: FeeEstimate;
  locationName: string;
  shootDurationDays: number;
  crewSize: number;
}

const CATEGORY_CONFIG: Record<
  FeeCategory,
  { label: string; icon: React.FC<{ className?: string }>; color: string }
> = {
  APPLICATION: {
    label: 'Application & Intake',
    icon: Landmark,
    color: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
  },
  PERSONNEL: {
    label: 'Police & Safety Personnel',
    icon: Users,
    color: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  LOCATION_USAGE: {
    label: 'Public Space & Park Use',
    icon: Building,
    color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  PARKING_CLOSURE: {
    label: 'Road Closure & Meter Bagging',
    icon: Car,
    color: 'border-purple-500/30 bg-purple-500/10 text-purple-300',
  },
  SECURITY_DEPOSIT: {
    label: 'Refundable Security Deposit',
    icon: ShieldCheck,
    color: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  },
  SPECIAL_USE: {
    label: 'Drone / Special Activity',
    icon: Sparkles,
    color: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
};

export const FeeEstimatorView: React.FC<FeeEstimatorViewProps> = ({
  feeEstimate,
  locationName,
  shootDurationDays,
  crewSize,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const filteredItems =
    selectedCategory === 'ALL'
      ? feeEstimate.items
      : feeEstimate.items.filter((item) => item.category === selectedCategory);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = [
      'Category',
      'Fee Name',
      'Authority',
      'Rate Type',
      'Amount (USD)',
      'Required',
      'Description',
    ];
    const rows = feeEstimate.items.map((i) => [
      `"${i.category}"`,
      `"${i.name.replace(/"/g, '""')}"`,
      `"${i.authority.replace(/"/g, '""')}"`,
      `"${i.rateType}"`,
      i.amount,
      i.required ? 'YES' : 'NO',
      `"${i.description.replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `permittron_fees_${locationName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="fee-estimator-module" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-mono text-base font-bold text-white uppercase tracking-wide">
            Estimated Municipal Fee &amp; Budget Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            {feeEstimate.notes ||
              'Modeled fee estimate based on crew size, duration, and municipal fee schedules. Confirm exact rates with the issuing film office.'}
          </p>
        </div>
        <ProvenanceBadge status={feeEstimate.verification_status || 'ESTIMATE'} />
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Estimated Subtotal Fees */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tracking-wider text-zinc-300">
              ESTIMATED GOVERNMENT FEES
            </span>
            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400">
              <DollarSign className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold text-white">
              ${feeEstimate.subtotal_fees.toLocaleString()}
            </span>
            <span className="text-xs text-zinc-400">{feeEstimate.currency || 'USD'}</span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            For {shootDurationDays} shoot day(s) &amp; {crewSize} crew personnel
          </p>
        </div>

        {/* Refundable Escrow Deposit */}
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tracking-wider text-cyan-300">
              REFUNDABLE SECURITY DEPOSIT
            </span>
            <div className="rounded-lg bg-cyan-500/10 p-2 text-cyan-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold text-cyan-200">
              ${feeEstimate.refundable_deposits.toLocaleString()}
            </span>
            <span className="text-xs text-cyan-300/80">ESCROW</span>
          </div>
          <p className="mt-1 text-xs text-cyan-300/80">
            Returned post-wrap upon clean property restoration
          </p>
        </div>

        {/* Budget Variance Range */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tracking-wider text-zinc-300">
              ANTICIPATED RANGE
            </span>
            <div className="rounded-lg bg-blue-500/10 p-2 text-blue-400">
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-bold text-zinc-100">
              ${feeEstimate.estimated_total_min.toLocaleString()}
            </span>
            <span className="text-zinc-400 font-mono text-sm">–</span>
            <span className="font-mono text-2xl font-bold text-zinc-100">
              ${feeEstimate.estimated_total_max.toLocaleString()}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Min–Max variance accounting for overtime &amp; parking buffers
          </p>
        </div>
      </div>

      {/* Action Header & Category Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Category Chips */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter fee items by category">
          <button
            type="button"
            aria-pressed={selectedCategory === 'ALL'}
            onClick={() => setSelectedCategory('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-amber-500 text-zinc-950 font-bold'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            All Items ({feeEstimate.items.length})
          </button>
          {Object.entries(CATEGORY_CONFIG).map(([catKey, config]) => {
            const count = feeEstimate.items.filter((i) => i.category === catKey).length;
            if (count === 0) return null;
            const isSelected = selectedCategory === catKey;
            return (
              <button
                key={catKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(catKey)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-zinc-100 text-zinc-950 font-bold'
                    : 'border border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:text-white'
                }`}
              >
                {config.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Export & Print Controls */}
        <div className="flex items-center gap-2">
          <button
            id="btn-export-csv"
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            id="btn-print-budget"
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
          >
            <Printer className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>Print Estimate</span>
          </button>
        </div>
      </div>

      {/* Itemized Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 shadow-inner">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Itemized estimated filming permit and personnel fees
            </caption>
            <thead className="border-b border-zinc-800 bg-zinc-950/80 text-xs font-mono text-zinc-300 uppercase">
              <tr>
                <th scope="col" className="px-5 py-3.5">Fee Category &amp; Description</th>
                <th scope="col" className="px-4 py-3.5">Jurisdiction / Authority</th>
                <th scope="col" className="px-4 py-3.5">Rate Type</th>
                <th scope="col" className="px-5 py-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredItems.map((item) => {
                const cat = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.APPLICATION;
                const Icon = cat.icon;
                const isRefundable = item.rateType === 'REFUNDABLE';

                return (
                  <tr key={item.id} className="transition-colors hover:bg-zinc-800/40">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 rounded-md border p-1.5 ${cat.color}`} aria-hidden="true">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-zinc-100">{item.name}</span>
                            {isRefundable && (
                              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-mono text-cyan-300">
                                REFUNDABLE
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">{item.description}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-zinc-300">
                      {item.authority}
                    </td>
                    <td className="px-4 py-4 text-xs font-mono text-zinc-300">
                      <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-zinc-200">
                        {item.rateType}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span
                        className={`font-mono text-sm font-bold ${
                          isRefundable ? 'text-cyan-300' : 'text-zinc-100'
                        }`}
                      >
                        ${item.amount.toLocaleString()}
                      </span>
                      <span className="ml-1 text-[11px] text-zinc-400">USD</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cost-Saving Recommendations */}
      {feeEstimate.cost_saving_recommendations && feeEstimate.cost_saving_recommendations.length > 0 && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h3 className="font-mono text-sm font-bold tracking-wide text-amber-300 uppercase">
              Location Manager Cost-Saving Strategies
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {feeEstimate.cost_saving_recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-lg border border-amber-500/10 bg-zinc-900/60 p-3 text-xs text-zinc-300"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-400" aria-hidden="true" />
                <span>{rec}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
