import { describe, expect, it } from 'vitest';
import {
  parseTimetableFromOcrWords,
  parseTimetableFromText,
  type OcrWord,
} from './timetableParser';

describe('timetableParser', () => {
  it('parses VTOP-style OCR word grid with start/end headers and day rows', () => {
    const words: OcrWord[] = [
      // Start time row (y ~ 20)
      { text: '08:30', bbox: { x0: 150, y0: 10, x1: 200, y1: 30 } },
      { text: '10:05', bbox: { x0: 300, y0: 10, x1: 350, y1: 30 } },
      { text: '13:15', bbox: { x0: 450, y0: 10, x1: 500, y1: 30 } },
      // End time row (y ~ 55)
      { text: '10:00', bbox: { x0: 150, y0: 45, x1: 200, y1: 65 } },
      { text: '11:35', bbox: { x0: 300, y0: 45, x1: 350, y1: 65 } },
      { text: '14:45', bbox: { x0: 450, y0: 45, x1: 500, y1: 65 } },
      // MON row (y ~ 110)
      { text: 'MON', bbox: { x0: 20, y0: 100, x1: 70, y1: 120 } },
      { text: 'A11-CSA3006-LTP-', bbox: { x0: 130, y0: 95, x1: 220, y1: 112 } },
      { text: 'AB02-019-ALL', bbox: { x0: 135, y0: 114, x1: 215, y1: 130 } },
      { text: 'B11', bbox: { x0: 310, y0: 100, x1: 340, y1: 120 } },
      { text: 'A21-CSA3007-LTP-AB02-019-ALL', bbox: { x0: 430, y0: 100, x1: 520, y1: 120 } },
      // TUE row (y ~ 170)
      { text: 'TUE', bbox: { x0: 20, y0: 160, x1: 70, y1: 180 } },
      { text: 'D11-CSA4008-LTP-AB02-117-ALL', bbox: { x0: 130, y0: 160, x1: 220, y1: 180 } },
      { text: 'E11-PLA1006-LT-AB02-418-ALL', bbox: { x0: 280, y0: 160, x1: 370, y1: 180 } },
    ];

    const res = parseTimetableFromOcrWords(words, '');
    expect(res.matchedSlotsCount).toBe(4);
    expect(res.subjects.map((s) => s.code)).toEqual([
      'CSA3006',
      'CSA3007',
      'CSA4008',
      'PLA1006',
    ]);
    expect(res.timetable.MON).toHaveLength(2);
    expect(res.timetable.MON[0]).toMatchObject({
      slotCode: 'A11',
      subjectCode: 'CSA3006',
      type: 'LTP',
      start: '08:30',
      end: '10:00',
      room: 'AB02-019',
    });
    expect(res.timetable.TUE).toHaveLength(2);
    expect(res.timetable.TUE[1]).toMatchObject({
      slotCode: 'E11',
      subjectCode: 'PLA1006',
      type: 'LT',
      start: '10:05',
      end: '11:35',
      room: 'AB02-418',
    });
  });

  it('parses VTOP text lines using fallback slot timings', () => {
    const text = `
      MON A11-CSA3006-LTP-AB02-019-ALL B11 A21-CSA3007-LTP-AB02-019-ALL
      FRI B23-CSA4028-LTP-AB02-104-ALL
    `;
    const res = parseTimetableFromText(text);
    expect(res.matchedSlotsCount).toBe(3);
    expect(res.timetable.MON).toHaveLength(2);
    expect(res.timetable.FRI[0]).toMatchObject({
      slotCode: 'B23',
      subjectCode: 'CSA4028',
      start: '16:25',
      end: '17:55',
      room: 'AB02-104',
    });
  });
});
