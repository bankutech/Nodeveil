import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
// Locate cached Playwright from global/local cache if present, or skip cleanly.
let playwright;
try {
  playwright = require("playwright");
} catch {
  try {
    playwright = require(path.join(process.env.LOCALAPPDATA || "", "npm-cache", "_npx", "node_modules", "playwright"));
  } catch {
    console.log("PLAYWRIGHT_MODULE_UNAVAILABLE");
    process.exit(0);
  }
}

const distDir = path.resolve("apps/web/dist-demo");
const outDir = path.resolve("artifacts/screenshots");
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".json": "application/json",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(distDir, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await playwright.chromium.launch({ headless: true });
const errors = [];

const viewports = [
  { name: "1440", width: 1440, height: 900 },
  { name: "1280", width: 1280, height: 800 },
  { name: "390", width: 390, height: 844 },
];

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`[${vp.name}] pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[${vp.name}] console.error: ${msg.text()}`);
  });

  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  await page.screenshot({ path: path.join(outDir, `landing-${vp.name}.png`), fullPage: true });
  console.log(`landing-${vp.name}: overflow=${overflowHome}`);

  await page.goto(`${baseUrl}/demo`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  const overflowDemo = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  await page.screenshot({ path: path.join(outDir, `demo-${vp.name}.png`), fullPage: true });
  console.log(`demo-${vp.name}: overflow=${overflowDemo}`);

  await context.close();
}

await browser.close();
server.close();
console.log(`E2E_ERRORS=${errors.length}`);
for (const e of errors) console.error(e);
if (errors.length > 0) process.exit(1);
