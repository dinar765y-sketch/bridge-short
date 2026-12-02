// Timeline of the Titanic short v2: 10 shots timed to the VO lines of
// NASKAH-07-TITANIC-V2.md (pengintai muda di sarang gagak — cerita fiksi;
// sains 69,5%; punchline callback "Lautnya tenang").
//
// ---- SATU TABEL BATAS SHOT (Whisper v2, VO final Edge TTS) ----
// Batas shot = line starts Whisper v2 atas VO final
// (work/voice/words-titanic-v2.json, 176 token — angka digabung Whisper,
// mishear biasa: "diserang gagal" = "di sarang gagak", "tanik" = Titanic,
// "climb" = klaim, "Subscribing The Archive" = CTA; teks caption WAJIB
// dari naskah, bukan Whisper mentah):
//   0 / 5,10 / 11,84 / 17,48 / 24,44 / 31,50 / 36,04 / 45,12 / 53,72 / 62,12 dtk
//   (+ 67,5 akhir) = frame 0/153/355/524/733/945/1081/1354/1612/1864/2025.
// Re-cut dari ESTIMASI proporsional (0/6,4/13,5/20,3/25,6/32,0/37,0/46,9/
// 55,4/63,6): semua batas bergeser -0,5 s.d. -1,9 dtk — pola Pisa v2
// commit cdd292e / Krakatau v3 commit 24c81a5. Semua titik lin fisika +
// key frame CAMS + entri DOF di-re-key ke batas ini.
// BREAK_T = 39,1 ("patah" onset 39,06 dtk, baris 7).
//
// PETA SHOT v2 (10 baris v2; urutan BERUBAH dari v1):
//   1 HOOK — BARU: close-up wajah pengintai muda BESAR di sarang gagak
//     (kepala ~20-23% tinggi frame di angle 2), mata terbelalak (expr
//     shock), laut hitam + bulan di belakang, slow push-in. Scene 1 v1
//     (kapal wide) DIGANTI — studi menuntut karakter besar di pembuka.
//     Look point [27,22,6,0] (bukan wajah 23,1): wajah duduk di sepertiga
//     atas frame, bukan tengah — still test estimasi f=98 menunjukkan
//     wajah di ~55% + langit mati di atasnya.
//   2 Southampton siang, kapal di dermaga (scene 2 v1).
//   3 Ruang radio + ladang es (scene 4 v1).
//   4 Pengintai menunjuk + tabrakan (scene 5 v1; kamera angle 1 DIPERBAIKI
//     — S5a v1 membidik [10,24,0] dan pengintai di (27,22,0) TIDAK masuk
//     frame; kini kamera membidik sarang gagak langsung).
//   5 Potongan melintang lambung: 16 sel, 5 depan terisi air biru, kapal
//     mulai miring (scene 3 v1; kamera DIPERBAIKI — S3a/S3b v1 membidik
//     x=0/8 sehingga sel banjir di x -28..-10 TIDAK masuk frame; kini
//     kamera membidik x≈-19/-18, sel banjir di tengah frame).
//   6 Sekoci (scene 7 v1).
//   7 Kapal patah dua + tenggelam (scene 6 v1; BREAK_T 39,1 = "patah dua"
//     ~46% baris 7 — onset kata "patah" 39,06 dtk).
//   8 SAINS — DIAGRAM = DUNIA (obat shot 8 Pisa): close-up potongan
//     lambung, air BIRU MENYALA meluber melewati puncak sekat ke sel
//     berikutnya (spillAt), TANPA teks/angka. Bukan papan diagram.
//   9 Bangkai di dasar laut (scene 9 v1).
//   10 Matahari terbit + Carpathia menjauh, penutup golden (scene 10 v1).
// SCENE VARIETY: 10 scene BERBEDA. CAPTION BAND: subjek utama dijaga di
// 2/3 atas frame; pita bawah ~340 px (dari 1920) dibiarkan relatif kosong
// untuk layer caption Bahasa Indonesia (sistem caption mengikuti pola
// Pisa v2 — TIDAK dibangun sendiri di video ini).
// continuous slow push-ins; big reframes are cuts; no hand-held float.
// NO text/caption/label anywhere in the video — the story is VO + visuals
// only. Watermark "INK THE ARCHIVE" overlay di Titanic.tsx (bukan dunia 3D).
export const FPS = 30;
export const TOTAL = 2025;
export type V3 = [number, number, number];

/** Batas awal tiap shot dalam detik (Whisper v2 — lihat header). */
export const SHOT_STARTS_S = [0, 5.10, 11.84, 17.48, 24.44, 31.50, 36.04, 45.12, 53.72, 62.12, 67.5];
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

// ---------------- sinking physics (tau = story time in seconds) ----------------
// The ship sails upright until the collision (~24.44 s, end of shot 4), heels to
// starboard, then pitches bow-down through shot 7 and breaks in two at ~39.1 s
// ("patah dua" in line 7, 36.04-45.12 s). After the break the bow half goes
// down fast, the stern half hangs a moment, then follows.
export const BREAK_T = 39.1;
export const listAt = (t: number) =>
  lin([[0, 0], [24.44, 0], [27.0, 2], [31.5, 8], [36.04, 10], [39.1, 10], [45.12, 0], [67.5, 0]], t);
export const pitchAt = (t: number) =>
  lin([[0, 0], [36.04, 0], [38.0, 6], [39.1, 18], [41.0, 34], [45.12, 0], [67.5, 0]], t);
export const sinkAt = (t: number) =>
  lin([[0, 0], [36.04, 0], [38.0, 1.5], [39.1, 4], [41.0, 12], [45.12, 30], [67.5, 30]], t);
// stern half after the break: rises, hangs vertical-ish, then goes down (shot 7 tail)
export const sternPitchAt = (t: number) =>
  lin([[0, 0], [BREAK_T, 0], [40.2, -14], [41.2, -28], [45.12, -30], [67.5, -30]], t);
export const sternSinkAt = (t: number) =>
  lin([[0, 0], [BREAK_T, 4], [41.0, 6], [43.0, 16], [45.12, 30], [67.5, 30]], t);
// cutaway flood (shot 5): the 5 forward compartments fill during the shot
export const floodAt = (t: number) =>
  lin([[0, 0], [24.44, 0], [31.5, 1], [67.5, 1]], t);
// spillover (shot 8, diagram = dunia): water crests the bulkhead tops and
// spills from cell 5 into cell 6 through shot 8 (45.12-53.72 s)
export const spillAt = (t: number) =>
  lin([[0, 0], [45.12, 0], [48.5, 0.7], [53.72, 1], [67.5, 1]], t);
// iceberg: drifts slowly toward the ship's path, bobs on the swell (shots 3b-4)
export const iceDriftAt = (t: number) => lin([[0, 0], [14.7, 0], [24.44, 6], [31.5, 9], [67.5, 9]], t);
// distress rocket (shot 7): fired ~39.5 s, climbs and bursts red
export const rocketAt = (t: number) => {
  if (t < 39.5 || t >= 45.12) return { y: -100, burst: 0 };
  const u = (t - 39.5) / 1.6;
  return { y: 14 + 26 * Math.min(1, u), burst: smooth((u - 1) / 0.25) * (1 - smooth((t - 42.2) / 1.2)) };
};
// lifeboats drift away from the sinking ship (shots 6-7)
export const boatDriftAt = (t: number) => lin([[0, 0], [31.5, 0], [45.12, 14], [53.72, 26], [67.5, 30]], t);

// ---------------- shots ----------------
// Light stays "day" | "golden" (the only bridge presets); night is a per-shot
// override in world.ts (dark sky stops + dimmed rig + moon/stars), same pattern
// as Krakatau's ash-sky override.
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; night: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 153, light: "day", night: true },      // hook: lookout close-up, moon + black sea (BARU v2)
  { id: 2, a: 153, b: 355, light: "day", night: false },   // 10 Apr 1912: departure from Southampton
  { id: 3, a: 355, b: 524, light: "day", night: true },    // radio room + ice field
  { id: 4, a: 524, b: 733, light: "day", night: true },    // lookout pointing + iceberg collision
  { id: 5, a: 733, b: 945, light: "day", night: true },    // cutaway: 16 compartments, 5 forward flooded
  { id: 6, a: 945, b: 1081, light: "day", night: true },   // lifeboats on the dark sea
  { id: 7, a: 1081, b: 1354, light: "day", night: true },  // sinking: bow down, breaks in two
  { id: 8, a: 1354, b: 1612, light: "day", night: true },  // DIAGRAM = DUNIA: glowing spillover over bulkheads
  { id: 9, a: 1612, b: 1864, light: "day", night: true },  // twist: the wreck on the seabed (1985)
  { id: 10, a: 1864, b: TOTAL, light: "golden", night: false }, // sunrise, Carpathia sails away (CTA, no text)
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

// The ship is ~70 m long on the X axis (bow +X), waterline y=0, deck y=5,
// funnels top y=20, masts y=26. In 9:16 the ship is shot mostly bow-on 3/4
// (length receding into depth) — a full side-on 70 m ship cannot fit the
// narrow frame. Close-ups (deck, cutaway, radio room) move in tight.
// The lookout stands in the crow's nest at (27, 21.5, 0); his face centre is
// ~[27, 23.1, 0] and his head is ~0.48 units tall, so a head >=20% of frame
// height needs camera distance <= ~3.3 at fov 40. The look point is the
// chin/neck [27, 22.6, 0] so the face sits in the upper third, not dead
// centre (still-test fix, see header).
// shot 1 (BARU v2): low angle up at the lookout, moon ~9-18 deg off-axis
// behind him -> medium close-up, then a CUT to a true close-up (head ~20-23%)
const S1a = (f: number) => dolly([27.86, 20.26, 3.78], [27, 22.6, 0], pushK(f, 0, 0.0016), { fov: 44 });
const S1b = (f: number) => dolly([28.06, 21.13, 2.29], [27, 22.6, 0], pushK(f, 76, 0.0012), { fov: 40 });
// shot 2: dockside wide (ship + quay + crowd) -> quay crowd waving (ship behind)
const S2a = (f: number) => dolly([-52, 12, 70], [0, 8, 0], pushK(f, 153, 0.0015), { fov: 46 });
const S2b = (f: number) => dolly([12, 5, 30], [6, 2.5, 15.5], pushK(f, 258, 0.002), { fov: 50 });
// shot 3: radio room interior (operator at the key) -> ice field at night
const S3a = (f: number) => dolly([2.5, 2.2, 4.5], [-1, 1.6, 0], pushK(f, 355, 0.0015), { fov: 50 });
const S3b = (f: number) => dolly([20, 4, 40], [0, 3, 0], pushK(f, 436, 0.002), { fov: 52 });
// shot 4: lookout in the crow's nest (FIXED: v1 aimed at [10,24,0], lookout
// off-frame) -> wide collision (ship + iceberg)
const S4a = (f: number) => dolly([20, 20, 12], [27, 22, 0], pushK(f, 524, 0.0015), { fov: 44 });
const S4b = (f: number) => dolly([45, 8, 55], [10, 4, 0], pushK(f, 612, 0.0015), { fov: 46 });
// shot 5: cutaway side profile, flooded forward cells centred (FIXED: v1
// aimed at x=0/8, flooded cells at x -28..-10 off-frame) -> push-in on them
const S5a = (f: number) => dolly([-19, 6, 40], [-19, 4, 0], pushK(f, 733, 0.0015), { fov: 44 });
const S5b = (f: number) => dolly([-16, 5, 26], [-18, 3, 0], pushK(f, 835, 0.002), { fov: 44 });
// shot 6: sea level between the lifeboats -> wide of the boat field
const S6a = (f: number) => dolly([6, 2.5, 22], [-6, 1, 0], pushK(f, 945, 0.002), { fov: 50 });
const S6b = (f: number) => dolly([25, 10, 48], [-10, 0, 0], pushK(f, 1009, 0.0015), { fov: 46 });
// shot 7: low on the water, bow going down -> wide of the break
const S7a = (f: number) => dolly([30, 3, 55], [0, 10, 0], pushK(f, 1081, 0.002), { fov: 52 });
const S7b = (f: number) => dolly([-60, 14, 85], [0, 8, 0], pushK(f, 1209, 0.0015), { fov: 46 });
// shot 8: DIAGRAM = DUNIA — tight on the spill point (wall between cell 5
// and cell 6 at x=-10.5, top y=6.2) -> second angle from the dry side
const S8a = (f: number) => dolly([-10.5, 7.5, 16], [-10.5, 4.8, 0], pushK(f, 1354, 0.0015), { fov: 40 });
const S8b = (f: number) => dolly([-4.5, 6.5, 13], [-10.5, 5.2, 0], pushK(f, 1478, 0.0015), { fov: 40 });
// shot 9: the wreck — high look down at the seabed -> closer on the broken bow
const S9a = (f: number) => dolly([12, 14, 30], [0, -18, 0], pushK(f, 1612, 0.0015), { fov: 48 });
const S9b = (f: number) => dolly([6, -2, 22], [0, -18, 0], pushK(f, 1733, 0.002), { fov: 46 });
// shot 10: sunrise wide, Carpathia sailing away -> gentle crane up
const S10a = (f: number) => dolly([-5, 10, 40], [-38, 7, -7], pushK(f, 1864, 0.0015), { fov: 46 });
const S10b = (f: number) => dolly([0, 18, 60], [-38, 7, -7], pushK(f, 1949, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 76, cut: true, s: S1b },
  ],
  2: [
    { f: 153, s: S2a },
    { f: 258, cut: true, s: S2b },
  ],
  3: [
    { f: 355, s: S3a },
    { f: 436, cut: true, s: S3b },
  ],
  4: [
    { f: 524, s: S4a },
    { f: 612, cut: true, s: S4b },
  ],
  5: [
    { f: 733, s: S5a },
    { f: 835, cut: true, s: S5b },
  ],
  6: [
    { f: 945, s: S6a },
    { f: 1009, cut: true, s: S6b },
  ],
  7: [
    { f: 1081, s: S7a },
    { f: 1209, cut: true, s: S7b },
  ],
  8: [
    { f: 1354, s: S8a },
    { f: 1478, cut: true, s: S8b },
  ],
  9: [
    { f: 1612, s: S9a },
    { f: 1733, cut: true, s: S9b },
  ],
  10: [
    { f: 1864, s: S10a },
    { f: 1949, dur: 40, s: S10b },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 8, focus: () => [27, 22.6, 0] }, // hook medium close-up, lookout face
  { f: 76, cInf: 10, focus: () => [27, 22.6, 0] }, // hook true close-up
  { f: 153, cInf: 0, focus: () => [0, 8, 0] }, // dockside wide
  { f: 258, cInf: 10, focus: () => [6, 2.5, 15.5] }, // quay crowd waving
  { f: 355, cInf: 8, focus: () => [-1, 1.6, 0] }, // radio room
  { f: 436, cInf: 0, focus: () => [0, 3, 0] }, // ice field
  { f: 524, cInf: 8, focus: () => [27, 22, 0] }, // lookout in the nest
  { f: 612, cInf: 0, focus: () => [10, 4, 0] }, // collision wide
  { f: 733, cInf: 0, focus: () => [-19, 4, 0] }, // cutaway wide
  { f: 835, cInf: 6, focus: () => [-18, 3, 0] }, // flooded cells close
  { f: 945, cInf: 8, focus: () => [-6, 1, 0] }, // lifeboats close
  { f: 1009, cInf: 0 },
  { f: 1081, cInf: 0, focus: () => [0, 10, 0] }, // sinking low
  { f: 1209, cInf: 0 },
  { f: 1354, cInf: 6, focus: () => [-10.5, 5, 0] }, // spillover close-up
  { f: 1478, cInf: 8, focus: () => [-10.5, 5, 0] }, // spillover second angle
  { f: 1612, cInf: 0, focus: () => [0, -18, 0] }, // wreck wide
  { f: 1733, cInf: 6, focus: () => [0, -18, 0] }, // broken bow close
  { f: 1864, cInf: 0, focus: () => [-38, 7, -7] }, // sunrise wide
  { f: 1949, dur: 40, cInf: 5, focus: () => [-38, 7, -7] },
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
