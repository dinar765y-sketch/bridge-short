// Timeline of the Pompeii short v2: 10 shots timed to the Edge VO v2 lines
// (narration-pompeii-v2.txt, 180 words, rate +45% — line starts from
// work/voice/lines_pompeii_v2.json: 0 / 4.88 / 10.63 / 16.62 / 22.63 / 28.57 /
// 37.00 / 44.33 / 54.47 / 60.12 s; voice-pompeii-v2.wav 67.500 s).
// Shot plan (draf NASKAH-05-POMPEII-V2-DRAFT.md): 1 bakery close-up (Titus +
// oven, hook), 2 busy town -> sky blackens, 3 pumice rain + ash strata piling,
// 4 dilemma Titus close-up, 5 pyroclastic surge, 6 Pliny at Misenum (terrace +
// desk + rescue ship), 7 DIAGRAM = DUNIA: strata cutaway cross-section of the
// buried town (NO board/paper, NO text/numbers in video), 8 time passes:
// ash mounds -> dig 1748 -> Fiorelli 1863 cast, 9 bread callback close-up
// (carbonised loaf), 10 Pompeii today + CTA trio.
// Continuous slow push-ins; big reframes are cuts; no hand-held float.
// NO text/caption/label anywhere in the video — captions are burned at mux.
// Watermark "INK THE ARCHIVE" is a DOM overlay in Pompeii.tsx.
// The town stands at the origin; Vesuvius looms to the north (-z, ~280 m out);
// the bay / Misenum terrace is to the south (+z, sea plane beyond z = 55).
// Oven at (-7, 0, 11); strata cutaway at (0, 0, -14); bread slab at (2, 0, 12).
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

// ---------------- eruption timeline (tau = story time in seconds) ----------------
// eruptionAt: the smoke column over Vesuvius. 0 while the town is at peace,
// ramps up as the sky blackens (shot 2), full through the pumice fall, the
// dilemma and the surge (shots 3-5), thinner seen from Misenum (shot 6),
// gone once the town is buried (shots 7+).
export const eruptionAt = (t: number) =>
  lin([[0, 0], [4.88, 0], [8.0, 0.9], [10.63, 1], [28.57, 1], [37.0, 0.55], [44.33, 0], [67.5, 0]], t);
// ashAt: how much of the town is under ash. Builds through shots 2-4, complete
// in shots 5-8 (buried), partly cleared in the ruins shot 10.
export const ashAt = (t: number) =>
  lin([[0, 0], [4.88, 0], [10.63, 0.25], [16.62, 0.7], [22.63, 1], [54.47, 1], [60.12, 0.55], [67.5, 0.4]], t);
// surgeAt: the pyroclastic surge sweeping in during shot 5 only.
export const surgeAt = (t: number) =>
  lin([[0, 0], [22.63, 0], [23.6, 0.35], [25.5, 1], [28.57, 1], [29.5, 0], [67.5, 0]], t);
// ashDarkAt: the sky darkening as ash blots out the sun (shots 2-5, peak in 4-5).
export const ashDarkAt = (t: number) =>
  lin([[0, 0], [4.88, 0], [8.0, 0.35], [10.63, 0.7], [16.62, 0.9], [22.63, 0.9], [29.5, 0], [67.5, 0]], t);
// buriedAt: the smooth ash mounds that hide the town (shots 7-8 only).
export const buriedAt = (t: number) =>
  lin([[0, 0], [37.0, 0], [39.0, 1], [54.47, 1], [56.0, 0], [67.5, 0]], t);
// digAt: the excavation pit is open (shot 8 only).
export const digAt = (t: number) =>
  lin([[0, 0], [44.33, 0], [46.0, 1], [54.47, 1], [56.0, 0], [67.5, 0]], t);
// ashFallAt: pumice + ash raining from the sky (shots 2-5, heaviest in shot 3).
export const ashFallAt = (t: number) =>
  lin([[0, 0], [4.88, 0], [6.5, 0.5], [10.63, 1], [16.62, 1], [22.63, 0.6], [29.5, 0], [67.5, 0]], t);

// ---------------- shots (frames = line starts x 30) ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 146, light: "day" },       // hook: Titus + oven close-up, then busy street
  { id: 2, a: 146, b: 319, light: "day" },     // the morning turns black; the column rises
  { id: 3, a: 319, b: 499, light: "day" },     // pumice rain, roofs collapse, ash piles up
  { id: 4, a: 499, b: 679, light: "day" },     // dilemma: Titus close-up, then he runs
  { id: 5, a: 679, b: 857, light: "day" },     // the pyroclastic surge sweeps the streets
  { id: 6, a: 857, b: 1110, light: "day" },    // Misenum: Pliny watches, writes, uncle's ship sails
  { id: 7, a: 1110, b: 1330, light: "day" },   // DIAGRAM = DUNIA: strata cutaway of the buried town
  { id: 8, a: 1330, b: 1634, light: "golden" }, // time passes: mounds, racing clouds -> dig + cast
  { id: 9, a: 1634, b: 1804, light: "golden" }, // bread callback: carbonised loaf close-up
  { id: 10, a: 1804, b: TOTAL, light: "golden" }, // today: the preserved ruins, Vesuvius calm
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

// Vesuvius crater sits at about (-30, 130, -280). Wides sit ~120 m out.
// shot 1: Titus CLOSE-UP at the oven (camera ~3.6 m, fov 36, scale 1.5 —
// head + shoulders, face >= ~20% frame height, pola Bandung/Krakatau v3),
// then a medium of the busy street.
const S1a = (f: number) => dolly([-4, 2.8, 10.2], [-5.5, 2.55, 13.5], pushK(f, 0, 0.002), { fov: 36 });
const S1b = (f: number) => dolly([14, 6, 42], [0, 4, 0], pushK(f, 70, 0.002), { fov: 48 });
// shot 2: low on the street looking up at the rising column -> wide of the column
const S2a = (f: number) => dolly([10, 3, 30], [-18, 60, -160], pushK(f, 146, 0.002), { fov: 50 });
const S2b = (f: number) => dolly([-40, 18, 90], [-30, 70, -260], pushK(f, 250, 0.0015), { fov: 46 });
// shot 3: rooftops under falling pumice -> street level, ash piling
const S3a = (f: number) => dolly([26, 20, 44], [0, 8, -6], pushK(f, 319, 0.002), { fov: 46 });
const S3b = (f: number) => dolly([8, 3, 26], [0, 2, 4], pushK(f, 410, 0.002), { fov: 52 });
// shot 4: dilemma — Titus CLOSE-UP (same framing as S1a), then the street as he runs
const S4a = (f: number) => dolly([1.5, 2.8, 10.6], [0, 2.55, 14], pushK(f, 499, 0.002), { fov: 36 });
const S4b = (f: number) => dolly([8, 3, 26], [0, 2, 4], pushK(f, 590, 0.002), { fov: 52 });
// shot 5: the surge wall approaching down the street
const S5a = (f: number) => dolly([16, 7, 40], [-10, 6, -40], pushK(f, 679, 0.002), { fov: 50 });
const S5b = (f: number) => dolly([6, 5, 24], [0, 4, -20], pushK(f, 760, 0.002), { fov: 54 });
// shot 6: Misenum terrace across the bay, Pliny watching the column ->
// desk close-up (writing) -> the rescue ship on the bay
const S6a = (f: number) => dolly([18, 8, 128], [-30, 60, -260], pushK(f, 857, 0.0015), { fov: 46 });
const S6b = (f: number) => dolly([4, 4, 104], [-2, 2, 97], pushK(f, 940, 0.002), { fov: 50 });
const S6c = (f: number) => dolly([30, 10, 140], [10, 2, 80], pushK(f, 1020, 0.0015), { fov: 46 });
// shot 7: DIAGRAM = DUNIA — the strata cutaway face-on, then a closer oblique
// so the ash bands + buried roof + loaf read from a second angle
const S7a = (f: number) => dolly([0, 3.5, 2], [0, 2.5, -14], pushK(f, 1110, 0.0015), { fov: 40 });
const S7b = (f: number) => dolly([6, 2.5, 0], [0, 2.5, -14], pushK(f, 1220, 0.002), { fov: 42 });
// shot 8: wide of the ash mounds, clouds racing (time passing) -> the dig pit close
const S8a = (f: number) => dolly([-44, 20, 96], [0, 4, -20], pushK(f, 1330, 0.0012), { fov: 46 });
const S8b = (f: number) => dolly([11, 4, 20], [8, 0.5, 8], pushK(f, 1480, 0.002), { fov: 50 });
// shot 9: bread callback — carbonised loaf close-up on its stone slab
const S9a = (f: number) => dolly([2, 1.6, 9.2], [2, 0.9, 12], pushK(f, 1634, 0.002), { fov: 40 });
// shot 10: golden wide of the excavated ruins, Vesuvius calm behind
const S10a = (f: number) => dolly([12, 6, 44], [0, 6, -10], pushK(f, 1804, 0.002), { fov: 46 });
const S10b = (f: number) => dolly([-40, 18, 96], [-10, 10, -60], pushK(f, 1930, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 70, cut: true, s: S1b },
  ],
  2: [
    { f: 146, s: S2a },
    { f: 250, cut: true, s: S2b },
  ],
  3: [
    { f: 319, s: S3a },
    { f: 410, cut: true, s: S3b },
  ],
  4: [
    { f: 499, s: S4a },
    { f: 590, cut: true, s: S4b },
  ],
  5: [
    { f: 679, s: S5a },
    { f: 760, cut: true, s: S5b },
  ],
  6: [
    { f: 857, s: S6a },
    { f: 940, cut: true, s: S6b },
    { f: 1020, cut: true, s: S6c },
  ],
  7: [
    { f: 1110, s: S7a },
    { f: 1220, cut: true, s: S7b },
  ],
  8: [
    { f: 1330, s: S8a },
    { f: 1480, cut: true, s: S8b },
  ],
  9: [{ f: 1634, s: S9a }],
  10: [
    { f: 1804, s: S10a },
    { f: 1930, dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 10, focus: () => [-5.5, 2.55, 13.5] }, // hook close-up: Titus sharp, oven soft
  { f: 70, dur: 40, cInf: 12, focus: () => [0, 4, 0] }, // busy street
  { f: 146, cInf: 8, focus: () => [-18, 60, -160] }, // rising column
  { f: 250, cInf: 0 }, // column wide, sharp
  { f: 319, cInf: 8, focus: () => [0, 8, -6] }, // rooftops under pumice
  { f: 410, cInf: 10, focus: () => [0, 2, 4] }, // street, ash piling
  { f: 499, cInf: 10, focus: () => [0, 2.55, 14] }, // dilemma close-up: Titus sharp
  { f: 590, cInf: 10, focus: () => [0, 2, 4] }, // he runs down the street
  { f: 679, cInf: 6, focus: () => [-10, 6, -40] }, // surge approaching
  { f: 760, cInf: 8, focus: () => [0, 4, -20] },
  { f: 857, cInf: 10, focus: () => [-30, 60, -260] }, // Misenum: distant column
  { f: 940, cInf: 12, focus: () => [-2, 2, 97] }, // writing desk close
  { f: 1020, cInf: 0 }, // rescue ship wide
  { f: 1110, cInf: 8, focus: () => [0, 2.5, -14] }, // strata cutaway face
  { f: 1220, cInf: 10, focus: () => [0, 2.5, -14] }, // strata oblique
  { f: 1330, cInf: 0 }, // mounds wide, time passing
  { f: 1480, cInf: 8, focus: () => [8, 0.5, 8] }, // dig pit
  { f: 1634, cInf: 10, focus: () => [2, 0.9, 12] }, // carbonised loaf close
  { f: 1804, cInf: 5, focus: () => [0, 6, -10] }, // golden ruins
  { f: 1930, dur: 40, cInf: 5, focus: () => [-10, 10, -60] },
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
