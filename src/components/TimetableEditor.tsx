import React, { useEffect, useState } from 'react';
import {
  CalendarRange,
  Camera,
  Clock,
  Eraser,
  Plus,
  Trash2,
} from 'lucide-react';
import { TimetableScreenshotImport } from './TimetableScreenshotImport';
import type {
  AcademicCalendar,
  AppSettings,
  ClassSlot,
  ClassType,
  Subject,
  Weekday,
  WeeklyTimetable,
} from '../types/attendance';

interface TimetableEditorProps {
  subjects: Subject[];
  timetable: WeeklyTimetable;
  calendar: AcademicCalendar;
  settings: AppSettings;
  onUpdateSubjects: (next: Subject[]) => void;
  onUpdateTimetable: (next: WeeklyTimetable) => void;
  onUpdateCalendar: (next: AcademicCalendar) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearSchedule: () => void;
  onImportTimetable: (
    nextSubjects: Subject[],
    nextTimetable: WeeklyTimetable,
    mode: 'replace' | 'merge'
  ) => void;
  openImporterKey?: number;
}

const WEEKDAYS: Array<{ key: Weekday; label: string }> = [
  { key: 'MON', label: 'Monday' },
  { key: 'TUE', label: 'Tuesday' },
  { key: 'WED', label: 'Wednesday' },
  { key: 'THU', label: 'Thursday' },
  { key: 'FRI', label: 'Friday' },
  { key: 'SAT', label: 'Saturday' },
];

const CLASS_TYPES: ClassType[] = ['LTP', 'LT', 'THEORY', 'LAB', 'TUTORIAL'];

const SUBJECT_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#f43f5e',
  '#6366f1',
];

export const TimetableEditor: React.FC<TimetableEditorProps> = ({
  subjects,
  timetable,
  calendar,
  settings,
  onUpdateSubjects,
  onUpdateTimetable,
  onUpdateCalendar,
  onUpdateSettings,
  onClearSchedule,
  onImportTimetable,
  openImporterKey,
}) => {
  const [showImporter, setShowImporter] = useState(subjects.length === 0);

  useEffect(() => {
    if (openImporterKey && openImporterKey > 0) {
      setShowImporter(true);
    }
  }, [openImporterKey]);
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState(
    SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]
  );

  const [slotDay, setSlotDay] = useState<Weekday>('MON');
  const [slotSubject, setSlotSubject] = useState<string>(subjects[0]?.code ?? '');
  const [slotStart, setSlotStart] = useState('08:30');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotType, setSlotType] = useState<ClassType>('LTP');
  const [slotRoom, setSlotRoom] = useState('');

  const subjectMap = new Map(subjects.map((s) => [s.code, s]));

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newSubCode.trim().toUpperCase();
    if (!code || subjects.some((s) => s.code === code)) return;

    const nextSubject: Subject = {
      code,
      name: newSubName.trim() || code,
      type: 'LTP',
      room: '',
      color: newSubColor,
    };

    const nextSubjects = [...subjects, nextSubject];
    onUpdateSubjects(nextSubjects);
    if (!slotSubject || !subjectMap.has(slotSubject)) {
      setSlotSubject(code);
    }
    setNewSubCode('');
    setNewSubName('');
    setNewSubColor(SUBJECT_COLORS[nextSubjects.length % SUBJECT_COLORS.length]);
  };

  const handleRemoveSubject = (code: string) => {
    onUpdateSubjects(subjects.filter((s) => s.code !== code));
    const nextTimetable = { ...timetable };
    for (const { key } of WEEKDAYS) {
      nextTimetable[key] = (nextTimetable[key] ?? []).filter(
        (slot) => slot.subjectCode !== code
      );
    }
    onUpdateTimetable(nextTimetable);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (subjects.length === 0) return;
    const effectiveSubject = subjectMap.has(slotSubject)
      ? slotSubject
      : subjects[0].code;

    const id = `${slotDay}-${slotStart.replace(':', '')}-${effectiveSubject}-${Date.now().toString(36)}`;
    const newSlot: ClassSlot = {
      id,
      slotCode: slotStart,
      subjectCode: effectiveSubject,
      type: slotType,
      start: slotStart,
      end: slotEnd,
      room: slotRoom.trim(),
    };

    const updatedDay = [...(timetable[slotDay] ?? []), newSlot].sort((a, b) =>
      a.start.localeCompare(b.start)
    );
    onUpdateTimetable({
      ...timetable,
      [slotDay]: updatedDay,
    });
    setSlotRoom('');
  };

  const handleRemoveSlot = (day: Weekday, slotId: string) => {
    onUpdateTimetable({
      ...timetable,
      [day]: (timetable[day] ?? []).filter((s) => s.id !== slotId),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header / Quick Start Fresh */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Customize Your Own Schedule
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Add your courses, build your weekly timetable, and adjust semester dates. All
            changes are saved locally in your browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
          >
            <Camera className="w-3.5 h-3.5" />
            {showImporter ? 'Hide Screenshot Importer' : 'Upload Timetable Screenshot'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Clear all subjects, weekly timetable slots, and attendance marks so you can build your own schedule from scratch?'
                )
              ) {
                onClearSchedule();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear Timetable
          </button>
        </div>
      </div>

      {showImporter && (
        <TimetableScreenshotImport
          existingSubjects={subjects}
          existingTimetable={timetable}
          onApply={(nextSubjects, nextTimetable, mode) => {
            onImportTimetable(nextSubjects, nextTimetable, mode);
            setShowImporter(false);
          }}
          onClose={() => setShowImporter(false)}
        />
      )}

      {/* Step 1: Subjects */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-semibold">1. Your Courses / Subjects</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add each course you are taking this semester. You can rename courses or set
            per-subject attendance targets.
          </p>
        </div>

        <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={newSubCode}
            onChange={(e) => setNewSubCode(e.target.value.toUpperCase())}
            placeholder="Course code (e.g. CSE1001)"
            className="w-full sm:w-44 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
            required
          />
          <input
            type="text"
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="Course name (optional)"
            className="w-full sm:flex-1 sm:min-w-[180px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
          />
          <input
            type="color"
            value={newSubColor}
            onChange={(e) => setNewSubColor(e.target.value)}
            title="Course color"
            className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer p-0.5"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Add Course
          </button>
        </form>

        {subjects.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            No courses added yet. Add your first course above to start building your
            timetable.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {subjects.map((sub, idx) => {
              const customThreshold = settings.subjectThresholds[sub.code];
              return (
                <div
                  key={sub.code}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center gap-2"
                >
                  <input
                    type="color"
                    value={sub.color}
                    onChange={(e) => {
                      const next = [...subjects];
                      next[idx] = { ...sub, color: e.target.value };
                      onUpdateSubjects(next);
                    }}
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
                    title="Change color"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {sub.code}
                    </div>
                    <input
                      type="text"
                      value={sub.name}
                      onChange={(e) => {
                        const next = [...subjects];
                        next[idx] = { ...sub, name: e.target.value };
                        onUpdateSubjects(next);
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium"
                    />
                  </div>
                  <div className="w-16 shrink-0">
                    <div className="text-[10px] text-slate-400 text-right mb-0.5">
                      Min %
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      placeholder={String(settings.defaultThreshold)}
                      value={customThreshold ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const nextThresholds = { ...settings.subjectThresholds };
                        if (raw === '') {
                          delete nextThresholds[sub.code];
                        } else {
                          nextThresholds[sub.code] = Math.min(
                            100,
                            Math.max(1, Number(raw) || settings.defaultThreshold)
                          );
                        }
                        onUpdateSettings({
                          ...settings,
                          subjectThresholds: nextThresholds,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-xs text-right"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubject(sub.code)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                    title={`Remove ${sub.code}`}
                    aria-label={`Remove ${sub.code}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 2: Weekly Timetable */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-500" />
          <div>
            <h3 className="text-sm font-semibold">2. Weekly Timetable (Mon–Sat)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add your recurring weekly class slots. Every instructional day in the
              calendar automatically uses this timetable.
            </p>
          </div>
        </div>

        {/* Add Slot Bar */}
        {subjects.length > 0 && (
          <form
            onSubmit={handleAddSlot}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 items-end"
          >
            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                Day
              </label>
              <select
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value as Weekday)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                Course
              </label>
              <select
                value={
                  subjectMap.has(slotSubject) ? slotSubject : subjects[0].code
                }
                onChange={(e) => setSlotSubject(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name !== s.code ? `${s.code} (${s.name})` : s.code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                Start
              </label>
              <input
                type="time"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                End
              </label>
              <input
                type="time"
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                Type
              </label>
              <select
                value={slotType}
                onChange={(e) => setSlotType(e.target.value as ClassType)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                {CLASS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[100px]">
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                Room (optional)
              </label>
              <input
                type="text"
                value={slotRoom}
                onChange={(e) => setSlotRoom(e.target.value)}
                placeholder="e.g. AB02-117"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Class
            </button>
          </form>
        )}

        {/* Weekly Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {WEEKDAYS.map(({ key, label }) => {
            const slots = timetable[key] ?? [];
            return (
              <div
                key={key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {label}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {slots.length} class{slots.length === 1 ? '' : 'es'}
                  </span>
                </div>

                {slots.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">
                    No classes
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {slots.map((slot) => {
                      const sub = subjectMap.get(slot.subjectCode);
                      return (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: sub?.color ?? '#6366f1' }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {sub?.name ?? slot.subjectCode}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {slot.start}–{slot.end} • {slot.type}
                                {slot.room ? ` • ${slot.room}` : ''}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(key, slot.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 shrink-0"
                            title="Remove class"
                            aria-label={`Remove ${slot.subjectCode} on ${key}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 3: Semester Dates */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <CalendarRange className="w-4 h-4 text-indigo-500" />
          <div>
            <h3 className="text-sm font-semibold">3. Semester &amp; Attendance Dates</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust these if your batch or semester has different start/end dates.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Semester Name
            </label>
            <input
              type="text"
              value={calendar.semesterName}
              onChange={(e) =>
                onUpdateCalendar({ ...calendar, semesterName: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Semester Start
            </label>
            <input
              type="date"
              value={calendar.semesterStart}
              onChange={(e) =>
                onUpdateCalendar({
                  ...calendar,
                  semesterStart: e.target.value || calendar.semesterStart,
                })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Last Instructional Day
            </label>
            <input
              type="date"
              value={calendar.lastInstructionalDay}
              onChange={(e) =>
                onUpdateCalendar({
                  ...calendar,
                  lastInstructionalDay:
                    e.target.value || calendar.lastInstructionalDay,
                })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Your Attendance Start
            </label>
            <input
              type="date"
              value={settings.attendanceStartDate}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  attendanceStartDate:
                    e.target.value || settings.attendanceStartDate,
                })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
