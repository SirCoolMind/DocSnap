// Reading a document: pages from the file, then per page either the PDF's own text or, after turning
// the page upright, OCR; then layout. Pages are handed back one by one so the desk can show each as
// soon as it is done.

import { kindOf } from "./files.js";
import { layoutPage } from "./layout.js";
import { imageCanvas, openPdf } from "./pages.js";
import { rotateCanvas, uprightAngle } from "./upright.js";
import * as standard from "./engines/standard.js";
import * as enhanced from "./engines/enhanced.js";

export const ENGINES = { standard, enhanced };

// A PDF page with at least this much text of its own is taken as is: no OCR, nothing to proofread.
const MIN_PDF_TEXT = 20;

// on.pages(count), on.page(page), on.progress({ page, stage, progress }); on.cancelled() stops between pages.
export async function readFile(file, engine, on) {
  if (kindOf(file) === "pdf") return readPdf(file, engine, on);
  on.pages(1);
  on.progress({ page: 1, stage: "opening", progress: null });
  const original = await imageCanvas(file);
  const canvas = await upright(original, 1, engine, on);
  const page = await ocr(canvas, 1, engine, on);
  // The original file is kept for display when it was already upright (EXIF turns are applied by the
  // browser the same way); a page that had to be turned is shown as turned, so the word boxes fit it.
  on.page(finish(canvas, page, canvas === original ? file : await toBlob(canvas, file.type === "image/png" ? "image/png" : "image/jpeg")));
}

async function readPdf(file, engine, on) {
  on.progress({ page: 1, stage: "opening", progress: null });
  const pdf = await openPdf(file);
  try {
    on.pages(pdf.count);
    for (let n = 1; n <= pdf.count; n++) {
      if (on.cancelled()) return;
      on.progress({ page: n, stage: "opening", progress: null });
      const { canvas, lines } = await pdf.page(n);
      const own = lines.reduce((sum, l) => sum + l.words.reduce((s, w) => s + w.text.replace(/\s/g, "").length, 0), 0);
      if (own >= MIN_PDF_TEXT) {
        on.page(finish(canvas, { n, source: "pdf", ...layoutPage(lines) }, await toBlob(canvas)));
      } else {
        const turned = await upright(canvas, n, engine, on);
        on.page(finish(turned, await ocr(turned, n, engine, on), await toBlob(turned)));
      }
    }
  } finally {
    pdf.close();
  }
}

// Read a page again with an engine, always by OCR (also pages that had PDF text). Keeps the page image,
// which was turned upright on the first read.
export async function rereadPage(page, engine, onProgress) {
  const canvas = await imageCanvas(page.blob);
  const fresh = await ocr(canvas, page.n, engine, { progress: onProgress });
  canvas.width = canvas.height = 0;
  return { ...page, ...fresh, edited: null };
}

// The page turned so its text reads upright and level, or the same canvas when it already does. The Standard
// engine judges this for both engines: it is always at hand, and Florence-2 can't say.
async function upright(canvas, n, engine, on) {
  // On first use the Standard engine starts up here; say so when it is also the engine that reads.
  if (engine === "standard") await standard.prepare((p) => on.progress({ page: n, ...p }));
  on.progress({ page: n, stage: "turning", progress: null });
  const angle = await uprightAngle(canvas, standard.legibility);
  if (!angle) return canvas;
  const turned = rotateCanvas(canvas, angle);
  canvas.width = canvas.height = 0;
  return turned;
}

async function ocr(canvas, n, engine, on) {
  const { lines } = await ENGINES[engine].recognize(canvas, { onProgress: (p) => on.progress({ page: n, ...p }) });
  return { n, source: engine, ...layoutPage(lines) };
}

function finish(canvas, page, blob) {
  const done = { ...page, width: canvas.width, height: canvas.height, blob, url: URL.createObjectURL(blob), edited: null };
  canvas.width = canvas.height = 0;   // free the bitmap now; the page image lives on as a blob
  return done;
}

function toBlob(canvas, type = "image/png") {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not draw the page"))), type, 0.92));
}
