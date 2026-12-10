// Standard engine: Tesseract.js (WASM), English + Malay. Everything it needs is served from static/vendor/,
// so it works offline and in every modern browser. One worker, created on first use and kept for the session.

import { coverage, letterCentresOf } from "../upright.js";

const VENDOR = new URL("../../vendor/tesseract/", import.meta.url);
export const LANGS = ["eng", "msa"];

// Sauvola thresholding (set up below) has one dial: how much darker than its surroundings a pixel has
// to be to count as ink. Tesseract's default suits most pages. Faint print (a fading thermal receipt,
// a soft photo) needs a lower one, which on rough paper also lets more specks through. So a page is
// read with the default, and read again for faint print only when that missed letters plainly there.
const INK = "0.34";
const FAINT_INK = "0.2";
const MIN_COVERAGE = 0.8;   // share of the page's letters the first reading has to take in

let workerPromise = null;
let report = null;   // progress callback of the page being read; the worker's logger is fixed at creation

function getWorker() {
  if (!workerPromise) {
    // Loaded on first use, so opening DocSnap stays light.
    workerPromise = import("../../vendor/tesseract/tesseract.esm.min.js").then(({ default: Tesseract }) =>
      Tesseract.createWorker(LANGS, Tesseract.OEM.LSTM_ONLY, {
        workerPath: new URL("worker.min.js", VENDOR).href,
        corePath: new URL("core/", VENDOR).href,
        langPath: new URL("lang/", VENDOR).href.replace(/\/$/, ""),
        workerBlobURL: false,
        // Language data is cached in IndexedDB under a versioned key, so a data update is picked up.
        cachePath: "docsnap-tessdata-4.0.0_best_int",
        logger: (m) => report?.(m),
      }).then(async (worker) => {
        // Sauvola thresholding judges each pixel against its own neighbourhood, so shadows across a
        // photo and tinted thermal paper don't wipe out the text the way one page-wide threshold does.
        await worker.setParameters({ thresholding_method: "2" });
        return worker;
      })).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

// Start the worker if it isn't running yet, with onProgress({ stage: "preparing" }) while it loads.
export async function prepare(onProgress) {
  report = () => onProgress?.({ stage: "preparing", progress: null });
  try {
    await getWorker();
  } finally {
    report = null;
  }
}

// Read one page. `onProgress({ stage, progress })`: stage is "preparing" (first use) or "reading", progress 0..1.
export async function recognize(canvas, { onProgress } = {}) {
  report = (m) => {
    if (m.status === "recognizing text") onProgress?.({ stage: "reading", progress: m.progress });
    else onProgress?.({ stage: "preparing", progress: null });
  };
  try {
    const worker = await getWorker();
    onProgress?.({ stage: "reading", progress: 0 });
    let lines = await readWith(worker, canvas, INK);
    const boxes = lines.flatMap((l) => l.words.map((w) => w.bbox));
    if (coverage(letterCentresOf(canvas), boxes) < MIN_COVERAGE) {
      const faint = await readWith(worker, canvas, FAINT_INK);
      if (sureChars(faint) > sureChars(lines)) lines = faint;
    }
    return { lines };
  } finally {
    report = null;
  }
}

async function readWith(worker, canvas, ink) {
  await worker.setParameters({ thresholding_kfactor: ink });
  const { data } = await worker.recognize(canvas, {}, { blocks: true });
  return linesOf(data);
}

// The letters and digits of the words of two or more that Tesseract is confident of.
function sureChars(lines) {
  let count = 0;
  for (const line of lines) {
    for (const word of line.words) {
      const chars = word.text.replace(/[^\p{L}\p{N}]/gu, "").length;
      if (word.confidence >= 75 && chars >= 2) count += chars;
    }
  }
  return count;
}

// How much of a canvas reads as real words (see sureChars). Text on its side or upside down scores
// close to nothing. upright.js compares these scores to tell which way up a page is, whichever
// engine then reads it.
export async function legibility(canvas) {
  return sureChars(await readWith(await getWorker(), canvas, INK));
}

// A paper edge or a shadow's edge in a photo comes back as a "word" of vertical bars.
const EDGE = /^[|¦\\]+$/;

// blocks -> paragraphs -> lines -> words, flattened to the shape layout.js reads, without edge marks.
function linesOf(data) {
  const lines = [];
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        const words = line.words.filter((w) => !EDGE.test(w.text.trim()));
        if (words.length) lines.push({ words: words.map((w) => ({ text: w.text, bbox: w.bbox, confidence: w.confidence })) });
      }
    }
  }
  return lines;
}
