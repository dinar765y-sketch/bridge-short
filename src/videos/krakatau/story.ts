// Timeline of the Krakatau short: 10 shots timed to the VO lines.
// Boundaries from work/voice/assemble_voice_krakatau.py line starts
// (0 / 5.59 / 12.87 / 20.00 / 27.38 / 33.17 / 40.48 / 48.02 / 55.28 / 62.02 s;
// voice-krakatau.wav 67.500 s, 143 words; whisper words-krakatau.json pending —
// see note in NASKAH-04: if whisper shifts a line start >0.3 s, re-cut here).
// continuous slow push-ins; big reframes are cuts; no hand-held float.
// NO text/caption/label anywhere in the video — the story is VO + visuals only.
export const FPS = 30;
export const TOTAL = 2025;
export type V3 = [number, number, number];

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
// eruption: 0 until shot 3, full through shot 4, dying through shots 5-6
export const eruptionAt = (t: number) =>
  lin([[0, 0], [12.87, 0], [14.87, 1], [27.38, 1], [33.17, 0.55], [40.48, 0.15], [48.02, 0]], t);
// the 10:02 blast spike at the start of shot 4 (lava flash + plume burst)
export const blastAt = (t: number) =>
  lin([[0, 0], [19.5, 0], [20.0, 1], [20.8, 0.6], [22.0, 0.25], [27.38, 0]], t);
// tsunami: rises at the island collapse (shot 5), spent by shot 7
export const tsunamiAt = (t: number) =>
  lin([[0, 0], [27.38, 0], [28.5, 1], [33.17, 0.8], [40.48, 0.25], [48.02, 0]], t);
// ash in the sky: thin from May, thick from the climax, clearing at the rebirth
export const ashAt = (t: number) =>
  lin([[0, 0], [5.59, 0.15], [12.87, 0.7], [20.0, 1], [48.02, 1], [55.28, 0.35], [62.02, 0.05], [67.5, 0]], t);
// Anak Krakatau: 0 until shot 9, growing through it, full in shot 10
export const anakAt = (t: number) =>
  lin([[0, 0], [55.28, 0], [58.0, 0.5], [62.02, 1], [67.5, 1]], t);

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 168, light: "day" },       // hook: calm Sunda Strait, fishermen, quiet volcano
  { id: 2, a: 168, b: 386, light: "day" },     // May 1883: smoke rises from the crater
  { id: 3, a: 386, b: 600, light: "golden" },  // 26-27 Aug: explosions, ash column
  { id: 4, a: 600, b: 821, light: "golden" },  // 10:02 blast: island collapses into the sea
  { id: 5, a: 821, b: 995, light: "golden" },  // tsunami races to the Java-Sumatra coast
  { id: 6, a: 995, b: 1214, light: "golden" }, // aftermath: grey beach, survivors
  { id: 7, a: 1214, b: 1441, light: "golden" },// the sound heard 4,800 km away: rings spread
  { id: 8, a: 1441, b: 1658, light: "golden" },// darkened world: dim red sun, ash sky
  { id: 9, a: 1658, b: 1861, light: "day" },   // 1927: a new cone rises from the sea
  { id: 10, a: 1861, b: TOTAL, light: "golden" }, // golden close, fishermen + kid, CTA (no text)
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
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// The volcano stands at the origin, cone ~55 m tall, base radius ~40 m.
// Island sand disc radius ~58 m; sea beyond. Vertical FOV 40 deg shows
// 0.73 x distance of height, so wides sit ~110-130 m out.
// shot 1: wide over the calm strait -> closer on the quiet volcano
// (pulled back + raised vs v1: at 108 m the 80 m-wide cone filled the frame and the
//  crater rim read as a floating halo; ~170 m shows island + sea + sky around it)
const S1a = (f: number) => dolly([32, 26, 168], [0, 22, 0], pushK(f, 0, 0.002), { fov: 46 });
const S1b = (f: number) => dolly([26, 22, 148], [0, 22, 0], pushK(f, 90, 0.002), { fov: 46 });
// shot 2: crater smoke close-up -> fishermen on the beach
const S2a = (f: number) => dolly([42, 30, 78], [0, 48, 0], pushK(f, 168, 0.002), { fov: 44 });
const S2b = (f: number) => dolly([30, 5, 62], [44, 2, 18], pushK(f, 280, 0.002), { fov: 50 });
// shot 3: low on the beach looking up at the ash column -> wide of the eruption
const S3a = (f: number) => dolly([24, 6, 72], [0, 42, 0], pushK(f, 386, 0.002), { fov: 50 });
const S3b = (f: number) => dolly([58, 28, 108], [0, 30, 0], pushK(f, 490, 0.0015), { fov: 46 });
// shot 4: close on the crater blast -> wide of the collapsing island
const S4a = (f: number) => dolly([26, 50, 58], [0, 52, 0], pushK(f, 600, 0.002), { fov: 44 });
const S4b = (f: number) => dolly([78, 24, 118], [0, 28, 0], pushK(f, 710, 0.0015), { fov: 46 });
// shot 5: sea-level, the wave coming in -> village beach
const S5a = (f: number) => dolly([0, 4, 96], [0, 10, 0], pushK(f, 821, 0.002), { fov: 52 });
const S5b = (f: number) => dolly([38, 10, 62], [46, 3, 8], pushK(f, 908, 0.002), { fov: 48 });
// shot 6: survivors on the grey beach -> wide, ash sky
const S6a = (f: number) => dolly([26, 5, 58], [43, 2, 18], pushK(f, 995, 0.002), { fov: 50 });
const S6b = (f: number) => dolly([68, 20, 102], [0, 26, 0], pushK(f, 1100, 0.0015), { fov: 46 });
// shot 7: wide, sound rings spreading from the volcano
const S7a = (f: number) => dolly([-58, 24, 102], [0, 30, 0], pushK(f, 1214, 0.0015), { fov: 46 });
// shot 8: darkened world wide
const S8a = (f: number) => dolly([48, 20, 116], [0, 34, 0], pushK(f, 1441, 0.0015), { fov: 46 });
// shot 9: the new cone in the sea -> wide of the reborn island
const S9a = (f: number) => dolly([48, 8, 52], [28, 5, -20], pushK(f, 1658, 0.002), { fov: 48 });
const S9b = (f: number) => dolly([68, 18, 92], [8, 14, 0], pushK(f, 1760, 0.0015), { fov: 46 });
// shot 10: golden close, fishermen + waving kid -> gentle crane up to the whole island
const S10a = (f: number) => dolly([30, 5, 52], [42, 3, 16], pushK(f, 1861, 0.002), { fov: 46 });
const S10b = (f: number) => dolly([56, 24, 108], [0, 26, 0], pushK(f, 1930, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 90, dur: 40, s: S1b },
  ],
  2: [
    { f: 168, s: S2a },
    { f: 280, cut: true, s: S2b },
  ],
  3: [
    { f: 386, s: S3a },
    { f: 490, cut: true, s: S3b },
  ],
  4: [
    { f: 600, s: S4a },
    { f: 710, cut: true, s: S4b },
  ],
  5: [
    { f: 821, s: S5a },
    { f: 908, cut: true, s: S5b },
  ],
  6: [
    { f: 995, s: S6a },
    { f: 1100, cut: true, s: S6b },
  ],
  7: [{ f: 1214, s: S7a }],
  8: [{ f: 1441, s: S8a }],
  9: [
    { f: 1658, s: S9a },
    { f: 1760, cut: true, s: S9b },
  ],
  10: [
    { f: 1861, s: S10a },
    { f: 1930, dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0, focus: () => [0, 24, 0] }, // hook wide, sharp
  { f: 90, dur: 40, cInf: 8, focus: () => [0, 26, 0] },
  { f: 168, cInf: 8, focus: () => [0, 48, 0] }, // crater smoke
  { f: 280, cInf: 10, focus: () => [44, 2, 18] }, // fishermen
  { f: 386, cInf: 0, focus: () => [0, 42, 0] }, // ash column wide
  { f: 490, cInf: 0 },
  { f: 600, cInf: 6, focus: () => [0, 52, 0] }, // crater blast
  { f: 710, cInf: 0 },
  { f: 821, cInf: 0 }, // wave wide
  { f: 908, cInf: 10, focus: () => [46, 3, 8] }, // fleeing villagers
  { f: 995, cInf: 10, focus: () => [43, 2, 18] }, // survivors
  { f: 1100, cInf: 0 },
  { f: 1214, cInf: 0 }, // rings wide
  { f: 1441, cInf: 0 }, // darkened world
  { f: 1658, cInf: 8, focus: () => [28, 5, -20] }, // new cone
  { f: 1760, cInf: 0 },
  { f: 1861, cInf: 10, focus: () => [42, 3, 16] }, // golden close
  { f: 1930, dur: 40, cInf: 5, focus: () => [0, 24, 0] },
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
