// usage: node scripts/krakatau-stills-reuse.mjs <serveUrlDir> <outPrefix> <frame,frame,...> [scale]
// Reuses an already-built Remotion bundle (e.g. work/remotion-tmp/remotion-webpack-bundle-XXX)
// instead of re-bundling — used when EDQUOT makes the ~54 MB bundle write fail.
// The bundle MUST be built from the CURRENT code (no code changes since it was built).
// Copy of krakatau-stills.mjs with the bundle() call replaced by a serveUrl argument.
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";
const remTmp = process.env.REMOTION_TMP || path.resolve("..", "work", "remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;
const { selectComposition, renderStill } = await import("@remotion/renderer");
const [serveUrlArg, prefix, frames, scale = "0.5"] = process.argv.slice(2);
if (!serveUrlArg || !prefix || !frames) {
  console.error("usage: node scripts/krakatau-stills-reuse.mjs <serveUrlDir> <outPrefix> <frame,frame,...> [scale]");
  process.exit(2);
}
const serveUrl = path.resolve(serveUrlArg);
const found = globSync("node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell");
const browserExecutable = found[0];
console.log("browser:", browserExecutable);
console.log("serveUrl:", serveUrl);
const chromiumOptions = { gl: "swangle", flags: { "enable-unsafe-swiftshader": true, "disable-dev-shm-usage": true } };
const dpr = process.env.BRIDGE_DPR ? Number(process.env.BRIDGE_DPR) : undefined;
const inputProps = dpr ? { post: { dpr } } : undefined;
const composition = await selectComposition({ serveUrl, id: "KrakatauShort", browserExecutable, chromiumOptions, inputProps });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 95, scale: Number(scale), browserExecutable, chromiumOptions, timeoutInMilliseconds: 600000, onBrowserLog, inputProps });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
