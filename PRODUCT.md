# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone in Malaysia who has a document on paper or in a picture and needs its text: a receipt to
claim, an IC or licence to copy details from, a screenshot of a table, a scanned letter or invoice.
They write in Bahasa Melayu, English or both. Most aren't technical. Many are wary of uploading an
ID or a bank slip to an unknown website, and they're right to be. Their jobs: get the text out,
check it against the original, fix what's wrong, and take it away (copy, `.txt`, or `.csv` for a
spreadsheet).

## Product Purpose

DocSnap reads the text, and simple tables, from photos, scans, screenshots and PDFs, entirely
inside the browser tab. It succeeds when the user trusts the result enough to paste it somewhere:
the text matches the paper, the rows and columns hold together, and every doubtful word was easy
to spot and fix before copying.

## Positioning

Private by construction rather than by promise. There is no server to upload to: the OCR engine
runs in the page, and the files never leave the tab. It is built for Malay as well as English
(Tesseract `msa` + `eng`), and for the layout of receipts and invoices: items paired with prices,
columns kept as columns. It is honest about uncertainty. Words the engine doubts are marked, the
original sits beside the reading, and pointing at a word finds it on the other side.

## Operating Context

- A static site (ADR 0002): `static/` served from GitHub Pages or any static host. Locally,
  `node tools/serve.mjs` serves it at `http://localhost:8757`. It has no backend, account or
  analytics.
- One page. The empty screen is the drop plate. With documents, it becomes the proofing desk: a
  tray of documents on the left, and the open document as two sheets, the Original (page image with
  word boxes) and the Reading (Text or Table). Settings is a modal (General, Engine, About) reached
  from the gear or `#settings/<tab>`.
- A typical session: drop or paste a few files → each is read in turn (Standard takes seconds a
  page) → check the doubtful words against the original → edit if needed → copy or download →
  close the tab.
- The Enhanced engine (Florence-2) is opt-in: a 387 MB one-time download from Hugging Face and
  jsDelivr, WebGPU with `shader-f16` required.

## Capabilities and Constraints

- Input: PNG, JPEG, WebP, GIF, BMP and PDF, by drop, file picker or clipboard paste. HEIC is
  rejected with a note on how to save as JPEG. Photos are turned upright from EXIF and capped at
  4000 px; PDF pages are drawn at about 250 dpi.
- PDFs with a text layer are read from that layer (no OCR). Scanned pages go through the engine.
- Output: plain text with tabs between cells and blank lines between blocks; a table as `.csv`
  (UTF-8 with BOM for Excel, formula injection defused); copy to clipboard; manual edits per page,
  with undo.
- **Private.** Documents exist only in tab memory. `localStorage` holds only language, theme and
  engine choice; the reading engines sit in the browser's caches so they start quickly. A tab with
  documents asks before closing.
- **Works offline once loaded** for the Standard engine: everything it needs is vendored, with no
  CDN. Only the opt-in Enhanced download reaches other hosts, and the UI names them.
- **Bilingual UI** (Bahasa Melayu + English): `static/i18n/en.json` and `ms.json`.
- No build step (ADR 0001 part 1, ADR 0002).
- Terminology: "document", "page", "original", "reading", "text", "table", "doubtful word",
  "engine" (Standard / Enhanced), "read again".

## Brand Commitments

- Name: **DocSnap**.
- Voice: plain, direct, honest about limits. Say what the engine can't do (no confidence from
  Enhanced, mostly-English training, HEIC unsupported) rather than hiding it. No hype.

## Evidence on Hand

- Synthetic fixtures in `tests/fixtures/` (an invented Malaysian receipt and invoice) with
  measured results in `tests/README.md` (e.g. about 95% average confidence on the clean receipt
  scan). Never use a real person's document as sample content.
- No testimonials, users or press. Don't invent any.

## Product Principles

1. **The document never leaves.** No upload, no storage, no tracking. Anything that touches the
   network (the Enhanced download) is opt-in and names its hosts.
2. **Show the original.** The reading is always checkable against the page it came from, word by
   word.
3. **Flag doubt, don't hide it.** Uncertain words are marked; confidence is reported; an engine
   that can't score itself says so.
4. **Keep the shape.** Rows stay rows and columns stay columns, so a receipt still reads as a
   receipt when pasted.
5. **Both languages are first-class**, in the interface and in what it can read.
