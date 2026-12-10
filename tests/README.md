# Tests

## Unit tests

The layout and export logic is plain JavaScript with no browser APIs, so Node runs it directly.
Node 20 or newer, nothing to install:

```bash
node --test
```

Run it from the repo root. Node finds every `tests/*.test.mjs` file by itself. Passing a folder
(`node --test tests/`) fails on Node 22.

- `layout.test.mjs`: rows from OCR boxes, cell splits, paragraph breaks, table detection,
  number columns and confidence stats (`static/js/layout.js`).
- `upright.test.mjs`: finding ink under a shadow, letter shapes, which way text lines run, turning
  boxes with the page, and measuring a tilt (`static/js/upright.js`).
- `export.test.mjs`: CSV quoting and formula defusing, the combined text of a document, file
  names, file kinds and sizes (`static/js/export.js`, `static/js/files.js`).

## Trying the app

Serve `static/` and open it in a browser. ES modules don't load from `file://`, so opening
`index.html` directly won't work.

```bash
node tools/serve.mjs
```

That serves on <http://localhost:8757> (pass another port as the first argument). Drop the
files from `tests/fixtures/` onto the page to see each path through the reader.

## Fixtures

Everything in `tests/fixtures/` is synthetic: the shop, company, names and amounts are invented.
Never add a real receipt or ID here.

| File | What it checks |
|---|---|
| `receipt.png` | A clean scan: a thermal-style receipt in Malay, monospace, with a price column. |
| `receipt-photo.jpg` | The same receipt as a phone photo: tilted 2.2°, soft focus, a shadow across it. |
| `receipt-sideways.jpg` | That photo saved on its side: the text runs bottom to top, and about 4° off level once turned. DocSnap turns it upright and straightens it before reading. |
| `invoice.pdf` | A two-page PDF with a real text layer. DocSnap uses that text and skips OCR. Page 1 holds a 4-column table; page 2 has prose in English and Malay. |
| `receipt-scan.pdf` | A PDF that holds only an image, the way a scanner makes one, so the page goes through OCR. |

The images and PDFs are rendered from `receipt.html` and `invoice.html`. After changing either,
regenerate them with Playwright (a tool for these fixtures only, not an app dependency):

```bash
npm install --no-save playwright
```

```bash
npx playwright install chromium
```

```bash
node tools/make-fixtures.mjs
```

The script writes into `tests/fixtures/` by default, or into a folder given as its argument.
The `node_modules/` it needs is ignored by git.

### What a good read looks like

With the Standard engine:

- `receipt.png`: about 95% average confidence. Rows pair each item with its price, and the
  Table view shows two columns with the amounts right-aligned. One known misread: `A10293`
  comes back as `Al0293`.
- `receipt-photo.jpg`: about 94%. The tilt doesn't split rows, and is small enough to be left as it is.
- `receipt-sideways.jpg`: shown and read upright; about the same as `receipt-photo.jpg`.
- `invoice.pdf`: "text from the PDF", no confidence figures. The Table view starts at the
  `Item | Qty | Unit price | Amount` header and keeps Subtotal and Total due.
- `receipt-scan.pdf`: read by OCR, about 95%.
