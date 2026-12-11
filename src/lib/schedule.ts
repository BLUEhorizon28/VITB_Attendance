import type {
  AcademicCalendar,
  AppSettings,
  Subject,
  WeeklyTimetable,
} from '../types/attendance';

export const DEFAULT_SUBJECTS: Subject[] = [];

export const DEFAULT_TIMETABLE: WeeklyTimetable = {
  SUN: [],
  MON: [],
  TUE: [],
  WED: [],
  THU: [],
  FRI: [],
  SAT: [],
};

export const DEFAULT_ACADEMIC_CALENDAR: AcademicCalendar = {
  semesterName: 'Winter Semester 2026-27 (VIT Bhopal)',
  semesterStart: '2026-11-16',
  semesterEnd: '2027-03-31',
  lastInstructionalDay: '2027-03-09',
  overrides: {
    // Nov 2026
    '2026-11-16': {
      date: '2026-11-16',
      category: 'instructional',
      label: 'First Instructional Day',
    },
    '2026-11-21': {
      date: '2026-11-21',
      category: 'instructional',
      label: 'Friday Instructional Day (Remote Learning)',
      dayOrder: 'FRI',
    },
    '2026-11-24': {
      date: '2026-11-24',
      category: 'instructional',
      label: 'Guru Nanak Jayanti (Sectional Holiday)',
    },

    // Dec 2026
    '2026-12-12': {
      date: '2026-12-12',
      category: 'instructional',
      label: 'Friday Order (Remote Learning) — Last date for CAT-1',
      dayOrder: 'FRI',
    },
    '2026-12-15': { date: '2026-12-15', category: 'exam', label: 'CAT-I' },
    '2026-12-16': { date: '2026-12-16', category: 'exam', label: 'CAT-I' },
    '2026-12-17': { date: '2026-12-17', category: 'exam', label: 'CAT-I' },
    '2026-12-18': { date: '2026-12-18', category: 'exam', label: 'CAT-I' },
    '2026-12-19': { date: '2026-12-19', category: 'exam', label: 'CAT-I' },
    '2026-12-21': { date: '2026-12-21', category: 'exam', label: 'CAT-I' },
    '2026-12-22': { date: '2026-12-22', category: 'exam', label: 'CAT-I' },
    '2026-12-23': { date: '2026-12-23', category: 'exam', label: 'CAT-I' },
    '2026-12-25': { date: '2026-12-25', category: 'holiday', label: 'Christmas' },

    // Jan 2027
    '2027-01-01': { date: '2027-01-01', category: 'holiday', label: 'New Year' },
    '2027-01-11': { date: '2027-01-11', category: 'holiday', label: 'Pongal Break' },
    '2027-01-12': { date: '2027-01-12', category: 'holiday', label: 'Pongal Break' },
    '2027-01-13': { date: '2027-01-13', category: 'holiday', label: 'Pongal Break' },
    '2027-01-14': { date: '2027-01-14', category: 'holiday', label: 'Pongal Break' },
    '2027-01-15': { date: '2027-01-15', category: 'holiday', label: 'Pongal Break' },
    '2027-01-26': { date: '2027-01-26', category: 'holiday', label: 'Republic Day' },

    // Feb 2027
    '2027-02-05': { date: '2027-02-05', category: 'exam', label: 'CAT-II' },
    '2027-02-06': { date: '2027-02-06', category: 'exam', label: 'CAT-II' },
    '2027-02-08': { date: '2027-02-08', category: 'exam', label: 'CAT-II' },
    '2027-02-09': { date: '2027-02-09', category: 'exam', label: 'CAT-II' },
    '2027-02-10': { date: '2027-02-10', category: 'exam', label: 'CAT-II' },
    '2027-02-11': { date: '2027-02-11', category: 'exam', label: 'CAT-II' },
    '2027-02-12': { date: '2027-02-12', category: 'exam', label: 'CAT-II' },
    '2027-02-13': { date: '2027-02-13', category: 'exam', label: 'CAT-II' },
    '2027-02-18': { date: '2027-02-18', category: 'non-instructional', label: "Advitya '27 Fest (Tentative)" },
    '2027-02-19': { date: '2027-02-19', category: 'non-instructional', label: "Advitya '27 Fest (Tentative)" },
    '2027-02-20': { date: '2027-02-20', category: 'non-instructional', label: "Advitya '27 Fest (Tentative)" },

    // Mar 2027
    '2027-03-05': {
      date: '2027-03-05',
      category: 'instructional',
      label: 'Friday Instructional Day (Remote Learning)',
      dayOrder: 'FRI',
    },
    '2027-03-06': { date: '2027-03-06', category: 'holiday', label: 'Maha Shivratri' },
    '2027-03-09': {
      date: '2027-03-09',
      category: 'instructional',
      label: 'Last Instructional Day',
    },
    '2027-03-10': { date: '2027-03-10', category: 'holiday', label: 'Eid-ul-Fitr (Ramzan)' },
    '2027-03-11': { date: '2027-03-11', category: 'exam', label: 'FAT — Hall Card Generation' },
    '2027-03-12': { date: '2027-03-12', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-13': { date: '2027-03-13', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-15': { date: '2027-03-15', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-16': { date: '2027-03-16', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-17': { date: '2027-03-17', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-18': { date: '2027-03-18', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-19': { date: '2027-03-19', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-20': { date: '2027-03-20', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-22': { date: '2027-03-22', category: 'holiday', label: 'Holi' },
    '2027-03-23': { date: '2027-03-23', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-24': { date: '2027-03-24', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-25': { date: '2027-03-25', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-26': { date: '2027-03-26', category: 'non-instructional', label: 'Good Friday (Sectional Holiday)' },
    '2027-03-27': { date: '2027-03-27', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-29': { date: '2027-03-29', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-30': { date: '2027-03-30', category: 'exam', label: 'Term End Examinations (FAT)' },
    '2027-03-31': { date: '2027-03-31', category: 'exam', label: 'Term End Examinations (FAT)' },
  },
  exams: [
    {
      id: 'cat-1',
      name: 'Continuous Assessment Test - I',
      shortName: 'CAT-I',
      startDate: '2026-12-15',
      endDate: '2026-12-23',
      cutoffDate: '2026-12-12',
    },
    {
      id: 'cat-2',
      name: 'Continuous Assessment Test - II',
      shortName: 'CAT-II',
      startDate: '2027-02-05',
      endDate: '2027-02-13',
      cutoffDate: '2027-02-03',
    },
    {
      id: 'fat',
      name: 'Final Assessment Test (Term End)',
      shortName: 'FAT',
      startDate: '2027-03-11',
      endDate: '2027-03-31',
      cutoffDate: '2027-03-09',
    },
  ],
};

export const DEFAULT_SETTINGS: AppSettings = {
  attendanceStartDate: '2026-11-19',
  defaultThreshold: 75,
  subjectThresholds: {},
  darkMode: false,
};
