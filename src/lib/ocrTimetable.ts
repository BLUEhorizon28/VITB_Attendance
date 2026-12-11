import {
  mergeParsedResults,
  parseTimetableFromOcrWords,
  type OcrWord,
  type ParsedTimetableResult,
} from './timetableParser';

export interface OcrScanOutput {
  parsed: ParsedTimetableResult;
  rawText: string;
}

/**
 * Renders a cropped & upscaled region of an ImageBitmap onto a canvas and applies
 * luminance-boosting contrast so dark text on colored (e.g. pink) VTOP cells
 * becomes crisp black-on-white for Tesseract.
 */
function renderPreprocessedCanvas(
  bitmap: ImageBitmap,
  opts: {
    srcY: number;
    srcHeight: number;
    scale: number;
    maxWidth: number;
  }
): HTMLCanvasElement {
  const targetWidth = Math.min(Math.round(bitmap.width * opts.scale), opts.maxWidth);
  const ratio = targetWidth / bitmap.width;
  const targetHeight = Math.max(1, Math.round(opts.srcHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for image preprocessing.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    bitmap,
    0,
    opts.srcY,
    bitmap.width,
    opts.srcHeight,
    0,
    0,
    targetWidth,
    targetHeight
  );

  // Boost contrast & normalize colored (pink/blue) cell backgrounds to white
  const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Text in VTOP is dark (< 115); pink/gray/white backgrounds are >= 115
    const v = lum < 110 ? Math.max(0, lum * 0.6) : lum > 145 ? 255 : Math.min(255, (lum - 110) * 6.5);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  return canvas;
}

function extractWordsFromResult(
  blocks: Array<{
    paragraphs?: Array<{
      lines?: Array<{
        words?: Array<{ text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }>;
      }>;
    }>;
  }> | null | undefined
): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const w of line.words ?? []) {
          if (w.text && w.text.trim()) {
            words.push({ text: w.text.trim(), bbox: w.bbox });
          }
        }
      }
    }
  }
  return words;
}

/**
 * Runs client-side Tesseract OCR on an uploaded/pasted timetable screenshot
 * and parses it into subjects and a WeeklyTimetable.
 * On tall portrait screenshots (e.g. full-page VTOP mobile captures), runs a
 * second 3x-upscaled pass on the bottom grid region and merges both results.
 */
export async function scanTimetableScreenshot(
  file: File | Blob,
  onProgress?: (progress: number, statusLabel: string) => void
): Promise<OcrScanOutput> {
  onProgress?.(5, 'Preparing image…');
  const bitmap = await createImageBitmap(file);
  const isTallPortrait = bitmap.height > bitmap.width * 1.25;

  const fullCanvas = renderPreprocessedCanvas(bitmap, {
    srcY: 0,
    srcHeight: bitmap.height,
    scale: bitmap.width < 1200 ? 2.2 : 1.5,
    maxWidth: 2600,
  });

  const bottomCanvas = isTallPortrait
    ? renderPreprocessedCanvas(bitmap, {
        srcY: Math.floor(bitmap.height * 0.55),
        srcHeight: Math.ceil(bitmap.height * 0.45),
        scale: 3,
        maxWidth: 3200,
      })
    : null;

  bitmap.close();

  onProgress?.(15, 'Loading OCR engine…');
  const { createWorker } = await import('tesseract.js');

  let currentPass = 1;
  const totalPasses = bottomCanvas ? 2 : 1;

  const worker = await createWorker('eng', undefined, {
    logger: (msg) => {
      if (msg.status === 'recognizing text') {
        const base = currentPass === 1 ? 20 : 60;
        const span = totalPasses === 2 ? 38 : 75;
        const pct = base + Math.round((msg.progress ?? 0) * span);
        onProgress?.(
          pct,
          currentPass === 1
            ? 'Reading timetable…'
            : 'Zooming into timetable grid…'
        );
      } else if (
        msg.status === 'loading tesseract core' ||
        msg.status === 'initializing api'
      ) {
        onProgress?.(18, 'Initializing OCR…');
      }
    },
  });

  try {
    const res1 = await worker.recognize(fullCanvas, undefined, {
      blocks: true,
      text: true,
    });
    const words1 = extractWordsFromResult(res1.data.blocks);
    const raw1 = res1.data.text ?? '';
    let parsed = parseTimetableFromOcrWords(words1, raw1);
    let rawText = raw1;

    if (bottomCanvas) {
      currentPass = 2;
      const res2 = await worker.recognize(bottomCanvas, undefined, {
        blocks: true,
        text: true,
      });
      const words2 = extractWordsFromResult(res2.data.blocks);
      const raw2 = res2.data.text ?? '';
      const parsed2 = parseTimetableFromOcrWords(words2, raw2);

      if (parsed2.matchedSlotsCount > 0) {
        parsed = mergeParsedResults(parsed, parsed2);
      }
      rawText = `${raw1}\n---\n${raw2}`;
    }

    onProgress?.(100, 'Done');
    return { parsed, rawText };
  } finally {
    await worker.terminate();
  }
}
