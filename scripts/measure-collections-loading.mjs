import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { resolve, extname, sep } from "node:path";
const baseline = process.argv.includes("--baseline");
const baselineRef = process.env.POG_BASELINE_REF || "8407df3"; // Live v125 before this change.
const changed = [
  "index.html",
  "style.css",
  "js/app.js",
  "js/rooms/collections.js",
  "js/rooms/collections-scene.js",
  "styles/collections.css",
  "data/collections.json",
];
const old = new Map(
  baseline
    ? changed.map((path) => [
        "/" + path,
        execFileSync("git", ["show", `${baselineRef}:${path}`]),
      ])
    : [],
);
// Serve the baseline git snapshot without browser route interception: HTML,
// imports, CSS, JSON, images and media all experience the same network throttle.
const root = process.cwd();
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".gltf": "model/gltf+json",
  ".glb": "model/gltf-binary",
};
const server = createServer(async (request, response) => {
  try {
    let pathname = decodeURIComponent(
      new URL(request.url, "http://localhost").pathname,
    );
    if (pathname === "/") pathname = "/index.html";
    const file = resolve(root, "." + pathname);
    if (!file.startsWith(root + sep)) throw new Error("Invalid path");
    const buffer = old.get(pathname),
      size = buffer ? buffer.length : (await fs.stat(file)).size;
    const headers = {
      "Content-Type": types[extname(file)] || "application/octet-stream",
      "Accept-Ranges": "bytes",
    };
    const range = request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    let start = 0,
      end = size - 1;
    if (range) {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), end) : end;
      if (start > end) {
        response.writeHead(416).end();
        return;
      }
      headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    }
    headers["Content-Length"] = end - start + 1;
    response.writeHead(range ? 206 : 200, headers);
    if (buffer) response.end(buffer.subarray(start, end + 1));
    else createReadStream(file, { start, end }).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const baseURL = `http://127.0.0.1:${server.address().port}`;
const results = [];
for (const mobile of [false, true]) {
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (mobile) {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  let bytes = 0,
    collectionBytes = 0,
    usable;
  const requests = new Map();
  cdp.on("Network.requestWillBeSent", (e) =>
    requests.set(e.requestId, e.request.url),
  );
  cdp.on("Network.dataReceived", (e) => {
    bytes += e.encodedDataLength;
    const u = requests.get(e.requestId) || "";
    if (/\/collections\/|BACKGROUND_VIDEO1/.test(u))
      collectionBytes += e.encodedDataLength;
  });
  await p.exposeFunction("recordUsable", (time) => {
    usable = {
      timeMs: Math.round(time),
      bytesBeforeUsable: bytes,
      collectionsBytesBeforeUsable: collectionBytes,
    };
  });
  await p.addInitScript(() => {
    const check = () => {
      const cards = [
          ...document.querySelectorAll(
            ".collections-model-groups .collections-model-card",
          ),
        ],
        veil = document.querySelector("#room-transition");
      if (
        cards.length === 8 &&
        getComputedStyle(cards[0]).visibility === "visible" &&
        cards.every((c) =>
          [...c.querySelectorAll("img")].every(
            (i) => i.complete && i.naturalWidth > 0,
          ),
        ) &&
        veil &&
        getComputedStyle(veil).visibility === "hidden"
      ) {
        window.recordUsable(performance.now());
        return;
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
  await p.goto(baseURL + "/#/collections", {
    waitUntil: "domcontentloaded",
  });
  const deadline = Date.now() + 90000;
  while (!usable && Date.now() < deadline) await p.waitForTimeout(100);
  if (!usable) throw new Error("Cards did not become usable");
  results.push({
    mode: baseline ? "before" : "after",
    device: mobile
      ? "390px mobile, 4Mbps / 150ms / 4x CPU"
      : "1440px desktop, unthrottled",
    ...usable,
  });
  console.log(results.at(-1));
  await b.close();
}
await fs.writeFile(
  `tmp/collections-${baseline ? "before" : "after"}-metrics.json`,
  JSON.stringify(results, null, 2),
);

await new Promise((resolve) => server.close(resolve));
