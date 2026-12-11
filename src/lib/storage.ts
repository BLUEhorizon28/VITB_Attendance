import type {
  AcademicCalendar,
  AppSettings,
  AttendanceRecords,
  Subject,
  WeeklyTimetable,
} from '../types/attendance';
import {
  DEFAULT_ACADEMIC_CALENDAR,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
  DEFAULT_TIMETABLE,
} from './schedule';

export interface PersistedState {
  version: 1;
  subjects: Subject[];
  timetable: WeeklyTimetable;
  calendar: AcademicCalendar;
  records: AttendanceRecords;
  settings: AppSettings;
}

export const STORAGE_KEY = 'vit_attendance_tracker_v2';

export function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.version === 1) {
        return {
          version: 1,
          subjects: parsed.subjects ?? DEFAULT_SUBJECTS,
          timetable: parsed.timetable ?? DEFAULT_TIMETABLE,
          calendar: parsed.calendar ?? DEFAULT_ACADEMIC_CALENDAR,
          records: parsed.records ?? {},
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        };
      }
    }
  } catch {
    // Fallback to defaults if storage is corrupted or unavailable
  }

  return {
    version: 1,
    subjects: DEFAULT_SUBJECTS,
    timetable: DEFAULT_TIMETABLE,
    calendar: DEFAULT_ACADEMIC_CALENDAR,
    records: {},
    settings: DEFAULT_SETTINGS,
  };
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportStateJson(state: PersistedState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedState(jsonText: string): PersistedState {
  const parsed = JSON.parse(jsonText) as Partial<PersistedState>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON format.');
  }
  if (!parsed.records || !parsed.settings || !parsed.subjects) {
    throw new Error('Missing required attendance backup fields (subjects, records, settings).');
  }
  return {
    version: 1,
    subjects: parsed.subjects,
    timetable: parsed.timetable ?? DEFAULT_TIMETABLE,
    calendar: parsed.calendar ?? DEFAULT_ACADEMIC_CALENDAR,
    records: parsed.records,
    settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
  };
}
