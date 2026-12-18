// Render PNG versions of the brand SVGs with the pre-installed Chromium (Playwright).
// Usage (from repo root): node scripts/brand/render_pngs.mjs
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(import.meta.dirname, "../..");
const brand = path.join(root, "public/brand");

// [source svg, output png, width, height | null (keep ratio), background]
const jobs = [
  ["raves-logo.svg", "png/raves-logo.png", 1400, null, "transparent"],
  ["raves-logo.svg", "png/raves-logo-on-black.png", 1600, null, "#0B0B0F", 0.12],
  ["raves-logo-white.svg", "png/raves-logo-white.png", 1400, null, "transparent"],
  ["raves-logo-black.svg", "png/raves-logo-black.png", 1400, null, "transparent"],
  ["raves-icon.svg", "png/raves-icon-512.png", 512, 512, "transparent", 0.1],
  ["raves-app-icon.svg", "png/raves-app-icon-1024.png", 1024, 1024],
  ["raves-app-icon.svg", "png/raves-app-icon-512.png", 512, 512],
  ["raves-app-icon.svg", "png/raves-app-icon-192.png", 192, 192],
  ["raves-app-icon-rounded.svg", "png/raves-app-icon-rounded-512.png", 512, 512, "transparent"],
  ["raves-app-icon.svg", "../../src/app/apple-icon.png", 180, 180],
  ["raves-app-icon-maskable.svg", "png/raves-app-icon-maskable-512.png", 512, 512],
  ["raves-app-icon-maskable.svg", "png/raves-app-icon-maskable-192.png", 192, 192],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await mkdir(path.join(brand, "png"), { recursive: true });

for (const [src, out, w, h, bg = "transparent", pad = 0] of jobs) {
  const svg = await readFile(path.join(brand, src), "utf8");
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  const ratio = Number(vb[2]) / Number(vb[1]);
  const inner = w * (1 - pad * 2);
  const innerH = h ? Math.min(h * (1 - pad * 2), inner * ratio) : inner * ratio;
  const innerW = innerH / ratio;
  const height = h ?? Math.round(innerH + w * pad * 2);
  await page.setViewportSize({ width: w, height });
  const sized = svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${innerW}" height="${innerH}"`);
  await page.setContent(
    `<html><body style="margin:0;width:${w}px;height:${height}px;display:grid;place-items:center;background:${bg}">${sized}</body></html>`,
  );
  const buf = await page.screenshot({ omitBackground: bg === "transparent", clip: { x: 0, y: 0, width: w, height } });
  await writeFile(path.join(brand, out), buf);
  console.log("wrote", out, `${w}x${height}`);
}
await browser.close();
