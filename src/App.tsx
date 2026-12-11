import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { SettingsModal } from './components/SettingsModal';

const Dashboard = lazy(() =>
  import('./components/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const ChartsPanel = lazy(() =>
  import('./components/ChartsPanel').then((m) => ({ default: m.ChartsPanel }))
);
const TimetableEditor = lazy(() =>
  import('./components/TimetableEditor').then((m) => ({
    default: m.TimetableEditor,
  }))
);
import {
  buildCumulativeTrend,
  buildHeatmapData,
  computeExamProjections,
  computeSubjectStats,
  getDangerZoneSubjects,
  getDayInfo,
  recordKey,
} from './lib/attendance';
import {
  DEFAULT_ACADEMIC_CALENDAR,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
  DEFAULT_TIMETABLE,
} from './lib/schedule';
import {
  exportStateJson,
  getInitialState,
  parseImportedState,
  saveState,
  type PersistedState,
} from './lib/storage';
import type { AttendanceRecords, AttendanceStatus } from './types/attendance';

type Tab = 'calendar' | 'dashboard' | 'analytics' | 'timetable';

function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => getInitialState());
  const [activeTab, setActiveTab] = useState<Tab>('calendar');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openImporterKey, setOpenImporterKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // What-If Simulator state (never persisted to localStorage)
  const [isWhatIf, setIsWhatIf] = useState(false);
  const [whatIfRecords, setWhatIfRecords] = useState<AttendanceRecords>({});

  const today = useMemo(() => getLocalToday(), []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.darkMode);
  }, [state.settings.darkMode]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const activeRecords = isWhatIf ? whatIfRecords : state.records;

  const toggleWhatIf = () => {
    if (!isWhatIf) {
      setWhatIfRecords({ ...state.records });
      setIsWhatIf(true);
    } else {
      setWhatIfRecords({});
      setIsWhatIf(false);
    }
  };

  const handleSetSlotStatus = (
    date: string,
    slotId: string,
    status: AttendanceStatus | undefined
  ) => {
    const key = recordKey(date, slotId);
    const updater = (prev: AttendanceRecords): AttendanceRecords => {
      const next = { ...prev };
      if (status === undefined) {
        delete next[key];
      } else {
        next[key] = status;
      }
      return next;
    };

    if (isWhatIf) {
      setWhatIfRecords(updater);
    } else {
      setState((s) => ({ ...s, records: updater(s.records) }));
    }
  };

  const handleSetDayStatus = (date: string, status: AttendanceStatus | undefined) => {
    const day = getDayInfo(date, state.calendar, state.timetable);
    if (day.slots.length === 0) return;

    const updater = (prev: AttendanceRecords): AttendanceRecords => {
      const next = { ...prev };
      for (const slot of day.slots) {
        const key = recordKey(date, slot.id);
        if (status === undefined) {
          delete next[key];
        } else {
          next[key] = status;
        }
      }
      return next;
    };

    if (isWhatIf) {
      setWhatIfRecords(updater);
    } else {
      setState((s) => ({ ...s, records: updater(s.records) }));
    }
  };

  const { subjects: subjectStats, overall } = useMemo(
    () =>
      computeSubjectStats(
        state.subjects,
        state.timetable,
        state.calendar,
        activeRecords,
        state.settings
      ),
    [state.subjects, state.timetable, state.calendar, activeRecords, state.settings]
  );

  const dangerZone = useMemo(
    () => getDangerZoneSubjects(subjectStats),
    [subjectStats]
  );

  const examProjections = useMemo(
    () =>
      computeExamProjections(
        state.calendar.exams,
        state.subjects,
        state.timetable,
        state.calendar,
        activeRecords,
        state.settings,
        today
      ),
    [
      state.calendar,
      state.subjects,
      state.timetable,
      activeRecords,
      state.settings,
      today,
    ]
  );

  const heatmap = useMemo(
    () =>
      buildHeatmapData(
        state.timetable,
        state.calendar,
        activeRecords,
        state.settings
      ),
    [state.timetable, state.calendar, activeRecords, state.settings]
  );

  const trend = useMemo(
    () =>
      buildCumulativeTrend(
        state.timetable,
        state.calendar,
        activeRecords,
        state.settings
      ),
    [state.timetable, state.calendar, activeRecords, state.settings]
  );

  const handleExportJson = () => {
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (jsonText: string) => {
    const imported = parseImportedState(jsonText);
    setState(imported);
    if (isWhatIf) {
      setWhatIfRecords({ ...imported.records });
    }
    setSettingsOpen(false);
  };

  const handleResetAll = () => {
    const fresh: PersistedState = {
      version: 1,
      subjects: DEFAULT_SUBJECTS,
      timetable: DEFAULT_TIMETABLE,
      calendar: DEFAULT_ACADEMIC_CALENDAR,
      records: {},
      settings: { ...DEFAULT_SETTINGS, darkMode: state.settings.darkMode },
    };
    setState(fresh);
    setWhatIfRecords({});
    setSettingsOpen(false);
  };

  const handleClearSchedule = () => {
    setState((s) => ({
      ...s,
      subjects: [],
      timetable: { SUN: [], MON: [], TUE: [], WED: [], THU: [], FRI: [], SAT: [] },
      records: {},
    }));
    setWhatIfRecords({});
  };

  const handleOpenTimetableImporter = () => {
    setActiveTab('timetable');
    setOpenImporterKey((k) => k + 1);
  };

  const handleImportTimetable = (
    nextSubjects: typeof state.subjects,
    nextTimetable: typeof state.timetable,
    mode: 'replace' | 'merge'
  ) => {
    setState((s) => ({
      ...s,
      subjects: nextSubjects,
      timetable: nextTimetable,
      records: mode === 'replace' ? {} : s.records,
    }));
    if (mode === 'replace') {
      setWhatIfRecords({});
    }
    setToast(
      `Timetable ${mode === 'replace' ? 'updated' : 'merged'} with ${nextSubjects.length} subject${nextSubjects.length === 1 ? '' : 's'}!`
    );
    setActiveTab('calendar');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
                <span className="sm:hidden">Attendance</span>
                <span className="hidden sm:inline">Attendance Tracker</span>
              </h1>
              <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {state.calendar.semesterName}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:hidden">
              Overall:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {overall.percentage !== null ? `${overall.percentage.toFixed(1)}%` : '—'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {overall.percentage !== null && (
              <div
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  overall.percentage >= overall.threshold
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                }`}
                title={`Overall attendance: ${overall.attended}/${overall.conducted}`}
              >
                <span>Overall: {overall.percentage.toFixed(1)}%</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenTimetableImporter}
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
              title="Upload a timetable screenshot"
              aria-label="Upload timetable screenshot"
            >
              <Camera className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">Import SS</span>
            </button>

            {/* What-If Simulator Toggle */}
            <button
              type="button"
              onClick={toggleWhatIf}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition whitespace-nowrap ${
                isWhatIf
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isWhatIf ? 'Exit What-If' : 'What-If'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setState((s) => ({
                  ...s,
                  settings: { ...s.settings, darkMode: !s.settings.darkMode },
                }))
              }
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle dark mode"
            >
              {state.settings.darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* What-If Banner */}
        {isWhatIf && (
          <div className="bg-indigo-600 text-white text-xs py-1.5 px-4">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>What-If Simulator active:</strong> Changes you make are temporary
                and will not be saved.
              </span>
              <button
                type="button"
                onClick={() => setWhatIfRecords({ ...state.records })}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 font-medium"
              >
                <RotateCcw className="w-3 h-3" /> Reset hypothetical marks
              </button>
            </div>
          </div>
        )}

        {/* Navigation Tabs (Desktop / Tablet) */}
        <div className="hidden sm:flex max-w-7xl mx-auto px-4 sm:px-6 gap-1 overflow-x-auto border-t border-slate-100 dark:border-slate-800/80">
          {(
            [
              ['calendar', 'Calendar', <CalendarDays className="w-4 h-4" key="c" />],
              ['dashboard', 'Overview & Exams', <LayoutDashboard className="w-4 h-4" key="d" />],
              ['analytics', 'Charts & Heatmap', <BarChart3 className="w-4 h-4" key="a" />],
              ['timetable', 'Timetable', <Clock className="w-4 h-4" key="t" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition ${
                activeTab === id
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-6">
        {toast && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 shadow-sm">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {toast}
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-600 dark:text-emerald-300 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            calendar={state.calendar}
            timetable={state.timetable}
            subjects={state.subjects}
            records={activeRecords}
            settings={state.settings}
            today={today}
            isWhatIf={isWhatIf}
            onSetSlotStatus={handleSetSlotStatus}
            onSetDayStatus={handleSetDayStatus}
            onUpdateSubjects={(next) => setState((s) => ({ ...s, subjects: next }))}
            onOpenTimetableImporter={handleOpenTimetableImporter}
          />
        )}

        {activeTab === 'dashboard' && (
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading overview…
              </div>
            }
          >
            <Dashboard
              overall={overall}
              subjectStats={subjectStats}
              subjects={state.subjects}
              dangerZone={dangerZone}
              examProjections={examProjections}
              isWhatIf={isWhatIf}
            />
          </Suspense>
        )}

        {activeTab === 'analytics' && (
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading charts…
              </div>
            }
          >
            <ChartsPanel
              heatmap={heatmap}
              trend={trend}
              defaultThreshold={state.settings.defaultThreshold}
              isWhatIf={isWhatIf}
            />
          </Suspense>
        )}

        {activeTab === 'timetable' && (
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading timetable editor…
              </div>
            }
          >
            <TimetableEditor
              subjects={state.subjects}
              timetable={state.timetable}
              calendar={state.calendar}
              settings={state.settings}
              onUpdateSubjects={(next) => setState((s) => ({ ...s, subjects: next }))}
              onUpdateTimetable={(next) => setState((s) => ({ ...s, timetable: next }))}
              onUpdateCalendar={(next) => setState((s) => ({ ...s, calendar: next }))}
              onUpdateSettings={(next) => setState((s) => ({ ...s, settings: next }))}
              onClearSchedule={handleClearSchedule}
              onImportTimetable={handleImportTimetable}
              openImporterKey={openImporterKey}
            />
          </Suspense>
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        subjects={state.subjects}
        onUpdateSettings={(next) => setState((s) => ({ ...s, settings: next }))}
        onUpdateSubjects={(next) => setState((s) => ({ ...s, subjects: next }))}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetAll={handleResetAll}
      />

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          {(
            [
              ['calendar', 'Calendar', <CalendarDays className="w-5 h-5" key="mc" />],
              ['dashboard', 'Overview', <LayoutDashboard className="w-5 h-5" key="md" />],
              ['analytics', 'Charts', <BarChart3 className="w-5 h-5" key="ma" />],
              ['timetable', 'Timetable', <Clock className="w-5 h-5" key="mt" />],
            ] as const
          ).map(([id, label, icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
