// Regenerates the image and PDF fixtures in tests/fixtures/ from receipt.html and invoice.html.
// Needs Playwright with Chromium, which DocSnap itself does not use:
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/make-fixtures.mjs [out-dir]
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const SRC = fileURLToPath(new URL("../tests/fixtures/", import.meta.url));
const OUT = process.argv[2] || SRC;
const src = (name) => pathToFileURL(join(SRC, name)).href;
const out = (name) => join(OUT, name);

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("Playwright isn't installed. Run: npm install --no-save playwright && npx playwright install chromium");
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1800 } });

// A clean scan: the receipt at 2x.
await page.goto(src("receipt.html"));
await page.addStyleTag({ content: "body{zoom:2}" });
await page.locator("#doc").screenshot({ path: out("receipt.png") });

// A phone-photo look: tilted paper on a table, soft focus, uneven light.
await page.addStyleTag({ content: `
  body{zoom:1;background:#7d7469;padding:60px 80px}
  #doc{transform:rotate(-2.2deg);box-shadow:0 8px 30px rgba(0,0,0,.45);background:#f3efe6;filter:blur(.5px) contrast(.92)}
  #doc::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.18));pointer-events:none}
  #doc{position:relative}` });
await page.addStyleTag({ content: "body{zoom:1.6}" });
await page.screenshot({ path: out("receipt-photo.jpg"), type: "jpeg", quality: 78, clip: { x: 0, y: 0, width: 1000, height: 1600 } });

// The photo saved on its side, as phones do: a quarter turn anticlockwise and a little more, so the
// lines also sit about 4 degrees off level once it is turned back.
await page.setContent(`<html><body style="margin:0">
  <div id="side" style="position:relative;width:1660px;height:1080px;overflow:hidden;background:#7d7469">
    <img src="${pathToFileURL(out("receipt-photo.jpg")).href}"
      style="position:absolute;left:330px;top:-260px;width:1000px;height:1600px;transform:rotate(-92deg)">
  </div></body></html>`);
await page.waitForLoadState("load");
await page.locator("#side").screenshot({ path: out("receipt-sideways.jpg"), type: "jpeg", quality: 82 });

// A PDF with a real text layer.
await page.goto(src("invoice.html"));
await page.pdf({ path: out("invoice.pdf"), format: "A4", printBackground: true });

// A "scanned" PDF: the receipt image alone on a page, no text layer.
await page.setContent(`<html><head><style>@page{size:A4;margin:15mm}body{margin:0}img{width:110mm}</style></head>
  <body><img src="${pathToFileURL(out("receipt.png")).href}"></body></html>`);
await page.waitForLoadState("load");
await page.pdf({ path: out("receipt-scan.pdf"), format: "A4" });

await browser.close();
console.log(`Wrote receipt.png, receipt-photo.jpg, receipt-sideways.jpg, invoice.pdf and receipt-scan.pdf to ${OUT}`);
