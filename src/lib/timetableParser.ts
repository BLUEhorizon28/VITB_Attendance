import type {
  ClassSlot,
  ClassType,
  Subject,
  Weekday,
  WeeklyTimetable,
} from '../types/attendance';

export interface OcrBBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  text: string;
  bbox: OcrBBox;
}

export interface ParsedTimetableResult {
  subjects: Subject[];
  timetable: WeeklyTimetable;
  warnings: string[];
  matchedSlotsCount: number;
}

const SUBJECT_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#f43f5e',
  '#6366f1',
  '#84cc16',
  '#14b8a6',
];

const WEEKDAY_ORDER: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const DAY_ALIASES: Record<string, Weekday> = {
  MON: 'MON',
  MONDAY: 'MON',
  TUE: 'TUE',
  TUES: 'TUE',
  TUESDAY: 'TUE',
  WED: 'WED',
  WEDNESDAY: 'WED',
  THU: 'THU',
  THUR: 'THU',
  THURS: 'THU',
  THURSDAY: 'THU',
  FRI: 'FRI',
  FRIDAY: 'FRI',
  SAT: 'SAT',
  SATURDAY: 'SAT',
  SUN: 'SUN',
  SUNDAY: 'SUN',
};

/** Default VIT Bhopal VTOP theory slot timings as fallback when header times are not detected */
const VTOP_SLOT_TIMES: Record<string, { day?: Weekday; start: string; end: string }> = {
  A11: { day: 'MON', start: '08:30', end: '10:00' },
  B11: { day: 'MON', start: '10:05', end: '11:35' },
  C11: { day: 'MON', start: '11:40', end: '13:10' },
  A21: { day: 'MON', start: '13:15', end: '14:45' },
  A14: { day: 'MON', start: '14:50', end: '16:20' },
  B21: { day: 'MON', start: '16:25', end: '17:55' },
  C21: { day: 'MON', start: '18:00', end: '19:30' },

  D11: { day: 'TUE', start: '08:30', end: '10:00' },
  E11: { day: 'TUE', start: '10:05', end: '11:35' },
  F11: { day: 'TUE', start: '11:40', end: '13:10' },
  D21: { day: 'TUE', start: '13:15', end: '14:45' },
  E14: { day: 'TUE', start: '14:50', end: '16:20' },
  E21: { day: 'TUE', start: '16:25', end: '17:55' },
  F21: { day: 'TUE', start: '18:00', end: '19:30' },

  A12: { day: 'WED', start: '08:30', end: '10:00' },
  B12: { day: 'WED', start: '10:05', end: '11:35' },
  C12: { day: 'WED', start: '11:40', end: '13:10' },
  A22: { day: 'WED', start: '13:15', end: '14:45' },
  B14: { day: 'WED', start: '14:50', end: '16:20' },
  B22: { day: 'WED', start: '16:25', end: '17:55' },
  A24: { day: 'WED', start: '18:00', end: '19:30' },

  D12: { day: 'THU', start: '08:30', end: '10:00' },
  E12: { day: 'THU', start: '10:05', end: '11:35' },
  F12: { day: 'THU', start: '11:40', end: '13:10' },
  D22: { day: 'THU', start: '13:15', end: '14:45' },
  F14: { day: 'THU', start: '14:50', end: '16:20' },
  E22: { day: 'THU', start: '16:25', end: '17:55' },
  F22: { day: 'THU', start: '18:00', end: '19:30' },

  A13: { day: 'FRI', start: '08:30', end: '10:00' },
  B13: { day: 'FRI', start: '10:05', end: '11:35' },
  C13: { day: 'FRI', start: '11:40', end: '13:10' },
  A23: { day: 'FRI', start: '13:15', end: '14:45' },
  C14: { day: 'FRI', start: '14:50', end: '16:20' },
  B23: { day: 'FRI', start: '16:25', end: '17:55' },
  B24: { day: 'FRI', start: '18:00', end: '19:30' },

  D13: { day: 'SAT', start: '08:30', end: '10:00' },
  E13: { day: 'SAT', start: '10:05', end: '11:35' },
  F13: { day: 'SAT', start: '11:40', end: '13:10' },
  D23: { day: 'SAT', start: '13:15', end: '14:45' },
  D14: { day: 'SAT', start: '14:50', end: '16:20' },
  D24: { day: 'SAT', start: '16:25', end: '17:55' },
  E23: { day: 'SAT', start: '18:00', end: '19:30' },
};

export function createEmptyTimetable(): WeeklyTimetable {
  return {
    SUN: [],
    MON: [],
    TUE: [],
    WED: [],
    THU: [],
    FRI: [],
    SAT: [],
  };
}

function normalizeTimeToken(raw: string): string | null {
  const cleaned = raw.trim().replace(/[.;]/g, ':');
  const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function addMinutes(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + mins;
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function normalizeClassType(raw?: string): ClassType {
  const up = (raw ?? '').toUpperCase();
  if (up === 'LT') return 'LT';
  if (up === 'LAB' || up === 'LO' || up === 'ELA') return 'LAB';
  if (up === 'TUTORIAL') return 'TUTORIAL';
  if (up === 'THEORY' || up === 'ETH') return 'THEORY';
  return 'LTP';
}

interface ParsedCellToken {
  slotCode: string;
  subjectCode: string;
  type: ClassType;
  room: string;
}

/**
 * Parses a VTOP cell string like "A11-CSA3006-LTP-AB02-019-ALL"
 * or OCR-split variants like "A11-CSA3006-LTP AB02-019-ALL".
 */
function parseVtopCell(text: string): ParsedCellToken | null {
  const normalized = text
    .replace(/\s+/g, '-')
    .replace(/[–—_]+/g, '-')
    .replace(/-+/g, '-')
    .toUpperCase();

  // Match: SLOT - COURSE_CODE - TYPE? - ROOM...
  const vtopMatch = normalized.match(
    /([A-G][12][1-4])-([A-Z]{2,5}\d{3,4}[A-Z]?)(?:-(LTP|LT|LAB|THEORY|TUTORIAL|LO|PJ|ETH|ELA))?(?:-([A-Z0-9-]+))?/
  );
  if (!vtopMatch) return null;

  const slotCode = vtopMatch[1];
  const subjectCode = vtopMatch[2];
  const type = normalizeClassType(vtopMatch[3]);
  let room = (vtopMatch[4] ?? '').replace(/-ALL$/i, '').replace(/^-|-$/g, '');
  if (room === 'ALL') room = '';

  return { slotCode, subjectCode, type, room };
}

/**
 * Fallback parser for non-VTOP timetable cells containing a course code like "CS101" or "CSE 2004".
 */
function parseGenericCourseCell(text: string): ParsedCellToken | null {
  const up = text.toUpperCase().trim();
  if (!up || up === 'LUNCH' || DAY_ALIASES[up]) return null;
  // Avoid matching standalone room codes like AB02-019
  const match = up.match(/\b([A-Z]{2,5})\s*-?\s*(\d{3,4}[A-Z]?)\b/);
  if (!match) return null;
  const prefix = match[1];
  if (prefix === 'AB' || prefix === 'ROOM' || prefix === 'RM') return null;

  const subjectCode = `${prefix}${match[2]}`;
  return {
    slotCode: subjectCode,
    subjectCode,
    type: up.includes('LAB') ? 'LAB' : 'THEORY',
    room: '',
  };
}

interface DayRow {
  day: Weekday;
  yCenter: number;
  yMin: number;
  yMax: number;
}

interface TimeColumn {
  start: string;
  end: string;
  xCenter: number;
  xMin: number;
  xMax: number;
}

function detectDayRows(words: OcrWord[]): DayRow[] {
  const found: Array<{ day: Weekday; yCenter: number; height: number }> = [];
  const seenDays = new Set<Weekday>();

  for (const w of words) {
    const clean = w.text.replace(/[^a-zA-Z]/g, '').toUpperCase();
    const day = DAY_ALIASES[clean];
    if (!day) continue;
    const xCenter = (w.bbox.x0 + w.bbox.x1) / 2;
    const yCenter = (w.bbox.y0 + w.bbox.y1) / 2;
    const height = Math.max(12, w.bbox.y1 - w.bbox.y0);

    // Day labels are on the left side; avoid duplicate matches for same day
    if (!seenDays.has(day)) {
      seenDays.add(day);
      found.push({ day, yCenter, height, xCenter } as {
        day: Weekday;
        yCenter: number;
        height: number;
      });
    }
  }

  found.sort((a, b) => a.yCenter - b.yCenter);
  if (found.length === 0) return [];

  const avgGap =
    found.length > 1
      ? (found[found.length - 1].yCenter - found[0].yCenter) / (found.length - 1)
      : Math.max(found[0].height * 4, 60);

  return found.map((row, idx) => {
    const prevY = idx > 0 ? (found[idx - 1].yCenter + row.yCenter) / 2 : row.yCenter - avgGap * 0.55;
    const nextY =
      idx < found.length - 1
        ? (row.yCenter + found[idx + 1].yCenter) / 2
        : row.yCenter + avgGap * 0.55;
    return {
      day: row.day,
      yCenter: row.yCenter,
      yMin: prevY,
      yMax: nextY,
    };
  });
}

function detectTimeColumns(words: OcrWord[]): TimeColumn[] {
  const timeWords: Array<{ time: string; xCenter: number; yCenter: number }> = [];
  for (const w of words) {
    const t = normalizeTimeToken(w.text);
    if (!t) continue;
    timeWords.push({
      time: t,
      xCenter: (w.bbox.x0 + w.bbox.x1) / 2,
      yCenter: (w.bbox.y0 + w.bbox.y1) / 2,
    });
  }

  if (timeWords.length === 0) return [];

  // Cluster by yCenter to separate Start row and End row
  timeWords.sort((a, b) => a.yCenter - b.yCenter);
  const rows: Array<typeof timeWords> = [];
  for (const tw of timeWords) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(tw.yCenter - lastRow[0].yCenter) > 25) {
      rows.push([tw]);
    } else {
      lastRow.push(tw);
    }
  }

  const startRow = [...rows[0]].sort((a, b) => a.xCenter - b.xCenter);
  const endRow = rows.length > 1 ? [...rows[1]].sort((a, b) => a.xCenter - b.xCenter) : [];

  if (startRow.length === 0) return [];

  const avgGap =
    startRow.length > 1
      ? (startRow[startRow.length - 1].xCenter - startRow[0].xCenter) / (startRow.length - 1)
      : 120;

  return startRow.map((st, idx) => {
    const prevX = idx > 0 ? (startRow[idx - 1].xCenter + st.xCenter) / 2 : st.xCenter - avgGap * 0.55;
    const nextX =
      idx < startRow.length - 1
        ? (st.xCenter + startRow[idx + 1].xCenter) / 2
        : st.xCenter + avgGap * 0.55;

    // Find closest end time horizontally
    let bestEnd: string | null = null;
    let bestDist = Infinity;
    for (const et of endRow) {
      const dist = Math.abs(et.xCenter - st.xCenter);
      if (dist < avgGap * 0.45 && dist < bestDist) {
        bestDist = dist;
        bestEnd = et.time;
      }
    }

    return {
      start: st.time,
      end: bestEnd ?? addMinutes(st.time, 90),
      xCenter: st.xCenter,
      xMin: prevX,
      xMax: nextX,
    };
  });
}

function buildResult(
  slotsByDay: Record<Weekday, ClassSlot[]>,
  warnings: string[]
): ParsedTimetableResult {
  const timetable = createEmptyTimetable();
  const subjectMap = new Map<string, Subject>();
  let matchedSlotsCount = 0;

  for (const day of WEEKDAY_ORDER) {
    const seen = new Set<string>();
    const deduped: ClassSlot[] = [];
    for (const slot of slotsByDay[day]) {
      const dedupeKey = `${slot.subjectCode}__${slot.start}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      deduped.push(slot);
      matchedSlotsCount += 1;

      if (!subjectMap.has(slot.subjectCode)) {
        subjectMap.set(slot.subjectCode, {
          code: slot.subjectCode,
          name: slot.subjectCode,
          type: slot.type,
          room: slot.room,
          color: SUBJECT_COLORS[subjectMap.size % SUBJECT_COLORS.length],
        });
      }
    }
    timetable[day] = deduped.sort((a, b) => a.start.localeCompare(b.start));
  }

  return {
    subjects: Array.from(subjectMap.values()),
    timetable,
    warnings,
    matchedSlotsCount,
  };
}

/**
 * Parses timetable from plain text (line-by-line VTOP or day-prefixed lines).
 */
export function parseTimetableFromText(rawText: string): ParsedTimetableResult {
  const slotsByDay = createEmptyTimetable();
  const warnings: string[] = [];

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let currentDay: Weekday | null = null;

  for (const line of lines) {
    const firstWord = line.split(/[\s:|]+/)[0]?.replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (firstWord && DAY_ALIASES[firstWord]) {
      currentDay = DAY_ALIASES[firstWord];
    }

    // Find all VTOP tokens in this line
    const normalized = line
      .replace(/[–—_]+/g, '-')
      .toUpperCase();
    const regex =
      /([A-G][12][1-4])\s*-\s*([A-Z]{2,5}\d{3,4}[A-Z]?)(?:\s*-\s*(LTP|LT|LAB|THEORY|TUTORIAL|LO|PJ|ETH|ELA))?(?:\s*-\s*([A-Z0-9-]+))?/g;

    let m: RegExpExecArray | null;
    while ((m = regex.exec(normalized)) !== null) {
      const slotCode = m[1];
      const subjectCode = m[2];
      const type = normalizeClassType(m[3]);
      let room = (m[4] ?? '').replace(/-ALL$/i, '').replace(/^-|-$/g, '');
      if (room === 'ALL') room = '';

      const fallback = VTOP_SLOT_TIMES[slotCode];
      const day = currentDay ?? fallback?.day;
      if (!day) continue;

      const start = fallback?.start ?? '08:30';
      const end = fallback?.end ?? '10:00';

      slotsByDay[day].push({
        id: `${day}-${slotCode}-${subjectCode}`,
        slotCode,
        subjectCode,
        type,
        start,
        end,
        room,
      });
    }
  }

  const result = buildResult(slotsByDay, warnings);
  if (result.matchedSlotsCount === 0) {
    warnings.push('No recognizable class slots were found in the text.');
  }
  return result;
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\b(And|Of|In|For|To|With|The)\b/g, (w) => w.toLowerCase())
    .replace(/^[a-z]/, (ch) => ch.toUpperCase());
}

/**
 * Parses VTOP's upper "Course Registration" table where each row lists:
 * Course Code + Title, and Slot(s) like "A11+A12+A13" + Venue like "AB02-019".
 */
export function parseVtopRegistrationTable(
  words: OcrWord[]
): { result: ParsedTimetableResult; subjectNames: Map<string, string> } {
  const slotsByDay = createEmptyTimetable();
  const subjectNames = new Map<string, string>();

  // Find standalone course code anchors (not inside "A11-CSA3006-LTP" grid cells)
  const anchors: Array<{ code: string; x0: number; x1: number; yCenter: number }> = [];
  const seenCodes = new Set<string>();

  for (const w of words) {
    const up = w.text.toUpperCase().trim();
    if (/^[A-G][12][1-4]-/.test(up)) continue; // skip grid cell tokens
    const m = up.match(/^([A-Z]{2,5}\d{3,4}[A-Z]?)[-:]?$/);
    if (!m) continue;
    const code = m[1];
    if (code.startsWith('AB') || code.startsWith('CR') || code.startsWith('LH')) continue;
    if (seenCodes.has(code)) continue;
    seenCodes.add(code);
    anchors.push({
      code,
      x0: w.bbox.x0,
      x1: w.bbox.x1,
      yCenter: (w.bbox.y0 + w.bbox.y1) / 2,
    });
  }

  anchors.sort((a, b) => a.yCenter - b.yCenter);

  for (let i = 0; i < anchors.length; i++) {
    const anchor = anchors[i];
    const prevY = i > 0 ? (anchors[i - 1].yCenter + anchor.yCenter) / 2 : anchor.yCenter - 60;
    const nextY =
      i < anchors.length - 1
        ? (anchor.yCenter + anchors[i + 1].yCenter) / 2
        : anchor.yCenter + 160;
    const yMin = Math.max(prevY, anchor.yCenter - 55);
    const yMax = Math.min(nextY, anchor.yCenter + 180);

    const rowWords = words
      .filter((w) => {
        const cy = (w.bbox.y0 + w.bbox.y1) / 2;
        return cy >= yMin && cy <= yMax;
      })
      .sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);

    const rowText = rowWords.map((w) => w.text).join(' ').toUpperCase();

    // Extract slot codes like A11+A12+A13 or E11
    const slotMatches = new Set<string>();
    const tokens = rowText.split(/[\s+,/&]+/);
    for (const tok of tokens) {
      const cleanTok = tok.replace(/[^A-Z0-9]/g, '');
      if (VTOP_SLOT_TIMES[cleanTok]) {
        slotMatches.add(cleanTok);
      }
    }

    if (slotMatches.size === 0) continue;

    // Extract venue/room like AB02-019
    const roomMatch = rowText.match(/\b(AB\d{2}-\d{2,3}[A-Z]?|CR-\d{2,3}|LH-\d{2,3})\b/);
    const room = roomMatch ? roomMatch[1] : '';

    // Extract human-readable course name from words near the course code X column
    const nameWords: string[] = [];
    for (const w of rowWords) {
      if (w.bbox.x0 < anchor.x0 - 45 || w.bbox.x0 > anchor.x1 + 140) continue;
      const t = w.text.trim();
      const up = t.toUpperCase();
      if (up.startsWith(anchor.code) || up === '-') continue;
      if (
        up.startsWith('(LECTURE') ||
        up.startsWith('LECTURE') ||
        up === 'PROGRAMME' ||
        up === 'UNIVERSITY' ||
        up === 'REGULAR' ||
        /^\d+(\.\d+)?$/.test(up)
      ) {
        break;
      }
      if (/^[A-Za-z&/().,'-]+$/.test(t)) {
        nameWords.push(t);
      }
    }
    const rawName = nameWords.join(' ').replace(/[()]+$/g, '').trim();
    if (rawName.length >= 3) {
      subjectNames.set(anchor.code, toTitleCase(rawName));
    }

    for (const slotCode of slotMatches) {
      const timing = VTOP_SLOT_TIMES[slotCode];
      if (!timing?.day) continue;
      slotsByDay[timing.day].push({
        id: `${timing.day}-${slotCode}-${anchor.code}`,
        slotCode,
        subjectCode: anchor.code,
        type: 'LTP',
        start: timing.start,
        end: timing.end,
        room,
      });
    }
  }

  const result = buildResult(slotsByDay, []);
  for (const sub of result.subjects) {
    const niceName = subjectNames.get(sub.code);
    if (niceName) sub.name = niceName;
  }
  return { result, subjectNames };
}

export function mergeParsedResults(
  primary: ParsedTimetableResult,
  secondary: ParsedTimetableResult,
  subjectNames?: Map<string, string>
): ParsedTimetableResult {
  const slotsByDay = createEmptyTimetable();
  for (const day of WEEKDAY_ORDER) {
    slotsByDay[day].push(...primary.timetable[day], ...secondary.timetable[day]);
  }
  const merged = buildResult(slotsByDay, [
    ...primary.warnings,
    ...secondary.warnings,
  ]);
  const existingNames = new Map<string, string>();
  for (const s of [...primary.subjects, ...secondary.subjects]) {
    if (s.name && s.name !== s.code) existingNames.set(s.code, s.name);
  }
  if (subjectNames) {
    for (const [code, name] of subjectNames.entries()) {
      if (name && name !== code) existingNames.set(code, name);
    }
  }
  for (const sub of merged.subjects) {
    const niceName = existingNames.get(sub.code);
    if (niceName) sub.name = niceName;
  }
  return merged;
}

/**
 * Parses timetable using OCR word bounding boxes (spatial row/column grid)
 * with fallback to VTOP registration table, VTOP slot-code timing, and raw text.
 */
export function parseTimetableFromOcrWords(
  words: OcrWord[],
  rawText: string
): ParsedTimetableResult {
  const warnings: string[] = [];
  const dayRows = detectDayRows(words);
  const timeCols = detectTimeColumns(words);
  const slotsByDay = createEmptyTimetable();

  if (dayRows.length > 0 && timeCols.length > 0) {
    for (const row of dayRows) {
      for (const col of timeCols) {
        const cellWords = words
          .filter((w) => {
            const cx = (w.bbox.x0 + w.bbox.x1) / 2;
            const cy = (w.bbox.y0 + w.bbox.y1) / 2;
            return cx >= col.xMin && cx <= col.xMax && cy >= row.yMin && cy <= row.yMax;
          })
          .sort((a, b) => a.bbox.y0 - b.bbox.y0 || a.bbox.x0 - b.bbox.x0);

        if (cellWords.length === 0) continue;
        const cellText = cellWords.map((w) => w.text).join(' ');
        const parsed = parseVtopCell(cellText) ?? parseGenericCourseCell(cellText);
        if (!parsed) continue;

        slotsByDay[row.day].push({
          id: `${row.day}-${parsed.slotCode}-${parsed.subjectCode}`,
          slotCode: parsed.slotCode,
          subjectCode: parsed.subjectCode,
          type: parsed.type,
          start: col.start,
          end: col.end,
          room: parsed.room,
        });
      }
    }
  } else if (dayRows.length > 0) {
    // Day rows detected but header times missed: scan each day row and use VTOP_SLOT_TIMES
    for (const row of dayRows) {
      const rowWords = words
        .filter((w) => {
          const cy = (w.bbox.y0 + w.bbox.y1) / 2;
          return cy >= row.yMin && cy <= row.yMax;
        })
        .sort((a, b) => a.bbox.x0 - b.bbox.x0);

      const rowText = rowWords.map((w) => w.text).join(' ');
      const textParsed = parseTimetableFromText(`${row.day} ${rowText}`);
      slotsByDay[row.day].push(...textParsed.timetable[row.day]);
    }
    warnings.push('Time headers could not be read clearly; used default slot timings.');
  }

  const gridResult = buildResult(slotsByDay, warnings);
  const { result: tableResult, subjectNames } = parseVtopRegistrationTable(words);

  if (gridResult.matchedSlotsCount > 0 || tableResult.matchedSlotsCount > 0) {
    return mergeParsedResults(gridResult, tableResult, subjectNames);
  }

  // Fallback to raw text parsing
  const textResult = parseTimetableFromText(rawText);
  if (textResult.matchedSlotsCount > 0) {
    textResult.warnings.push('Used text-line fallback because grid headers were not detected.');
    return textResult;
  }

  return {
    subjects: [],
    timetable: createEmptyTimetable(),
    warnings: [
      'Could not automatically detect timetable slots from this screenshot. Try cropping closer to the timetable grid or paste the timetable text.',
    ],
    matchedSlotsCount: 0,
  };
}
