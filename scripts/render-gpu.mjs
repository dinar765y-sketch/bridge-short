// Full-video GPU render for Colab T4 (adapted from scripts/bridge-stills.mjs).
// Usage (inside the project dir on Colab):
//   CHROME_EXECUTABLE=/usr/bin/google-chrome-stable REMOTION_TMP=/content/remotion-tmp \
//     node scripts/render-gpu.mjs /content/out/video-1080p.mp4 1
//   CHROME_EXECUTABLE=/usr/bin/google-chrome-stable REMOTION_TMP=/content/remotion-tmp \
//     node scripts/render-gpu.mjs /content/out/video-2k.mp4 1.3333
// Env: CHROME_EXECUTABLE (default /usr/bin/google-chrome-stable), REMOTION_TMP (default ./remotion-tmp).
// The browser MUST be the system google-chrome-stable with Vulkan/ANGLE (NOT chrome-headless-shell / SwiftShader).
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";

const remTmp = process.env.REMOTION_TMP || path.resolve("remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const { bundle } = await import("@remotion/bundler");
const { renderMedia, selectComposition } = await import("@remotion/renderer");

const [out, scaleArg] = process.argv.slice(2);
if (!out) {
  console.error("usage: node scripts/render-gpu.mjs <out.mp4> [scale=1]");
  process.exit(2);
}
const scale = Number(scaleArg || "1");

// GPU browser: system Chrome installed by scriptyMcScriptFace.sh (Vulkan ICD).
// Fall back to the bundled chrome-headless-shell only if the env var is unset AND it exists.
const browserExecutable =
  process.env.CHROME_EXECUTABLE ||
  "/usr/bin/google-chrome-stable";
if (!fs.existsSync(browserExecutable)) {
  const found = globSync("node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell");
  if (!found[0]) {
    console.error("no browser found: set CHROME_EXECUTABLE=/usr/bin/google-chrome-stable");
    process.exit(2);
  }
  console.log("WARNING: falling back to bundled chrome-headless-shell (likely SwiftShader, slow):", found[0]);
}
console.log("browser:", browserExecutable);
console.log("scale:", scale, "out:", out);

// ANGLE/Vulkan flags (colab-gpu-render skill): GPU0 Tesla T4 via Vulkan, no SwiftShader.
const chromiumOptions = {
  gl: "angle",
  flags: {
    "use-angle": "vulkan",
    "enable-features": "Vulkan",
    "disable-vulkan-surface": true,
    "enable-unsafe-webgpu": true,
    "disable-dev-shm-usage": true,
  },
};

const serveUrl = await bundle({
  entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"),
  publicDir: path.resolve("public"),
});
const composition = await selectComposition({
  serveUrl,
  id: "BridgeShort",
  browserExecutable,
  chromiumOptions,
});
console.log("composition:", composition.id, composition.width + "x" + composition.height,
  composition.durationInFrames + "f @" + composition.fps + "fps");

let lastPct = -1;
await renderMedia({
  codec: "h264",
  composition,
  serveUrl,
  outputLocation: path.resolve(out),
  frameRange: [0, composition.durationInFrames - 1],
  scale,
  concurrency: 1,
  chromiumOptions,
  browserExecutable,
  timeoutInMilliseconds: 30 * 60 * 1000,
  onProgress: ({ renderedFrames, encodedFrames, renderedDoneIn }) => {
    const pct = Math.floor((renderedFrames / composition.durationInFrames) * 100);
    if (pct !== lastPct && pct % 5 === 0) {
      lastPct = pct;
      console.log(`progress ${pct}% rendered=${renderedFrames} encoded=${encodedFrames}` +
        (renderedDoneIn ? ` doneIn=${(renderedDoneIn / 1000).toFixed(0)}s` : ""));
    }
  },
});
console.log("DONE", out);
