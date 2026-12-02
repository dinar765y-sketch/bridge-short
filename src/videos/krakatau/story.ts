// Timeline of the Krakatau short v3: 10 shots timed to the VO lines of
// NASKAH-04-KRAKATAU-V2.md (Pak Darma, penjaga mercusuar — cerita fiksi).
//
// ---- SATU TABEL BATAS SHOT (Whisper v3, VO final Edge TTS +37%) ----
// Batas shot = line starts Whisper v3 atas VO final
// (work/voice/words-krakatau-v3.json):
//   0 / 6.88 / 15.16 / 20.91 / 27.03 / 33.22 / 39.45 / 46.67 / 54.20 / 62.24 dtk
//   (+ 67.5 akhir) = frame 0/206/455/627/811/997/1184/1400/1626/1867/2025.
// Semua titik lin fisika + key frame CAMS + entri DOF di-retime
// piecewise-linear per shot ke batas ini (bukan hanya tabel di bawah:
// header lama yang mengklaim semua diturunkan dari SHOT_STARTS_S salah —
// fisika/CAMS/DOF + anchor waktu di world.ts/cast.ts di-re-key manual).
// v2 framing fix dipertahankan: shot-1 wides ~230 m / fov 50 — TEST v2 di
// ~170 m masih memotong alas pulau kiri-kanan; verifikasi ulang framing
// wide shot 1/4/9 di still test (lighthouse kini di foreground kanan).
// continuous slow push-ins; big reframes are cuts; no hand-held float.
// NO text/caption/label anywhere in the 3D world — caption dibakar saat mux,
// watermark "INK THE ARCHIVE" overlay di Krakatau.tsx (bukan di dunia 3D).
export const FPS = 30;
export const TOTAL = 2025;
export type V3 = [number, number, number];

/** Batas awal tiap shot dalam detik (Whisper v3 — lihat header). */
export const SHOT_STARTS_S = [0, 6.88, 15.16, 20.91, 27.03, 33.22, 39.45, 46.67, 54.2, 62.24, 67.5];
/** Batas awal tiap shot dalam frame, diturunkan dari SHOT_STARTS_S. */
export const SHOT_STARTS_F = SHOT_STARTS_S.map((s) => Math.round(s * FPS));

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- eruption physics (tau = story time in seconds) ----------------
// keyed to SHOT_STARTS_S: eruption 0 until shot 3 (15.16), full through shot 4
// (20.91-27.03), dying through shots 5-6, gone by shot 7 (39.45)
export const eruptionAt = (t: number) =>
  lin([[0, 0], [15.16, 0], [17.05, 1], [27.03, 1], [33.22, 0.55], [39.45, 0.15], [46.67, 0]], t);
// the 10:02 blast spike at the start of shot 4 (lava flash + plume burst)
export const blastAt = (t: number) =>
  lin([[0, 0], [20.44, 0], [20.91, 1], [21.68, 0.6], [22.82, 0.25], [27.03, 0]], t);
// tsunami: rises at the island collapse (shot 5, 27.03), spent by shot 7 (39.45)
export const tsunamiAt = (t: number) =>
  lin([[0, 0], [27.03, 0], [28.09, 1], [33.22, 0.8], [39.45, 0.25], [46.67, 0]], t);
// ash in the sky: thin from the hook, thick from the climax, clearing at the rebirth
export const ashAt = (t: number) =>
  lin([[0, 0], [6.88, 0.15], [15.16, 0.7], [20.91, 1], [46.67, 1], [54.2, 0.35], [62.24, 0.05], [67.5, 0]], t);
// Anak Krakatau: 0 until shot 9 (54.2), growing through it, full in shot 10
export const anakAt = (t: number) =>
  lin([[0, 0], [54.2, 0], [56.53, 0.5], [62.24, 1], [67.5, 1]], t);

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = {
  id: number; a: number; b: number; light: Light;
  /** blend the ash-grey sky in by ashAt(t) (grey May smoke, darkened world) */
  ash?: boolean;
  /** light multiplier: 1 = preset, <1 = dimmed (collapse gloom, dim red sun) */
  dim?: number;
};
// Busur cahaya: siang -> kelabu -> api/golden -> gelap -> kelabu -> golden
// -> merah redup -> siang -> golden. `light` tetap day/golden (preset
// LIGHTS/LOOK/grade bersama BridgeShort); nuansa kelabu/gelap/merah redup
// dibawakan `ash` + `dim` + langit abu di world.ts.
export const SHOTS: ShotDef[] = [
  { id: 1, a: SHOT_STARTS_F[0], b: SHOT_STARTS_F[1], light: "day" },                 // hook: lighthouse, sky blackens, Darma looks up
  { id: 2, a: SHOT_STARTS_F[1], b: SHOT_STARTS_F[2], light: "day", ash: true, dim: 0.92 }, // May 1883: smoking mountain, lamp lit
  { id: 3, a: SHOT_STARTS_F[2], b: SHOT_STARTS_F[3], light: "golden", ash: true },  // 26 Aug: explosions, ash column
  { id: 4, a: SHOT_STARTS_F[3], b: SHOT_STARTS_F[4], light: "golden", ash: true },  // 10:02: collapse + magma cutaway
  { id: 5, a: SHOT_STARTS_F[4], b: SHOT_STARTS_F[5], light: "golden", ash: true, dim: 0.72 }, // tsunami + warning bell
  { id: 6, a: SHOT_STARTS_F[5], b: SHOT_STARTS_F[6], light: "day", ash: true, dim: 0.85 },    // aftermath: grey beach, survivors
  { id: 7, a: SHOT_STARTS_F[6], b: SHOT_STARTS_F[7], light: "golden", ash: true },  // sound rings over the sea
  { id: 8, a: SHOT_STARTS_F[7], b: SHOT_STARTS_F[8], light: "golden", ash: true, dim: 0.5 },  // dim red sun, ash + sulphur veil
  { id: 9, a: SHOT_STARTS_F[8], b: SHOT_STARTS_F[9], light: "day", ash: true },     // 1927: Anak Krakatau, same framing as shot 1
  { id: 10, a: SHOT_STARTS_F[9], b: TOTAL, light: "golden" },                        // golden close, keeper smiles, CTA (no text)
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** hard cuts only (no crossfades): one layer per frame */
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** pull-back factor: 1 at f0, growing toward 2 (slow dolly-out, e.g. shot 7 rings) */
const pullK = (f: number, f0: number, rate: number) => 2 - pushK(f, f0, rate);
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// The volcano stands at the origin, cone ~55 m tall, base radius ~40 m.
// Island sand disc radius ~58 m; sea beyond. Vertical FOV 40 deg shows
// 0.73 x distance of height, so wides sit ~110-130 m out.
// Lighthouse on the rocky cape at (66, 0, 44); Pak Darma stands at (63, 0, 48).
// Shot 1 and shot 9 share the SAME three cameras (callback): close-up Darma
// -> medium lighthouse -> wide (wide = last ~68 f, ~2.3 dtk establishing).
// shot 1: close-up Darma (worried, sky blackening) -> medium lighthouse -> wide strait
// (v3 probe: the 163 m wide put the lighthouse on the frame edge and cropped the
//  sand disc — the wide is back at ~230 m like v2, fov 54, look biased between
//  volcano / Anak / lighthouse so all three read in the shot-9 callback)
const S1a = (f: number) => dolly([65.0, 2.8, 50.8], [63, 2.55, 48], pushK(f, 0, 0.002), { fov: 36 });
const S1b = (f: number) => dolly([84, 10, 78], [62, 8, 42], pushK(f, 69, 0.002), { fov: 46 });
const S1c = (f: number) => dolly([130, 26, 185], [10, 16, 25], pushK(f, 138, 0.002), { fov: 50 });
// shot 2: medium keeper at the lamp -> wide of the smoking volcano across the strait
const S2a = (f: number) => dolly([74, 12, 58], [64, 10, 45], pushK(f, 206, 0.002), { fov: 44 });
const S2b = (f: number) => dolly([90, 26, 150], [0, 40, 0], pushK(f, 331, 0.0015), { fov: 48 });
// shot 3: close-up Darma shielding his face -> wide of the eruption
const S3a = (f: number) => dolly([66.5, 3.2, 52.5], [63, 2.6, 48], pushK(f, 455, 0.002), { fov: 38 });
const S3b = (f: number) => dolly([72, 30, 135], [0, 30, 0], pushK(f, 542, 0.0015), { fov: 48 });
// shot 4: high aerial of the collapsing island -> magma cutaway (cut plane faces this camera)
// (v3 probe: the cutaway at ~116 m filled the whole frame with no context —
//  pulled back to ~171 m so the split mountain, sea and sky all read)
const S4a = (f: number) => dolly([94, 60, 142], [0, 28, 0], pushK(f, 627, 0.0015), { fov: 48 });
const S4b = (f: number) => dolly([85, 34, 148], [0, 26, 0], pushK(f, 719, 0.002), { fov: 46 });
// shot 5: sea-level, the wave coming in -> medium Darma ringing the warning bell
const S5a = (f: number) => dolly([0, 4, 96], [0, 10, 0], pushK(f, 811, 0.002), { fov: 52 });
const S5b = (f: number) => dolly([48, 5, 62], [63, 3, 48], pushK(f, 904, 0.002), { fov: 46 });
// shot 6: survivors on the grey beach -> wide, ash sky
const S6a = (f: number) => dolly([26, 5, 58], [43, 2, 18], pushK(f, 997, 0.002), { fov: 50 });
const S6b = (f: number) => dolly([85, 22, 128], [0, 26, 0], pushK(f, 1090, 0.0015), { fov: 48 });
// shot 7: high-angle top-down, sound rings spreading to the horizon -> slow pull-back
// (the horizon itself is carried by the oblique second angle — a true top-down
//  can never show sky at fov 48)
const S7a = (f: number) => dolly([0, 150, 150], [0, 0, 0], pullK(f, 1184, 0.0015), { fov: 48 });
const S7b = (f: number) => dolly([-95, 55, 150], [0, 20, 0], pushK(f, 1292, 0.0015), { fov: 48 });
// shot 8: darkened world wide, dim red sun -> low close-up, ash falling
const S8a = (f: number) => dolly([62, 22, 151], [0, 34, 0], pushK(f, 1400, 0.0015), { fov: 48 });
const S8b = (f: number) => dolly([30, 8, 90], [0, 55, 0], pushK(f, 1513, 0.002), { fov: 50 });
// shot 9: SAME cameras as shot 1 (callback) — Darma relieved, Anak Krakatau beside the volcano
// (same positions as S1a/S1b/S1c, pushK re-anchored to the shot-9 frames)
const S9a = (f: number) => dolly([65.0, 2.8, 50.8], [63, 2.55, 48], pushK(f, 1626, 0.002), { fov: 36 });
const S9b = (f: number) => dolly([84, 10, 78], [62, 8, 42], pushK(f, 1675, 0.002), { fov: 46 });
const S9c = (f: number) => dolly([130, 26, 185], [10, 16, 25], pushK(f, 1725, 0.0015), { fov: 50 });
// shot 10: golden close, fishermen + waving kid + keeper -> gentle crane up to the whole island
const S10a = (f: number) => dolly([30, 5, 52], [42, 3, 16], pushK(f, 1867, 0.002), { fov: 46 });
const S10b = (f: number) => dolly([95, 30, 150], [-8, 18, 5], pushK(f, 1946, 0.0015), { fov: 48 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 69, cut: true, s: S1b },
    { f: 138, cut: true, s: S1c },
  ],
  2: [
    { f: 206, s: S2a },
    { f: 331, cut: true, s: S2b },
  ],
  3: [
    { f: 455, s: S3a },
    { f: 542, cut: true, s: S3b },
  ],
  4: [
    { f: 627, s: S4a },
    { f: 719, cut: true, s: S4b },
  ],
  5: [
    { f: 811, s: S5a },
    { f: 904, cut: true, s: S5b },
  ],
  6: [
    { f: 997, s: S6a },
    { f: 1090, cut: true, s: S6b },
  ],
  7: [
    { f: 1184, s: S7a },
    { f: 1292, cut: true, s: S7b },
  ],
  8: [
    { f: 1400, s: S8a },
    { f: 1513, cut: true, s: S8b },
  ],
  9: [
    { f: 1626, s: S9a },
    { f: 1675, cut: true, s: S9b },
    { f: 1725, cut: true, s: S9c },
  ],
  10: [
    { f: 1867, s: S10a },
    { f: 1946, dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0, focus: () => [63, 2.6, 48] }, // Darma close-up, sharp
  { f: 69, cInf: 8, focus: () => [64, 10, 45] }, // lighthouse medium
  { f: 138, cInf: 0, focus: () => [-14, 18, 6] }, // hook wide
  { f: 206, cInf: 8, focus: () => [64, 10, 45] }, // keeper at the lamp
  { f: 331, cInf: 0, focus: () => [0, 40, 0] }, // smoking volcano wide
  { f: 455, cInf: 6, focus: () => [63, 2.6, 48] }, // Darma shielding his face
  { f: 542, cInf: 0 },
  { f: 627, cInf: 0, focus: () => [0, 28, 0] }, // collapsing island aerial
  { f: 719, cInf: 4, focus: () => [0, 26, 0] }, // magma cutaway
  { f: 811, cInf: 0 }, // wave wide
  { f: 904, cInf: 10, focus: () => [63, 3, 48] }, // Darma ringing the bell
  { f: 997, cInf: 10, focus: () => [43, 2, 18] }, // survivors
  { f: 1090, cInf: 0 },
  { f: 1184, cInf: 0 }, // rings wide
  { f: 1292, cInf: 0 },
  { f: 1400, cInf: 0 }, // darkened world
  { f: 1513, cInf: 0 },
  { f: 1626, cInf: 0, focus: () => [63, 2.6, 48] }, // Darma relieved, callback close-up
  { f: 1675, cInf: 8, focus: () => [64, 10, 45] }, // lighthouse medium
  { f: 1725, cInf: 0, focus: () => [-14, 18, 6] }, // callback wide
  { f: 1867, cInf: 10, focus: () => [42, 3, 16] }, // golden close
  { f: 1946, dur: 40, cInf: 5, focus: () => [-8, 18, 5] },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
