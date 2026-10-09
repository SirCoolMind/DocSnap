// Local static server: serves static/ at http://localhost:8757. start.bat runs it on Windows.
// No dependencies. Workers, ES modules and WASM need http(s), so opening index.html from disk does not work.
//
//   node tools/serve.mjs [port] [--open]
//
// --open opens DocSnap in the default browser once it is up. If DocSnap is already running on the
// port, it opens that one instead; if another program has the port, it tries the next few.

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../static", import.meta.url)));
const args = process.argv.slice(2);
const OPEN = args.includes("--open");
const PORT = Number(args.find((a) => /^\d+$/.test(a)) || process.env.PORT || 8757);
const TRIES = 10;

// Explicit types: Windows' registry can map .js to text/plain, which breaks module scripts.
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",          // traineddata.gz: Tesseract unzips it itself, so no Content-Encoding
  ".bcmap": "application/octet-stream",
  ".pfb": "application/octet-stream",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
});

function openBrowser(url) {
  const [cmd, cmdArgs] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin" ? ["open", [url]]
    : ["xdg-open", [url]];
  spawn(cmd, cmdArgs, { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

async function isDocSnap(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(2000) });
    return (await res.text()).includes("<title>DocSnap</title>");
  } catch {
    return false;
  }
}

// One handler for whichever port finally works (listen() callbacks of failed tries would also fire).
let onError = null;
server.on("listening", () => {
  server.off("error", onError);
  const url = `http://localhost:${server.address().port}`;
  console.log(`DocSnap: ${url}`);
  if (OPEN) openBrowser(url);
});

function listen(port, triesLeft) {
  onError = async (err) => {
    if (err.code !== "EADDRINUSE") {
      console.error(`Couldn't start DocSnap: ${err.message}`);
      process.exit(1);
    }
    if (await isDocSnap(port)) {
      console.log(`DocSnap is already running at http://localhost:${port}${OPEN ? ", so that one opens." : ""}`);
      if (OPEN) openBrowser(`http://localhost:${port}`);
      process.exit(0);
    }
    if (triesLeft <= 1) {
      console.error(`Ports ${PORT} to ${port} are all in use. Pick a free one: node tools/serve.mjs <port>`);
      process.exit(1);
    }
    // The browser keeps the Enhanced download per address, so a new port means downloading it again there.
    console.log(`Port ${port} is used by another program; trying ${port + 1}.`);
    listen(port + 1, triesLeft - 1);
  };
  server.once("error", onError);
  server.listen(port);
}

listen(PORT, TRIES);
