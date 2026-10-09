// Page layout: turn OCR boxes into rows, cells, plain text and, when the page has one, a basic table.
// Pure functions over plain data, so every engine (and node --test) goes through the same code.
//
// Input is a list of lines, each a list of words in page pixels:
//   [{ words: [{ text, bbox: { x0, y0, x1, y1 }, confidence }] }]
// Tesseract gives real lines of words; Florence-2 and PDF text give one segment per line.
// `confidence` is 0-100, or null when the engine does not report it.

export const DOUBTFUL_BELOW = 60;   // Tesseract word confidence under this is marked for proofreading
const CELL_GAP = 1.5;               // a gap wider than this many text heights starts a new cell...
const CELL_CHARS = 2.5;             // ...and wider than this many characters (monospace receipts space words widely)
const JOIN_GAP = 0.12;              // a gap narrower than this joins two segments without a space (split runs in PDFs)
const PARA_GAP = 1.6;               // a vertical gap this many times the page's usual line gap becomes a blank line
const PROSE_CELL = 30;              // median cell length above this means columns of prose, not a table

const heightOf = (b) => Math.max(1, b.y1 - b.y0);
const union = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const unionAll = (boxes) => boxes.reduce(union);

export function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// Overlap of two ranges as a share of the shorter one (0..1).
function overlapShare(a0, a1, b0, b1) {
  const shorter = Math.max(1, Math.min(a1 - a0, b1 - b0));
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / shorter;
}

// ---- rows -----------------------------------------------------------------

// Merge lines that sit at the same height into one row. Receipts need this: Tesseract often puts the
// price column in its own block, far from the item it belongs to.
export function buildRows(lines) {
  const segs = [];
  for (const line of lines) {
    const words = line.words.filter((w) => w.text && w.text.trim());
    if (words.length) segs.push({ words, bbox: unionAll(words.map((w) => w.bbox)) });
  }
  segs.sort((a, b) => (a.bbox.y0 + a.bbox.y1) - (b.bbox.y0 + b.bbox.y1));

  const rows = [];
  for (const seg of segs) {
    // Only recent rows can match: segments arrive sorted by height.
    let target = null;
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 4; i--) {
      const row = rows[i];
      const band = rowBand(row);
      if (overlapShare(band.y0, band.y1, seg.bbox.y0, seg.bbox.y1) < 0.5) continue;
      // Two lines stacked closely can overlap in height; they are one row only if they sit side by side.
      const clash = row.words.some((w) => overlapShare(w.bbox.x0, w.bbox.x1, seg.bbox.x0, seg.bbox.x1) > 0.3);
      if (!clash) { target = row; break; }
    }
    if (target) {
      target.words.push(...seg.words);
      target.bbox = union(target.bbox, seg.bbox);
    } else {
      rows.push({ words: [...seg.words], bbox: { ...seg.bbox } });
    }
  }

  for (const row of rows) {
    row.words.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    row.height = median(row.words.map((w) => heightOf(w.bbox)));
    const charWidth = median(row.words.map((w) => (w.bbox.x1 - w.bbox.x0) / w.text.length));
    row.cells = splitCells(row.words, row.height, Math.max(row.height * CELL_GAP, charWidth * CELL_CHARS));
  }
  return rows.sort((a, b) => a.bbox.y0 - b.bbox.y0);
}

// The typical vertical extent of a row, so one tall word (or a skewed line) does not swallow its neighbours.
function rowBand(row) {
  return { y0: median(row.words.map((w) => w.bbox.y0)), y1: median(row.words.map((w) => w.bbox.y1)) };
}

// ---- cells ----------------------------------------------------------------

// Words in a row split into cells wherever the gap is wider than `split` (well past ordinary word spacing).
export function splitCells(words, height, split = height * CELL_GAP) {
  const cells = [];
  let cur = null;
  for (const w of words) {
    const gap = cur ? w.bbox.x0 - cur.bbox.x1 : Infinity;
    if (cur && gap <= split) {
      cur.text += gap < height * JOIN_GAP ? w.text : " " + w.text;
      cur.words.push(w);
      cur.bbox = union(cur.bbox, w.bbox);
    } else {
      cur = { text: w.text, words: [w], bbox: { ...w.bbox } };
      cells.push(cur);
    }
  }
  return cells;
}

// ---- text -----------------------------------------------------------------

// For each row, whether a gap well above the page's usual line spacing sits above it (a new paragraph or section).
export function paragraphBreaks(rows) {
  const gaps = rows.map((row, i) => (i > 0 ? row.bbox.y0 - rows[i - 1].bbox.y1 : 0));
  const usual = median(gaps.slice(1).filter((g) => g > 0));
  const height = median(rows.map((r) => r.height)) || 1;
  const limit = Math.max(usual * PARA_GAP, height * 0.6);
  return gaps.map((g, i) => i > 0 && g > limit);
}

// Plain text in page order: one line per row, cells separated by a tab, a blank line at each big gap.
export function layoutText(rows) {
  const breaks = paragraphBreaks(rows);
  const out = [];
  rows.forEach((row, i) => {
    if (breaks[i]) out.push("");
    out.push(row.cells.map((c) => c.text).join("\t"));
  });
  return out.join("\n");
}

// ---- table ----------------------------------------------------------------

// A basic table: the most common cell count across multi-cell rows sets the columns, and those rows
// set where each column starts and ends. Returns null when the page has no table worth showing.
//   { columns: n, rows: [[cell, ...], ...], numeric: [bool per column], from, to, cols }
// `from`..`to` are the indices of the rows it covers, and cols[i][k] the column of cell k in row from + i.
export function detectTable(rows) {
  const multi = rows.filter((r) => r.cells.length >= 2);
  if (multi.length < 2) return null;

  const counts = new Map();
  for (const r of multi) counts.set(r.cells.length, (counts.get(r.cells.length) || 0) + 1);
  let columns = 0;
  for (const [n, c] of counts) if (c > (counts.get(columns) || 0) || (c === counts.get(columns) && n > columns)) columns = n;
  const anchors = multi.filter((r) => r.cells.length === columns);
  if (anchors.length < 2) return null;

  // Columns of long text are prose laid out side by side, not a table.
  if (median(anchors.flatMap((r) => r.cells.map((c) => c.text.length))) > PROSE_CELL) return null;

  // Boundary between column j and j+1: halfway across the typical gap between them.
  const bounds = [];
  for (let j = 0; j < columns - 1; j++) {
    const end = median(anchors.map((r) => r.cells[j].bbox.x1));
    const start = median(anchors.map((r) => r.cells[j + 1].bbox.x0));
    bounds.push((end + start) / 2);
  }
  if (bounds.some((b, j) => j > 0 && b <= bounds[j - 1])) return null;

  const spans = [-Infinity, ...bounds, Infinity];
  const columnOf = (cell) => {
    let best = 0;
    let bestOverlap = -1;
    for (let j = 0; j < columns; j++) {
      const ov = Math.min(cell.bbox.x1, spans[j + 1]) - Math.max(cell.bbox.x0, spans[j]);
      if (ov > bestOverlap) { best = j; bestOverlap = ov; }
    }
    return best;
  };

  // The table runs from the first full row (usually the header) to the last multi-cell row, so totals
  // under it stay in; single cells between them are wrapped text.
  const first = rows.indexOf(anchors[0]);
  const last = rows.indexOf(multi[multi.length - 1]);
  const cols = [];
  const body = rows.slice(first, last + 1).map((row) => {
    const cells = new Array(columns).fill("");
    const at = row.cells.map(columnOf);
    at.forEach((j, k) => { cells[j] = cells[j] ? cells[j] + " " + row.cells[k].text : row.cells[k].text; });
    cols.push(at);
    return cells;
  });

  const numeric = [];
  for (let j = 0; j < columns; j++) {
    const filled = body.map((r) => r[j]).filter(Boolean);
    numeric.push(filled.length > 0 && filled.filter(isNumeric).length / filled.length >= 0.6);
  }
  return { columns, rows: body, numeric, from: first, to: last, cols };
}

// Amounts, counts and percentages: "5.50", "RM 12.00", "RM5", "-2.00", "(3.00)", "1,234.56", "12%", "x2".
export function isNumeric(text) {
  return /^[(\-+]?\s*(?:RM|[$€£¥₹]|[A-Z]{3})?\s*[x×]?\s*\d[\d.,]*\s*%?\)?$/i.test(String(text).trim());
}

// ---- confidence -------------------------------------------------------------

// Word counts and mean confidence; confidence is null when the engine does not report it.
export function pageStats(lines) {
  const words = lines.flatMap((l) => l.words).filter((w) => w.text && w.text.trim());
  const scored = words.filter((w) => typeof w.confidence === "number");
  if (!scored.length) return { words: words.length, doubtful: null, confidence: null };
  const mean = scored.reduce((s, w) => s + w.confidence, 0) / scored.length;
  return {
    words: words.length,
    doubtful: scored.filter((w) => w.confidence < DOUBTFUL_BELOW).length,
    confidence: Math.round(mean),
  };
}

export function isDoubtful(word) {
  return typeof word.confidence === "number" && word.confidence < DOUBTFUL_BELOW;
}

// One call for an engine's raw lines: numbered words, rows with cells, text, table and stats.
export function layoutPage(lines) {
  let i = 0;
  const numbered = lines.map((l) => ({ words: l.words.filter((w) => w.text && w.text.trim()).map((w) => ({ ...w, i: i++ })) }));
  const rows = buildRows(numbered);
  return {
    words: numbered.flatMap((l) => l.words),
    rows,
    breaks: paragraphBreaks(rows),
    text: layoutText(rows),
    table: detectTable(rows),
    stats: pageStats(numbered),
  };
}
