import { test } from "node:test";
import assert from "node:assert/strict";
import { coverage, inkMask, shapes, textArea, textLines, tiltOf, turnBoxes } from "../static/js/upright.js";

// Letter boxes laid out in `rows` lines of `cols` letters, 8 x 12 px each, tilted by `deg` degrees.
function letters(rows, cols, deg = 0) {
  const slope = Math.tan((deg * Math.PI) / 180);
  const out = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const x0 = 20 + j * 11;
      const y1 = 40 + i * 24 + (x0 + 4) * slope;
      out.push({ x0, y0: y1 - 12, x1: x0 + 8, y1, n: 50 });
    }
  }
  return out;
}

test("ink: dark marks count, a shadow across the paper does not", () => {
  const width = 60;
  const height = 40;
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) gray[y * width + x] = 200 - Math.round((x * 80) / width);
  const mark = (x0, y0, value) => { for (let y = y0; y < y0 + 6; y++) for (let x = x0; x < x0 + 4; x++) gray[y * width + x] = value; };
  mark(10, 10, 40);
  mark(48, 20, 60);   // in the shadow, still ink
  const mask = inkMask(gray, width, height);
  const inked = [];
  mask.forEach((v, i) => { if (v) inked.push(i); });
  assert.equal(inked.length, 48);
  assert.ok(mask[12 * width + 11] && mask[22 * width + 50]);
});

test("shapes: touching pixels, diagonals included, make one box", () => {
  const width = 8;
  const height = 4;
  const mask = new Uint8Array(width * height);
  for (const [x, y] of [[1, 1], [2, 2], [5, 1], [5, 2], [6, 2]]) mask[y * width + x] = 1;
  assert.deepEqual(shapes(mask, width, height), [
    { x0: 1, y0: 1, x1: 3, y1: 3, n: 2 },
    { x0: 5, y0: 1, x1: 7, y1: 3, n: 3 },
  ]);
});

test("lines: letters side by side run across, the same page on its side runs down", () => {
  const flat = textLines(letters(10, 20), 400, 400);
  assert.equal(flat.vertical, false);
  assert.equal(flat.size, 12);
  assert.equal(flat.letters.length, 200);
  assert.ok(flat.span[0] <= 30 && flat.span[1] >= 220);

  const side = textLines(turnBoxes(letters(10, 20), 400, 400, 90), 400, 400);
  assert.equal(side.vertical, true);
  assert.equal(side.size, 12);
});

test("lines: too few letters, or shapes scattered every way, give no answer", () => {
  assert.equal(textLines(letters(2, 10), 400, 400), null);
  let seed = 7;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const scatter = Array.from({ length: 300 }, () => {
    const x0 = Math.floor(random() * 390);
    const y0 = Math.floor(random() * 390);
    return { x0, y0, x1: x0 + 6, y1: y0 + 6, n: 30 };
  });
  assert.equal(textLines(scatter, 400, 400), null);
});

test("text area: around the lines of letters with room to spare, ignoring a lone speck", () => {
  // 10 lines of 20 letters span x 20..237 and y 28..256; letters are 12 high, so 24 px to spare.
  const speck = { x0: 600, y0: 700, x1: 608, y1: 712, n: 50 };
  assert.deepEqual(textArea([...letters(10, 20), speck], 800, 800), { x0: 0, y0: 4, x1: 261, y1: 280 });
  // Text over most of the page: nothing to crop.
  assert.equal(textArea(letters(10, 20), 270, 290), null);
});

test("text area: ruled lines of small dashes, outnumbering the letters, don't shrink it", () => {
  const dashes = [];
  for (const y0 of [300, 320, 340]) for (let k = 0; k < 80; k++) dashes.push({ x0: 20 + k * 6, y0, x1: 28 + k * 6, y1: y0 + 3, n: 20 });
  assert.deepEqual(textArea([...letters(10, 20), ...dashes], 800, 800), { x0: 0, y0: 4, x1: 526, y1: 367 });
});

test("turned boxes land where the page turns them", () => {
  const box = { x0: 10, y0: 20, x1: 30, y1: 25, n: 1 };
  const at = (turn) => {
    const { x0, y0, x1, y1 } = turnBoxes([box], 100, 50, turn)[0];
    return [x0, y0, x1, y1];
  };
  assert.deepEqual(at(0), [10, 20, 30, 25]);
  assert.deepEqual(at(90), [25, 10, 30, 30]);
  assert.deepEqual(at(180), [70, 25, 90, 30]);
  assert.deepEqual(at(270), [20, 70, 25, 90]);
  // A quarter turn one way and three the other way round brings it back.
  assert.deepEqual(turnBoxes(turnBoxes([box], 100, 50, 90), 50, 100, 270)[0], box);
});

test("tilt: found to the nearest quarter degree either way, and none on a level page", () => {
  assert.equal(tiltOf(letters(12, 25), 12), 0);
  assert.ok(Math.abs(tiltOf(letters(12, 25, 3), 12) - 3) <= 0.25);
  assert.ok(Math.abs(tiltOf(letters(12, 25, -4.5), 12) + 4.5) <= 0.25);
});

test("coverage: the share of letters a reading's word boxes take in", () => {
  const points = [{ x: 5, y: 5 }, { x: 15, y: 5 }, { x: 25, y: 5 }, { x: 5, y: 30 }];
  assert.equal(coverage(points, [{ x0: 0, y0: 0, x1: 20, y1: 10 }]), 0.5);
  assert.equal(coverage(points, [{ x0: 0, y0: 0, x1: 30, y1: 10 }, { x0: 0, y0: 25, x1: 10, y1: 35 }]), 1);
  assert.equal(coverage([], []), 1);
});
