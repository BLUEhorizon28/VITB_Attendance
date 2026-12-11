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

  it('parses VTOP upper Course Registration table with course names and + slots', () => {
    const words: OcrWord[] = [
      // Row 1: CS101 - DATA MINING
      { text: 'CS101', bbox: { x0: 100, y0: 100, x1: 150, y1: 115 } },
      { text: '-', bbox: { x0: 152, y0: 100, x1: 158, y1: 115 } },
      { text: 'DATA', bbox: { x0: 100, y0: 120, x1: 140, y1: 135 } },
      { text: 'MINING', bbox: { x0: 145, y0: 120, x1: 195, y1: 135 } },
      { text: '(Lecture', bbox: { x0: 100, y0: 140, x1: 155, y1: 155 } },
      { text: 'A11+A12+A13', bbox: { x0: 420, y0: 110, x1: 510, y1: 125 } },
      { text: 'AB02-019', bbox: { x0: 430, y0: 135, x1: 500, y1: 150 } },
      // Row 2: MA101 - LATERAL THINKING
      { text: 'MA101', bbox: { x0: 100, y0: 260, x1: 150, y1: 275 } },
      { text: 'LATERAL', bbox: { x0: 100, y0: 280, x1: 155, y1: 295 } },
      { text: 'THINKING', bbox: { x0: 100, y0: 300, x1: 165, y1: 315 } },
      { text: 'E11', bbox: { x0: 440, y0: 270, x1: 470, y1: 285 } },
      { text: 'AB02-418', bbox: { x0: 430, y0: 295, x1: 500, y1: 310 } },
    ];

    const res = parseTimetableFromOcrWords(words, '');
    expect(res.matchedSlotsCount).toBe(4);
    expect(res.subjects.find((s) => s.code === 'CS101')?.name).toBe('Data Mining');
    expect(res.subjects.find((s) => s.code === 'MA101')?.name).toBe('Lateral Thinking');
    expect(res.timetable.MON[0]).toMatchObject({
      slotCode: 'A11',
      subjectCode: 'CS101',
      start: '08:30',
      end: '10:00',
      room: 'AB02-019',
    });
    expect(res.timetable.TUE[0]).toMatchObject({
      slotCode: 'E11',
      subjectCode: 'MA101',
      start: '10:05',
      end: '11:35',
      room: 'AB02-418',
    });
  });
});
