import React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  ExamProjection,
  Subject,
  SubjectStats,
} from '../types/attendance';
import type { OverallStats } from '../lib/attendance';

interface DashboardProps {
  overall: OverallStats;
  subjectStats: SubjectStats[];
  subjects: Subject[];
  dangerZone: SubjectStats[];
  examProjections: ExamProjection[];
  isWhatIf: boolean;
}

const STATUS_BADGE: Record<
  ExamProjection['status'],
  { bg: string; icon: React.ReactNode }
> = {
  Safe: {
    bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  'At risk': {
    bg: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: <AlertTriangle className="w-4 h-4" />,
  },
  Ineligible: {
    bg: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: <ShieldAlert className="w-4 h-4" />,
  },
};

export const Dashboard: React.FC<DashboardProps> = ({
  overall,
  subjectStats,
  subjects,
  dangerZone,
  examProjections,
  isWhatIf,
}) => {
  const subjectColorMap = new Map(subjects.map((s) => [s.code, s.color]));

  return (
    <div className="space-y-6">
      {/* Top Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Overall Attendance {isWhatIf && '(What-If)'}
            </span>
            <TrendingUp className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight">
              {overall.percentage !== null ? `${overall.percentage.toFixed(1)}%` : '—'}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              ({overall.attended}/{overall.conducted} conducted)
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {overall.conducted === 0 ? (
              'Mark classes in the Calendar tab to start tracking.'
            ) : overall.percentage !== null && overall.percentage >= overall.threshold ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                Safe — you can skip {overall.safeSkips} more class
                {overall.safeSkips === 1 ? '' : 'es'} while staying ≥ {overall.threshold}%.
              </span>
            ) : (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                Below {overall.threshold}% — attend{' '}
                {overall.classesToRecover === Infinity ? '∞' : overall.classesToRecover}{' '}
                consecutive class{overall.classesToRecover === 1 ? '' : 'es'} to recover.
              </span>
            )}
          </p>
        </div>

        {/* Danger Zone Panel */}
        <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold">Danger Zone (Below or Near Threshold)</h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Sorted by urgency
            </span>
          </div>

          {dangerZone.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 py-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>All conducted subjects are comfortably above their threshold!</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {dangerZone.map((s) => {
                const isBelow = (s.percentage ?? 0) < s.threshold;
                return (
                  <div
                    key={s.subjectCode}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                      isBelow
                        ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                        : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">
                        {s.subjectName}
                        {s.subjectName !== s.subjectCode && (
                          <span className="ml-1.5 text-xs font-normal text-slate-500">
                            ({s.subjectCode})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {isBelow ? (
                          <span className="text-rose-700 dark:text-rose-300 font-medium">
                            Need {s.classesToRecover === Infinity ? '∞' : s.classesToRecover} in a row
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-300 font-medium">
                            {s.safeSkips} safe skip{s.safeSkips === 1 ? '' : 's'} left
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-base font-bold ${
                          isBelow
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {s.percentage?.toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Target {s.threshold}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Exam Eligibility Cards */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <CalendarClock className="w-4 h-4 text-indigo-500" />
          <h2 className="text-base font-semibold">Exam Eligibility</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {examProjections.map((proj) => {
            const badge = STATUS_BADGE[proj.status];
            return (
              <div
                key={proj.exam.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base">{proj.exam.shortName}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {proj.exam.startDate} to {proj.exam.endDate}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.bg}`}
                    >
                      {badge.icon}
                      {proj.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Days Left
                      </div>
                      <div className="font-bold text-base">
                        {proj.daysLeft >= 0 ? `${proj.daysLeft}d` : 'Started/Past'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Current %
                      </div>
                      <div className="font-bold text-base">
                        {proj.currentPercentage !== null
                          ? `${proj.currentPercentage.toFixed(1)}%`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                    <div>
                      Cutoff: <span className="font-medium">{proj.exam.cutoffDate}</span> •{' '}
                      <span className="font-medium">{proj.remainingScheduled}</span> scheduled
                      classes left
                    </div>
                    {proj.possible ? (
                      <div>
                        Must attend at least{' '}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {proj.minToAttend}
                        </span>{' '}
                        of {proj.remainingScheduled} remaining classes for {proj.threshold}%.
                      </div>
                    ) : (
                      <div className="text-rose-600 dark:text-rose-400 font-medium">
                        Mathematically impossible to reach {proj.threshold}% (max{' '}
                        {proj.maxPossiblePercentage?.toFixed(1) ?? '0.0'}%).
                      </div>
                    )}
                  </div>
                </div>

                {/* Compact per-subject eligibility pills */}
                <details className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <summary className="text-xs font-medium text-indigo-600 dark:text-indigo-400 cursor-pointer select-none">
                    Per-subject breakdown
                  </summary>
                  <div className="mt-2 space-y-1.5">
                    {proj.subjectBreakdown.map((sb) => (
                      <div
                        key={sb.subjectCode}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate pr-2">{sb.subjectName}</span>
                        <span className="shrink-0 font-mono">
                          {sb.currentPercentage !== null
                            ? `${sb.currentPercentage.toFixed(0)}%`
                            : '—'}{' '}
                          •{' '}
                          <span
                            className={
                              sb.status === 'Ineligible'
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : sb.status === 'At risk'
                                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                  : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            }
                          >
                            {sb.possible ? `need ${sb.minToAttend}/${sb.remainingScheduled}` : 'Ineligible'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Subject Progress Bars with Visible Threshold Marker */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <h2 className="text-base font-semibold mb-4">Subject-wise Attendance</h2>
        <div className="space-y-4">
          {subjectStats.map((s) => {
            const pct = s.percentage ?? 0;
            const isBelow = s.conducted > 0 && pct < s.threshold;
            const color = subjectColorMap.get(s.subjectCode) ?? '#6366f1';

            return (
              <div key={s.subjectCode} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold">{s.subjectName}</span>
                    {s.subjectName !== s.subjectCode && (
                      <span className="text-xs text-slate-500">{s.subjectCode}</span>
                    )}
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({s.attended}/{s.conducted}
                      {s.cancelled > 0 ? `, ${s.cancelled} cancelled` : ''})
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    {s.conducted > 0 && (
                      <span
                        className={
                          isBelow
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : 'text-emerald-600 dark:text-emerald-400 font-medium'
                        }
                      >
                        {isBelow
                          ? `Attend ${s.classesToRecover === Infinity ? '∞' : s.classesToRecover} to hit ${s.threshold}%`
                          : `Can skip ${s.safeSkips}`}
                      </span>
                    )}
                    <span className="font-bold text-sm w-14 text-right">
                      {s.percentage !== null ? `${s.percentage.toFixed(1)}%` : '—'}
                    </span>
                  </div>
                </div>

                {/* Progress bar with threshold marker */}
                <div className="relative h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      s.conducted === 0
                        ? 'bg-slate-300 dark:bg-slate-700'
                        : isBelow
                          ? 'bg-rose-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                  {/* Threshold Marker Line */}
                  <div
                    className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-slate-900 dark:bg-white z-10"
                    style={{ left: `${s.threshold}%` }}
                    title={`Threshold: ${s.threshold}%`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
