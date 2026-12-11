import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileImage,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { scanTimetableScreenshot } from '../lib/ocrTimetable';
import {
  parseTimetableFromText,
  type ParsedTimetableResult,
} from '../lib/timetableParser';
import type { Subject, Weekday, WeeklyTimetable } from '../types/attendance';

interface TimetableScreenshotImportProps {
  existingSubjects: Subject[];
  existingTimetable: WeeklyTimetable;
  onApply: (
    nextSubjects: Subject[],
    nextTimetable: WeeklyTimetable,
    mode: 'replace' | 'merge'
  ) => void;
  onClose?: () => void;
}

const WEEKDAYS: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const TimetableScreenshotImport: React.FC<TimetableScreenshotImportProps> = ({
  existingSubjects,
  existingTimetable,
  onApply,
  onClose,
}) => {
  const [mode, setMode] = useState<'screenshot' | 'text'>('screenshot');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [parsed, setParsed] = useState<ParsedTimetableResult | null>(null);
  const [applyMode, setApplyMode] = useState<'replace' | 'merge'>('replace');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const processImageFile = useCallback(async (file: File | Blob) => {
    setError(null);
    setParsed(null);
    setIsScanning(true);
    setProgress(5);
    setStatusLabel('Preparing screenshot…');

    const url = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });

    try {
      const { parsed: result } = await scanTimetableScreenshot(file, (pct, label) => {
        setProgress(pct);
        setStatusLabel(label);
      });
      setParsed(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to scan the screenshot. Please try a clearer image.'
      );
    } finally {
      setIsScanning(false);
    }
  }, []);

  // Support Ctrl+V / Cmd+V paste anywhere while this importer is open
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (mode !== 'screenshot') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processImageFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [mode, processImageFile]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void processImageFile(file);
    } else if (file) {
      setError('Please drop an image file (PNG, JPG, WebP).');
    }
  };

  const handleParseText = () => {
    setError(null);
    const result = parseTimetableFromText(pastedText);
    setParsed(result);
  };

  const handleRemoveParsedSlot = (day: Weekday, slotId: string) => {
    if (!parsed) return;
    const nextTimetable = {
      ...parsed.timetable,
      [day]: parsed.timetable[day].filter((s) => s.id !== slotId),
    };
    const remainingCodes = new Set<string>();
    let count = 0;
    for (const d of WEEKDAYS) {
      for (const s of nextTimetable[d]) {
        remainingCodes.add(s.subjectCode);
        count += 1;
      }
    }
    setParsed({
      ...parsed,
      timetable: nextTimetable,
      subjects: parsed.subjects.filter((s) => remainingCodes.has(s.code)),
      matchedSlotsCount: count,
    });
  };

  const handleRenameParsedSubject = (code: string, name: string) => {
    if (!parsed) return;
    setParsed({
      ...parsed,
      subjects: parsed.subjects.map((s) => (s.code === code ? { ...s, name } : s)),
    });
  };

  const handleConfirmApply = () => {
    if (!parsed || parsed.matchedSlotsCount === 0) return;

    if (applyMode === 'replace') {
      onApply(parsed.subjects, parsed.timetable, 'replace');
      return;
    }

    // Merge mode
    const subjectMap = new Map(existingSubjects.map((s) => [s.code, s]));
    for (const s of parsed.subjects) {
      if (!subjectMap.has(s.code)) {
        subjectMap.set(s.code, s);
      }
    }

    const mergedTimetable: WeeklyTimetable = {
      SUN: [...(existingTimetable.SUN ?? [])],
      MON: [...(existingTimetable.MON ?? [])],
      TUE: [...(existingTimetable.TUE ?? [])],
      WED: [...(existingTimetable.WED ?? [])],
      THU: [...(existingTimetable.THU ?? [])],
      FRI: [...(existingTimetable.FRI ?? [])],
      SAT: [...(existingTimetable.SAT ?? [])],
    };

    for (const day of WEEKDAYS) {
      const existingKeys = new Set(
        mergedTimetable[day].map((s) => `${s.subjectCode}__${s.start}`)
      );
      for (const slot of parsed.timetable[day]) {
        const key = `${slot.subjectCode}__${slot.start}`;
        if (!existingKeys.has(key)) {
          mergedTimetable[day].push(slot);
          existingKeys.add(key);
        }
      }
      mergedTimetable[day].sort((a, b) => a.start.localeCompare(b.start));
    }

    onApply(Array.from(subjectMap.values()), mergedTimetable, 'merge');
  };

  return (
    <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <Sparkles className="w-4 h-4" />
            </span>
            <h3 className="text-sm sm:text-base font-semibold">
              Import Timetable from Screenshot
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Upload or paste (<kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">Ctrl+V</kbd>) a screenshot of your VTOP / college timetable. Everything runs locally in your browser.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('screenshot')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                mode === 'screenshot'
                  ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Screenshot
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                mode === 'text'
                  ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Paste Text
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close importer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {mode === 'screenshot' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isScanning && fileInputRef.current?.click()}
          className={`relative rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processImageFile(file);
              e.target.value = '';
            }}
          />

          {isScanning ? (
            <div className="space-y-3 py-2">
              <Loader2 className="w-7 h-7 mx-auto animate-spin text-indigo-600 dark:text-indigo-400" />
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {statusLabel} ({progress}%)
              </div>
              <div className="max-w-xs mx-auto h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Drop your timetable screenshot here, or{' '}
                <span className="text-indigo-600 dark:text-indigo-400 underline">
                  browse file
                </span>
              </div>
              <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <FileImage className="w-3.5 h-3.5" /> PNG, JPG, WebP
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <ClipboardPaste className="w-3.5 h-3.5" /> Or press Ctrl+V to paste
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            rows={4}
            placeholder="Paste timetable text here, e.g.:&#10;MON A11-CSA3006-LTP-AB02-019-ALL A21-CSA3007-LTP-AB02-019-ALL&#10;TUE D11-CSA4008-LTP-AB02-117-ALL E11-PLA1006-LT-AB02-418-ALL"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
          />
          <button
            type="button"
            onClick={handleParseText}
            disabled={!pastedText.trim()}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Extract Slots from Text
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Preview & Review */}
      {parsed && (
        <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {previewUrl && (
            <details className="text-xs">
              <summary className="cursor-pointer font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
                View uploaded screenshot
              </summary>
              <img
                src={previewUrl}
                alt="Uploaded timetable screenshot"
                className="mt-2 max-h-56 rounded-xl border border-slate-200 dark:border-slate-800 object-contain"
              />
            </details>
          )}

          {parsed.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              {parsed.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {parsed.matchedSlotsCount > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Detected {parsed.matchedSlotsCount} class slot
                    {parsed.matchedSlotsCount === 1 ? '' : 's'} across{' '}
                    {parsed.subjects.length} subject
                    {parsed.subjects.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="applyMode"
                      checked={applyMode === 'replace'}
                      onChange={() => setApplyMode('replace')}
                    />
                    <span>Replace timetable</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="applyMode"
                      checked={applyMode === 'merge'}
                      onChange={() => setApplyMode('merge')}
                    />
                    <span>Merge with existing</span>
                  </label>
                </div>
              </div>

              {/* Detected Subjects (editable names) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {parsed.subjects.map((sub) => (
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
                      onChange={(e) => handleRenameParsedSubject(sub.code, e.target.value)}
                      placeholder="Course name"
                      className="w-full bg-transparent text-xs font-medium focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Detected Weekly Slots */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {WEEKDAYS.filter((d) => parsed.timetable[d].length > 0).map((day) => (
                  <div
                    key={day}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {day}
                    </div>
                    {parsed.timetable[day].map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-1"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {slot.subjectCode}{' '}
                            <span className="font-normal text-slate-500">
                              ({slot.slotCode})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {slot.start}–{slot.end}
                            {slot.room ? ` • ${slot.room}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveParsedSlot(day, slot.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                          title="Remove slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleConfirmApply}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Apply to Timetable
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
