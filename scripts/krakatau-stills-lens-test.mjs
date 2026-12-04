// usage: node scripts/krakatau-stills.mjs <outPrefix> <frame,frame,...> [scale]
// Linux adaptation of templates/scripts/bridge-stills.mjs (Remotion bundled chrome-headless-shell, swangle).
// Variant for composition "KrakatauShort" (registered in src/Root.tsx).
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";
const remTmp = process.env.REMOTION_TMP || path.resolve("..", "work", "remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const [prefix, frames, scale = "0.5"] = process.argv.slice(2);
const found = globSync("node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell");
const browserExecutable = found[0];
console.log("browser:", browserExecutable);
const chromiumOptions = { gl: "swangle", flags: { "enable-unsafe-swiftshader": true, "disable-dev-shm-usage": true } };
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const dpr = process.env.BRIDGE_DPR ? Number(process.env.BRIDGE_DPR) : undefined;
const lensOff = process.env.LENS_OFF === "1"; // D7a DOF test: LENS_OFF=1 -> post.lens=false (matikan LensBlur pre+main, Krakatau.tsx:30/77-78)
const inputProps = (dpr || lensOff) ? { post: { ...(dpr ? { dpr } : {}), ...(lensOff ? { lens: false } : {}) } } : undefined;
console.log("inputProps:", JSON.stringify(inputProps));
const composition = await selectComposition({ serveUrl, id: "KrakatauShort", browserExecutable, chromiumOptions, inputProps });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 95, scale: Number(scale), browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, onBrowserLog, inputProps });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
