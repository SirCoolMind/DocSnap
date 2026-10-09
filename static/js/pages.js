// Pages of a file as canvases for the engines. Photos are turned upright (EXIF) and capped in size;
// PDF pages are drawn by pdf.js, which also hands back any text the PDF already contains.

import { fitScale, PDF_LONG_SIDE } from "./files.js";

const PDFJS = new URL("../vendor/pdfjs/", import.meta.url);
let pdfjsPromise = null;

function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(new URL("pdf.min.mjs", PDFJS).href).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", PDFJS).href;
      return lib;
    }).catch((err) => {
      pdfjsPromise = null;
      throw err;
    });
  }
  return pdfjsPromise;
}

function blankCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

// An image file (or a page image kept from earlier) on a white canvas: transparent screenshots would
// otherwise read as black.
export async function imageCanvas(blob) {
  const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const scale = fitScale(bitmap.width, bitmap.height);
  const canvas = blankCanvas(bitmap.width * scale, bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

// Open a PDF. Returns { count, page(n) -> { canvas, lines }, close() }.
// `lines` is the PDF's own text in the same shape the engines return, positioned on the canvas.
export async function openPdf(file) {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: new URL("cmaps/", PDFJS).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("standard_fonts/", PDFJS).href,
    wasmUrl: new URL("wasm/", PDFJS).href,
    iccUrl: new URL("iccs/", PDFJS).href,
    isEvalSupported: false,
    enableXfa: false,
  });
  const doc = await task.promise.catch((err) => {
    task.destroy().catch(() => {});
    throw err;   // PasswordException / InvalidPDFException: the desk explains these by name
  });

  return {
    count: doc.numPages,
    async page(n) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(4, PDF_LONG_SIDE / Math.max(base.width, base.height)) });
      const canvas = blankCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      const lines = textLines(lib, await page.getTextContent(), viewport);
      page.cleanup();
      return { canvas, lines };
    },
    // The loading task owns the document and its worker port; destroying it frees both.
    close() { task.destroy().catch(() => {}); },
  };
}

// pdf.js text items -> lines of segments in canvas pixels. An item with a wide run of spaces inside is
// split there, since that run is usually a column gap.
function textLines(lib, content, viewport) {
  const lines = [];
  for (const item of content.items) {
    if (!item.str || !item.str.trim()) continue;
    const tx = lib.Util.transform(viewport.transform, item.transform);
    const size = Math.hypot(tx[2], tx[3]);
    const x = tx[4];
    const baseline = tx[5];
    const width = item.width * viewport.scale;
    const perChar = width / item.str.length;
    const words = [];
    let at = 0;
    for (const part of item.str.split(/(\s{2,})/)) {
      if (part.trim()) {
        const lead = part.length - part.trimStart().length;
        const text = part.trim();
        const x0 = x + (at + lead) * perChar;
        words.push({ text, bbox: { x0, y0: baseline - size * 0.8, x1: x0 + text.length * perChar, y1: baseline + size * 0.2 }, confidence: null });
      }
      at += part.length;
    }
    if (words.length) lines.push({ words });
  }
  return lines;
}
