// Timeline of the Pisa short v2: 10 shots timed to the VO lines. v2 redesign
// (L feedback 2 Des 14:40: v1 was "just the tower from different angles —
// boring"): every shot is now a DIFFERENT scene — construction site, soil
// cross-section, time-lapse day/night, 1990 closure, cables + counterweights,
// quake, an animated absorption diagram, golden close — not ten tower wides.
// Shot boundaries follow the v2 Edge-TTS VO line starts (f0/187/456/668/856/
// 1120/1317/1491/1688/1851, work/voice/lines_pisa_v2.json); they are ONE array
// below so a timing shift is a single patch. Total stays 2025 frames @30fps, 1080x1920.
// Hard cuts only (no crossfades): one layer per frame.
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

// ---------------- tower physics (degrees of lean; tau = story time in seconds) ----------------
// Present-day lean 4 deg; 1173 it starts straight and tips to ~1 deg in 5 years;
// the correction attempt bends it (banana = 1); the war pause lets it creep to
// 3 deg; 1990 it peaks at 5.5 deg; soil removal brings it back to 4 deg.
// v2 FIX vs v1: v1 peaked at 5.5 deg during shot 6 and only returned to 4 deg
// in shot 8 — one shot late vs the VO (line 5 = 1990 peak, line 6 = back to
// 4 deg + reopened 2001). v2 peaks at the END of shot 5 and is back to 4 deg
// by the end of shot 6. The banana curve is the built shape: 0 while the
// tower is young, growing to 1 as the corrected upper floors go up (shot 3).
export const leanAt = (t: number) =>
  lin([[0, 4], [6.235, 4], [6.245, 0], [15.206, 1], [22.281, 1], [28.54, 3], [37.344, 5.5], [43.891, 4], [67.5, 4]], t);
export const bananaAt = (t: number) =>
  lin([[0, 1], [6.235, 1], [6.245, 0], [15.206, 0], [22.281, 1], [67.5, 1]], t);
// earthquake sway (shots 7-8): slow rocking on top of the 4 deg lean, ±0.35 deg
export const swayAt = (t: number) => {
  if (t < 43.891 || t >= 56.265) return 0;
  const env = smooth((t - 43.891) / 1.5) * (1 - smooth((t - 54.735) / 1.5));
  return 0.35 * env * Math.sin(2 * Math.PI * 0.8 * (t - 43.891));
};
// ground-wave amplitude (shots 7-8): strong far from the tower, absorbed near it (world.ts)
export const quakeAt = (t: number) => {
  if (t < 43.891 || t >= 56.265) return 0;
  return smooth((t - 43.891) / 1.2) * (1 - smooth((t - 54.735) / 1.5));
};
// day/night cycle (shot 4 only, 0 = day, 1 = night): three full alternations
// across the war pause so "time passes fast" reads as sun/moon swapping while
// the clouds race. 0 at both shot edges so the cuts in/out are clean daylight.
export const nightAt = (t: number) => {
  if (t < 22.281 || t >= 28.54) return 0;
  return (1 - Math.cos(2 * Math.PI * 3 * (t - 22.281) / 6.259)) / 2;
};
// construction stage: how many of the 8 tower floors exist yet (world.ts hides
// the rest). Shot 2 = young tower (base + 2 arcade floors), shot 3 = 6 floors
// with the bend going in, shot 4 onward = the full tower.
export const towerFloors = (id: number) => (id === 2 ? 3 : id === 3 ? 6 : 8);

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 187, light: "day" },      // hook: the leaning tower, push-in (kept from v1)
  { id: 2, a: 187, b: 456, light: "day" },    // 1173: builders dig the foundation, young 3-floor tower + scaffold
  { id: 3, a: 456, b: 668, light: "day" },    // soil cross-section in the pit -> the bent top (banana curve)
  { id: 4, a: 668, b: 856, light: "day" },    // war pause: sun/moon cycle 3x, clouds race, soil settles
  { id: 5, a: 856, b: 1120, light: "day" },   // 1990: fenced off, barriers at the door, excavator removes soil
  { id: 6, a: 1120, b: 1317, light: "day" },  // cables + lead counterweights, back to 4 deg, visitors return
  { id: 7, a: 1317, b: 1491, light: "day" },  // earthquake: ground ripples, tower rocks, soil dust (not bubbles)
  { id: 8, a: 1491, b: 1688, light: "day" },  // diagram: quake waves die out in the soft soil
  { id: 9, a: 1688, b: 1851, light: "golden" }, // twist: golden tower, same 3 characters, slow cut to the far side
  { id: 10, a: 1851, b: TOTAL, light: "golden" }, // golden close, same trio waving, crane up (CTA, no text)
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

// The tower stands at the origin leaning toward +x, ~56 m tall (young: ~18 m in
// shot 2, ~46 m in shot 3). Vertical FOV 40 deg shows 0.73 x distance of
// height, so wides sit ~95 m out; detail shots move in close.
// shot 1: wide 3/4 -> closer on the lean (kept from v1 — the f100 hook verified well)
const S1a = (f: number) => dolly([16, 18, 105], [2, 26, 0], pushK(f, 0, 0.002), { fov: 46 });
const S1b = (f: number) => dolly([12, 16, 92], [2, 26, 0], pushK(f, 105, 0.002), { fov: 46 });
// shot 2: diggers + soil pit close -> wide of the young 3-floor tower + scaffold
const S2a = (f: number) => dolly([26, 7, 30], [10, 0.5, 9], pushK(f, 187, 0.002), { fov: 46 });
const S2b = (f: number) => dolly([20, 12, 58], [0, 9, 0], pushK(f, 312, 0.002), { fov: 46 });
// shot 3: LOW into the pit — the soil cross-section fills the frame -> the bent top
const S3a = (f: number) => dolly([24, 2.5, 24], [11, -1.5, 10], pushK(f, 456, 0.002), { fov: 44 });
const S3b = (f: number) => dolly([18, 30, 60], [0, 30, 0], pushK(f, 563, 0.002), { fov: 46 });
// shot 4: wide, time passing (clouds race + sun/moon cycle 3x, light holds)
const S4a = (f: number) => dolly([-34, 15, 88], [0, 26, 0], pushK(f, 668, 0.0015), { fov: 46 });
// shot 5: excavator digging on the high side -> fenced wide, barriers at the door
const S5a = (f: number) => dolly([-24, 8, 30], [-11, 1, 9], pushK(f, 856, 0.002), { fov: 44 });
const S5b = (f: number) => dolly([30, 16, 78], [0, 24, 0], pushK(f, 991, 0.002), { fov: 48 });
// shot 6: low angle up the holding cables + counterweights -> reopened wide
const S6a = (f: number) => dolly([14, 3, 30], [-4, 18, 2], pushK(f, 1120, 0.002), { fov: 48 });
const S6b = (f: number) => dolly([24, 18, 85], [0, 26, 0], pushK(f, 1207, 0.0015), { fov: 46 });
// shot 7: low over the rippling ground -> tower rocking
const S7a = (f: number) => dolly([8, 5, 42], [-1, 6, 8], pushK(f, 1317, 0.002), { fov: 50 });
const S7b = (f: number) => dolly([-26, 20, 70], [0, 26, 0], pushK(f, 1418, 0.0015), { fov: 46 });
// shot 8: the absorption diagram board (left) + the real tower looming behind (right)
const S8a = (f: number) => dolly([16, 8, 62], [-3, 10, 0], pushK(f, 1491, 0.0015), { fov: 46 });
// shot 9: golden wide -> hard cut to the far side (same tower, new angle)
const S9a = (f: number) => dolly([-30, 16, 92], [0, 26, 0], pushK(f, 1688, 0.0015), { fov: 46 });
const S9b = (f: number) => dolly([30, 18, 84], [0, 26, 0], pushK(f, 1778, 0.0015), { fov: 46 });
// shot 10: golden, same trio close -> gentle crane up to the whole tower
const S10a = (f: number) => dolly([10, 5, 30], [0, 8, 0], pushK(f, 1851, 0.002), { fov: 42 });
const S10b = (f: number) => dolly([24, 20, 88], [0, 28, 0], pushK(f, 1916, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 105, dur: 40, s: S1b },
  ],
  2: [
    { f: 187, s: S2a },
    { f: 312, cut: true, s: S2b },
  ],
  3: [
    { f: 456, s: S3a },
    { f: 563, cut: true, s: S3b },
  ],
  4: [{ f: 668, s: S4a }],
  5: [
    { f: 856, s: S5a },
    { f: 991, cut: true, s: S5b },
  ],
  6: [
    { f: 1120, s: S6a },
    { f: 1207, cut: true, s: S6b },
  ],
  7: [
    { f: 1317, s: S7a },
    { f: 1418, cut: true, s: S7b },
  ],
  8: [{ f: 1491, s: S8a }],
  9: [
    { f: 1688, s: S9a },
    { f: 1778, cut: true, s: S9b },
  ],
  10: [
    { f: 1851, s: S10a },
    { f: 1916, dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 10, focus: () => [2, 26, 0] }, // hook wide: tower sharp, piazza soft
  { f: 105, dur: 40, cInf: 12, focus: () => [2, 25, 0] },
  { f: 187, cInf: 9, focus: () => [11, 1, 9.5] }, // diggers + soil pit close-up
  { f: 312, cInf: 0 }, // young tower wide, sharp
  { f: 456, cInf: 8, focus: () => [11, -1, 10] }, // soil cross-section in the pit
  { f: 563, cInf: 10, focus: () => [0, 30, 0] }, // bent top
  { f: 668, cInf: 0 }, // time-passing wide
  { f: 856, cInf: 8, focus: () => [-11, 1, 9] }, // excavator
  { f: 991, cInf: 0 }, // fenced wide
  { f: 1120, cInf: 8, focus: () => [-2, 15, 0] }, // holding cables
  { f: 1207, cInf: 0 }, // reopened wide
  { f: 1317, cInf: 6, focus: () => [0, 2, 14] }, // quake low
  { f: 1418, cInf: 0 },
  { f: 1491, cInf: 6, focus: () => [-11, 5.5, 20] }, // diagram board
  { f: 1688, cInf: 5, focus: () => [0, 26, 0] }, // golden wide, mild
  { f: 1778, cInf: 5, focus: () => [0, 26, 0] }, // golden far side
  { f: 1851, cInf: 10, focus: () => [0, 8, 0] }, // golden close
  { f: 1916, dur: 40, cInf: 5, focus: () => [0, 24, 0] },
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
