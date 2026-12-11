export type Weekday = 'SUN' | 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';

export type ClassType = 'LTP' | 'LT' | 'LAB' | 'THEORY' | 'TUTORIAL';

export type AttendanceStatus = 'present' | 'absent' | 'cancelled' | 'holiday';

export interface Subject {
  code: string;
  name: string;
  type: ClassType;
  room: string;
  color: string;
}

export interface ClassSlot {
  id: string; // e.g. "MON-A11-CSA3006"
  slotCode: string; // e.g. "A11"
  subjectCode: string;
  type: ClassType;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  room: string;
}

export type WeeklyTimetable = Record<Weekday, ClassSlot[]>;

export type DayCategory =
  | 'instructional'
  | 'holiday'
  | 'non-instructional'
  | 'exam';

export interface CalendarOverride {
  date: string; // YYYY-MM-DD
  category: DayCategory;
  label: string;
  dayOrder?: Weekday; // e.g. 2026-12-12 (Sat) follows FRI order
}

export interface Exam {
  id: string;
  name: string;
  shortName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  cutoffDate: string; // Last instructional/attendance date before exam
}

export interface AcademicCalendar {
  semesterName: string;
  semesterStart: string; // Official start YYYY-MM-DD
  semesterEnd: string; // Official end YYYY-MM-DD
  lastInstructionalDay: string; // YYYY-MM-DD
  overrides: Record<string, CalendarOverride>;
  exams: Exam[];
}

/** Map of `${date}__${slotId}` -> AttendanceStatus */
export type AttendanceRecords = Record<string, AttendanceStatus>;

export interface AppSettings {
  attendanceStartDate: string; // User's actual start date YYYY-MM-DD
  defaultThreshold: number; // Default 75
  subjectThresholds: Record<string, number>; // Per-subject override
  darkMode: boolean;
}

export interface SubjectStats {
  subjectCode: string;
  subjectName: string;
  threshold: number;
  attended: number;
  absent: number;
  cancelled: number;
  holiday: number;
  conducted: number; // attended + absent
  percentage: number | null; // null when conducted === 0
  safeSkips: number;
  classesToRecover: number; // Infinity if threshold === 100 and attended < conducted
}

export interface ExamProjection {
  exam: Exam;
  daysLeft: number;
  currentPercentage: number | null;
  threshold: number;
  conducted: number;
  attended: number;
  remainingScheduled: number;
  minToAttend: number;
  possible: boolean;
  maxPossiblePercentage: number | null;
  status: 'Safe' | 'At risk' | 'Ineligible';
  subjectBreakdown: Array<{
    subjectCode: string;
    subjectName: string;
    threshold: number;
    currentPercentage: number | null;
    remainingScheduled: number;
    minToAttend: number;
    possible: boolean;
    status: 'Safe' | 'At risk' | 'Ineligible';
  }>;
}

export type HeatmapLevel = 'none' | 'holiday' | 'present' | 'partial' | 'absent';

export interface HeatmapDay {
  date: string;
  level: HeatmapLevel;
  presentCount: number;
  absentCount: number;
  cancelledCount: number;
  scheduledCount: number;
  label?: string;
}

export interface TrendPoint {
  date: string;
  percentage: number;
  attended: number;
  conducted: number;
}
