// Timeline of the Bandung short v2 (NASKAH-08-BANDUNG-V2.md): Pak Darma, the
// shopkeeper — TOKOH FIKSI — story-first: 10 shots follow the 10 VO lines
// (182 kata, target 67,5 dtk). Naskah lama 143 kata (paparan fakta) DIGANTI.
// Semua tanggal/angka/nama pejuang = fakta (tabel NASKAH-08-BANDUNG.md).
// Pak Darma is the face of the short: close-ups in shots 1/5/6/9 (scale 1.5
// at ~3.5-4 m, fov 36 — pola Krakatau v3: head + shoulders, face >= ~20%
// frame height). Shot 9 reuses the shot-1 close-up framing as a CALLBACK
// (same face, now calm — expr relief vs nervous).
//
// ---- SATU TABEL BATAS SHOT (PROVISIONAL — VO Piper v1) ----
// Batas shot = line starts VO Piper referensi (work/voice/words-bandung.json,
// Whisper atas voice-bandung.wav):
//   0 / 6.54 / 14.34 / 22.06 / 27.77 / 33.01 / 40.32 / 45.96 / 52.98 / 59.47 dtk
//   (+ 67.5 akhir) = frame 0/196/430/662/833/990/1210/1379/1589/1784/2025.
// VO v2 (Edge TTS, lines-bandung-v2/ 01-06 sudah ada saat file ini ditulis,
// 07-10 belum) BELUM mendarat — batas di bawah ini yang dipakai sementara.
//
// ---- RETIME (saat VO final Edge TTS v2 + Whisper words-bandung-v2.json datang) ----
//   1. Ganti SATU array SHOT_STARTS_S di bawah dengan line starts Whisper v2
//      (detik, 10 angka + 67.5 di ujung). SHOTS, CAMS, DOF, fireAt, blastAt,
//      darmaEvacZ, dan cast.ts case 5 SEMUA diturunkan dari array ini —
//      tidak ada lagi frame absolut yang ditulis tangan di story/cast.
//   2. Sinkronkan JUGA (di luar file ini, lane audio): BANDUNG_SHOTS di
//      work/audio/mix_bandung.py + SFX cue times + caption .ass.
//   3. BATAS: key kamera kedua tiap shot = shot-start + offset (S1 +100,
//      S2 +120, S3 +115, S4 +88, S5 +77, S6 +110, S7 +90, S8 +101, S9 +95,
//      S10 +146 frame). K() menjepit offset itu ke panjang shot (min. 24 f
//      push-in tersisa) — bila VO v2 memendekkan sebuah shot di bawah
//      offsetnya, key kedua menempel di akhir shot: framing akhir tetap
//      benar, transisi tengah yang hilang. Bila memanjang, key bergeser
//      bersama shot-start (piecewise, benar).
//   4. Bila durasi total bergeser dari 67,5 dtk, TOTAL + ujung SHOT_STARTS_S
//      ikut berubah — dan render-bandung.yml (2025 frame) + mix ikut.
//
// VARIETY (format baru): 10 shots = 10 SET/ANGLE BERBEDA — toko 1946 senja,
// garis batas aerial, pos ultimatum, balai musyawarah, jalan pengungsian,
// obor malam, lautan api aerial, gudang mesiu, bukit lagu, Bandung kini.
// CAPTION-SAFE: aksi/wajah penting di 2/3 atas frame; ~25% bawah hanya
// tanah/kaki/jalanan kosong, zona caption (pola Pisa v2).
// DIAGRAM = DUNIA (bukan papan): garis batas MENYALA di atas rel (shot 2),
// garis api MENYALA membentang timur-barat (shot 7), peta di ATAS meja
// musyawarah (shot 4, prop diegetik di tengah scene — BUKAN papan di tepi
// frame; cacat shot 8 Pisa: papan ~90% di luar frame kiri).
// Continuous slow push-ins; big reframes are cuts; no hand-held float.
// NO text/caption/label anywhere in the 3D world — caption dibakar saat mux,
// watermark "INK THE ARCHIVE" overlay di Bandung.tsx (bukan di dunia 3D).
// LIGHT: preset bridge hanya day/golden — malam api dibawakan golden +
// `night` (matahari dimatikan + sun disc disembunyikan, world.ts).
// Busur cahaya: senja -> siang -> siang -> siang -> sore -> malam api ->
// malam api -> malam/gelap -> pagi keemasan -> sore modern.
export const FPS = 30;
export const TOTAL = 2025;
export type V3 = [number, number, number];

/** Batas awal tiap shot dalam detik — PROVISIONAL Piper v1, lihat header. */
export const SHOT_STARTS_S = [0, 6.54, 14.34, 22.06, 27.77, 33.01, 40.32, 45.96, 52.98, 59.47, 67.5];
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

// ---------------- shared staging positions (single source of truth) ----------------
// Pak Darma's shop: just south of the railway (the boundary line, z = 0) —
// "toko tepat di garis batas". Shop front wall faces north (-z, the railway).
export const SHOP_POS: V3 = [0, 0, 8];
/** Darma stands in front of his shop, between the railway and the shopfront. */
export const DARMA_SHOP_POS: V3 = [0.5, 0, 5.0];
/** Darma on the dawn hill (shot 9): same man, now calm — callback to shot 1. */
export const DARMA_HILL_POS: V3 = [0, 5, 64];
/** Darma's z while walking south in the evacuation column (shot 5, t = seconds). */
export const darmaEvacZ = (t: number) => 30 + (t - SHOT_STARTS_S[4]) * 0.55;
/** Darma's x in the evacuation column. */
export const DARMA_EVAC_X = 0.8;

// ---------------- fire + blast envelopes (tau = story time in seconds) ----------------
// Fire starts with the 21.00 torch (shot 6), peaks across the sea-of-fire aerial
// (shot 7), burns down through the depot blast, and is out by the dawn hill (shot 9).
export const fireAt = (t: number) =>
  lin([[0, 0], [SHOT_STARTS_S[5], 0], [SHOT_STARTS_S[5] + 3.5, 0.85], [SHOT_STARTS_S[6], 1], [SHOT_STARTS_S[7], 1], [SHOT_STARTS_S[7] + 4.04, 0.55], [SHOT_STARTS_S[8], 0.3], [SHOT_STARTS_S[8] + 3.02, 0.08], [SHOT_STARTS_S[9], 0], [67.5, 0]], t);
// Depot blast flash: sharp spike at the line-8 cut (shot 8 start), gone in ~2.5 s.
export const blastAt = (t: number) => {
  const s0 = SHOT_STARTS_S[7];
  if (t < s0 || t > s0 + 2.54) return 0;
  const u = (t - s0) / 2.54;
  return Math.exp(-u * 3.2) * (1 - smooth(u / 0.12));
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = {
  id: number; a: number; b: number; light: Light;
  /** night fire: sun dimmed + sun disc hidden (world.ts) — golden grade stays warm */
  night?: boolean;
};
export const SHOTS: ShotDef[] = [
  { id: 1, a: SHOT_STARTS_F[0], b: SHOT_STARTS_F[1], light: "golden" },        // hook: Darma close-up + torch, shop, dusk
  { id: 2, a: SHOT_STARTS_F[1], b: SHOT_STARTS_F[2], light: "day" },           // divided city aerial, boundary line GLOWS
  { id: 3, a: SHOT_STARTS_F[2], b: SHOT_STARTS_F[3], light: "day" },           // ultimatum post close-up, wall clock near midnight
  { id: 4, a: SHOT_STARTS_F[3], b: SHOT_STARTS_F[4], light: "day" },           // MP3 council, map on the table, stand decision
  { id: 5, a: SHOT_STARTS_F[4], b: SHOT_STARTS_F[5], light: "golden" },        // evacuation road, Darma in the column looks back
  { id: 6, a: SHOT_STARTS_F[5], b: SHOT_STARTS_F[6], light: "golden", night: true }, // first torch 21.00, shop catches fire
  { id: 7, a: SHOT_STARTS_F[6], b: SHOT_STARTS_F[7], light: "golden", night: true }, // sea of fire aerial, 12 km fire line
  { id: 8, a: SHOT_STARTS_F[7], b: SHOT_STARTS_F[8], light: "golden", night: true }, // Dayeuhkolot depot doorway + blast
  { id: 9, a: SHOT_STARTS_F[8], b: SHOT_STARTS_F[9], light: "golden" },        // dawn hill, Darma calm — callback to shot 1
  { id: 10, a: SHOT_STARTS_F[9], b: TOTAL, light: "golden" },                  // Bandung today: modern street, golden close
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** hard cuts only (no crossfades): one layer per frame */
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

/** frame of the `off`-th frame inside shot `id` (clamped — see header §3). */
const K = (id: number, off: number) => {
  const a = SHOT_STARTS_F[id - 1], len = SHOT_STARTS_F[id] - a;
  return a + Math.min(off, Math.max(0, len - 24));
};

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

// The city is centred on the origin; the railway (z = -6..6) divides British north
// (z < 0) from TRI south (z > 0). The evacuation road runs south (+z) to the hills
// at z ~ 80; the depot sits at Dayeuhkolot (-18, 34); the dawn hill at z ~ 70.
// shot 1: Darma CLOSE-UP in front of his shop (camera ~3.9 m, fov 36, scale 1.5 —
// head + shoulders, face >= ~20% frame height, pola Krakatau v3 S1a), then a
// medium of the shop + torch + 1946 street. Torch flame is a cast Fx billboard.
const S1a = (f: number) => dolly([2.5, 2.8, 1.6], [0.5, 2.55, 5.0], pushK(f, SHOT_STARTS_F[0], 0.002), { fov: 36 });
const S1b = (f: number) => dolly([7, 3.2, 14], [0, 2.5, 6], pushK(f, K(1, 100), 0.002), { fov: 46 });
// shot 2: divided-city aerial (map-like), slow push-in, then a lower oblique
// so the GLOWING boundary line reads from a second angle
const S2a = (f: number) => dolly([0, 55, 72], [0, 0, 0], pushK(f, SHOT_STARTS_F[1], 0.0015), { fov: 46 });
const S2b = (f: number) => dolly([30, 30, 55], [0, 0, 0], pushK(f, K(2, 120), 0.0015), { fov: 46 });
// shot 3: ultimatum post close-up (British tent at [-14, -14]) — the letter
// handover, then a cut to the wall clock near midnight
const S3a = (f: number) => dolly([-10, 2.0, -10], [-13.5, 1.5, -13], pushK(f, SHOT_STARTS_F[2], 0.002), { fov: 40 });
const S3b = (f: number) => dolly([-8, 2.6, -8], [-10.8, 3.0, -11.8], pushK(f, K(3, 115), 0.002), { fov: 38 });
// shot 4: council pavilion at [14, 18] — seated circle, then the standing decision
const S4a = (f: number) => dolly([7, 3, 7], [14, 1.5, 18], pushK(f, SHOT_STARTS_F[3], 0.002), { fov: 48 });
const S4b = (f: number) => dolly([10, 2.2, 11], [14, 1.8, 17], pushK(f, K(4, 88), 0.002), { fov: 42 });
// shot 5: evacuation road — low side view along the walking crowd, then a
// CLOSE-UP of Darma in the column looking back north toward the city
// (camera north of him: he faces the camera = faces the city).
const S5a = (f: number) => dolly([-6, 3, 22], [2, 2, 55], pushK(f, SHOT_STARTS_F[4], 0.002), { fov: 50 });
const S5b = (f: number) => {
  const z = darmaEvacZ(f / FPS);
  return dolly([DARMA_EVAC_X + 1.5, 2.6, z - 3.4], [DARMA_EVAC_X, 2.3, z], pushK(f, K(5, 77), 0.002), { fov: 36 });
};
// shot 6: first torch — close on Darma + the torch at the shop wall, then wide
// as the fire spreads house to house
const S6a = (f: number) => dolly([3.0, 2.4, 1.8], [0.6, 1.8, 6.0], pushK(f, SHOT_STARTS_F[5], 0.002), { fov: 42 });
const S6b = (f: number) => dolly([10, 4, 22], [0, 3, 8], pushK(f, K(6, 110), 0.002), { fov: 48 });
// shot 7: sea of fire — high aerial over the burning 12 km line, then lower
// oblique so the GLOWING fire line reads from a second angle
const S7a = (f: number) => dolly([0, 80, 62], [0, 0, 10], pushK(f, SHOT_STARTS_F[6], 0.0015), { fov: 46 });
const S7b = (f: number) => dolly([40, 45, 55], [0, 0, 15], pushK(f, K(7, 90), 0.0015), { fov: 46 });
// shot 8: depot at [-18, 34] — approach on the doorway (youths + crates outside),
// then wide on the blast
const S8a = (f: number) => dolly([-8, 3, 44], [-18, 2.5, 37], pushK(f, SHOT_STARTS_F[7], 0.002), { fov: 46 });
const S8b = (f: number) => dolly([-2, 6, 52], [-18, 4, 34], pushK(f, K(8, 101), 0.0015), { fov: 50 });
// shot 9: dawn hill — from behind-above the survivors toward the smoking city,
// then the CALLBACK close-up: same framing as S1a, Darma calm (relief)
const S9a = (f: number) => dolly([0, 8, 78], [0, 3, 30], pushK(f, SHOT_STARTS_F[8], 0.0015), { fov: 46 });
const S9b = (f: number) => dolly([2, 7.8, 66.8], [0, 7.55, 64], pushK(f, K(9, 95), 0.002), { fov: 36 });
// shot 10: Bandung today — modern street close, then crane up to the whole street
const S10a = (f: number) => dolly([8, 4, 24], [0, 4, 2], pushK(f, SHOT_STARTS_F[9], 0.002), { fov: 46 });
const S10b = (f: number) => dolly([20, 16, 70], [0, 6, 0], pushK(f, K(10, 146), 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: SHOT_STARTS_F[0], s: S1a },
    { f: K(1, 100), cut: true, s: S1b },
  ],
  2: [
    { f: SHOT_STARTS_F[1], s: S2a },
    { f: K(2, 120), cut: true, s: S2b },
  ],
  3: [
    { f: SHOT_STARTS_F[2], s: S3a },
    { f: K(3, 115), cut: true, s: S3b },
  ],
  4: [
    { f: SHOT_STARTS_F[3], s: S4a },
    { f: K(4, 88), cut: true, s: S4b },
  ],
  5: [
    { f: SHOT_STARTS_F[4], s: S5a },
    { f: K(5, 77), cut: true, s: S5b },
  ],
  6: [
    { f: SHOT_STARTS_F[5], s: S6a },
    { f: K(6, 110), cut: true, s: S6b },
  ],
  7: [
    { f: SHOT_STARTS_F[6], s: S7a },
    { f: K(7, 90), cut: true, s: S7b },
  ],
  8: [
    { f: SHOT_STARTS_F[7], s: S8a },
    { f: K(8, 101), cut: true, s: S8b },
  ],
  9: [
    { f: SHOT_STARTS_F[8], s: S9a },
    { f: K(9, 95), cut: true, s: S9b },
  ],
  10: [
    { f: SHOT_STARTS_F[9], s: S10a },
    { f: K(10, 146), dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: SHOT_STARTS_F[0], cInf: 10, focus: () => [0.5, 2.55, 5.0] }, // Darma close-up, shop soft behind
  { f: K(1, 100), dur: 40, cInf: 12, focus: () => [0, 2.5, 6] },
  { f: SHOT_STARTS_F[1], cInf: 0 }, // divided-city aerial, sharp
  { f: K(2, 120), cInf: 0 },
  { f: SHOT_STARTS_F[2], cInf: 10, focus: () => [-13.5, 1.5, -13] }, // ultimatum close-up
  { f: K(3, 115), cInf: 12, focus: () => [-10.8, 3.0, -11.8] }, // wall clock
  { f: SHOT_STARTS_F[3], cInf: 8, focus: () => [14, 1.5, 18] }, // council pavilion
  { f: K(4, 88), cInf: 10, focus: () => [14, 1.8, 17] },
  { f: SHOT_STARTS_F[4], cInf: 8, focus: () => [2, 2, 55] }, // evacuation crowd
  { f: K(5, 77), cInf: 12, focus: (f) => [DARMA_EVAC_X, 2.3, darmaEvacZ(f / FPS)] }, // Darma looks back
  { f: SHOT_STARTS_F[5], cInf: 8, focus: () => [0.6, 1.8, 6.0] }, // torch / shop wall
  { f: K(6, 110), cInf: 10, focus: () => [0, 3, 8] },
  { f: SHOT_STARTS_F[6], cInf: 0 }, // sea-of-fire aerial, sharp
  { f: K(7, 90), cInf: 0 },
  { f: SHOT_STARTS_F[7], cInf: 8, focus: () => [-18, 2.5, 37] }, // depot doorway
  { f: K(8, 101), cInf: 5, focus: () => [-18, 4, 34] }, // blast wide
  { f: SHOT_STARTS_F[8], cInf: 5, focus: () => [0, 3, 30] }, // dawn hill, city behind soft
  { f: K(9, 95), cInf: 12, focus: () => [0, 7.55, 64] }, // Darma callback close-up
  { f: SHOT_STARTS_F[9], cInf: 10, focus: () => [0, 4, 2] }, // modern street close
  { f: K(10, 146), dur: 40, cInf: 5, focus: () => [0, 6, 0] },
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
