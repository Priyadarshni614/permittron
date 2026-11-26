import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  Clapperboard,
} from 'lucide-react';
import { TimelineEntry } from '../types.js';

interface TimelineGanttProps {
  timeline: TimelineEntry[];
  shootDate: string;
}

export const TimelineGantt: React.FC<TimelineGanttProps> = ({ timeline, shootDate }) => {
  const maxDays = Math.max(
    ...timeline.map((t) => (t.processing_days || 0) + 10),
    timeline[0]?.days_available ? timeline[0].days_available + 10 : 30
  );

  const firstEntry = timeline[0];
  const businessDaysAvailable = firstEntry?.days_available ?? 0;
  const calendarDaysAvailable = firstEntry?.calendar_days_available;
  const holidaysExcluded = firstEntry?.holidays_excluded;

  return (
    <section
      id="timeline-gantt"
      aria-labelledby="timeline-gantt-heading"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
                BUSINESS-DAY DATE ARITHMETIC
              </span>
            </div>
            <h2 id="timeline-gantt-heading" className="mt-1 font-mono text-xl font-bold text-white sm:text-2xl">
              Production Lead-Time &amp; Approval Timeline
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Comparison of agency processing windows versus available business days (excluding weekends and holidays) before call time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-right">
              <span className="block text-[10px] font-mono uppercase text-zinc-400">Scheduled Call Date</span>
              <span className="font-mono font-bold text-sm text-amber-400">{shootDate}</span>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-right">
              <span className="block text-[10px] font-mono uppercase text-zinc-400">Business-Day Window</span>
              <span className="font-mono font-bold text-sm text-white">
                {businessDaysAvailable} business days remaining
              </span>
              {typeof calendarDaysAvailable === 'number' && (
                <span className="block text-[10px] font-mono text-zinc-400">
                  ({calendarDaysAvailable} calendar days
                  {typeof holidaysExcluded === 'number' && holidaysExcluded > 0
                    ? `, ${holidaysExcluded} holiday${holidaysExcluded === 1 ? '' : 's'} excluded`
                    : ''}
                  )
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Legend (Icon + Text + Color) */}
        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span className="text-zinc-300">On Schedule (5+ business days buffer)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="text-zinc-300">At Risk (&lt; 5 business days margin)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertOctagon className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
            <span className="text-zinc-200 font-bold">Timeline Conflict (Approval after Shoot Date)</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Clapperboard className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono text-zinc-300 font-medium">Shoot Date Marker</span>
          </div>
        </div>

        {/* Gantt List */}
        <div className="mt-8 space-y-6">
          {timeline.map((entry) => {
            const procDays = entry.processing_days || 0;
            const available = entry.days_available;
            const isConflict = entry.status === 'TOO_LATE';
            const isAtRisk = entry.status === 'AT_RISK';
            const isUnconfirmed = entry.status === 'NEEDS_CONFIRMATION';

            const barWidthPercent = Math.min(100, Math.max(12, (procDays / maxDays) * 100));
            const shootMarkerPercent = Math.min(100, (available / maxDays) * 100);

            return (
              <div
                key={entry.permit_id}
                className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4 transition-colors hover:border-zinc-700"
              >
                {/* Row Header */}
                <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      {isConflict ? (
                        <AlertOctagon className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                      ) : isAtRisk ? (
                        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                      ) : isUnconfirmed ? (
                        <HelpCircle className="h-4 w-4 text-zinc-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-mono text-sm font-bold text-white">
                        {entry.permit_name}
                      </span>
                      <span className="text-xs text-zinc-400">({entry.authority})</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                    <span className="text-zinc-300">
                      Processing:{' '}
                      <strong className="text-white">
                        {procDays > 0 ? `${procDays} bus. days` : 'TBD'}
                      </strong>
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">•</span>
                    <span className="text-zinc-300">
                      Submit By:{' '}
                      <strong className="text-amber-300">
                        {entry.recommended_submission_date || 'Immediate'}
                      </strong>
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">•</span>
                    <span
                      className={`font-bold ${
                        isConflict
                          ? 'text-red-400'
                          : isAtRisk
                          ? 'text-amber-400'
                          : isUnconfirmed
                          ? 'text-zinc-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {isConflict
                        ? `CONFLICT: -${entry.shortfall_days} BUS. DAYS DEFICIT`
                        : isAtRisk
                        ? 'TIGHT WINDOW'
                        : isUnconfirmed
                        ? 'NEEDS CONFIRMATION'
                        : 'CLEARS ON TIME'}
                    </span>
                  </div>
                </div>

                {/* Visual Gantt Bar Track */}
                <div
                  role="img"
                  aria-label={`${entry.permit_name}: ${
                    procDays > 0 ? `${procDays} business days review` : 'Agency confirmation required'
                  }, expected clearance ${entry.expected_completion_date} vs shoot date ${entry.shoot_date}`}
                  className="relative mt-4 h-9 w-full rounded-lg bg-zinc-900 overflow-hidden border border-zinc-800"
                >
                  {/* Grid lines */}
                  <div className="absolute inset-0 flex justify-between px-2 pointer-events-none opacity-20" aria-hidden="true">
                    <div className="border-r border-zinc-600 h-full" />
                    <div className="border-r border-zinc-600 h-full" />
                    <div className="border-r border-zinc-600 h-full" />
                    <div className="border-r border-zinc-600 h-full" />
                  </div>

                  {/* Processing Duration Bar */}
                  <div
                    className={`absolute top-1.5 bottom-1.5 left-2 rounded-md flex items-center px-3 font-mono text-[11px] font-bold shadow-md transition-all ${
                      isConflict
                        ? 'bg-gradient-to-r from-red-600 to-red-500 text-white'
                        : isAtRisk
                        ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-zinc-950'
                        : isUnconfirmed
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-zinc-950'
                    }`}
                    style={{ width: `${barWidthPercent}%` }}
                  >
                    <span className="truncate">
                      {procDays > 0
                        ? `${procDays} Business Days Review`
                        : 'Agency Confirmation Required'}
                    </span>
                  </div>

                  {/* Shoot Date Target Line */}
                  <div
                    className="absolute top-0 bottom-0 z-20 flex flex-col items-center pointer-events-none"
                    style={{ left: `${shootMarkerPercent}%` }}
                  >
                    <div className="h-full w-0.5 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                    <div className="absolute -top-0.5 rounded-full bg-amber-400 p-0.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-zinc-950" />
                    </div>
                  </div>
                </div>

                {/* Sub-label showing completion vs shoot date */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                  <span>Application Filing (Day 0)</span>
                  <span className="text-zinc-300">
                    Expected Clearance:{' '}
                    <strong className={isConflict ? 'text-red-400' : 'text-zinc-100'}>
                      {entry.expected_completion_date}
                    </strong>
                  </span>
                  <span className="text-amber-400">Shoot Date ({entry.shoot_date})</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
