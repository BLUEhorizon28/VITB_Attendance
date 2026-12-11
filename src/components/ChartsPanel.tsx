import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HeatmapDay, HeatmapLevel, TrendPoint } from '../types/attendance';

interface ChartsPanelProps {
  heatmap: HeatmapDay[];
  trend: TrendPoint[];
  defaultThreshold: number;
  isWhatIf: boolean;
}

const HEATMAP_STYLES: Record<HeatmapLevel, string> = {
  present: 'bg-emerald-500 dark:bg-emerald-500',
  partial: 'bg-amber-400 dark:bg-amber-400',
  absent: 'bg-rose-500 dark:bg-rose-500',
  holiday: 'bg-slate-200 dark:bg-slate-800',
  none: 'bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800',
};

export const ChartsPanel: React.FC<ChartsPanelProps> = ({
  heatmap,
  trend,
  defaultThreshold,
  isWhatIf,
}) => {
  // Group heatmap into weeks (columns of 7 days starting Sunday)
  const weeks: Array<Array<HeatmapDay | null>> = [];
  if (heatmap.length > 0) {
    const firstDate = new Date(heatmap[0].date + 'T00:00:00Z');
    const padStart = firstDate.getUTCDay();
    let currentWeek: Array<HeatmapDay | null> = Array(padStart).fill(null);

    for (const day of heatmap) {
      currentWeek.push(day);
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      weeks.push(currentWeek);
    }
  }

  return (
    <div className="space-y-6">
      {/* GitHub-style Heatmap */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold">
              Attendance Heatmap {isWhatIf && '(What-If)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daily attendance across the semester
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" /> All Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-400 inline-block" /> Partial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-rose-500 inline-block" /> All Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-slate-200 dark:bg-slate-800 inline-block" /> Holiday / No Class
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="inline-flex gap-1.5">
            <div className="grid grid-rows-7 gap-1.5 text-[10px] text-slate-400 pr-1 pt-0.5">
              <span>Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="grid grid-rows-7 gap-1.5">
                {week.map((day, di) =>
                  day ? (
                    <div
                      key={day.date}
                      title={`${day.date} (${day.label ?? ''}) — P:${day.presentCount} A:${day.absentCount} C:${day.cancelledCount}`}
                      className={`w-4 h-4 rounded-sm transition-transform hover:scale-125 ${HEATMAP_STYLES[day.level]}`}
                    />
                  ) : (
                    <div key={`empty-${wi}-${di}`} className="w-4 h-4" />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cumulative Attendance Line Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold">
              Cumulative Attendance % Over Time {isWhatIf && '(What-If)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dashed line marks your {defaultThreshold}% requirement
            </p>
          </div>
        </div>

        {trend.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No conducted classes marked yet. Mark classes in the Calendar tab to see your trend.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, 'Cumulative %']}
                  labelFormatter={(label: string) => `Date: ${label}`}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={defaultThreshold}
                  stroke="#ef4444"
                  strokeDasharray="5 5"
                  label={{
                    value: `${defaultThreshold}%`,
                    position: 'right',
                    fill: '#ef4444',
                    fontSize: 11,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="percentage"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
