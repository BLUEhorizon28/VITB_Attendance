import { describe, expect, it } from 'vitest';
import {
  buildCumulativeTrend,
  buildHeatmapData,
  calculateClassesToRecover,
  calculateSafeSkips,
  computeExamProjections,
  computeSubjectStats,
  getDangerZoneSubjects,
  getDayInfo,
  recordKey,
} from './attendance';
import { DEFAULT_ACADEMIC_CALENDAR, DEFAULT_SETTINGS } from './schedule';
import type {
  AppSettings,
  AttendanceRecords,
  Subject,
  WeeklyTimetable,
} from '../types/attendance';

const TEST_SUBJECTS: Subject[] = [
  { code: 'CS101', name: 'CS101', type: 'LTP', room: 'R101', color: '#3b82f6' },
  { code: 'CS102', name: 'CS102', type: 'LTP', room: 'R102', color: '#8b5cf6' },
  { code: 'CS103', name: 'CS103', type: 'LTP', room: 'R103', color: '#ec4899' },
  { code: 'MA101', name: 'MA101', type: 'LT', room: 'R104', color: '#f59e0b' },
];

const TEST_TIMETABLE: WeeklyTimetable = {
  SUN: [],
  MON: [
    { id: 'MON-A11-CS101', slotCode: 'A11', subjectCode: 'CS101', type: 'LTP', start: '08:30', end: '10:00', room: 'R101' },
    { id: 'MON-A14-CS103', slotCode: 'A14', subjectCode: 'CS103', type: 'LTP', start: '14:50', end: '16:20', room: 'R103' },
  ],
  TUE: [
    { id: 'TUE-D11-CS103', slotCode: 'D11', subjectCode: 'CS103', type: 'LTP', start: '08:30', end: '10:00', room: 'R103' },
    { id: 'TUE-E11-MA101', slotCode: 'E11', subjectCode: 'MA101', type: 'LT', start: '10:05', end: '11:35', room: 'R104' },
    { id: 'TUE-E21-CS102', slotCode: 'E21', subjectCode: 'CS102', type: 'LTP', start: '16:25', end: '17:55', room: 'R102' },
  ],
  WED: [
    { id: 'WED-A12-CS101', slotCode: 'A12', subjectCode: 'CS101', type: 'LTP', start: '08:30', end: '10:00', room: 'R101' },
    { id: 'WED-A22-CS102', slotCode: 'A22', subjectCode: 'CS102', type: 'LTP', start: '13:15', end: '14:45', room: 'R102' },
  ],
  THU: [
    { id: 'THU-D12-CS103', slotCode: 'D12', subjectCode: 'CS103', type: 'LTP', start: '08:30', end: '10:00', room: 'R103' },
  ],
  FRI: [
    { id: 'FRI-A13-CS101', slotCode: 'A13', subjectCode: 'CS101', type: 'LTP', start: '08:30', end: '10:00', room: 'R101' },
    { id: 'FRI-A23-CS102', slotCode: 'A23', subjectCode: 'CS102', type: 'LTP', start: '13:15', end: '14:45', room: 'R102' },
    { id: 'FRI-B23-CS103', slotCode: 'B23', subjectCode: 'CS103', type: 'LTP', start: '16:25', end: '17:55', room: 'R103' },
    { id: 'FRI-B24-MA101', slotCode: 'B24', subjectCode: 'MA101', type: 'LT', start: '18:00', end: '19:30', room: 'R104' },
  ],
  SAT: [],
};

describe('attendance core formulas', () => {
  it('calculates safe skips accurately at exact boundaries', () => {
    expect(calculateSafeSkips(0, 0, 75)).toBe(0);
    expect(calculateSafeSkips(3, 4, 75)).toBe(0); // 75% exact -> cannot skip
    expect(calculateSafeSkips(4, 4, 75)).toBe(1); // 4/5 = 80% >= 75%, 4/6 = 66.7%
    expect(calculateSafeSkips(9, 10, 75)).toBe(2); // 9/12 = 75%
    expect(calculateSafeSkips(2, 4, 75)).toBe(0); // below 75%
  });

  it('calculates classes needed to recover accurately', () => {
    expect(calculateClassesToRecover(0, 0, 75)).toBe(0);
    expect(calculateClassesToRecover(3, 4, 75)).toBe(0); // already at 75%
    expect(calculateClassesToRecover(2, 4, 75)).toBe(4); // (2+4)/(4+4) = 6/8 = 75%
    expect(calculateClassesToRecover(1, 4, 75)).toBe(8); // (1+8)/(4+8) = 9/12 = 75%
    expect(calculateClassesToRecover(1, 2, 80)).toBe(3); // (1+3)/(2+3) = 4/5 = 80%
    expect(calculateClassesToRecover(1, 2, 100)).toBe(Infinity);
  });
});

describe('schedule & calendar resolution', () => {
  it('resolves Saturday 2026-11-21 and 2026-12-12 using Friday day-order override', () => {
    for (const satDate of ['2026-11-21', '2026-12-12']) {
      const info = getDayInfo(satDate, DEFAULT_ACADEMIC_CALENDAR, TEST_TIMETABLE);
      expect(info.category).toBe('instructional');
      expect(info.effectiveWeekday).toBe('FRI');
      expect(info.slots.map((s) => s.subjectCode)).toEqual([
        'CS101',
        'CS102',
        'CS103',
        'MA101',
      ]);
    }
  });

  it('returns no classes on holidays and non-instructional days', () => {
    const christmas = getDayInfo('2026-12-25', DEFAULT_ACADEMIC_CALENDAR, TEST_TIMETABLE);
    expect(christmas.category).toBe('holiday');
    expect(christmas.slots).toHaveLength(0);

    const fest = getDayInfo('2027-02-19', DEFAULT_ACADEMIC_CALENDAR, TEST_TIMETABLE);
    expect(fest.category).toBe('non-instructional');
    expect(fest.slots).toHaveLength(0);
  });
});

describe('computeSubjectStats edge cases', () => {
  it('handles zero conducted classes gracefully', () => {
    const { subjects, overall } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      {},
      DEFAULT_SETTINGS
    );

    expect(overall.conducted).toBe(0);
    expect(overall.percentage).toBeNull();
    expect(overall.safeSkips).toBe(0);
    expect(overall.classesToRecover).toBe(0);
    for (const s of subjects) {
      expect(s.percentage).toBeNull();
      expect(s.conducted).toBe(0);
    }
  });

  it('excludes cancelled and holiday-marked classes from conducted count', () => {
    // 2026-12-01 is Tuesday: CS103, MA101, CS102
    const records: AttendanceRecords = {
      [recordKey('2026-12-01', 'TUE-D11-CS103')]: 'present',
      [recordKey('2026-12-01', 'TUE-E11-MA101')]: 'cancelled',
      [recordKey('2026-12-01', 'TUE-E21-CS102')]: 'absent',
    };

    const { subjects, overall } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS
    );

    expect(overall.attended).toBe(1);
    expect(overall.absent).toBe(1);
    expect(overall.cancelled).toBe(1);
    expect(overall.conducted).toBe(2);
    expect(overall.percentage).toBe(50);

    const ma = subjects.find((s) => s.subjectCode === 'MA101')!;
    expect(ma.conducted).toBe(0);
    expect(ma.cancelled).toBe(1);
    expect(ma.percentage).toBeNull();
  });

  it('ignores classes before attendanceStartDate', () => {
    const records: AttendanceRecords = {
      // Dec 1 (Tue) - should be ignored if start date is Dec 7
      [recordKey('2026-12-01', 'TUE-D11-CS103')]: 'absent',
      // Dec 7 (Mon) - should be counted
      [recordKey('2026-12-07', 'MON-A11-CS101')]: 'present',
    };

    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      attendanceStartDate: '2026-12-07',
    };

    const { overall } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      settings
    );

    expect(overall.attended).toBe(1);
    expect(overall.absent).toBe(0);
    expect(overall.conducted).toBe(1);
    expect(overall.percentage).toBe(100);
  });

  it('ignores records placed on calendar holidays even if present in records map', () => {
    // 2026-12-25 is Friday (Christmas holiday)
    const records: AttendanceRecords = {
      [recordKey('2026-12-25', 'FRI-A13-CS101')]: 'absent',
    };

    const { overall } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS
    );

    expect(overall.conducted).toBe(0);
    expect(overall.absent).toBe(0);
  });

  it('supports per-subject threshold overrides', () => {
    const records: AttendanceRecords = {
      [recordKey('2026-12-01', 'TUE-D11-CS103')]: 'present',
      [recordKey('2026-12-03', 'THU-D12-CS103')]: 'present',
      [recordKey('2026-12-07', 'MON-A14-CS103')]: 'present',
      [recordKey('2026-12-08', 'TUE-D11-CS103')]: 'absent', // 3/4 = 75%
    };

    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      defaultThreshold: 75,
      subjectThresholds: { CS103: 85 },
    };

    const { subjects } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      settings
    );

    const cs103 = subjects.find((s) => s.subjectCode === 'CS103')!;
    expect(cs103.percentage).toBe(75);
    expect(cs103.threshold).toBe(85);
    expect(cs103.classesToRecover).toBe(3); // (3+3)/(4+3) = 6/7 = 85.7% >= 85%
  });
});

describe('exam projections, danger zone, heatmap & trend', () => {
  it('flags mathematically impossible exam eligibility as Ineligible', () => {
    // Mark all classes from Dec 1 to Dec 11 as absent; only Dec 12 (Friday order, 4 classes) remains before CAT-I
    const records: AttendanceRecords = {};
    const dates = [
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11',
    ];
    for (const d of dates) {
      const info = getDayInfo(d, DEFAULT_ACADEMIC_CALENDAR, TEST_TIMETABLE);
      for (const slot of info.slots) {
        records[recordKey(d, slot.id)] = 'absent';
      }
    }

    const projections = computeExamProjections(
      DEFAULT_ACADEMIC_CALENDAR.exams,
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS,
      '2026-12-12'
    );

    const cat1 = projections.find((p) => p.exam.id === 'cat-1')!;
    expect(cat1.status).toBe('Ineligible');
    expect(cat1.possible).toBe(false);
    expect(cat1.remainingScheduled).toBe(4);
    expect(cat1.minToAttend).toBeGreaterThan(4);
  });

  it('sorts danger zone subjects by urgency', () => {
    const records: AttendanceRecords = {
      // CS101: 1/2 = 50% (most urgent, -25% from 75)
      [recordKey('2026-12-02', 'WED-A12-CS101')]: 'present',
      [recordKey('2026-12-04', 'FRI-A13-CS101')]: 'absent',
      // CS103: 3/4 = 75% (at boundary, 0% from 75)
      [recordKey('2026-12-01', 'TUE-D11-CS103')]: 'present',
      [recordKey('2026-12-03', 'THU-D12-CS103')]: 'present',
      [recordKey('2026-12-07', 'MON-A14-CS103')]: 'present',
      [recordKey('2026-12-08', 'TUE-D11-CS103')]: 'absent',
      // MA101: 1/1 = 100% (safe, not in danger zone)
      [recordKey('2026-12-01', 'TUE-E11-MA101')]: 'present',
    };

    const { subjects } = computeSubjectStats(
      TEST_SUBJECTS,
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS
    );

    const danger = getDangerZoneSubjects(subjects);
    expect(danger.map((d) => d.subjectCode)).toEqual(['CS101', 'CS103']);
  });

  it('builds heatmap levels and cumulative trend points', () => {
    const records: AttendanceRecords = {
      // Dec 1: 1 present, 1 absent -> partial (50%)
      [recordKey('2026-12-01', 'TUE-D11-CS103')]: 'present',
      [recordKey('2026-12-01', 'TUE-E11-MA101')]: 'absent',
      // Dec 2: 2 present -> all present (cum 3/4 = 75%)
      [recordKey('2026-12-02', 'WED-A12-CS101')]: 'present',
      [recordKey('2026-12-02', 'WED-A22-CS102')]: 'present',
    };

    const heatmap = buildHeatmapData(
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS
    );
    const dec1 = heatmap.find((h) => h.date === '2026-12-01')!;
    const dec2 = heatmap.find((h) => h.date === '2026-12-02')!;
    const dec25 = heatmap.find((h) => h.date === '2026-12-25')!;

    expect(dec1.level).toBe('partial');
    expect(dec2.level).toBe('present');
    expect(dec25.level).toBe('holiday');

    const trend = buildCumulativeTrend(
      TEST_TIMETABLE,
      DEFAULT_ACADEMIC_CALENDAR,
      records,
      DEFAULT_SETTINGS
    );
    expect(trend).toEqual([
      { date: '2026-12-01', percentage: 50, attended: 1, conducted: 2 },
      { date: '2026-12-02', percentage: 75, attended: 3, conducted: 4 },
    ]);
  });
});
