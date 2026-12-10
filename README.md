# DocSnap

Get the text out of a photo of a receipt, a scanned ID, a screenshot or a PDF, right in your
browser. DocSnap reads **English and Bahasa Melayu**, keeps rows and columns together, and turns
simple tables into a spreadsheet file.

- **Private.** Your files are never uploaded. The reading happens inside the browser tab, and
  closing the tab clears everything.
- **Nothing to install.** Open the page and drop a file in.
- **Checkable.** The original sits beside what was read, and the words the reader is unsure of
  are marked so you can fix them before you copy.

Open it: <https://sircoolmind.github.io/DocSnap/>

Current version: **0.1.0**. See what changed in the [changelog](CHANGELOG.md).

---

## Contents

1. [Use it](#1-use-it)
2. [The two engines](#2-the-two-engines)
3. [What it reads well, and what it doesn't](#3-what-it-reads-well-and-what-it-doesnt)
4. [Privacy](#4-privacy)
5. [Run it yourself](#5-run-it-yourself)
6. [For developers](#6-for-developers)

---

## 1. Use it

1. **Add a document.** Drop files onto the page, click **Choose files**, or copy a screenshot
   and press **Ctrl+V** on the page. PNG, JPG, WebP, GIF, BMP and PDF all work, several at a time.
2. **Wait a moment.** Each document is read in turn. The very first one takes a few seconds
   longer while the reader starts up.
3. **Check it.** The **Original** shows the page with a box over every word it found. The
   **Reading** shows the text. Point at a word on either side and it lights up on the other.
   Words the reader wasn't sure of are marked in amber. Untick **Mark doubtful words** to hide
   the marks.
4. **Fix it if needed.** **Edit text** lets you correct the page by hand. **Undo my edits** goes
   back to what was read.
5. **Take it away.** **Copy text** (or **Copy all pages**), **Download .txt**, or, when the page
   has lines in columns, **Download table (.csv)** for Excel or Google Sheets. The **Table** tab
   shows that table first.

The menu (**⋯**) on a document can **Read again** with the other engine, or **Remove** it.
**Clear all** at the bottom of the document list removes everything.

The language (BM / EN), theme and settings (gear) are at the top right.

## 2. The two engines

| | **Standard** (default) | **Enhanced** (optional) |
|---|---|---|
| What it is | Tesseract, a long-standing open-source OCR engine | Florence-2, a vision model from Microsoft |
| Download | Built in: about 15 MB, loaded with the page | **387 MB, once**, when you turn it on |
| Needs | Any current browser | A browser with WebGPU (recent Chrome or Edge; Safari on newer Macs) and a graphics chip that supports 16-bit floats |
| Languages | English and Malay | Mostly English |
| Marks doubtful words | Yes, with a confidence for every word | No: it doesn't rate its own confidence |
| Best at | Scans, screenshots, flat photos, PDFs | Hard photos: creased paper, angles, shadows |

To use Enhanced, open **Settings → Engine**, choose **Enhanced** and press **Download 387 MB**.
The model comes from Hugging Face and its runtime from jsDelivr. Only those files are
downloaded; your documents are still never sent anywhere. The browser keeps the download, so you
only wait once. **Remove download** frees the space again.

PDFs that already contain text, such as those saved from Word or a website, need no engine at
all: DocSnap takes the text straight from the file. Pages that are only a picture, such as most
scans, go through the engine.

## 3. What it reads well, and what it doesn't

Reads well:

- Printed receipts and invoices, including thermal-paper receipts with the price on the right.
- Photos taken sideways, upside down or a few degrees off level: DocSnap turns the page upright
  and straightens it before reading, and shows it the way it read it.
- Screenshots, scanned letters, forms and ID cards.
- PDFs, whether saved from an app (exact text) or scanned.

Known limits:

- **Handwriting** is mostly not readable.
- **HEIC photos** (the iPhone default) can't be opened by most browsers. Save them as JPEG
  first: on iPhone, **Settings → Camera → Formats → Most Compatible**.
- **Two columns of text** side by side (like a newspaper) come out with the columns'
  lines mixed together, one line at a time across the page.
- **Tables** are found only when the lines line up in columns. There is no detection of drawn
  grid lines, and cells that wrap onto several lines may split into extra rows.
- **Photos** read best flat, sharp and evenly lit. Curled paper, steep angles (the paper leaning
  away from the camera) and glare cost accuracy. Shadows and faded print are handled, but a deep
  shadow across small print can still lose a figure.
- A page needs a few lines of printed text for DocSnap to tell which way up it is. A photo with
  only a word or two is read as it is.
- Very large photos are scaled down to 4000 pixels on the long side.

Always check numbers, names and ID numbers against the original before you rely on them.

## 4. Privacy

- There is no server behind DocSnap. It is a set of files your browser downloads and runs.
- Your documents stay in the tab's memory. They aren't uploaded or saved, and they're gone when
  you close the tab (DocSnap asks first if documents are open).
- No account, no analytics, no cookies.
- DocSnap remembers three things in your browser: your language, theme and engine choice.
- The engines themselves (not your documents) are kept in the browser's cache, so they start
  quickly next time.
- With the Standard engine, DocSnap loads nothing from any other website. Only the optional
  Enhanced download contacts Hugging Face and jsDelivr, and only to fetch the model.

## 5. Run it yourself

DocSnap is plain files in the `static/` folder, so any web server can host it.

**On Windows**, the easy way:

1. Get the project. On the [GitHub page](https://github.com/SirCoolMind/DocSnap), click the
   green **Code** button, then **Download ZIP**, and unzip it. Or use
   `git clone https://github.com/SirCoolMind/DocSnap.git`.
2. Open the folder and double-click **`start.bat`**.
3. DocSnap opens in your browser at <http://localhost:8757>. Keep the black window open while you
   use it, and close it to stop DocSnap.

`start.bat` needs [Node.js](https://nodejs.org/) 20 or newer, a free program that runs the
small local server. If it's missing, `start.bat` offers to install it for you (with `winget`), or
opens the Node.js download page. Double-clicking `start.bat` again while DocSnap is running just
opens it again. To use another port, run `start.bat 3000` from a terminal.

**On macOS or Linux** (or from a terminal on Windows), with Node.js 20 or newer, from the project
folder:

```bash
node tools/serve.mjs --open
```

That starts DocSnap at <http://localhost:8757> and opens it; leave out `--open` to only start it.
If another program already uses the port, it moves to the next free one. Keep the same port from
then on: the browser keeps the Enhanced engine's download per address.

Any other static server works too, pointed at `static/`. Opening `static/index.html` straight
from disk does **not** work, because browsers block the modules it loads from `file://`.

**On GitHub Pages**: the workflow in `.github/workflows/pages.yml` publishes `static/` on every
push to `main`. Enable it once in the repository: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

**On another host** (Netlify, Cloudflare Pages, nginx, …): upload the contents of `static/`.
There is no build step. The paths are relative, so a subfolder works too.

The Enhanced engine needs WebGPU, which browsers only allow on `https://` pages and on
`localhost`.

## 6. For developers

No build step and no dependencies to install: ES modules, [Alpine.js](https://alpinejs.dev/) and
one stylesheet of tokens. See [ADR 0002](docs/adr/0002-static-site-with-in-browser-ocr.md) for why.

```
static/
  index.html          the one page
  css/                tokens.css (colours, type, space), app.css (shell), desk.css (the desk)
  js/
    app.js            starts Alpine; the settings modal
    desk.js           the desk: intake, queue, tray, the open document, editing, export
    reader.js         file → pages → engine → layout
    pages.js          images to canvases; PDF pages and their text layer (pdf.js)
    layout.js         word boxes → rows, cells, paragraphs, table (pure, unit-tested)
    export.js         text, CSV, copy and download
    engine.js         engine choice and the Enhanced download state
    engines/          standard.js (Tesseract), enhanced.js (Florence-2)
  i18n/               en.json, ms.json: every UI string, in both languages
  vendor/             third-party libraries, served as-is
tests/                node --test unit tests and synthetic fixtures (see tests/README.md)
tools/                serve.mjs (local server), make-fixtures.mjs
start.bat             Windows launcher: checks for Node.js, runs serve.mjs, opens the browser
```

Run the tests from the repo root:

```bash
node --test
```

Every string in the UI goes in **both** `static/i18n/en.json` and `ms.json`. The design system
is in [DESIGN.md](DESIGN.md) and the product brief in [PRODUCT.md](PRODUCT.md).

### Vendored libraries

| Library | Version | Licence | Where |
|---|---|---|---|
| Tesseract.js + LSTM WASM cores | 7.0.0 | Apache 2.0 | `static/vendor/tesseract/` |
| Tesseract language data `eng`, `msa` (tessdata `best_int`) | 4.0.0 | Apache 2.0 | `static/vendor/tesseract/lang/` |
| PDF.js (with cmaps, standard fonts, WASM decoders) | 6.3.289 | Apache 2.0 | `static/vendor/pdfjs/` |
| Transformers.js | 4.3.0 | Apache 2.0 | `static/vendor/transformers/` |
| Alpine.js | 3.17.4 | MIT | `static/vendor/alpine.min.js` |
| Lucide icons | | ISC | `static/icons/` |
| Barlow, Barlow Semi Condensed | | SIL OFL 1.1 | `static/fonts/` |

Downloaded at runtime, and only for the Enhanced engine:

| What | From | Size |
|---|---|---|
| Florence-2-base-ft ONNX (`onnx-community`, revision `e88a44e`; fp16 vision and embeddings, q4 encoder and decoder) | huggingface.co | 360 MB |
| ONNX Runtime Web WASM 1.31.0-dev.20260914 (the build Transformers.js 4.3.0 bundles) | cdn.jsdelivr.net | 27 MB |

To update a library, replace its folder in `static/vendor/` with the same file layout, update
the table above, and check that the fixtures in `tests/fixtures/` still read as described in
`tests/README.md`. If Tesseract's language data changes, also change `cachePath` in
`static/js/engines/standard.js`, so browsers drop the old copy.
