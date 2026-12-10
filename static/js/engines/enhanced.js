// Enhanced engine: Florence-2 (base, fine-tuned) through Transformers.js on WebGPU. Opt-in only.
// On first use the browser downloads the model from Hugging Face and the ONNX runtime from jsDelivr,
// then keeps both in its cache. Only model files travel: the documents themselves never leave the tab.

import { textAreaOf } from "../upright.js";

const MODEL = "onnx-community/Florence-2-base-ft";
const REVISION = "e88a44eaf3791a35eae0c5a47b3dbcd36e67eb6f";   // pinned, so the cache and results stay stable
// fp16 where precision matters (vision, embeddings), 4-bit for the text encoder and decoder.
const DTYPE = { embed_tokens: "fp16", vision_encoder: "fp16", encoder_model: "q4", decoder_model_merged: "q4" };
const ONNX_FILES = Object.entries(DTYPE).map(([part, dtype]) => `onnx/${part}_${dtype}.onnx`);
const MODEL_BYTES = 357.2e6 + 2.7e6;    // the four ONNX files above + tokenizer and configs
export const DOWNLOAD_BYTES = MODEL_BYTES + 26.9e6;   // + ONNX runtime WASM
const TASK = "<OCR_WITH_REGION>";
const NO_REPEAT = 10;                   // a run of this many tokens may not come out twice
const CACHE = "transformers-cache";     // Transformers.js' browser cache (env.cacheKey)

const fileUrl = (path) => `https://huggingface.co/${MODEL}/resolve/${REVISION}/${path}`;

// "ok", "no-webgpu" or "no-f16" (WebGPU without 16-bit floats, which this model build needs).
export async function support() {
  if (!("gpu" in navigator)) return "no-webgpu";
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return "no-webgpu";
    return adapter.features.has("shader-f16") ? "ok" : "no-f16";
  } catch (e) {
    return "no-webgpu";
  }
}

export async function isDownloaded() {
  try {
    if (!(await caches.has(CACHE))) return false;
    const cache = await caches.open(CACHE);
    const hits = await Promise.all(ONNX_FILES.map((f) => cache.match(fileUrl(f))));
    return hits.every(Boolean);
  } catch (e) {
    return false;
  }
}

let lib = null;
let processor = null;
let model = null;
let loading = null;

// Load (and on first use, download) the model. `onProgress({ loaded, total })` in bytes.
export function load(onProgress) {
  if (!loading) {
    loading = (async () => {
      lib = await import("../../vendor/transformers/transformers.min.js");
      lib.env.allowLocalModels = false;
      lib.env.useBrowserCache = true;
      const files = new Map();
      const progress_callback = (p) => {
        if (p.status !== "progress" || !p.total) return;
        files.set(p.file, { loaded: p.loaded, total: p.total });
        let loaded = 0;
        let total = 0;
        for (const f of files.values()) { loaded += f.loaded; total += f.total; }
        onProgress?.({ loaded, total: Math.max(total, MODEL_BYTES) });
      };
      [processor, model] = await Promise.all([
        lib.AutoProcessor.from_pretrained(MODEL, { revision: REVISION, progress_callback }),
        lib.Florence2ForConditionalGeneration.from_pretrained(MODEL, { revision: REVISION, dtype: DTYPE, device: "webgpu", progress_callback }),
      ]);
    })().catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

// Free the GPU memory and delete the downloaded files from the browser cache.
export async function remove() {
  const m = model;
  model = processor = null;
  loading = null;
  try { await m?.dispose(); } catch (e) { /* already gone */ }
  if (!(await caches.has(CACHE))) return;
  const cache = await caches.open(CACHE);
  for (const req of await cache.keys()) {
    if (req.url.includes(`/${MODEL}/`) || req.url.includes("/onnxruntime-web@")) await cache.delete(req);
  }
}

// Florence-2 sees every image as 768 x 768. A long receipt squashed to that size loses its small print,
// so long pages are read in overlapping square tiles. Each tile keeps the lines whose centre falls in
// its own share, which drops the duplicates from the overlaps.
export function tilesOf(width, height) {
  const long = Math.max(width, height);
  const size = Math.min(width, height);
  if (long / size <= 1.4) return [{ x: 0, y: 0, w: width, h: height, keep: [0, long] }];
  const overlap = Math.round(size * 0.15);
  const count = Math.ceil((long - overlap) / (size - overlap));
  const starts = Array.from({ length: count }, (_, k) => Math.min(k * (size - overlap), long - size));
  return starts.map((start, k) => {
    const keep0 = k === 0 ? 0 : (starts[k - 1] + size + start) / 2;
    const keep1 = k === count - 1 ? long : (start + size + starts[k + 1]) / 2;
    return height >= width
      ? { x: 0, y: start, w: width, h: size, keep: [keep0, keep1] }
      : { x: start, y: 0, w: size, h: height, keep: [keep0, keep1] };
  });
}

// Read one page. Florence-2 gives a box per line of text and no per-word confidence.
// Only the part of the page that holds text is read: a receipt photographed on a table would otherwise
// be squeezed into 768 x 768 along with the table.
export async function recognize(canvas, { onProgress } = {}) {
  if (!model) onProgress?.({ stage: "preparing", progress: null });
  await load();
  const area = textAreaOf(canvas) || { x0: 0, y0: 0, x1: canvas.width, y1: canvas.height };
  const tall = area.y1 - area.y0 >= area.x1 - area.x0;
  const tiles = tilesOf(area.x1 - area.x0, area.y1 - area.y0).map((t) => ({
    ...t,
    x: t.x + area.x0,
    y: t.y + area.y0,
    keep: t.keep.map((k) => k + (tall ? area.y0 : area.x0)),
  }));
  const lines = [];
  for (const [k, tile] of tiles.entries()) {
    onProgress?.({ stage: "reading", progress: tiles.length > 1 ? k / tiles.length : null });
    const crop = document.createElement("canvas");
    crop.width = tile.w;
    crop.height = tile.h;
    crop.getContext("2d").drawImage(canvas, tile.x, tile.y, tile.w, tile.h, 0, 0, tile.w, tile.h);
    const image = lib.RawImage.fromCanvas(crop);
    const inputs = await processor(image, TASK);
    // Greedy decoding. A receipt repeats short runs like "5.50" on purpose, so only long runs are blocked:
    // they are how the model gets stuck ("KASI KASI KASI...", a row of stars) and loses the rest of the
    // tile. Each line ends in its own box tokens, so real lines almost never repeat that long a run.
    const ids = await model.generate({ ...inputs, max_new_tokens: 1024, num_beams: 1, do_sample: false, no_repeat_ngram_size: NO_REPEAT });
    const raw = processor.batch_decode(ids, { skip_special_tokens: false })[0];
    const out = processor.post_process_generation(raw, TASK, image.size)[TASK];
    out.labels.forEach((label, i) => {
      const q = out.quad_boxes[i];
      const xs = [q[0], q[2], q[4], q[6]];
      const ys = [q[1], q[3], q[5], q[7]];
      const bbox = { x0: Math.min(...xs) + tile.x, y0: Math.min(...ys) + tile.y, x1: Math.max(...xs) + tile.x, y1: Math.max(...ys) + tile.y };
      const centre = tall ? (bbox.y0 + bbox.y1) / 2 : (bbox.x0 + bbox.x1) / 2;
      const text = label.replace(/<\/?s>|<pad>/g, "").trim();
      if (text && centre >= tile.keep[0] && centre < tile.keep[1]) lines.push({ words: [{ text, bbox, confidence: null }] });
    });
    crop.width = crop.height = 0;
  }
  return { lines };
}
