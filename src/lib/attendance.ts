import type {
  AcademicCalendar,
  AppSettings,
  AttendanceRecords,
  AttendanceStatus,
  ClassSlot,
  DayCategory,
  Exam,
  ExamProjection,
  HeatmapDay,
  HeatmapLevel,
  Subject,
  SubjectStats,
  TrendPoint,
  Weekday,
  WeeklyTimetable,
} from '../types/attendance';

const WEEKDAYS: Weekday[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function recordKey(date: string, slotId: string): string {
  return `${date}__${slotId}`;
}

export function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekday(dateStr: string): Weekday {
  return WEEKDAYS[parseUtcDate(dateStr).getUTCDay()];
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  if (startDate > endDate) return [];
  const result: string[] = [];
  const cur = parseUtcDate(startDate);
  const end = parseUtcDate(endDate);
  while (cur.getTime() <= end.getTime()) {
    result.push(formatUtcDate(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return result;
}

export function daysBetween(fromDate: string, toDate: string): number {
  const msPerDay = 86_400_000;
  return Math.round(
    (parseUtcDate(toDate).getTime() - parseUtcDate(fromDate).getTime()) / msPerDay
  );
}

export interface ResolvedDay {
  date: string;
  weekday: Weekday;
  effectiveWeekday: Weekday;
  category: DayCategory;
  label: string;
  slots: ClassSlot[];
}

export function getDayInfo(
  date: string,
  calendar: AcademicCalendar,
  timetable: WeeklyTimetable
): ResolvedDay {
  const weekday = getWeekday(date);
  const override = calendar.overrides[date];

  let category: DayCategory;
  let label: string;
  let effectiveWeekday: Weekday = weekday;

  if (override) {
    category = override.category;
    label = override.label;
    if (override.dayOrder) {
      effectiveWeekday = override.dayOrder;
    }
  } else if (date < calendar.semesterStart || date > calendar.semesterEnd) {
    category = 'non-instructional';
    label = 'Outside Semester';
  } else if (weekday === 'SUN' || weekday === 'SAT') {
    category = 'non-instructional';
    label = 'Weekend';
  } else if (date > calendar.lastInstructionalDay) {
    category = 'non-instructional';
    label = 'Post-Instructional';
  } else {
    category = 'instructional';
    label = 'Instructional Day';
  }

  const slots = category === 'instructional' ? timetable[effectiveWeekday] ?? [] : [];

  return {
    date,
    weekday,
    effectiveWeekday,
    category,
    label,
    slots,
  };
}

/**
 * Number of additional classes a student can skip while keeping
 * attended / (conducted + x) >= threshold / 100.
 */
export function calculateSafeSkips(
  attended: number,
  conducted: number,
  threshold: number
): number {
  if (conducted <= 0) return 0;
  if (threshold <= 0) return Infinity;
  if (attended * 100 < threshold * conducted) return 0;
  return Math.floor((attended * 100 - threshold * conducted) / threshold);
}

/**
 * Consecutive classes a student must attend to reach threshold%:
 * (attended + y) / (conducted + y) >= threshold / 100.
 */
export function calculateClassesToRecover(
  attended: number,
  conducted: number,
  threshold: number
): number {
  if (conducted <= 0) return 0;
  if (attended * 100 >= threshold * conducted) return 0;
  if (threshold >= 100) return Infinity;
  return Math.ceil((threshold * conducted - 100 * attended) / (100 - threshold));
}

export function getEffectiveStartDate(
  calendar: AcademicCalendar,
  settings: AppSettings
): string {
  return settings.attendanceStartDate > calendar.semesterStart
    ? settings.attendanceStartDate
    : calendar.semesterStart;
}

export function getSubjectThreshold(
  subjectCode: string,
  settings: AppSettings
): number {
  return settings.subjectThresholds[subjectCode] ?? settings.defaultThreshold;
}

export interface OverallStats {
  attended: number;
  absent: number;
  cancelled: number;
  holiday: number;
  conducted: number;
  percentage: number | null;
  threshold: number;
  safeSkips: number;
  classesToRecover: number;
}

export function computeSubjectStats(
  subjects: Subject[],
  timetable: WeeklyTimetable,
  calendar: AcademicCalendar,
  records: AttendanceRecords,
  settings: AppSettings,
  upToDate?: string
): { subjects: SubjectStats[]; overall: OverallStats } {
  const startDate = getEffectiveStartDate(calendar, settings);
  const endDate = upToDate
    ? upToDate < calendar.lastInstructionalDay
      ? upToDate
      : calendar.lastInstructionalDay
    : calendar.lastInstructionalDay;

  const counts = new Map<
    string,
    { attended: number; absent: number; cancelled: number; holiday: number }
  >();
  for (const s of subjects) {
    counts.set(s.code, { attended: 0, absent: 0, cancelled: 0, holiday: 0 });
  }

  for (const date of enumerateDates(startDate, endDate)) {
    const day = getDayInfo(date, calendar, timetable);
    if (day.slots.length === 0) continue;

    for (const slot of day.slots) {
      const status = records[recordKey(date, slot.id)];
      if (!status) continue;
      let bucket = counts.get(slot.subjectCode);
      if (!bucket) {
        bucket = { attended: 0, absent: 0, cancelled: 0, holiday: 0 };
        counts.set(slot.subjectCode, bucket);
      }
      if (status === 'present') bucket.attended += 1;
      else if (status === 'absent') bucket.absent += 1;
      else if (status === 'cancelled') bucket.cancelled += 1;
      else if (status === 'holiday') bucket.holiday += 1;
    }
  }

  let totalAttended = 0;
  let totalAbsent = 0;
  let totalCancelled = 0;
  let totalHoliday = 0;

  const subjectStats: SubjectStats[] = subjects.map((sub) => {
    const c = counts.get(sub.code) ?? {
      attended: 0,
      absent: 0,
      cancelled: 0,
      holiday: 0,
    };
    const conducted = c.attended + c.absent;
    const threshold = getSubjectThreshold(sub.code, settings);
    const percentage = conducted > 0 ? (c.attended / conducted) * 100 : null;

    totalAttended += c.attended;
    totalAbsent += c.absent;
    totalCancelled += c.cancelled;
    totalHoliday += c.holiday;

    return {
      subjectCode: sub.code,
      subjectName: sub.name,
      threshold,
      attended: c.attended,
      absent: c.absent,
      cancelled: c.cancelled,
      holiday: c.holiday,
      conducted,
      percentage,
      safeSkips: calculateSafeSkips(c.attended, conducted, threshold),
      classesToRecover: calculateClassesToRecover(c.attended, conducted, threshold),
    };
  });

  const totalConducted = totalAttended + totalAbsent;
  const overallPercentage =
    totalConducted > 0 ? (totalAttended / totalConducted) * 100 : null;

  return {
    subjects: subjectStats,
    overall: {
      attended: totalAttended,
      absent: totalAbsent,
      cancelled: totalCancelled,
      holiday: totalHoliday,
      conducted: totalConducted,
      percentage: overallPercentage,
      threshold: settings.defaultThreshold,
      safeSkips: calculateSafeSkips(
        totalAttended,
        totalConducted,
        settings.defaultThreshold
      ),
      classesToRecover: calculateClassesToRecover(
        totalAttended,
        totalConducted,
        settings.defaultThreshold
      ),
    },
  };
}

function countRemainingScheduled(
  subjects: Subject[],
  timetable: WeeklyTimetable,
  calendar: AcademicCalendar,
  records: AttendanceRecords,
  fromDate: string,
  cutoffDate: string
): { total: number; bySubject: Map<string, number> } {
  const bySubject = new Map<string, number>();
  for (const s of subjects) bySubject.set(s.code, 0);

  let total = 0;
  for (const date of enumerateDates(fromDate, cutoffDate)) {
    const day = getDayInfo(date, calendar, timetable);
    for (const slot of day.slots) {
      const status = records[recordKey(date, slot.id)];
      // Only unmarked classes count as remaining scheduled classes
      if (!status) {
        total += 1;
        bySubject.set(slot.subjectCode, (bySubject.get(slot.subjectCode) ?? 0) + 1);
      }
    }
  }
  return { total, bySubject };
}

function deriveEligibilityStatus(
  attended: number,
  conducted: number,
  remainingScheduled: number,
  threshold: number
): {
  minToAttend: number;
  possible: boolean;
  maxPossiblePercentage: number | null;
  status: 'Safe' | 'At risk' | 'Ineligible';
} {
  const finalConducted = conducted + remainingScheduled;
  const minToAttend =
    finalConducted > 0
      ? Math.max(0, Math.ceil((threshold * finalConducted - 100 * attended) / 100))
      : 0;
  const possible = minToAttend <= remainingScheduled;
  const maxPossiblePercentage =
    finalConducted > 0 ? ((attended + remainingScheduled) / finalConducted) * 100 : null;

  let status: 'Safe' | 'At risk' | 'Ineligible';
  if (!possible) {
    status = 'Ineligible';
  } else if (conducted > 0 && attended * 100 < threshold * conducted) {
    status = 'At risk';
  } else {
    const skips = calculateSafeSkips(attended, conducted, threshold);
    const pct = conducted > 0 ? (attended / conducted) * 100 : 100;
    if (conducted > 0 && (skips <= 2 || pct - threshold < 3)) {
      status = 'At risk';
    } else {
      status = 'Safe';
    }
  }

  return { minToAttend, possible, maxPossiblePercentage, status };
}

export function computeExamProjections(
  exams: Exam[],
  subjects: Subject[],
  timetable: WeeklyTimetable,
  calendar: AcademicCalendar,
  records: AttendanceRecords,
  settings: AppSettings,
  today: string
): ExamProjection[] {
  const effectiveStart = getEffectiveStartDate(calendar, settings);

  return exams.map((exam) => {
    const { subjects: subStats, overall } = computeSubjectStats(
      subjects,
      timetable,
      calendar,
      records,
      settings,
      exam.cutoffDate
    );

    const remainingFrom = today > effectiveStart ? today : effectiveStart;
    const remaining = countRemainingScheduled(
      subjects,
      timetable,
      calendar,
      records,
      remainingFrom,
      exam.cutoffDate
    );

    const overallProj = deriveEligibilityStatus(
      overall.attended,
      overall.conducted,
      remaining.total,
      settings.defaultThreshold
    );

    const subjectBreakdown = subStats.map((s) => {
      const rem = remaining.bySubject.get(s.subjectCode) ?? 0;
      const proj = deriveEligibilityStatus(s.attended, s.conducted, rem, s.threshold);
      return {
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        threshold: s.threshold,
        currentPercentage: s.percentage,
        remainingScheduled: rem,
        minToAttend: proj.minToAttend,
        possible: proj.possible,
        status: proj.status,
      };
    });

    // If any subject is Ineligible, overall exam status should reflect At risk / Ineligible
    let combinedStatus = overallProj.status;
    if (subjectBreakdown.some((b) => b.status === 'Ineligible')) {
      combinedStatus = 'Ineligible';
    } else if (
      combinedStatus === 'Safe' &&
      subjectBreakdown.some((b) => b.status === 'At risk')
    ) {
      combinedStatus = 'At risk';
    }

    return {
      exam,
      daysLeft: daysBetween(today, exam.startDate),
      currentPercentage: overall.percentage,
      threshold: settings.defaultThreshold,
      conducted: overall.conducted,
      attended: overall.attended,
      remainingScheduled: remaining.total,
      minToAttend: overallProj.minToAttend,
      possible: overallProj.possible,
      maxPossiblePercentage: overallProj.maxPossiblePercentage,
      status: combinedStatus,
      subjectBreakdown,
    };
  });
}

export function buildHeatmapData(
  timetable: WeeklyTimetable,
  calendar: AcademicCalendar,
  records: AttendanceRecords,
  settings: AppSettings
): HeatmapDay[] {
  const effectiveStart = getEffectiveStartDate(calendar, settings);
  const dates = enumerateDates(calendar.semesterStart, calendar.lastInstructionalDay);

  return dates.map((date) => {
    const day = getDayInfo(date, calendar, timetable);
    if (date < effectiveStart) {
      return {
        date,
        level: 'none',
        presentCount: 0,
        absentCount: 0,
        cancelledCount: 0,
        scheduledCount: 0,
        label: 'Before attendance start',
      };
    }
    if (day.category === 'holiday' || day.category === 'non-instructional' || day.slots.length === 0) {
      return {
        date,
        level: 'holiday',
        presentCount: 0,
        absentCount: 0,
        cancelledCount: 0,
        scheduledCount: 0,
        label: day.label,
      };
    }

    let presentCount = 0;
    let absentCount = 0;
    let cancelledCount = 0;
    let holidayCount = 0;

    for (const slot of day.slots) {
      const st = records[recordKey(date, slot.id)];
      if (st === 'present') presentCount += 1;
      else if (st === 'absent') absentCount += 1;
      else if (st === 'cancelled') cancelledCount += 1;
      else if (st === 'holiday') holidayCount += 1;
    }

    const conducted = presentCount + absentCount;
    let level: HeatmapLevel = 'none';
    if (conducted === 0) {
      level = holidayCount > 0 || cancelledCount === day.slots.length ? 'holiday' : 'none';
    } else if (absentCount === 0) {
      level = 'present';
    } else if (presentCount === 0) {
      level = 'absent';
    } else {
      level = 'partial';
    }

    return {
      date,
      level,
      presentCount,
      absentCount,
      cancelledCount,
      scheduledCount: day.slots.length,
      label: day.label,
    };
  });
}

export function buildCumulativeTrend(
  timetable: WeeklyTimetable,
  calendar: AcademicCalendar,
  records: AttendanceRecords,
  settings: AppSettings
): TrendPoint[] {
  const effectiveStart = getEffectiveStartDate(calendar, settings);
  const dates = enumerateDates(effectiveStart, calendar.lastInstructionalDay);

  let cumAttended = 0;
  let cumConducted = 0;
  const points: TrendPoint[] = [];

  for (const date of dates) {
    const day = getDayInfo(date, calendar, timetable);
    if (day.slots.length === 0) continue;

    let dayChanged = false;
    for (const slot of day.slots) {
      const st = records[recordKey(date, slot.id)];
      if (st === 'present') {
        cumAttended += 1;
        cumConducted += 1;
        dayChanged = true;
      } else if (st === 'absent') {
        cumConducted += 1;
        dayChanged = true;
      }
    }

    if (dayChanged && cumConducted > 0) {
      points.push({
        date,
        percentage: Number(((cumAttended / cumConducted) * 100).toFixed(1)),
        attended: cumAttended,
        conducted: cumConducted,
      });
    }
  }

  return points;
}

export function getDangerZoneSubjects(
  subjectStats: SubjectStats[],
  warningMargin = 5
): SubjectStats[] {
  return subjectStats
    .filter((s) => s.conducted > 0 && s.percentage !== null && s.percentage < s.threshold + warningMargin)
    .sort((a, b) => {
      const aDiff = (a.percentage ?? 100) - a.threshold;
      const bDiff = (b.percentage ?? 100) - b.threshold;
      return aDiff - bDiff;
    });
}

export function cycleStatus(current?: AttendanceStatus): AttendanceStatus | undefined {
  if (!current) return 'present';
  if (current === 'present') return 'absent';
  if (current === 'absent') return 'cancelled';
  if (current === 'cancelled') return 'holiday';
  return undefined;
}
