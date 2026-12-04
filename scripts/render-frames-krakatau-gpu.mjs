// Render KrakatauShort frames to disk with @remotion/renderer renderFrames.
// GPU variant for Colab T4 — ANGLE/Vulkan only; CPU twin is render-frames-krakatau.mjs.
// Adapted from the proven render-frames-fast.mjs pattern (FOMO repo):
// same bundle -> selectComposition -> renderFrames flow, plus the krakatau
// requirements: ANGLE/Vulkan GPU + disable-dev-shm-usage (local stills OOM'd without
// it), CHROME_EXECUTABLE from env, DPR via inputProps {post:{dpr}}.
// Usage: node scripts/render-frames-krakatau-gpu.mjs <outDir> <frameRange> [inputPropsJson] [scale]
//   frameRange: "start-end" inclusive, e.g. "95-104" or "0-155"
//   inputPropsJson: e.g. '{}' (full DPR) or '{"post":{"dpr":0.5}}' (half DPR)
//   scale: output size multiplier, e.g. 1 (1080x1920) or 1.3333 (1440x2560 = 2K)
import fs from "node:fs";
import path from "node:path";
import { globSync } from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderFrames, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || path.resolve("remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const outDir = path.resolve(process.argv[2] || "out/krakatau/frames");
const frameRange = process.argv[3] ? process.argv[3].split("-").map(Number) : undefined;
const inputProps = process.argv[4] ? JSON.parse(process.argv[4]) : {};
const scale = process.argv[5] ? Number(process.argv[5]) : 1;
fs.mkdirSync(outDir, { recursive: true });

const browserExecutable =
  process.env.CHROME_EXECUTABLE ||
  globSync("node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell")[0];
if (!browserExecutable) {
  console.error("no chrome-headless-shell found: run `npx remotion browser ensure` or set CHROME_EXECUTABLE");
  process.exit(1);
}
console.log("browser:", browserExecutable);
console.log("inputProps:", JSON.stringify(inputProps));

// ANGLE/Vulkan (GPU) — Colab T4 via scriptyMcScriptFace.sh (Vulkan ICD installed).
// This file is GPU-only: with a CPU fallback a frame costs ~25 s instead of ~0.6 s.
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

console.log("Bundling...");
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});

console.log("Selecting composition KrakatauShort...");
const composition = await selectComposition({
  serveUrl,
  id: "KrakatauShort",
  browserExecutable,
  chromiumOptions,
  inputProps,
});
console.log(
  "composition:",
  composition.id,
  composition.width + "x" + composition.height,
  composition.durationInFrames + "f @" + composition.fps + "fps",
  "scale:", scale,
  "-> output:", Math.round(composition.width * scale) + "x" + Math.round(composition.height * scale),
);

const t0 = Date.now();
console.log(
  `Rendering frames ${frameRange ? frameRange[0] + ".." + frameRange[1] : "all"} -> ${outDir} ...`,
);
await renderFrames({
  composition,
  serveUrl,
  outputDir: outDir,
  imageFormat: "jpeg",
  jpegQuality: 95, // q95 = sama seperti stills lokal (krakatau-stills.mjs) — agar angka gerbang QA (edge/colorful) sebanding; sebelumnya 85
  scale,
  concurrency: 1,
  frameRange,
  browserExecutable,
  chromiumOptions,
  inputProps,
  timeoutInMilliseconds: 600000,
  onProgress: ({ renderedFrames, progress }) => {
    if (renderedFrames % 10 === 0 || progress === 1) {
      const el = ((Date.now() - t0) / 1000).toFixed(0);
      console.log(
        `Progress: ${(progress * 100).toFixed(1)}% (rendered ${renderedFrames}/${composition.durationInFrames}, ${el}s elapsed)`,
      );
    }
  },
});
console.log(`Frames done in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${outDir}`);
