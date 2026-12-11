import {
  parseTimetableFromOcrWords,
  type OcrWord,
  type ParsedTimetableResult,
} from './timetableParser';

export interface OcrScanOutput {
  parsed: ParsedTimetableResult;
  rawText: string;
}

/**
 * Upscales and enhances contrast on a canvas so small table text in screenshots
 * is much easier for Tesseract OCR to read accurately.
 */
async function preprocessImageToCanvas(file: File | Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width < 1600 ? 2 : 1.5;
  const maxWidth = 3200;
  const targetWidth = Math.min(Math.round(bitmap.width * scale), maxWidth);
  const ratio = targetWidth / bitmap.width;
  const targetHeight = Math.round(bitmap.height * ratio);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not initialize canvas for image preprocessing.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'grayscale(100%) contrast(135%) brightness(105%)';
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  return canvas;
}

/**
 * Runs client-side Tesseract OCR on an uploaded/pasted timetable screenshot
 * and parses it into subjects and a WeeklyTimetable.
 */
export async function scanTimetableScreenshot(
  file: File | Blob,
  onProgress?: (progress: number, statusLabel: string) => void
): Promise<OcrScanOutput> {
  onProgress?.(5, 'Preparing image…');
  const canvas = await preprocessImageToCanvas(file);

  onProgress?.(15, 'Loading OCR engine…');
  const { createWorker } = await import('tesseract.js');

  const worker = await createWorker('eng', undefined, {
    logger: (msg) => {
      if (msg.status === 'recognizing text') {
        const pct = 25 + Math.round((msg.progress ?? 0) * 70);
        onProgress?.(pct, 'Reading timetable cells…');
      } else if (msg.status === 'loading tesseract core' || msg.status === 'initializing api') {
        onProgress?.(20, 'Initializing OCR…');
      }
    },
  });

  try {
    const result = await worker.recognize(canvas, undefined, {
      blocks: true,
      text: true,
    });

    onProgress?.(96, 'Extracting classes & timings…');

    const words: OcrWord[] = [];
    for (const block of result.data.blocks ?? []) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const w of line.words ?? []) {
            if (w.text && w.text.trim()) {
              words.push({
                text: w.text.trim(),
                bbox: w.bbox,
              });
            }
          }
        }
      }
    }

    const rawText = result.data.text ?? '';
    const parsed = parseTimetableFromOcrWords(words, rawText);
    onProgress?.(100, 'Done');
    return { parsed, rawText };
  } finally {
    await worker.terminate();
  }
}
