import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRows, detectTable, isNumeric, layoutPage, layoutText, pageStats } from "../static/js/layout.js";

// Word helper: text at x0..x1 on a line from y0 to y0 + h.
const w = (text, x0, x1, y0, h = 20, confidence = 90) => ({ text, bbox: { x0, x1, y0, y1: y0 + h }, confidence });
const line = (...words) => ({ words });

// A receipt as Tesseract tends to return it: the price column comes back as separate lines.
const receipt = [
  line(w("KEDAI", 100, 180, 10), w("MAKAN", 190, 280, 10), w("SELERA", 290, 400, 10)),
  line(w("Nasi", 20, 60, 100), w("Lemak", 68, 140, 100)),
  line(w("Teh", 20, 55, 130), w("Tarik", 63, 120, 130)),
  line(w("Kopi", 20, 62, 160), w("O", 70, 82, 160)),
  line(w("TOTAL", 20, 80, 220)),
  line(w("5.50", 400, 450, 101)),
  line(w("2.00", 400, 450, 131, 20, 41)),
  line(w("2.50", 400, 450, 161)),
  line(w("RM", 380, 400, 220), w("7.50", 405, 450, 220)),
];

test("rows: lines at the same height merge, even from separate blocks", () => {
  const rows = buildRows(receipt);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.cells.map((c) => c.text)), [
    ["KEDAI MAKAN SELERA"],
    ["Nasi Lemak", "5.50"],
    ["Teh Tarik", "2.00"],
    ["Kopi O", "2.50"],
    ["TOTAL", "RM 7.50"],
  ]);
});

test("rows: closely stacked lines that overlap sideways stay separate", () => {
  const rows = buildRows([line(w("first", 20, 200, 100)), line(w("second", 30, 180, 110))]);
  assert.equal(rows.length, 2);
});

test("text: tab between cells, blank line where the gap is well above the usual line spacing", () => {
  assert.equal(layoutText(buildRows(receipt)), "KEDAI MAKAN SELERA\n\nNasi Lemak\t5.50\nTeh Tarik\t2.00\nKopi O\t2.50\n\nTOTAL\tRM 7.50");
});

test("cells: a wide monospace word space does not split a cell", () => {
  // Courier at ~34 px: about 20 px per character, and a 31 px gap after "No."
  const rows = buildRows([line(w("No.", 20, 72, 10, 24), w("12,", 103, 160, 10, 24), w("Jalan", 182, 280, 10, 24))]);
  assert.deepEqual(rows[0].cells.map((c) => c.text), ["No. 12, Jalan"]);
});

test("text: PDF runs split mid-word join without a space", () => {
  const rows = buildRows([line(w("Invo", 20, 60, 10), w("ice", 60.5, 90, 10), w("no.", 98, 120, 10))]);
  assert.equal(layoutText(rows), "Invoice no.");
});

test("table: receipt items become two columns, amounts marked numeric", () => {
  const table = detectTable(buildRows(receipt));
  assert.equal(table.columns, 2);
  assert.deepEqual(table.rows, [["Nasi Lemak", "5.50"], ["Teh Tarik", "2.00"], ["Kopi O", "2.50"], ["TOTAL", "RM 7.50"]]);
  assert.deepEqual(table.numeric, [false, true]);
});

test("table: a row with a missing cell keeps its value in the right column", () => {
  const rows = buildRows([
    line(w("Item", 20, 80, 10), w("Qty", 200, 240, 10), w("Price", 400, 460, 10)),
    line(w("Pen", 20, 60, 40), w("2", 210, 222, 40), w("3.00", 410, 460, 40)),
    line(w("Paper", 20, 90, 70), w("10.00", 400, 460, 70)),
  ]);
  const table = detectTable(rows);
  assert.equal(table.columns, 3);
  assert.deepEqual(table.rows[2], ["Paper", "", "10.00"]);
});

test("table: a two-part line above the header stays out, totals below stay in", () => {
  const rows = buildRows([
    line(w("Billed", 20, 80, 10), w("to", 88, 110, 10), w("Date", 400, 460, 10)),
    line(w("Item", 20, 80, 50), w("Qty", 200, 240, 50), w("Price", 400, 460, 50)),
    line(w("Pen", 20, 60, 80), w("2", 210, 222, 80), w("3.00", 410, 460, 80)),
    line(w("Ink", 20, 60, 110), w("1", 210, 222, 110), w("9.00", 410, 460, 110)),
    line(w("Total", 20, 80, 140), w("12.00", 400, 460, 140)),
  ]);
  const table = detectTable(rows);
  assert.deepEqual(table.rows, [["Item", "Qty", "Price"], ["Pen", "2", "3.00"], ["Ink", "1", "9.00"], ["Total", "", "12.00"]]);
  // Where each row's cells landed, for lining up the text view.
  assert.deepEqual([table.from, table.to], [1, 4]);
  assert.deepEqual(table.cols, [[0, 1, 2], [0, 1, 2], [0, 1, 2], [0, 2]]);
});

test("table: none for plain paragraphs", () => {
  const rows = buildRows([
    line(w("Dear", 20, 70, 10), w("Sir,", 78, 120, 10)),
    line(w("Thank", 20, 80, 40), w("you", 88, 120, 40), w("for", 128, 160, 40), w("your", 168, 210, 40), w("letter.", 218, 280, 40)),
  ]);
  assert.equal(detectTable(rows), null);
});

test("table: none for two columns of prose", () => {
  const prose = "the quick brown fox jumps over the lazy dog".split(" ");
  const col = (x, y) => prose.map((t, i) => w(t, x + i * 40, x + i * 40 + 34, y));
  const rows = buildRows([0, 30, 60, 90].flatMap((y) => [line(...col(20, y)), line(...col(600, y))]));
  assert.equal(detectTable(rows), null);
});

test("numeric: amounts, counts and percentages", () => {
  for (const s of ["5.50", "RM 12.00", "RM5", "-2.00", "(3.00)", "1,234.56", "12%", "x2", "$4", "MYR 10"]) assert.ok(isNumeric(s), s);
  for (const s of ["Nasi Lemak", "TOTAL", "No. 5 Jalan", ""]) assert.ok(!isNumeric(s), s);
});

test("stats: mean confidence and doubtful words; null when the engine has no scores", () => {
  assert.deepEqual(pageStats(receipt), { words: 15, doubtful: 1, confidence: 87 });
  assert.deepEqual(pageStats([line({ text: "Hello", bbox: { x0: 0, y0: 0, x1: 10, y1: 10 }, confidence: null })]),
    { words: 1, doubtful: null, confidence: null });
});

test("layoutPage: words are numbered in reading order of the engine and blanks dropped", () => {
  const page = layoutPage([line(w("a", 0, 10, 0), w(" ", 12, 14, 0), w("b", 20, 30, 0))]);
  assert.deepEqual(page.words.map((x) => [x.text, x.i]), [["a", 0], ["b", 1]]);
  assert.equal(page.text, "a b");
});
