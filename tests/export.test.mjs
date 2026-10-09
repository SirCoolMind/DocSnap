import { test } from "node:test";
import assert from "node:assert/strict";
import { baseName, documentText, toCSV } from "../static/js/export.js";
import { fitScale, kindOf, sizeLabel } from "../static/js/files.js";

test("csv: BOM, CRLF, quoting of commas, quotes and edge spaces", () => {
  const csv = toCSV([["Item", "Price"], ["Kopi, ais", '12" pizza'], [" padded", "5.50"]]);
  assert.equal(csv, '﻿Item,Price\r\n"Kopi, ais","12"" pizza"\r\n" padded",5.50\r\n');
});

test("csv: formula-looking cells are defused, plain numbers are not", () => {
  const csv = toCSV([["=HYPERLINK(1)", "-2.00", "+60", "@sum", "-x"]]);
  assert.equal(csv, "﻿'=HYPERLINK(1),-2.00,+60,'@sum,'-x\r\n");
});

test("document text: one page as is, several pages with headings", () => {
  const heading = (n) => `Page ${n}`;
  assert.equal(documentText([{ n: 1, text: "only" }], heading), "only");
  assert.equal(documentText([{ n: 1, text: "a" }, { n: 2, text: "b" }], heading), "Page 1\n\na\n\n\nPage 2\n\nb");
});

test("base name: extension dropped, unsafe characters replaced", () => {
  assert.equal(baseName("receipt march.jpg"), "receipt march");
  assert.equal(baseName('a:b*c?.pdf'), "a-b-c-");
  assert.equal(baseName(".png"), "document");
});

test("kind: images, PDFs, HEIC and the rest", () => {
  assert.equal(kindOf({ name: "a.JPG", type: "image/jpeg" }), "image");
  assert.equal(kindOf({ name: "scan", type: "application/pdf" }), "pdf");
  assert.equal(kindOf({ name: "IMG_0001.HEIC", type: "" }), "heic");
  assert.equal(kindOf({ name: "shot.webp", type: "" }), "image");
  assert.equal(kindOf({ name: "notes.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), null);
  assert.equal(kindOf({ name: "anim.svg", type: "image/svg+xml" }), null);
});

test("fit scale: only ever shrinks", () => {
  assert.equal(fitScale(1200, 800), 1);
  assert.equal(fitScale(8000, 6000), 0.5);
});

test("size label", () => {
  assert.equal(sizeLabel(820_000), "820 KB");
  assert.equal(sizeLabel(3_400_000), "3.4 MB");
  assert.equal(sizeLabel(387_000_000), "387 MB");
});
