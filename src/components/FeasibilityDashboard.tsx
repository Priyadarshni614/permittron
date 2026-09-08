import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Calendar,
  Users,
  Film,
  Sparkles,
  Building,
  CheckCircle,
  FileText,
  Bookmark,
  Check,
  Loader2,
  Compass,
} from 'lucide-react';
import { AnalysisResponse, FeasibilityStatus, RiskLevel } from '../types.js';
import { KillerAlert } from './KillerAlert.js';
import { useAuth } from '../context/AuthContext.js';

interface FeasibilityDashboardProps {
  data: AnalysisResponse;
  onScrollToSection: (sectionId: string) => void;
  onSaveToCloud?: () => Promise<void>;
  onOpenMapsGrounding?: () => void;
}

export const FeasibilityDashboard: React.FC<FeasibilityDashboardProps> = ({
  data,
  onScrollToSection,
  onSaveToCloud,
  onOpenMapsGrounding,
}) => {
  const { user, signIn } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const { feasibility, location, jurisdictions, input } = data;

  const handleSaveClick = async () => {
    if (!user) {
      signIn();
      return;
    }
    if (onSaveToCloud) {
      setIsSaving(true);
      try {
        await onSaveToCloud();
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const getStatusColor = (status: FeasibilityStatus) => {
    switch (status) {
      case 'FEASIBLE':
        return {
          icon: '🟢',
          border: 'border-emerald-500/50',
          bg: 'bg-emerald-500/10',
          text: 'text-emerald-400',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
          gradient: 'from-emerald-500/20 to-zinc-950',
          label: 'FEASIBLE',
        };
      case 'AT_RISK':
        return {
          icon: '🟡',
          border: 'border-amber-500/50',
          bg: 'bg-amber-500/10',
          text: 'text-amber-400',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          gradient: 'from-amber-500/20 to-zinc-950',
          label: 'AT RISK',
        };
      case 'NOT_FEASIBLE':
      default:
        return {
          icon: '🔴',
          border: 'border-red-500/60',
          bg: 'bg-red-500/10',
          text: 'text-red-400',
          badge: 'bg-red-500/20 text-red-300 border-red-500/40',
          gradient: 'from-red-500/20 to-zinc-950',
          label: 'NOT FEASIBLE',
        };
    }
  };

  const statusTheme = getStatusColor(feasibility.status);

  return (
    <div id="feasibility-dashboard" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* KILLER ALERT (If primary blocker exists) */}
      {feasibility.primary_blocker && (
        <KillerAlert
          blocker={feasibility.primary_blocker}
          onScrollToAlternatives={() => onScrollToSection('alternative-locations')}
        />
      )}

      {/* Main Scorecard and Risk Pillar Banner */}
      <div className={`overflow-hidden rounded-2xl border ${statusTheme.border} bg-gradient-to-b ${statusTheme.gradient} p-6 shadow-2xl backdrop-blur-md sm:p-8`}>
        {/* Top Meta Bar */}
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-800/80 pb-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-mono font-bold uppercase tracking-wider ${statusTheme.badge}`}>
                {statusTheme.icon} {statusTheme.label}
              </span>
              <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-mono text-zinc-400">
                RISK LEVEL: <strong className="text-white">{feasibility.risk_level}</strong>
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-xs font-mono text-blue-300">
                <Sparkles className="h-3 w-3 text-blue-400" />
                GEMINI AI VERIFIED
              </span>
            </div>

            <h1 className="mt-3 font-mono text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {location.formatted_name || input.location}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-amber-400" />
                Shoot Date: <strong className="text-zinc-200">{input.shootDate}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                Crew: <strong className="text-zinc-200">{input.crewSize}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Film className="h-3.5 w-3.5 text-amber-400" />
                Type: <strong className="text-zinc-200">{input.shootType}</strong>
              </span>
            </div>
          </div>

          {/* Quick Action Navigation */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onScrollToSection('gis-map-section')}
              className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20"
            >
              Logistics Map
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('fee-estimator-section')}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              Fee Budget
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('permit-documents-section')}
              className="rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-2 text-xs font-semibold text-purple-300 hover:bg-purple-500/20"
            >
              Permit Docs &amp; COI
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('permit-roster')}
              className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 hover:text-white"
            >
              Permits ({data.permits.length})
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('timeline-gantt')}
              className="rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 hover:text-white"
            >
              Gantt Timeline
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('alternative-locations')}
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              Alternatives ({data.alternatives.length})
            </button>

            {onOpenMapsGrounding && (
              <button
                type="button"
                onClick={onOpenMapsGrounding}
                className="flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-mono font-semibold text-blue-300 hover:bg-blue-500/20 transition-colors"
                title="Ground location with Google Maps"
              >
                <Compass className="h-3.5 w-3.5 text-blue-400" />
                <span>Maps Grounding</span>
              </button>
            )}

            {/* Save to Firestore Button */}
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={isSaving}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-mono font-semibold transition-all ${
                savedSuccess
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-amber-500/60 bg-gradient-to-r from-amber-500 to-amber-600 text-zinc-950 hover:brightness-110 shadow-md shadow-amber-500/20'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-950" />
                  <span>Saving to Cloud...</span>
                </>
              ) : savedSuccess ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Saved to Firestore!</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{user ? 'Save Project' : 'Sign In & Save'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Central Result Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Large Central Gauge Display */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950/70 p-6 text-center lg:col-span-4">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-400 mb-2">
              FEASIBILITY SCORE
            </span>

            {/* Score Ring */}
            <div className="relative my-2 flex h-36 w-36 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  className="text-zinc-800"
                  strokeWidth="8"
                  stroke="currentColor"
                  fill="transparent"
                  r="40"
                  cx="50"
                  cy="50"
                />
                <circle
                  className={statusTheme.text}
                  strokeWidth="8"
                  strokeDasharray={251.2}
                  strokeDashoffset={251.2 - (251.2 * feasibility.feasibility_score) / 100}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="transparent"
                  r="40"
                  cx="50"
                  cy="50"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-mono text-4xl font-extrabold tracking-tight text-white">
                  {feasibility.feasibility_score}%
                </span>
                <span className={`text-[11px] font-mono font-bold tracking-widest ${statusTheme.text}`}>
                  {statusTheme.label}
                </span>
              </div>
            </div>

            <p className="mt-2 text-xs text-zinc-400 max-w-xs leading-relaxed">
              {feasibility.summary}
            </p>
          </div>

          {/* 4 Risk Pillars Breakdown */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-400">
                RISK PILLARS ASSESSMENT
              </span>
              <span className="text-[11px] text-zinc-500">Scale: 0 (Unviable) - 100 (Clear)</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Timeline Risk */}
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-zinc-300">Timeline Lead-Time</span>
                  <span className={`font-mono font-bold ${feasibility.timeline_risk_score < 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {feasibility.timeline_risk_score}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      feasibility.timeline_risk_score < 45
                        ? 'bg-red-500'
                        : feasibility.timeline_risk_score < 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${feasibility.timeline_risk_score}%` }}
                  />
                </div>
                <span className="mt-2 block text-[11px] text-zinc-400">
                  {data.timeline.filter((t) => t.status === 'TOO_LATE').length > 0
                    ? `${data.timeline.filter((t) => t.status === 'TOO_LATE').length} permit(s) have approval deadlines after shoot date`
                    : 'Permit lead times fit comfortably before call time'}
                </span>
              </div>

              {/* Permit Readiness Risk */}
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-zinc-300">Permit Complexity</span>
                  <span className={`font-mono font-bold ${feasibility.permit_risk_score < 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {feasibility.permit_risk_score}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      feasibility.permit_risk_score < 45
                        ? 'bg-red-500'
                        : feasibility.permit_risk_score < 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${feasibility.permit_risk_score}%` }}
                  />
                </div>
                <span className="mt-2 block text-[11px] text-zinc-400">
                  {data.permits.length} distinct permits across {jurisdictions.length || 1} administrative authorities
                </span>
              </div>

              {/* Regulatory Risk */}
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-zinc-300">Regulatory Friction</span>
                  <span className={`font-mono font-bold ${feasibility.regulation_risk_score < 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {feasibility.regulation_risk_score}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      feasibility.regulation_risk_score < 45
                        ? 'bg-red-500'
                        : feasibility.regulation_risk_score < 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${feasibility.regulation_risk_score}%` }}
                  />
                </div>
                <span className="mt-2 block text-[11px] text-zinc-400">
                  {data.regulations.filter((r) => r.restriction_level === 'PROHIBITED').length > 0
                    ? 'Prohibited activity identified in local ordinance'
                    : `${data.regulations.length} local filming restrictions applied`}
                </span>
              </div>

              {/* Insurance Risk */}
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-zinc-300">Insurance & Liability</span>
                  <span className={`font-mono font-bold ${feasibility.insurance_risk_score < 50 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {feasibility.insurance_risk_score}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      feasibility.insurance_risk_score < 45
                        ? 'bg-red-500'
                        : feasibility.insurance_risk_score < 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${feasibility.insurance_risk_score}%` }}
                  />
                </div>
                <span className="mt-2 block text-[11px] text-zinc-400">
                  {data.insurance_requirements[0]?.minimum_amount || '$1,000,000'} standard commercial policy required
                </span>
              </div>
            </div>

            {/* Detected Jurisdictions Bar */}
            <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">
                IDENTIFIED JURISDICTIONS &amp; AUTHORITIES
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {jurisdictions.length > 0 ? (
                  jurisdictions.map((j, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700/80 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200"
                    >
                      <Building className="h-3 w-3 text-amber-400" />
                      <strong>{j.name}</strong> ({j.level}) — {j.authority}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-zinc-400">{location.local_authority}</span>
                )}
                {location.protected_areas?.map((p, i) => (
                  <span
                    key={`p-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs text-red-300"
                  >
                    <ShieldAlert className="h-3 w-3 text-red-400" />
                    Protected: {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
