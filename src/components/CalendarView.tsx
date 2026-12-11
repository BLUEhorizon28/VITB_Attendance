import React, { useMemo, useRef, useState } from 'react';
import {
  Ban,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Pencil,
  Sparkles,
  Umbrella,
  X,
} from 'lucide-react';
import {
  cycleStatus,
  enumerateDates,
  formatUtcDate,
  getDayInfo,
  getEffectiveStartDate,
  parseUtcDate,
  recordKey,
} from '../lib/attendance';
import type {
  AcademicCalendar,
  AppSettings,
  AttendanceRecords,
  AttendanceStatus,
  Subject,
  WeeklyTimetable,
} from '../types/attendance';

interface CalendarViewProps {
  calendar: AcademicCalendar;
  timetable: WeeklyTimetable;
  subjects: Subject[];
  records: AttendanceRecords;
  settings: AppSettings;
  today: string;
  isWhatIf: boolean;
  onSetSlotStatus: (date: string, slotId: string, status: AttendanceStatus | undefined) => void;
  onSetDayStatus: (date: string, status: AttendanceStatus | undefined) => void;
  onUpdateSubjects: (next: Subject[]) => void;
  onOpenTimetableImporter?: () => void;
}

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; short: string; pill: string; dot: string }
> = {
  present: {
    label: 'Present',
    short: 'P',
    pill: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    dot: 'bg-emerald-500',
  },
  absent: {
    label: 'Absent',
    short: 'A',
    pill: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500',
  },
  cancelled: {
    label: 'Cancelled',
    short: 'C',
    pill: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
  },
  holiday: {
    label: 'Holiday',
    short: 'H',
    pill: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    dot: 'bg-sky-500',
  },
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  calendar,
  timetable,
  subjects,
  records,
  settings,
  today,
  isWhatIf,
  onSetSlotStatus,
  onSetDayStatus,
  onUpdateSubjects,
  onOpenTimetableImporter,
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [cursorMonth, setCursorMonth] = useState<string>(today.slice(0, 7)); // YYYY-MM
  const [showSubjectEditor, setShowSubjectEditor] = useState(false);
  const selectedDayRef = useRef<HTMLDivElement>(null);

  const handleSelectDateMobileFriendly = (date: string) => {
    setSelectedDate(date);
    if (window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        selectedDayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.code, s])),
    [subjects]
  );

  // Live summary of days attended & classes conducted since attendanceStartDate
  const calendarSummary = useMemo(() => {
    const start = getEffectiveStartDate(calendar, settings);
    const end = today < calendar.lastInstructionalDay ? today : calendar.lastInstructionalDay;
    let daysWithAttendance = 0;
    let totalInstructionalDays = 0;
    let attended = 0;
    let conducted = 0;

    for (const date of enumerateDates(start, calendar.lastInstructionalDay)) {
      const info = getDayInfo(date, calendar, timetable);
      if (info.slots.length === 0) continue;
      if (date <= end) totalInstructionalDays += 1;

      let dayPresent = 0;
      for (const slot of info.slots) {
        const st = records[recordKey(date, slot.id)];
        if (st === 'present') {
          dayPresent += 1;
          attended += 1;
          conducted += 1;
        } else if (st === 'absent') {
          conducted += 1;
        }
      }
      if (dayPresent > 0) daysWithAttendance += 1;
    }

    return {
      daysWithAttendance,
      totalInstructionalDays,
      attended,
      conducted,
      percentage: conducted > 0 ? (attended / conducted) * 100 : null,
    };
  }, [calendar, timetable, records, settings, today]);

  const monthDates = useMemo(() => {
    const [y, m] = cursorMonth.split('-').map(Number);
    const firstOfMonth = new Date(Date.UTC(y, m - 1, 1));
    const lastOfMonth = new Date(Date.UTC(y, m, 0));
    const padStart = firstOfMonth.getUTCDay();
    const gridStart = new Date(firstOfMonth);
    gridStart.setUTCDate(gridStart.getUTCDate() - padStart);
    const padEnd = 6 - lastOfMonth.getUTCDay();
    const gridEnd = new Date(lastOfMonth);
    gridEnd.setUTCDate(gridEnd.getUTCDate() + padEnd);
    return enumerateDates(formatUtcDate(gridStart), formatUtcDate(gridEnd));
  }, [cursorMonth]);

  const weekDates = useMemo(() => {
    const d = parseUtcDate(selectedDate);
    const start = new Date(d);
    start.setUTCDate(start.getUTCDate() - d.getUTCDay());
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    return enumerateDates(formatUtcDate(start), formatUtcDate(end));
  }, [selectedDate]);

  const shiftMonth = (delta: number) => {
    const [y, m] = cursorMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCursorMonth(formatUtcDate(d).slice(0, 7));
  };

  const shiftWeek = (delta: number) => {
    const d = parseUtcDate(selectedDate);
    d.setUTCDate(d.getUTCDate() + delta * 7);
    const next = formatUtcDate(d);
    setSelectedDate(next);
    setCursorMonth(next.slice(0, 7));
  };

  const jumpToday = () => {
    setSelectedDate(today);
    setCursorMonth(today.slice(0, 7));
  };

  const selectedDayInfo = useMemo(
    () => getDayInfo(selectedDate, calendar, timetable),
    [selectedDate, calendar, timetable]
  );

  const monthLabel = useMemo(() => {
    const [y, m] = cursorMonth.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [cursorMonth]);

  const isBeforeStart = selectedDate < settings.attendanceStartDate;

  return (
    <div className="space-y-4">
      {subjects.length === 0 && onOpenTimetableImporter && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No timetable set up yet
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Upload a screenshot of your college timetable to automatically add all your courses and class slots.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTimetableImporter}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Upload Timetable Screenshot
          </button>
        </div>
      )}

      {/* Live Calendar Summary + Quick Subject Name Editor */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 sm:gap-4 w-full sm:w-auto text-xs sm:text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:bg-transparent sm:dark:bg-transparent px-2.5 py-1.5 sm:p-0">
              <div className="text-[10px] sm:inline text-slate-500 dark:text-slate-400">Started </div>
              <div className="font-semibold sm:inline truncate">{settings.attendanceStartDate}</div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:bg-transparent sm:dark:bg-transparent px-2.5 py-1.5 sm:p-0">
              <div className="text-[10px] sm:inline text-slate-500 dark:text-slate-400">Days </div>
              <div className="font-semibold sm:inline">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {calendarSummary.daysWithAttendance}
                </span>
                <span className="text-slate-400">/{calendarSummary.totalInstructionalDays}</span>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:bg-transparent sm:dark:bg-transparent px-2.5 py-1.5 sm:p-0">
              <div className="text-[10px] sm:inline text-slate-500 dark:text-slate-400">Classes </div>
              <div className="font-semibold sm:inline">
                {calendarSummary.attended}/{calendarSummary.conducted}
                {calendarSummary.percentage !== null && (
                  <span className="ml-1 font-bold text-indigo-600 dark:text-indigo-400">
                    ({calendarSummary.percentage.toFixed(0)}%)
                  </span>
                )}
              </div>
            </div>
          </div>

          {subjects.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSubjectEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Pencil className="w-3.5 h-3.5" />
              {showSubjectEditor ? 'Done Editing Names' : 'Edit Subject Names'}
            </button>
          )}
        </div>

        {showSubjectEditor && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {subjects.map((sub, idx) => (
              <div
                key={sub.code}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-2.5 py-1.5"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: sub.color }}
                />
                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                  {sub.code}
                </span>
                <input
                  type="text"
                  value={sub.name}
                  onChange={(e) => {
                    const next = [...subjects];
                    next[idx] = { ...sub, name: e.target.value };
                    onUpdateSubjects(next);
                  }}
                  placeholder="Subject name"
                  className="w-full bg-transparent text-xs font-medium focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => (viewMode === 'month' ? shiftMonth(-1) : shiftWeek(-1))}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Previous"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2 className="text-base sm:text-lg font-semibold min-w-[150px] text-center">
                {viewMode === 'month' ? monthLabel : `Week of ${weekDates[0]}`}
              </h2>
              <button
                type="button"
                onClick={() => (viewMode === 'month' ? shiftMonth(1) : shiftWeek(1))}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Next"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={jumpToday}
                className="ml-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Today
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                  viewMode === 'month'
                    ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                  viewMode === 'week'
                    ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Week
              </button>
            </div>
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Month View — clickable class pills with subject names right on the calendar */}
          {viewMode === 'month' ? (
            <div className="grid grid-cols-7 gap-1.5">
              {monthDates.map((date) => {
                const inMonth = date.startsWith(cursorMonth);
                const isSelected = date === selectedDate;
                const isToday = date === today;
                const info = getDayInfo(date, calendar, timetable);
                const beforeStart = date < settings.attendanceStartDate;

                return (
                  <div
                    key={date}
                    onClick={() => handleSelectDateMobileFriendly(date)}
                    className={`min-h-[48px] sm:min-h-[112px] rounded-xl border p-1 sm:p-1.5 text-left flex flex-col justify-between cursor-pointer transition ${
                      isSelected
                        ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/25'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    } ${!inMonth ? 'opacity-40' : ''} ${
                      beforeStart ? 'bg-slate-50/70 dark:bg-slate-900/40 opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span
                        className={`text-xs font-semibold w-5 h-5 flex items-center justify-center rounded-full ${
                          isToday
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {Number(date.slice(8, 10))}
                      </span>
                      {info.category === 'exam' && (
                        <span className="text-[9px] font-bold px-1 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                          EXAM
                        </span>
                      )}
                      {info.category === 'holiday' && (
                        <span className="text-[9px] font-bold px-1 rounded bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                          HOL
                        </span>
                      )}
                      {info.category === 'instructional' &&
                        info.effectiveWeekday !== info.weekday && (
                          <span className="text-[9px] font-bold px-1 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                            {info.effectiveWeekday}
                          </span>
                        )}
                    </div>

                    {info.slots.length > 0 ? (
                      <>
                        {/* Mobile compact status dots */}
                        <div className="flex sm:hidden flex-wrap gap-1 mt-1">
                          {info.slots.map((slot) => {
                            const st = records[recordKey(date, slot.id)];
                            return (
                              <span
                                key={slot.id}
                                className={`w-2 h-2 rounded-full ${
                                  st
                                    ? STATUS_CONFIG[st].dot
                                    : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                              />
                            );
                          })}
                        </div>

                        {/* Desktop/Tablet clickable class pills */}
                        <div className="hidden sm:block space-y-1">
                          {info.slots.map((slot) => {
                            const st = records[recordKey(date, slot.id)];
                            const subName =
                              subjectMap.get(slot.subjectCode)?.name ?? slot.subjectCode;
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDate(date);
                                  onSetSlotStatus(date, slot.id, cycleStatus(st));
                                }}
                                title={`${subName} (${slot.start}) — Click to cycle status`}
                                className={`w-full flex items-center justify-between gap-1 px-1 py-0.5 rounded text-[10px] font-medium border transition ${
                                  st
                                    ? STATUS_CONFIG[st].pill
                                    : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span className="truncate">{subName}</span>
                                <span className="shrink-0 font-bold">
                                  {st ? STATUS_CONFIG[st].short : '·'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400 truncate w-full">
                        {info.category === 'holiday' || info.category === 'exam'
                          ? info.label
                          : ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Week View */
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDates.map((date) => {
                const info = getDayInfo(date, calendar, timetable);
                const isSelected = date === selectedDate;
                return (
                  <div
                    key={date}
                    onClick={() => setSelectedDate(date)}
                    className={`rounded-xl border p-2 cursor-pointer transition ${
                      isSelected
                        ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold">
                        {info.weekday} {date.slice(8)}
                      </span>
                      {info.effectiveWeekday !== info.weekday && (
                        <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          {info.effectiveWeekday}
                        </span>
                      )}
                    </div>
                    {info.slots.length === 0 ? (
                      <div className="text-[11px] text-slate-400 py-2">{info.label}</div>
                    ) : (
                      <div className="space-y-1.5">
                        {info.slots.map((slot) => {
                          const st = records[recordKey(date, slot.id)];
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSetSlotStatus(date, slot.id, cycleStatus(st));
                              }}
                              className={`w-full text-left rounded-lg border px-2 py-1 text-[11px] transition ${
                                st
                                  ? STATUS_CONFIG[st].pill
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <div className="font-semibold truncate">
                                {subjectMap.get(slot.subjectCode)?.name ?? slot.subjectCode}
                              </div>
                              <div className="flex justify-between text-[10px] opacity-80">
                                <span>{slot.start}</span>
                                <span>{st ? STATUS_CONFIG[st].short : '—'}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Legend */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              {(['present', 'absent', 'cancelled', 'holiday'] as AttendanceStatus[]).map(
                (st) => (
                  <span key={st} className="inline-flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[st].dot}`} />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {STATUS_CONFIG[st].short}
                    </span>
                    <span>= {STATUS_CONFIG[st].label}</span>
                  </span>
                )
              )}
            </div>
            <span>Tip: Click any class pill to cycle status</span>
          </div>
        </div>

        {/* Selected Day Panel (Detailed controls + whole-day shortcuts) */}
        <div
          ref={selectedDayRef}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-indigo-500" />
                  <h3 className="font-semibold text-base">
                    {selectedDate} ({selectedDayInfo.weekday})
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedDayInfo.label}
                  {isWhatIf && (
                    <span className="ml-2 inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                      <Sparkles className="w-3 h-3" /> What-If Mode
                    </span>
                  )}
                </p>
              </div>
            </div>

            {isBeforeStart && (
              <div className="mt-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-300">
                This date is before your attendance start date ({settings.attendanceStartDate}).
                Classes here are excluded from calculations.
              </div>
            )}

            {/* Whole-day shortcuts */}
            {selectedDayInfo.slots.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetDayStatus(selectedDate, 'present')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                >
                  <Check className="w-3.5 h-3.5" /> All Present
                </button>
                <button
                  type="button"
                  onClick={() => onSetDayStatus(selectedDate, 'absent')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                >
                  <X className="w-3.5 h-3.5" /> All Absent
                </button>
                <button
                  type="button"
                  onClick={() => onSetDayStatus(selectedDate, 'cancelled')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                >
                  <Ban className="w-3.5 h-3.5" /> All Cancelled
                </button>
                <button
                  type="button"
                  onClick={() => onSetDayStatus(selectedDate, undefined)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Eraser className="w-3.5 h-3.5" /> Clear
                </button>
              </div>
            )}

            {/* Class List */}
            <div className="mt-4 space-y-2.5">
              {selectedDayInfo.slots.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No classes scheduled on this day.
                </div>
              ) : (
                selectedDayInfo.slots.map((slot) => {
                  const sub = subjectMap.get(slot.subjectCode);
                  const status = records[recordKey(selectedDate, slot.id)];
                  return (
                    <div
                      key={slot.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 transition hover:border-slate-300 dark:hover:border-slate-700"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSetSlotStatus(selectedDate, slot.id, cycleStatus(status))
                          }
                          className="text-left flex-1 min-w-0"
                          title="Click to cycle status"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sub?.color ?? '#6366f1' }}
                            />
                            <span className="font-semibold text-sm truncate">
                              {sub?.name ?? slot.subjectCode}
                            </span>
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {slot.type}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {slot.start} – {slot.end} • {slot.room} • {slot.subjectCode}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onSetSlotStatus(selectedDate, slot.id, cycleStatus(status))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 ${
                            status
                              ? STATUS_CONFIG[status].pill
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {status ? STATUS_CONFIG[status].label : 'Unmarked'}
                        </button>
                      </div>

                      {/* Direct 1-tap status buttons */}
                      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['present', 'Present', <Check className="w-3 h-3" key="p" />],
                            ['absent', 'Absent', <X className="w-3 h-3" key="a" />],
                            ['cancelled', 'Cancel', <Ban className="w-3 h-3" key="c" />],
                            ['holiday', 'Holiday', <Umbrella className="w-3 h-3" key="h" />],
                          ] as const
                        ).map(([st, label, icon]) => {
                          const active = status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                onSetSlotStatus(
                                  selectedDate,
                                  slot.id,
                                  active ? undefined : st
                                )
                              }
                              className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                                active
                                  ? STATUS_CONFIG[st].pill
                                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {icon}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            Tip: Click any class directly on the calendar grid to cycle Present → Absent → Cancelled → Holiday.
          </p>
        </div>
      </div>
    </div>
  );
};
