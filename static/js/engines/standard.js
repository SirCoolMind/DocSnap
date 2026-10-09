// Standard engine: Tesseract.js (WASM), English + Malay. Everything it needs is served from static/vendor/,
// so it works offline and in every modern browser. One worker, created on first use and kept for the session.

const VENDOR = new URL("../../vendor/tesseract/", import.meta.url);
export const LANGS = ["eng", "msa"];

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
      })).catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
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
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
    return { lines: linesOf(data) };
  } finally {
    report = null;
  }
}

// blocks -> paragraphs -> lines -> words, flattened to the shape layout.js reads.
function linesOf(data) {
  const lines = [];
  for (const block of data.blocks || []) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        lines.push({ words: line.words.map((w) => ({ text: w.text, bbox: w.bbox, confidence: w.confidence })) });
      }
    }
  }
  return lines;
}
