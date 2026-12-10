// Which way up a page is, and how far its lines tilt. Phones often save a photo of a receipt sideways
// or upside down, and a receipt held by hand is rarely square to the camera. Neither engine reads
// sideways text, and a few degrees of tilt make Tesseract run neighbouring lines together.
//   - Direction of the lines: letters sit closer to their neighbours along a line than to the lines
//     above and below.
//   - Which end is up: a strip of the page is read both ways round; the way that gives real words wins.
//   - Tilt: the angle that lines the letters' bottoms up into the fewest, fullest rows.
// The same letter shapes also say where on the page the text is, which the Enhanced engine crops to.
// The shape analysis is pure, so node --test covers it; the functions that take a canvas need a browser.

const ANALYSIS_SIDE = 1200;   // the page is judged at this size: enough for letter shapes, and quick
const MIN_LETTERS = 30;       // fewer letter-like shapes than this is too little text to judge
const AXIS_MARGIN = 2;        // one direction has to win the neighbour vote by this factor
const STRIP_LINES = 8;        // the strip reaches this many letter heights above and below its centre
const PROBE_LETTER = 40;      // a strip with taller letters is scaled down to this before reading
const SURE = 40;              // this many confidently read characters settles it without a second look
const MAX_TILT = 10;          // tilts are looked for up to this many degrees either way...
const TILT_STEP = 0.25;       // ...in steps this fine
const MIN_TILT = 2.5;         // Tesseract copes with less, and straightening would only soften the image

// The tilts tried, smallest first (0, 0.25, -0.25, 0.5...), so on a tie the smaller one wins.
const TILTS = [0];
for (let deg = TILT_STEP; deg <= MAX_TILT; deg += TILT_STEP) TILTS.push(deg, -deg);

// ---- shapes ---------------------------------------------------------------------------------

// Ink: pixels clearly darker than the average around them, so shadows and tinted paper don't count.
// `gray` is one byte per pixel, row by row; returns 1 for ink and 0 for paper.
export function inkMask(gray, width, height) {
  const w1 = width + 1;
  const sums = new Float64Array(w1 * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x];
      sums[(y + 1) * w1 + x + 1] = sums[y * w1 + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.max(width, height) / 50));
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width, x + r + 1);
      const mean = (sums[y1 * w1 + x1] - sums[y0 * w1 + x1] - sums[y1 * w1 + x0] + sums[y0 * w1 + x0]) / ((y1 - y0) * (x1 - x0));
      if (mean - gray[y * width + x] > Math.max(12, mean * 0.15)) mask[y * width + x] = 1;
    }
  }
  return mask;
}

// Connected patches of ink (touching sideways or diagonally), as boxes { x0, y0, x1, y1, n } with n
// the number of ink pixels. x1 and y1 are exclusive.
export function shapes(mask, width, height) {
  const seen = new Uint8Array(width * height);
  const stack = [];
  const out = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let x0 = width, y0 = height, x1 = 0, y1 = 0, n = 0;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % width;
      const y = (p - x) / width;
      n++;
      if (x < x0) x0 = x;
      if (x >= x1) x1 = x + 1;
      if (y < y0) y0 = y;
      if (y >= y1) y1 = y + 1;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          const q = yy * width + xx;
          if (mask[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
        }
      }
    }
    out.push({ x0, y0, x1, y1, n });
  }
  return out;
}

const middle = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const centreOf = (b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
// The size of a letter: the upper quartile, as the dashes of a ruled line or a row of dots can
// outnumber the letters on a receipt.
const letterSize = (sizes) => at([...sizes].sort((a, b) => a - b), 0.75);

// Shapes the size and build of a letter or digit: not specks, not rules or borders, not pictures.
function letterShapes(boxes, width, height) {
  const long = Math.max(width, height);
  return boxes.filter((b) => {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    return b.n >= 6 && Math.max(w, h) >= 3 && w <= long / 12 && h <= long / 12 && Math.max(w / h, h / w) <= 8;
  });
}

// For each point, the indices of the points in the square cells around it, so neighbours are found
// without comparing every pair. Anything within `cell` of a point is among them.
function nearby(pts, cell) {
  const grid = new Map();
  const key = (gx, gy) => gx * 65536 + gy;
  pts.forEach((p, i) => {
    const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  });
  return (p) => {
    const gx = Math.floor(p.x / cell);
    const gy = Math.floor(p.y / cell);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(...(grid.get(key(gx + dx, gy + dy)) || []));
    return out;
  };
}

// Which way the text lines run. Each letter-sized shape votes for the direction of its nearest
// neighbour. Returns null when there are too few letters or no clear winner, otherwise
//   { vertical, size, centre: { x, y }, span: [from, to], letters }
// where `size` is the usual letter height, `span` where the letters start and end along the lines,
// and `letters` the boxes that counted as letters.
export function textLines(boxes, width, height) {
  const letters = letterShapes(boxes, width, height);
  if (letters.length < MIN_LETTERS) return null;

  const pts = letters.map(centreOf);
  const around = nearby(pts, Math.max(4, 2 * letterSize(letters.map((b) => Math.max(b.x1 - b.x0, b.y1 - b.y0)))));
  let across = 0;
  let down = 0;
  pts.forEach((p, i) => {
    let best = -1;
    let bestDist = Infinity;
    for (const j of around(p)) {
      const d = (pts[j].x - p.x) ** 2 + (pts[j].y - p.y) ** 2;
      if (j !== i && d < bestDist) { best = j; bestDist = d; }
    }
    if (best < 0) return;
    const angle = Math.abs(Math.atan2(pts[best].y - p.y, pts[best].x - p.x)) * 180 / Math.PI;
    const tilt = angle > 90 ? 180 - angle : angle;   // 0 = side by side, 90 = one above the other
    if (tilt < 25) across++;
    else if (tilt > 65) down++;
  });
  if (across + down < MIN_LETTERS / 2 || Math.max(across, down) < AXIS_MARGIN * Math.min(across, down)) return null;

  const vertical = down > across;
  const along = pts.map((p) => (vertical ? p.y : p.x)).sort((a, b) => a - b);
  return {
    vertical,
    size: letterSize(letters.map((b) => (vertical ? b.x1 - b.x0 : b.y1 - b.y0))),
    centre: { x: middle(pts.map((p) => p.x)), y: middle(pts.map((p) => p.y)) },
    span: [at(along, 0.02), at(along, 0.98)],
    letters,
  };
}

// Where the text is on an upright page: { x0, y0, x1, y1 } around the letters that sit among others,
// with two letter heights to spare, or null when that is most of the page anyway (or there's too
// little text to say). A shape counts when two others sit within three of its own sizes: letters in
// a line do, a lone speck of table or carpet that looks like a letter doesn't.
export function textArea(boxes, width, height) {
  const letters = letterShapes(boxes, width, height);
  if (letters.length < MIN_LETTERS) return null;
  const size = letterSize(letters.map((b) => b.y1 - b.y0));
  const pts = letters.map(centreOf);
  const around = nearby(pts, 3 * size);
  const inText = letters.filter((b, i) => {
    const reach = 3 * Math.max(b.x1 - b.x0, b.y1 - b.y0);
    return around(pts[i]).filter((j) => j !== i && Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y) <= reach).length >= 2;
  });
  if (inText.length < MIN_LETTERS) return null;
  const area = {
    x0: Math.max(0, Math.min(...inText.map((b) => b.x0)) - 2 * size),
    y0: Math.max(0, Math.min(...inText.map((b) => b.y0)) - 2 * size),
    x1: Math.min(width, Math.max(...inText.map((b) => b.x1)) + 2 * size),
    y1: Math.min(height, Math.max(...inText.map((b) => b.y1)) + 2 * size),
  };
  return (area.x1 - area.x0) * (area.y1 - area.y0) > 0.8 * width * height ? null : area;
}

// Share of the points that lie inside at least one of the boxes; 1 when there are no points.
export function coverage(points, boxes) {
  if (!points.length) return 1;
  const inside = points.filter((p) => boxes.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1));
  return inside.length / points.length;
}

// Boxes on a width x height page, placed where they land once the page turns clockwise by 90, 180 or 270.
export function turnBoxes(boxes, width, height, turn) {
  const move = {
    0: (x, y) => [x, y],
    90: (x, y) => [height - y, x],
    180: (x, y) => [width - x, height - y],
    270: (x, y) => [y, width - x],
  }[turn];
  return boxes.map((b) => {
    const [ax, ay] = move(b.x0, b.y0);
    const [bx, by] = move(b.x1, b.y1);
    return { ...b, x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
  });
}

// How far upright lines of letters tilt, in degrees; positive when they run down to the right (y points
// down). Each candidate angle sorts the letters' bottoms into bands a third of a letter high, and the
// angle that packs them into the fullest bands (the largest sum of squared counts) wins. The bands are
// laid twice, the second set half a band lower, so a line that happens to straddle a band edge at the
// right angle doesn't lose to a wrong angle that happens to fit.
export function tiltOf(letters, size) {
  const band = Math.max(1, size / 3);
  let best = 0;
  let bestScore = -1;
  for (const deg of TILTS) {
    const sin = Math.sin((deg * Math.PI) / 180);
    const cos = Math.cos((deg * Math.PI) / 180);
    let score = 0;
    for (const shift of [0, 0.5]) {
      const counts = new Map();
      for (const b of letters) {
        const k = Math.floor((b.y1 * cos - ((b.x0 + b.x1) / 2) * sin) / band + shift);
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      for (const c of counts.values()) score += c * c;
    }
    if (score > bestScore) { best = deg; bestScore = score; }
  }
  return best;
}

// ---- canvases (browser only) ------------------------------------------------------------------

function canvasOf(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

// A copy of the canvas turned clockwise by `degrees`, on white, just big enough to hold all of it.
export function rotateCanvas(canvas, degrees) {
  const r = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(r));
  const sin = Math.abs(Math.sin(r));
  const out = canvasOf(canvas.width * cos + canvas.height * sin, canvas.width * sin + canvas.height * cos);
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = "high";
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(r);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

function grayOf(canvas) {
  const scale = Math.min(1, ANALYSIS_SIDE / Math.max(canvas.width, canvas.height));
  const small = canvasOf(canvas.width * scale, canvas.height * scale);
  const ctx = small.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  const rgba = ctx.getImageData(0, 0, small.width, small.height).data;
  const gray = new Uint8Array(small.width * small.height);
  for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  return { gray, width: small.width, height: small.height, scale };
}

// A band of a few lines across the middle of the text, in page pixels, with letters no taller than PROBE_LETTER.
function stripOf(canvas, lines, scale) {
  const size = lines.size / scale;
  const reach = STRIP_LINES * size;
  const from = lines.span[0] / scale - 2 * size;
  const to = lines.span[1] / scale + 2 * size;
  const cx = lines.centre.x / scale;
  const cy = lines.centre.y / scale;
  let [x0, x1, y0, y1] = lines.vertical ? [cx - reach, cx + reach, from, to] : [from, to, cy - reach, cy + reach];
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(canvas.width, Math.ceil(x1));
  y1 = Math.min(canvas.height, Math.ceil(y1));
  const k = Math.min(1, PROBE_LETTER / size);
  const strip = canvasOf((x1 - x0) * k, (y1 - y0) * k);
  const ctx = strip.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, strip.width, strip.height);
  return strip;
}

// The centres of the letters on an upright canvas, in its own pixels. Dashes and dots (under half a
// letter high) are left out: a reading can rightly skip a ruled line, but not a line of words.
export function letterCentresOf(canvas) {
  const { gray, width, height, scale } = grayOf(canvas);
  const letters = letterShapes(shapes(inkMask(gray, width, height), width, height), width, height);
  if (!letters.length) return [];
  const size = letterSize(letters.map((b) => b.y1 - b.y0));
  return letters.filter((b) => b.y1 - b.y0 >= size / 2).map((b) => {
    const c = centreOf(b);
    return { x: c.x / scale, y: c.y / scale };
  });
}

// The area of an upright canvas that holds text, in its own pixels, or null when that is most of it.
export function textAreaOf(canvas) {
  const { gray, width, height, scale } = grayOf(canvas);
  const area = textArea(shapes(inkMask(gray, width, height), width, height), width, height);
  if (!area) return null;
  return {
    x0: Math.max(0, Math.floor(area.x0 / scale)),
    y0: Math.max(0, Math.floor(area.y0 / scale)),
    x1: Math.min(canvas.width, Math.ceil(area.x1 / scale)),
    y1: Math.min(canvas.height, Math.ceil(area.y1 / scale)),
  };
}

// How far to turn the page clockwise, in degrees, so its text reads upright and level: a quarter turn
// or more for a page on its side or upside down, give or take a few degrees for a tilt.
// `legibility(canvas)` scores how much of a canvas reads as real words (Standard engine).
export async function uprightAngle(canvas, legibility) {
  const { gray, width, height, scale } = grayOf(canvas);
  const lines = textLines(shapes(inkMask(gray, width, height), width, height), width, height);
  if (!lines) return 0;
  const turn = await quarterTurns(canvas, lines, scale, legibility);
  const tilt = tiltOf(turnBoxes(lines.letters, width, height, turn), lines.size);
  return Math.abs(tilt) >= MIN_TILT ? turn - tilt : turn;
}

// 0, 90, 180 or 270: the quarter turns that make the text read upright.
async function quarterTurns(canvas, lines, scale, legibility) {
  const strip = stripOf(canvas, lines, scale);
  const read = async (turn) => {
    const turned = turn ? rotateCanvas(strip, turn) : strip;
    const score = await legibility(turned);
    if (turned !== strip) turned.width = turned.height = 0;
    return score;
  };
  try {
    const first = lines.vertical ? 90 : 0;
    const a = await read(first);
    if (a >= SURE) return first;
    const b = await read(first + 180);
    // Sideways text has to turn one way or the other; an upright-looking page turns over only on clear evidence.
    if (lines.vertical) return b > a ? 270 : 90;
    return b >= 10 && b > 2 * a ? 180 : 0;
  } finally {
    strip.width = strip.height = 0;
  }
}
