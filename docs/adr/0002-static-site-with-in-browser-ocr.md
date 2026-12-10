# 2. A static site that reads documents in the browser

- Status: accepted
- Date: 2026-10-09
- Supersedes: [ADR 0001](0001-no-build-frontend-and-uv-setup.md), parts 2 to 4 (uv setup, ffmpeg,
  in-app installs). Part 1, the no-build frontend, still stands.

## Context

DocSnap started as a copy of NoteRecall, a local FastAPI server that transcribes meetings with
Whisper. DocSnap does something else: it pulls text, and simple tables, out of photos of receipts,
scanned IDs, screenshots and PDFs. The promise is that a document never leaves the browser tab,
and that once the engine is cached there is no waiting on a network.

OCR engines now run fully in the browser:

- **Tesseract.js** (WebAssembly). Mature, about 15 MB with English and Malay data, runs in every
  current browser, and scores each word's confidence.
- **Florence-2** (Microsoft, MIT) through **Transformers.js** on WebGPU. A vision-language model
  that copes better with creased, angled and shadowed photos. It needs WebGPU with `shader-f16`,
  doesn't score its confidence, was trained mostly on English, and costs a ~387 MB one-time
  download (357 MB of ONNX weights at fp16/q4, ~27 MB of ONNX Runtime WASM, plus configs).
  TrOCR, the other option, reads one line at a time and would need a separate text detector.

## Decision

1. **No server.** DocSnap is static files in `static/`, hostable on GitHub Pages or any static
   host. All Python, the launchers and the setup and updater code are gone. Every path is
   relative, so it also works under a subpath such as `/DocSnap/`.
2. **The frontend stays build-free** (ADR 0001, part 1): ES modules, vendored Alpine.js, one
   `tokens.css`, bilingual strings in `static/i18n/`.
3. **Tesseract.js is the default engine and is vendored**: the library, its WASM cores and the
   `eng` + `msa` `best_int` language data all live in `static/vendor/tesseract/`. With the
   default engine, DocSnap makes no request outside its own origin.
4. **Florence-2 is opt-in ("Enhanced").** It is too big to vendor in git and too big to fetch
   unasked. The user turns it on in Settings → Engine; the model then comes from Hugging Face at
   a pinned revision, and the runtime WASM from jsDelivr at the exact ONNX Runtime version that
   Transformers.js 4.3.0 bundles. The browser's Cache Storage keeps both. The UI names both hosts
   and says plainly that only model files are downloaded.
5. **PDFs go through pdf.js** (vendored). A page that already carries a text layer uses that text
   and skips OCR; a scanned page is drawn at about 250 dpi and read like an image.
6. **Layout is shared code.** Every engine returns lines of word boxes. `static/js/layout.js`
   turns them into rows, cells, paragraphs and an optional table, the same way for each engine.
   It is pure, so `node --test` covers it.
7. **Pages are turned upright before either engine reads them** (`static/js/upright.js`). Phone
   photos of receipts often arrive sideways, upside down or tilted, and neither engine reads those.
   The direction of the lines and the tilt come from the shapes of the letters, measured in plain
   JavaScript; whether the page is upside down comes from Tesseract reading a strip both ways round.
   Tesseract reads with Sauvola thresholding, which judges each pixel against its neighbourhood, so
   shadows and tinted paper don't wipe out the text. When a reading misses letters the shape
   analysis can see (faded print), the page is read once more with a lower ink threshold and the
   more confident reading kept. Florence-2 reads only the part of the page that holds text, and
   blocks long repeated runs in its output, which is how it otherwise gets stuck in a loop.
8. **Nothing is stored.** Documents live only in tab memory and go when the tab closes.
   `localStorage` keeps only the language, theme and engine choice.

## Consequences

- No install and no backend to secure, and nothing to update except static files.
- Node is now the only tool for development (the unit tests and `tools/serve.mjs`). Users of a
  hosted copy need only a browser; running it on their own computer needs Node too, which
  `start.bat` offers to install on Windows.
- The repo carries about 22 MB of vendored files. Updating a library means replacing its folder
  in `static/vendor/` and the version noted in the README.
- Tesseract starts even when the Enhanced engine reads, because it judges which way up the page is.
  It is local and small, so this costs a second or two the first time, and no download.
- A turned page is shown as turned, re-encoded from the canvas, so its word boxes line up. Pages
  that were already upright are shown from the original file.
- The Enhanced engine depends on Hugging Face and jsDelivr being reachable the first time. If
  either changes its URLs, the download breaks while Standard keeps working. The pinned revision
  keeps cached files valid.
- Offline use relies on the browser's HTTP cache (app files), IndexedDB (Tesseract language
  data) and Cache Storage (Florence-2). A service worker would make offline use dependable; it
  is not built yet.
- HEIC photos from iPhones can't be decoded in most browsers. DocSnap rejects them with a note
  rather than shipping a decoder.
