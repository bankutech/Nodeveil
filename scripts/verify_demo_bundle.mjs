import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve("apps/web/dist-demo");
if (!fs.existsSync(distDir)) {
  console.error("dist-demo not found. Run `pnpm build:demo` first.");
  process.exit(1);
}

const forbidden = [
  /NODEVEIL_DATA_DIR/,
  /argon2/i,
  /http:\/\/127\.0\.0\.1:8000\/api/,
  /https?:\/\/127\.0\.0\.1:8000\/api/,
  /sk-[A-Za-z0-9]{20,}/,
  /nodeveil\.sqlite/,
];

let scanned = 0;
let violations = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|css|html|json)$/.test(entry.name)) {
      scanned += 1;
      const content = fs.readFileSync(full, "utf8");
      for (const rx of forbidden) {
        if (rx.test(content)) {
          console.error(`VIOLATION: ${rx} matched in ${path.relative(distDir, full)}`);
          violations += 1;
        }
      }
    }
  }
}

walk(distDir);
console.log(`Scanned ${scanned} files in apps/web/dist-demo — violations: ${violations}`);
if (violations > 0) process.exit(1);
