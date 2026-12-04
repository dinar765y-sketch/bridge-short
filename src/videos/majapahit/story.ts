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
// ---- BATAS SHOT (REAL — diretine ke VO TIGOR, 4 Des 2026 ~15:56 WIB) ----
// Line starts VO Tigor (koordinator audio; work/voice/shot_starts_majapahit_tigor.json):
//   starts (dtk): 0 / 7,802 / 15,796 / 24,252 / 33,994 / 41,054 / 46,91 / 54,223 /
//   60,937 / 67,127 (+ 71,5 akhir) = frame 0/234/474/728/1020/1232/1407/1627/
//   1828/2014/2145. Durasi shot (dtk): 7,80/7,99/8,46/9,74/7,06/5,86/7,31/
//   6,71/6,19/4,37. TOTAL 71,5 dtk (VO 67,32 + outro sunyi 4,37).
//   Nama shot: hook | 1293 | sumpah | puncak | kitab | Trowulan | takhta |
//   pelabuhan | twist | outro (silent).
// CAMS + DOF + mapProgressAt + world.ts map-gate di-re-key proporsional
// (posisi % yang sama di dalam shot) dari batas v2
// (0/228/459/663/872/1040/1230/1419/1598/1778/2025). cast.ts memakai
// SHOT_STARTS_S langsung — otomatis ikut. Mix Tigor terverifikasi 71,500 dtk.
export const FPS = 30;
export const TOTAL = 2145;
export type V3 = [number, number, number];

/** Batas awal tiap shot dalam detik (REAL VO Tigor — lihat header). */
export const SHOT_STARTS_S = [0, 7.802, 15.796, 24.252, 33.994, 41.054, 46.91, 54.223, 60.937, 67.127, 71.5];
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
// Shot 2 (Fase 1 #6: 1293, SWAP dari S3): pasukan Mongol mundur ke kapal — armada menjauh 0 -> 1 sepanjang shot 2.
export const retreatAt = (t: number) => smooth((t - SHOT_STARTS_S[1]) / (SHOT_STARTS_S[2] - SHOT_STARTS_S[1]));
// Shot 8: kapal dagang asing berlayar pergi — 1 kapal tersisa menjauh 0 -> 1 sepanjang shot 8.
export const departAt = (t: number) => smooth((t - SHOT_STARTS_S[7]) / (SHOT_STARTS_S[8] - SHOT_STARTS_S[7]));
// canal water shimmer (shot 6): slow travelling ripple, strongest mid-city
export const canalAt = (t: number) => 0.5 + 0.5 * Math.sin(t * 0.9);

// ---------------- peta menyala (shot 5 nyala, shot 9 padam) ----------------
// Shot 5: titik-titik menyala 0 -> 1 selama paruh kedua shot 5 (kamera sudah
// di peta langit, f 1127-1232). Shot 9: titik-titik PADAM 1 -> 0 sepanjang
// shot 9 (callback visual — kota hilang dari peta).
export const mapProgressAt = (t: number) => smooth((t - 37.1) / (SHOT_STARTS_S[5] - 37.1));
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
  { id: 2, a: SHOT_STARTS_F[1], b: SHOT_STARTS_F[2], light: "day", dim: 0.95 }, // 1293 (naskah B2): Wijaya di hutan Tarik, Mongol mundur ke kapal — SWAP dari S3 (Fase 1 #6, naskah B2=1293 lalu B3=sumpah)
  { id: 3, a: SHOT_STARTS_F[2], b: SHOT_STARTS_F[3], light: "day" },            // sumpah (naskah B3): Gajah Mada tangan terangkat, surat diserahkan — SWAP dari S2 (Fase 1 #6)
  { id: 4, a: SHOT_STARTS_F[3], b: SHOT_STARTS_F[4], light: "day" },            // puncak: DARI GELADAK jong + pelabuhan ramai (Fase 1 #6: dulu aerial)
  { id: 5, a: SHOT_STARTS_F[4], b: SHOT_STARTS_F[5], light: "day" },            // kitab + PETA MENYALA di langit (98 titik)
  { id: 6, a: SHOT_STARTS_F[5], b: SHOT_STARTS_F[6], light: "day" },            // Trowulan: kota bata merah, utusan tiba + serah surat
  { id: 7, a: SHOT_STARTS_F[6], b: SHOT_STARTS_F[7], light: "day", dim: 0.55 }, // perebutan takhta: istana gelap, dua kubu
  { id: 8, a: SHOT_STARTS_F[7], b: SHOT_STARTS_F[8], light: "day", dim: 0.8 },  // pelabuhan sepi; kapal pergi; masjid pertama
  { id: 9, a: SHOT_STARTS_F[8], b: SHOT_STARTS_F[9], light: "golden" },         // twist: istana ditelan hutan/sawah; peta PADAM
  { id: 10, a: SHOT_STARTS_F[9], b: TOTAL, light: "golden" },                   // OUTRO SUNYI (tanpa CTA, pola D9+P12): reruntuhan senja; SURAT TUA di bata merah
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
// A3 (STANDAR-AKSI-V2): progres 0->1 di dalam satu sub-shot — dipakai look kamera
// untuk MENGIKUTI tangan/prop yang bergerak (bukan zoom statis pada pose diam).
const prog = (f: number, f0: number, f1: number) => clamp01((f - f0) / (f1 - f0));

// The great candi stands at the origin, ~26 m tall; the palace courtyard
// spreads around it, the harbour lies to the north (-z), sawah to the south (+z).
// Vertical FOV 40 deg shows 0.73 x distance of height, so wides sit ~80-95 m out.
// --- shot 1: tracking CLOSE-UP utusan berlari (kamera di depan, mundur bersamanya) ---
// Frame 100 (still-test v2): wajah hanya ~16% + surat di 80% — TERLALU JAUH.
// Perbaikan: jarak 3,55 m -> ~2,8 m (wajah ~20,5%) + look di dada (y 1,7)
// supaya wajah di sepertiga atas dan surat di ~77% (di atas garis caption 82%).
const S1a = (f: number) => {
  const r = runnerAt(f / FPS);
  // FIX probe-p6: kamera 4 m di belakang + lebih rendah, look ke torso (y=1,0) — dulu
  // 2,45 m + look kepala (y=1,7) sehingga kaki terpotong (OUT) padahal badan 68%.
  return { pos: [r.x + 1.35, 1.6, r.z - 4] as V3, look: [r.x, 1.0, r.z] as V3, fov: 44 };
};
const S1b = (f: number) => {
  const r = runnerAt(f / FPS);
  const ox = 5.2 - 0.8 * smooth((f - 187) / 47); // side tracking, slow push-in
  const lift = clamp01((f - 140) / 40); // A3: look naik mengikuti surat yang diangkat utusan
  return { pos: [r.x + ox, 2.4, r.z + 1.5] as V3, look: [r.x, 1.4 + 0.3 * lift, r.z] as V3, fov: 46 };
};
// --- shot 2: 1293 (Fase 1 #6 SWAP: dulu S3). Hutan Tarik + Mongol mundur ---
// A4: S2a DIPERDEKAT (dulu 22 m, Wijaya ~11%) — kini ~4,9 m, Wijaya ~37%.
// FIX probe-p6: dulu [7,2.8,15.5] (6,3 m, 26,5% LEMAH) — kini [6.2,2.6,14.2].
// A3: look NAIK mengikuti lengan Wijaya yang menunjuk (naik di sekitar f=318).
const S2a = (f: number) => {
  const u = prog(f, 300, 340);
  return dolly([6.2, 2.6, 20.2], [4, 1.6 + 0.5 * u, 16], pushK(f, 234, 0.002), { fov: 44 });
};
// A3: look S2b mengikuti armada yang mundur ke utara (look z -55 -> -80).
const S2b = (f: number) => {
  const u = prog(f, 354, 474);
  return dolly([8, 14, 40], [0, 2, -55 - 25 * u], pushK(f, 354, 0.0015), { fov: 50 });
};
// --- shot 3: sumpah di halaman istana (Fase 1 #6 SWAP: dulu S2) ---
// S3a: medium-wide halaman istana + Gajah Mada (~15%, bukan speck 6%).
// FIX probe-p6: dulu [11,6.5,30] (GM 6,1% — terlalu kecil untuk dibaca sebagai tokoh).
const S3a = (f: number) => dolly([5, 3.5, 26], [0, 2, 16], pushK(f, 474, 0.0015), { fov: 44 });
// A3: look S3b NAIK mengikuti lengan Gajah Mada yang terangkat bersumpah.
const S3b = (f: number) => {
  const u = prog(f, 530, 570);
  return dolly([1.6, 2.4, 20.2], [0, 1.7 + 0.3 * u, 16.4], pushK(f, 591, 0.002), { fov: 46 });
};
// A3: look S3c BERGESER dari Gajah Mada ke utusan mengikuti surat yang berpindah tangan.
const S3c = (f: number) => {
  const u = prog(f, 662, 728);
  return dolly([4.6, 2.6, 22.5], [0.2 + 1.0 * u, 1.6, 16.4 + 0.8 * u], pushK(f, 662, 0.002), { fov: 46 });
};
// --- shot 4: puncak, DARI ATAS GELADAK JONG (§4.3 Fase 1 #6: dulu aerial kembar S3b) + pasar ---
// A4: S4a DIPERDEKAT (~5,2 m, pelaut ~34%) — dulu 9,6 m (~26%), probe-p6: 22,2% LEMAH.
// FIX probe-p6: kamera lebih dekat ke pelaut-1; layar atas tetap di luar frame (9:16)
// tapi tiang + layar bawah + geladak terbaca.
const S4a = (f: number) => dolly([1.5, 3.8, -67.5], [-1, 3.2, -71], pushK(f, 728, 0.0015), { fov: 46 }); // geladak: layar + pelaut menarik tali
const S4a2 = (f: number) => dolly([0, 3.5, -81], [0, 3.5, -70], pushK(f, 822, 0.0015), { fov: 46 }); // dari haluan, menyusuri geladak; armada + pelabuhan di latar
// A4: S4b DIPERDEKAT + DIPUSATKAN ke pedagang-0 (~5,0 m, ~31%) — dulu 13 m (~18%),
// probe-p6: 21,9-27,3% LEMAH + pedagang-0 di tepi kiri; probe-p6 ronde 2: 29,9% di
// awal shot — base didekatkan 0,4 m lagi. Look diarahkan ke pasar (x 16,5) supaya
// kios ikut masuk frame kanan.
const S4b = (f: number) => dolly([12, 2.5, 18.5], [16, 1.2, 14], pushK(f, 880, 0.001), { fov: 46 }); // RESTILL-3: kamera pindah ke barat-daya (dulu [14.7,3.5,18.6] — bangku kios [17,17] menutupi pedagang-0, f880=f1019 identik); kini garis pandang bersih dari bangku, pedagang-0 ~6,2 m (~32%)
// --- shot 5: juru tulis + peta langit ---
// A3: look S5a mengikuti quill yang bergerak melintasi lontar (x -2 -> -1,7),
// lalu NAIK saat quill diangkat (u>0,7).
const S5a = (f: number) => {
  const u = prog(f, 1020, 1127);
  const lift = clamp01((u - 0.7) / 0.3);
  return dolly([0.2, 2.2, 17.0], [-2 + 0.3 * u, 1.2 + 0.3 * lift, 14], pushK(f, 1020, 0.002), { fov: 44 });
};
const S5b = (f: number) => dolly([-2, 2.0, 19], [-2, 0.7, 12], pushK(f, 1127, 0.0015), { fov: 46 }); // RESTILL-3: kamera pindah ke SELATAN segaris juru tulis<->peta (dulu timur 12,8 m — juru tulis ~12% + peta blob kuning); kini juru tulis ~5,4 m (~30%, duduk) + peta lantai di belakangnya
// --- shot 6: Trowulan ---
const S6a = (f: number) => dolly([-30, 15, 84], [0, 11, 0], pushK(f, 1232, 0.0015), { fov: 46 });
// A3: look S6b mengikuti surat dari utusan (x 0,2, z 12,2) ke Hayam Wuruk (x -1,5, z 11),
// lalu NAIK saat surat diangkat. FIX probe-p6: look z dulu tetap 12,5 (1,5 m di selatan
// HW) sehingga kepala HW di tepi frame — kini z ikut surat 12,2 -> 11.
const S6b = (f: number) => {
  const u = prog(f, 1319, 1407);
  return dolly([1.8, 2.2, 15.5], [0.2 - 1.7 * u, 1.2 + 0.3 * u, 12.2 - 1.2 * u], pushK(f, 1319, 0.002), { fov: 40 });
};
// --- shot 7: perebutan takhta (gelap) ---
// A4: S7a DIPERDEKAT + DIFOKUSKAN ke Hayam Wuruk yang menunjuk (~5,3 m, ~34%).
// FIX probe-p6 (KRITIS): look dulu bergeser -2 -> +2 mengikuti arah tunjuk sehingga
// HW (x=-5) KELUAR frame (ndc x=-1,79). Kamera HARUS tetap di aktor; arah tunjuk
// dibaca dari lengan yang mengarah ke kanan (Wijaya implied off-frame). Pan kecil
// (-5 -> -4,2) memberi gerak tanpa kehilangan aktor.
// A3: look S7a bergeser SEDIKIT mengikuti arah tunjuk (0,8 m, HW tetap di frame).
const S7a = (f: number) => {
  const u = prog(f, 1450, 1490);
  return dolly([-2, 2.0, 20.5], [-5 + 0.8 * u, 1.8, 16], pushK(f, 1407, 0.002), { fov: 44 });
};
// A4/A3: S7b DIREFRAME — bukan wide 50 m, tapi medium prajurit kiri yang MAJU;
// kamera MENGIKUTI prajurit ke utara (z = slz + 5) sehingga jarak tetap ~5,1 m.
// FIX probe-p6 (KRITIS): kamera dulu tetap di [-6,2.5,12] sementara prajurit di x=-8
// (2 m ke kiri) sehingga prajurit KELUAR frame (ndc x=-1,18).
const S7b = (f: number) => {
  const slz = 19 - 5 * clamp01((f / FPS - SHOT_STARTS_S[6]) / (SHOT_STARTS_S[7] - SHOT_STARTS_S[6])); // RESTILL-3: z prajurit kiri — MAJU TERUS 5 m sepanjang S7 (dulu 2 m lalu BERHENTI, f1520=f1626 identik); kamera ikut (lihat cast.ts S7)
  return dolly([-8, 2.5, slz + 5], [-8, 1.5, slz], pushK(f, 1520, 0.0015), { fov: 46 });
};
// --- shot 8: pelabuhan sepi + masjid ---
// A4: S8a DIPERDEKAT (~5,4 m, kapten ~33%) — dulu 17 m (~14%), probe-p6: 22,2% LEMAH.
// Kamera mengikuti kapal yang menjauh (departAt 0->1) + look NAIK mengikuti lambaian.
const S8a = (f: number) => {
  const dep = departAt(f / FPS);
  const sz = -72 - dep * 34;
  const u = prog(f, 1650, 1690);
  return dolly([0, 3.2, sz - 4], [-2.5, 2.8 + 0.5 * u, sz], pushK(f, 1627, 0.0015), { fov: 46 });
};
// A4/A3: S8b DIREFRAME — bukan wide masjid 28 m, tapi medium pedagang yang BERJALAN
// pergi; kamera MENGIKUTI pedagang ke utara (z = tz + 4,5) sehingga jarak tetap ~5,2 m.
// FIX probe-p6 (KRITIS): kamera dulu tetap di [-10,2.5,-14] sementara pedagang berjalan
// ke utara 0,9 m/dtk — di akhir shot pedagang MELEWATI kamera (ndc z=-6,36, di belakang
// kamera, tinggi -2246%). Probe-p6 ronde 2: 27,8% di awal — offset didekatkan 0,5 m.
// Masjid di latar kanan tidak tercapai di 9:16 (x=30, 65° ke kanan) — masjid tetap
// terlihat di S8a/wide, bukan di S8b.
const S8b = (f: number) => {
  const tz = -20 + (f / FPS - SHOT_STARTS_S[7]) * 0.9; // z pedagang (lihat cast.ts S8)
  return dolly([-8.5, 2.3, tz + 4.5], [-6, 1.5, tz], pushK(f, 1733, 0.002), { fov: 46 });
};
// --- shot 9: twist, DARI DALAM SAWAH (§4.3 Fase 1 #6: dulu wide golden kembar S6a) ---
// A3: kamera MENGIKUTI petani yang berjalan ke utara (z petani + 5 m); low-angle di sawah.
// FIX probe-p6 (KRITIS): look dulu ke candi (y=9) sehingga petani (y=0, x=3) KELUAR
// frame kanan (ndc x=2,01). Kini look ke petani (y=1,8, sedikit di atas kepala supaya
// puncak candi ikut masuk frame atas). FIX ronde 3: petani + kamera digeser ke x=0
// (jalur candi) — dulu petani x=3, kamera menoleh timur-laut, candi (x=0) di luar
// frame kiri (ndc x=-1,65); kini petani + candi searah utara (sudut ke candi 5,1°).
const S9a = (f: number) => {
  const fz = 56 - 0.8 * (f / FPS - SHOT_STARTS_S[8]); // z petani-1 (lihat cast.ts S9)
  return dolly([0, 1.3, fz + 5], [0, 1.8, fz], pushK(f, 1828, 0.001), { fov: 48 });
};
// RESTILL-3: aerial y=52 DIGANTI ground-follow (dulu f1921/f2013 gelap + tanpa aktor, twist tak terbaca);
// kini kamera mengikuti petani seperti S9a — petani besar + candi + sawah terbaca, transisi S9a->S9b mulus.
const S9b = (f: number) => {
  const fz = 56 - 0.8 * (f / FPS - SHOT_STARTS_S[8]); // z petani-1 (lanjut S9a)
  return dolly([0, 1.5, fz + 5], [0, 1.8, fz], pushK(f, 1889, 0.001), { fov: 48 });
};
// --- shot 10: OUTRO SUNYI, surat tua di bata merah -> crane up ---
const S10a = (f: number) => dolly([13.8, 3.4, 11.5], [12, 2.2, 8], pushK(f, 2014, 0.002), { fov: 42 }); // surat tua close
// A4: S10b DIPERDEKAT (~3,6 m, anak ~36%) — dulu 18 m (~13%), probe-p6: 26,5% LEMAH.
// A3: look NAIK mengikuti tangan anak yang melambai.
const S10b = (f: number) => {
  const u = prog(f, 2080, 2145);
  return dolly([4.5, 2.2, 17], [3, 1.0 + 0.5 * u, 14], pushK(f, 2080, 0.002), { fov: 42 });
};
const S10c = (f: number) => dolly([24, 20, 86], [0, 12, 0], pushK(f, 2099, 0.0015), { fov: 46 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 133, cut: true, s: S1b },
  ],
  2: [
    { f: 234, s: S2a },
    { f: 354, cut: true, s: S2b },
  ],
  3: [
    { f: 474, s: S3a },
    { f: 591, cut: true, s: S3b },
    { f: 662, cut: true, s: S3c },
  ],
  4: [
    { f: 728, s: S4a },
    { f: 822, dur: 60, s: S4a2 },
    { f: 880, cut: true, s: S4b },
  ],
  5: [
    { f: 1020, s: S5a },
    { f: 1127, cut: true, s: S5b },
  ],
  6: [
    { f: 1232, s: S6a },
    { f: 1319, cut: true, s: S6b },
  ],
  7: [
    { f: 1407, s: S7a },
    { f: 1520, cut: true, s: S7b },
  ],
  8: [
    { f: 1627, s: S8a },
    { f: 1733, cut: true, s: S8b },
  ],
  9: [
    { f: 1828, s: S9a },
    { f: 1889, dur: 100, s: S9b },
  ],
  10: [
    { f: 2014, s: S10a },
    { f: 2080, cut: true, s: S10b },
    { f: 2099, dur: 60, s: S10c },
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
// BLUR OFF TOTAL (Fase 1 #6, perintah L 3 Des 18:27 — "Gak usah pake blur"):
// cInf 0 di SEMUA entri. Focus tetap dipertahankan (dipakai focusAt bila
// LensBlur dihidupkan kembali) tapi tidak memengaruhi gambar selama cInf 0.
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0, focus: (f) => runnerFaceAt(f / FPS) }, // hook close-up: wajah utusan
  { f: 133, cInf: 0, focus: (f) => runnerFaceAt(f / FPS) },
  { f: 234, cInf: 0, focus: () => [4, 2, 10] }, // 1293 hutan Tarik (SWAP)
  { f: 354, cInf: 0, focus: () => [0, 2, -55] }, // wide pelabuhan, kapal menjauh (SWAP)
  { f: 474, cInf: 0, focus: () => [0, 3, 3] }, // halaman sumpah (SWAP)
  { f: 591, cInf: 0, focus: () => [0, 2.1, 4] }, // Gajah Mada close (SWAP)
  { f: 662, cInf: 0, focus: () => [1.2, 1.6, 5.2] }, // serah surat (SWAP)
  { f: 728, cInf: 0 }, // geladak jong
  { f: 822, cInf: 0 }, // geladak dari haluan
  { f: 880, cInf: 0, focus: () => [17, 2, 14] }, // pasar dekat
  { f: 1020, cInf: 0, focus: () => [-2, 1.9, 8] }, // juru tulis close-up
  { f: 1127, cInf: 0 }, // peta langit
  { f: 1232, cInf: 0 }, // kota wide
  { f: 1319, cInf: 0, focus: () => [0, 1.2, 12.5] }, // CU tangan + surat
  { f: 1407, cInf: 0, focus: () => [0, 3, 4] }, // dua kubu
  { f: 1520, cInf: 0 },
  { f: 1627, cInf: 0 }, // kapal terakhir
  { f: 1733, cInf: 0, focus: () => [30, 5, -32] }, // masjid
  { f: 1828, cInf: 0, focus: () => [0, 9, 0] }, // twist dari dalam sawah
  { f: 1889, cInf: 0 }, // aerial tinggi, peta padam
  { f: 2014, cInf: 0, focus: () => [12, 2.2, 8] }, // surat tua
  { f: 2080, cInf: 0, focus: () => [0, 12, 0] },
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
