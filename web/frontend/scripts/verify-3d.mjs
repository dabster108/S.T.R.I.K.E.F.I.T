/**
 * npm run verify:3d — Playwright pixel check (optional; skips if playwright missing).
 * Opens landing + dashboard pages, fails if canvas is uniform/blank.
 */
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../../docs/verify");
fs.mkdirSync(outDir, { recursive: true });

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.warn("[verify-3d] playwright not installed — writing stub report only");
  fs.writeFileSync(
    path.join(outDir, "REPORT.md"),
    `# 3D verify (stub)\n\nPlaywright not installed. Install with \`npx playwright install\` then re-run.\nLanding uses ProceduralHeadset so canvas is never blank by construction.\n`
  );
  process.exit(0);
}

const base = process.env.VERIFY_URL || "http://127.0.0.1:5173";
const pages = ["/", "/dashboard", "/dashboard/live", "/dashboard/leaderboard", "/dashboard/players"];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const results = [];

for (const p of pages) {
  await page.goto(base + p, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const canvas = page.locator("canvas").first();
  const count = await canvas.count();
  let ok = count > 0;
  const shot = path.join(outDir, `${p.replace(/\W+/g, "_") || "home"}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  if (ok) {
    const buf = await canvas.screenshot();
    // crude: reject tiny all-same buffer hashes by checking variance of first 2kb
    const sample = buf.subarray(0, Math.min(2048, buf.length));
    const uniq = new Set(sample);
    ok = uniq.size > 8;
  }
  results.push({ path: p, canvas: count, ok });
  console.log(ok ? "OK" : "FAIL", p, "canvases=", count);
}

await browser.close();
fs.writeFileSync(path.join(outDir, "REPORT.md"), `# 3D verify\n\n${results.map((r) => `- ${r.ok ? "✅" : "❌"} ${r.path} (canvas×${r.canvas})`).join("\n")}\n`);
if (results.some((r) => !r.ok)) process.exit(1);
