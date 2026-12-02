// Timeline of the Majapahit short v2: 10 shots timed to the VO lines of
// NASKAH-06-MAJAPAHIT-V2.md (utusan pembawa surat — tokoh fiksi; sains/sejarah
// ~70% + punchline callback surat). Format baru hasil 8 studi:
//   - karakter BESAR + akting (close-up wajah >=20% frame: shot 1 utusan,
//     shot 5 juru tulis); 2-3 angle per scene, kamera SELALU bergerak
//     (tracking / aerial / crane / top-down), long take + gerakan kamera.
//   - DIAGRAM = DUNIA: shot 5 + 9, PETA Nusantara menyala di LANGIT di atas
//     istana — 98 titik cahaya menyebar dari Jawa (geometri menyala di dalam
//     scene). LARANGAN MUTLAK: tidak ada papan/kertas diagram di tepi frame
//     (cacat shot 8 Pisa v2 — papan 90% keluar frame).
//   - Busur cahaya: siang terang -> redup (shot 7, dim 0.55) -> golden (9-10).
//   - TIDAK ADA teks/label/angka apa pun di dalam video (label peta dihapus,
//     pelajaran #11). Watermark "INK THE ARCHIVE" overlay di Majapahit.tsx.
//   - Zona caption: sepertiga bawah frame dikosongkan dari objek penting —
//     kamera membidik subjek di tengah/atas frame; peta langit digantung
//     tinggi (pusat y=34, di atas candi) supaya tidak turun ke zona caption.
// NO text/caption/label anywhere in the video — the story is VO + visuals only.
//
// ---- BATAS SHOT (REAL — diretine ke VO Edge v2, 2 Des 2026 ~22:30 WIB) ----
// Line starts VO v2 (koordinator; cross-check words-majapahit-v2.json:
// kata pertama tiap baris 7.70/15.34/21.92/29.06/34.42/40.92/47.12/53.50/
// 59.26 — selisih maks 0,24 dtk, di dalam toleransi cut):
//   starts (dtk): 0 / 7,60 / 15,31 / 22,09 / 29,06 / 34,66 / 40,99 / 47,31 /
//   53,27 / 59,26 (+ 67,5 akhir) = frame 0/228/459/663/872/1040/1230/1419/
//   1598/1778/2025. Durasi shot (dtk): 7,60/7,71/6,78/6,97/5,60/6,33/6,32/
//   5,96/5,99/8,24.
// CAMS + DOF + mapProgressAt + world.ts map-gate di-re-key proporsional
// (posisi % yang sama di dalam shot) dari batas estimasi lama
// (0/264/518/696/896/1042/1220/1376/1555/1754). cast.ts memakai
// SHOT_STARTS_S langsung — otomatis ikut. Mix + VO terverifikasi 67,500 dtk.
export const FPS = 30;
export const TOTAL = 2025;
export type V3 = [number, number, number];

/** Batas awal tiap shot dalam detik (REAL VO v2 — lihat header). */
export const SHOT_STARTS_S = [0, 7.6, 15.31, 22.09, 29.06, 34.66, 40.99, 47.31, 53.27, 59.26, 67.5];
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

// ---------------- utusan (shot 1 + 6) ----------------
// Berlari di jalan tanah dari gapura (z=30) ke halaman istana (z=14) selama
// shot 1: 16 m / 7,60 dtk ~ 2,1 m/dtk (lari pelan bergaya, bukan sprint).
export const runnerAt = (t: number): { x: number; z: number } => {
  const u = clamp01(t / SHOT_STARTS_S[1]);
  return { x: 0.8 * Math.sin(t * 1.1), z: 30 - 16 * u };
};
export const runnerFaceAt = (t: number): V3 => {
  const r = runnerAt(t);
  return [r.x, 2.05, r.z];
};

// ---------------- armada motion ----------------
// Jong ships bob gently on the harbour swell (shots 3 + 4 + 8).
export const shipBobAt = (t: number, k: number) => 0.35 * Math.sin(2 * Math.PI * 0.14 * t + k * 1.7);
// Shot 3: pasukan Mongol mundur ke kapal — armada menjauh 0 -> 1 sepanjang shot 3.
export const retreatAt = (t: number) => smooth((t - SHOT_STARTS_S[2]) / (SHOT_STARTS_S[3] - SHOT_STARTS_S[2]));
// Shot 8: kapal dagang asing berlayar pergi — 1 kapal tersisa menjauh 0 -> 1 sepanjang shot 8.
export const departAt = (t: number) => smooth((t - SHOT_STARTS_S[7]) / (SHOT_STARTS_S[8] - SHOT_STARTS_S[7]));
// canal water shimmer (shot 6): slow travelling ripple, strongest mid-city
export const canalAt = (t: number) => 0.5 + 0.5 * Math.sin(t * 0.9);

// ---------------- peta menyala (shot 5 nyala, shot 9 padam) ----------------
// Shot 5: titik-titik menyala 0 -> 1 selama paruh kedua shot 5 (kamera sudah
// di peta langit, f 957-1040). Shot 9: titik-titik PADAM 1 -> 0 sepanjang
// shot 9 (callback visual — kota hilang dari peta).
export const mapProgressAt = (t: number) => smooth((t - 31.53) / (SHOT_STARTS_S[5] - 31.53));
export const mapFadeAt = (t: number) => 1 - smooth((t - SHOT_STARTS_S[8]) / (SHOT_STARTS_S[9] - SHOT_STARTS_S[8]));

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = {
  id: number; a: number; b: number; light: Light;
  /** light multiplier: 1 = preset, <1 = dimmed (shot 7 perebutan takhta: 0,55; shot 8: 0,8) */
  dim?: number;
};
// Busur cahaya: siang terang (1-6) -> redup (7: 0,55; 8: 0,8) -> golden (9-10).
export const SHOTS: ShotDef[] = [
  { id: 1, a: SHOT_STARTS_F[0], b: SHOT_STARTS_F[1], light: "day" },            // hook: utusan BERLARI + surat, CLOSE-UP tracking
  { id: 2, a: SHOT_STARTS_F[1], b: SHOT_STARTS_F[2], light: "day" },            // sumpah: Gajah Mada tangan terangkat, surat diserahkan
  { id: 3, a: SHOT_STARTS_F[2], b: SHOT_STARTS_F[3], light: "day", dim: 0.95 }, // 1293: Wijaya di hutan Tarik, Mongol mundur ke kapal
  { id: 4, a: SHOT_STARTS_F[3], b: SHOT_STARTS_F[4], light: "day" },            // puncak: armada jong + pelabuhan ramai — aerial
  { id: 5, a: SHOT_STARTS_F[4], b: SHOT_STARTS_F[5], light: "day" },            // kitab + PETA MENYALA di langit (98 titik)
  { id: 6, a: SHOT_STARTS_F[5], b: SHOT_STARTS_F[6], light: "day" },            // Trowulan: kota bata merah, utusan tiba + serah surat
  { id: 7, a: SHOT_STARTS_F[6], b: SHOT_STARTS_F[7], light: "day", dim: 0.55 }, // perebutan takhta: istana gelap, dua kubu
  { id: 8, a: SHOT_STARTS_F[7], b: SHOT_STARTS_F[8], light: "day", dim: 0.8 },  // pelabuhan sepi; kapal pergi; masjid pertama
  { id: 9, a: SHOT_STARTS_F[8], b: SHOT_STARTS_F[9], light: "golden" },         // twist: istana ditelan hutan/sawah; peta PADAM
  { id: 10, a: SHOT_STARTS_F[9], b: TOTAL, light: "golden" },                   // CTA: reruntuhan senja; SURAT TUA di bata merah
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** hard cuts only (no crossfades): one layer per frame */
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

// ---------------- camera ----------------
// Aturan framing: wajah >=20% tinggi frame butuh jarak <= 3,3 x skala karakter
// (wajah 0,48 m x skala; tinggi frame di jarak d = 0,73 x d pada fov 40).
// Close-up #1 shot 1: skala 1,15, jarak ~3,5 m -> wajah ~21%. Close-up #2
// shot 5a: skala 1,15, jarak ~3,7 m -> wajah ~20%. Zona caption: subjek
// dijaga di tengah/atas frame (look di atas tengah badan, bukan di kaki).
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

// The great candi stands at the origin, ~26 m tall; the palace courtyard
// spreads around it, the harbour lies to the north (-z), sawah to the south (+z).
// Vertical FOV 40 deg shows 0.73 x distance of height, so wides sit ~80-95 m out.
// --- shot 1: tracking CLOSE-UP utusan berlari (kamera di depan, mundur bersamanya) ---
// Frame 100 (still-test v2): wajah hanya ~16% + surat di 80% — TERLALU JAUH.
// Perbaikan: jarak 3,55 m -> ~2,8 m (wajah ~20,5%) + look di dada (y 1,7)
// supaya wajah di sepertiga atas dan surat di ~77% (di atas garis caption 82%).
const S1a = (f: number) => {
  const r = runnerAt(f / FPS);
  return { pos: [r.x + 1.35, 2.0, r.z - 2.45] as V3, look: [r.x, 1.7, r.z] as V3, fov: 44 };
};
const S1b = (f: number) => {
  const r = runnerAt(f / FPS);
  const ox = 5.2 - 0.8 * smooth((f - 182) / 46); // side tracking, slow push-in
  return { pos: [r.x + ox, 2.4, r.z + 1.5] as V3, look: [r.x, 1.6, r.z] as V3, fov: 46 };
};
// --- shot 2: sumpah di halaman istana ---
const S2a = (f: number) => dolly([11, 6.5, 30], [0, 3, 3], pushK(f, 228, 0.0015), { fov: 44 });
const S2b = (f: number) => dolly([1.6, 2.4, 8.2], [0, 2.0, 4.4], pushK(f, 343, 0.002), { fov: 46 }); // Gajah Mada close
const S2c = (f: number) => dolly([4.6, 2.6, 10.5], [1.2, 1.6, 5.2], pushK(f, 397, 0.002), { fov: 46 }); // serah surat, two-shot
// --- shot 3: 1293, hutan Tarik + Mongol mundur ---
const S3a = (f: number) => dolly([13, 5.5, 30], [4, 2, 10], pushK(f, 459, 0.002), { fov: 44 });
const S3b = (f: number) => dolly([8, 14, 40], [0, 2, -55], pushK(f, 553, 0.0015), { fov: 50 }); // wide ke pelabuhan: kapal menjauh
// --- shot 4: puncak, armada + pelabuhan ---
const S4a = (f: number) => dolly([26, 48, 30], [0, 2, -55], pushK(f, 663, 0.001), { fov: 50 }); // aerial
const S4a2 = (f: number) => dolly([10, 52, 18], [0, 2, -55], pushK(f, 730, 0.001), { fov: 50 }); // aerial drift
const S4b = (f: number) => dolly([13, 4.5, 26], [17, 2, 14], pushK(f, 772, 0.002), { fov: 46 }); // pasar dekat
// --- shot 5: juru tulis + peta langit ---
const S5a = (f: number) => dolly([0.2, 2.2, 11.0], [-2, 1.9, 8], pushK(f, 872, 0.002), { fov: 44 }); // scribe close-up #2
const S5b = (f: number) => dolly([0, 8, 58], [0, 24, 0], pushK(f, 957, 0.0015), { fov: 48 }); // peta menyala di langit (pusat y=34, di atas candi)
// --- shot 6: Trowulan ---
const S6a = (f: number) => dolly([-30, 15, 84], [0, 11, 0], pushK(f, 1040, 0.0015), { fov: 46 });
const S6b = (f: number) => dolly([5.5, 3.0, 20], [0, 1.8, 12.5], pushK(f, 1134, 0.002), { fov: 46 }); // utusan tiba, serah surat
// --- shot 7: perebutan takhta (gelap) ---
const S7a = (f: number) => dolly([13, 6, 34], [0, 3, 4], pushK(f, 1230, 0.002), { fov: 44 });
const S7b = (f: number) => dolly([-16, 12, 48], [0, 6, 0], pushK(f, 1327, 0.0015), { fov: 46 });
// --- shot 8: pelabuhan sepi + masjid ---
const S8a = (f: number) => dolly([26, 12, 10], [0, 4, -60], pushK(f, 1419, 0.0015), { fov: 46 });
const S8b = (f: number) => dolly([22, 2.5, -16], [30, 5, -32], pushK(f, 1513, 0.002), { fov: 46 }); // masjid + kapal pergi di latar
// --- shot 9: twist, crane naik tinggi; peta padam ---
const S9a = (f: number) => dolly([-28, 14, 88], [0, 10, 0], pushK(f, 1598, 0.001), { fov: 46 });
const S9b = (f: number) => dolly([0, 52, 48], [0, 14, 0], pushK(f, 1657, 0.001), { fov: 46 }); // aerial tinggi, peta di langit (look naik supaya peta tidak terpotong)
// --- shot 10: CTA, surat tua di bata merah -> crane up ---
const S10a = (f: number) => dolly([13.8, 3.4, 11.5], [12, 2.2, 8], pushK(f, 1778, 0.002), { fov: 42 }); // surat tua close
const S10b = (f: number) => dolly([10, 5, 30], [0, 6, 6], pushK(f, 1902, 0.002), { fov: 42 });
const S10c = (f: number) => dolly([24, 20, 86], [0, 12, 0], pushK(f, 1938, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 130, cut: true, s: S1b },
  ],
  2: [
    { f: 228, s: S2a },
    { f: 343, cut: true, s: S2b },
    { f: 397, cut: true, s: S2c },
  ],
  3: [
    { f: 459, s: S3a },
    { f: 553, cut: true, s: S3b },
  ],
  4: [
    { f: 663, s: S4a },
    { f: 730, dur: 60, s: S4a2 },
    { f: 772, cut: true, s: S4b },
  ],
  5: [
    { f: 872, s: S5a },
    { f: 957, cut: true, s: S5b },
  ],
  6: [
    { f: 1040, s: S6a },
    { f: 1134, cut: true, s: S6b },
  ],
  7: [
    { f: 1230, s: S7a },
    { f: 1327, cut: true, s: S7b },
  ],
  8: [
    { f: 1419, s: S8a },
    { f: 1513, cut: true, s: S8b },
  ],
  9: [
    { f: 1598, s: S9a },
    { f: 1657, dur: 100, s: S9b },
  ],
  10: [
    { f: 1778, s: S10a },
    { f: 1902, cut: true, s: S10b },
    { f: 1938, dur: 60, s: S10c },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 10, focus: (f) => runnerFaceAt(f / FPS) }, // hook close-up: wajah utusan tajam
  { f: 130, cInf: 10, focus: (f) => runnerFaceAt(f / FPS) },
  { f: 228, cInf: 8, focus: () => [0, 3, 3] }, // halaman sumpah
  { f: 343, cInf: 10, focus: () => [0, 2.1, 4] }, // Gajah Mada close
  { f: 397, cInf: 10, focus: () => [1.2, 1.6, 5.2] }, // serah surat
  { f: 459, cInf: 9, focus: () => [4, 2, 10] }, // hutan Tarik
  { f: 553, cInf: 0 }, // wide pelabuhan, kapal menjauh
  { f: 663, cInf: 0 }, // aerial puncak
  { f: 772, cInf: 10, focus: () => [17, 2, 14] }, // pasar dekat
  { f: 872, cInf: 10, focus: () => [-2, 1.9, 8] }, // juru tulis close-up
  { f: 957, cInf: 0 }, // peta langit
  { f: 1040, cInf: 0 }, // kota wide
  { f: 1134, cInf: 10, focus: () => [0, 1.8, 12.5] }, // utusan tiba
  { f: 1230, cInf: 8, focus: () => [0, 3, 4] }, // dua kubu
  { f: 1327, cInf: 0 },
  { f: 1419, cInf: 0 }, // pelabuhan sepi
  { f: 1513, cInf: 10, focus: () => [30, 5, -32] }, // masjid
  { f: 1598, cInf: 5, focus: () => [0, 10, 0] }, // twist golden wide
  { f: 1778, cInf: 10, focus: () => [12, 2.2, 8] }, // surat tua
  { f: 1902, cInf: 5, focus: () => [0, 12, 0] },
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
