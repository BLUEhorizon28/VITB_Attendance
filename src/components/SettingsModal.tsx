import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import type { AppSettings, Subject } from '../types/attendance';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  subjects: Subject[];
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateSubjects: (next: Subject[]) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  subjects,
  onUpdateSettings,
  onUpdateSubjects,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportJson(text);
      setImportError(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold">Settings &amp; Data Backup</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* General Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Your Attendance Start Date
              </label>
              <input
                type="date"
                value={settings.attendanceStartDate}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    attendanceStartDate: e.target.value || '2026-11-19',
                  })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Classes before this date are ignored in all calculations.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Default Attendance Threshold (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={settings.defaultThreshold}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(1, Number(e.target.value) || 75));
                  onUpdateSettings({ ...settings, defaultThreshold: val });
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Per-Subject Names & Thresholds */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Subjects &amp; Custom Thresholds
            </h3>
            {subjects.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No subjects configured. Add courses in the Timetable tab.
              </p>
            ) : (
              <div className="space-y-2">
                {subjects.map((sub, idx) => {
                  const customThreshold = settings.subjectThresholds[sub.code];
                  return (
                    <div
                      key={sub.code}
                      className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
                    >
                      <div className="col-span-3 text-xs font-mono font-semibold truncate">
                        {sub.code}
                      </div>
                      <div className="col-span-6">
                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) => {
                            const next = [...subjects];
                            next[idx] = { ...sub, name: e.target.value };
                            onUpdateSubjects(next);
                          }}
                          placeholder="Display name"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs"
                        />
                      </div>
                      <div className="col-span-3 flex items-center gap-1">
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
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-right"
                        />
                        <span className="text-xs text-slate-400">%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Export / Import */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Backup &amp; Restore (JSON)
            </h3>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Download className="w-4 h-4" /> Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Upload className="w-4 h-4" /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      'Reset all attendance marks and settings back to defaults?'
                    )
                  ) {
                    onResetAll();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 ml-auto"
              >
                <RotateCcw className="w-4 h-4" /> Reset All
              </button>
            </div>
            {importError && (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
