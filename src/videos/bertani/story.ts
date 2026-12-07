// Timeline of the Bertani short (#13 "PETANI PERTAMA", NASKAH-13-BERTANI.md):
// RETIMED to the real narration audio (REVISI VO v2): per-shot VO durations
// measured from bertani_audio/vo01..vo10.mp3 (total 68.78 s). Final audio is
// sped up atempo 1.03 at mux time, so each shot's length is
// frames_i = round(((dur_i / 1.03) + 0.25) * 30) — 0.25 s tail pause per shot.
// Total = 2076 frames = 69.2 s at 30 fps. Captions (Bertani.tsx) are generated
// FROM the VO lines below, never from ASR: every word is captioned, numbers
// stay digits (P20).
// Camera v3 (2026-12-07, staging referensi): karakter 50-70% tinggi frame,
// tiap shot dipecah 2-3 sub-shot dengan cut tiap 3-5 dtk mengikuti ketukan
// narasi, kamera SELALU bergerak (push-in + drift look + zoom fov di tiap
// sub-shot). Shot lebar hanya pengecualian: establishing S1A/S7A (plakat
// harus utuh), S2C, S9C (fajar->gelap), S10B (zoom-out penutup).
// pctH = charH / (2*dist*tan(fov/2)); charH badan 1.9xscale (qa/char-size.py),
// bar aksi >=30%, target v3 50-70% (wajah CU 22-40%). NO DOF anywhere
// (naskah production note: blur/DOF mati — every DOF entry is cInf 0).
export const FPS = 30;
export const TOTAL = 2076;
export type V3 = [number, number, number];

/** VO per shot — REVISI VO v2 dari NASKAH-13-BERTANI.md (jangan diubah). */
export const VO: string[] = [
  "12.000 tahun lalu, manusia kelaparan. Berburu, tapi sering pulang tangan kosong.",
  "Es mencair, dunia menghangat. Gandum liar tumbuh lebat di Bulan Sabit Subur.",
  "Seseorang menabur biji ke tanah. Bukan dibuang, tapi ditanam.",
  "Bulan berganti, biji itu tumbuh. Makanan kini menunggu manusia, bukan sebaliknya.",
  "Panen pertama tiba. Gandum dipotong, ditumbuk, disimpan dalam gerabah.",
  "Kambing dan domba dipelihara di kandang. Daging dan susu tinggal di desa.",
  "9.000 tahun lalu di Yangtze, petani menanam padi di lumpur basah.",
  "Makanan berlebih, desa membesar. Lahir tukang, pemimpin, prajurit. Peradaban dimulai.",
  "Harganya mahal: petani bekerja dari fajar sampai gelap, lebih berat dari berburu.",
  "Setiap nasi dan roti hari ini berawal dari segenggam biji itu.",
];

/** Panjang tiap shot (frame) dari durasi VO asli: vo01..vo10 =
 *  7.608/7.128/6.000/7.824/6.624/6.480/6.312/8.640/7.032/5.136 s. */
export const SHOT_LENS = [229, 215, 182, 235, 200, 196, 191, 259, 212, 157];
export const SHOT_STARTS_F = SHOT_LENS.reduce<number[]>((acc, len, i) => [...acc, i === 0 ? 0 : acc[i - 1] + SHOT_LENS[i - 1]], []);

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

// ---------------- story-progress helpers (dipakai world.ts) ----------------
/** progres 0..1 di dalam shot id pada frame f */
export const shotProg = (id: number, f: number) => clamp01((f - SHOT_STARTS_F[id - 1]) / SHOT_LENS[id - 1]);
/** shot 2: es mencair — sisa es 1 -> 0.25 sepanjang shot */
export const iceAt = (f: number) => 1 - 0.75 * shotProg(2, f);
/** shot 4: tunas tumbuh 0 -> 1 (dengan percepatan di tengah) */
export const sproutAt = (f: number) => smooth(shotProg(4, f));
/** shot 4: siklus matahari cepat — 3 putaran siang selama satu shot */
export const sunCycleAt = (f: number) => shotProg(4, f) * 3;
/** shot 5: sebagian gandum sudah terpotong (0 -> 0.55) */
export const cutAt = (f: number) => 0.55 * smooth(shotProg(5, f));
/** shot 6: ternak masuk kandang 0 -> 1 */
export const herdAt = (f: number) => smooth(clamp01((shotProg(6, f) - 0.08) / 0.8));
/** shot 9: matahari fajar -> gelap (elevasi turun, cahaya meredup) */
export const dayArcAt = (f: number) => shotProg(9, f);

// ---------------- shots ----------------
export type Light = "day" | "golden" | "dusk";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 229, light: "dusk" },      // HOOK: pemburu pulang tangan kosong, senja
  { id: 2, a: 229, b: 444, light: "golden" },  // es mencair, padang gandum liar
  { id: 3, a: 444, b: 626, light: "day" },     // perempuan menabur biji (close-up tangan)
  { id: 4, a: 626, b: 861, light: "day" },     // tunas tumbuh, matahari berputar cepat
  { id: 5, a: 861, b: 1061, light: "golden" },  // panen pertama: sabit + gerabah
  { id: 6, a: 1061, b: 1257, light: "day" },    // kambing & domba masuk kandang
  { id: 7, a: 1257, b: 1448, light: "day" },   // sawah Yangtze: tanam padi di lumpur
  { id: 8, a: 1448, b: 1707, light: "day" },   // desa membesar, lumbung penuh
  { id: 9, a: 1707, b: 1919, light: "dusk" },  // petani membungkuk fajar -> gelap
  { id: 10, a: 1919, b: TOTAL, light: "golden" }, // PENUTUP: segenggam biji -> zoom out desa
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
/** pull-out (kebalikan pushK): kamera menjauh selama sub-shot */
const pullK = (f: number, f0: number, rate: number) => pushK(f, f0, -rate, -rate);
/** look bergerak halus dari l0 ke l1 selama sub-shot (tracking/pan) */
const drift = (l0: V3, l1: V3, f: number, f0: number, dur: number): V3 => {
  const u = smooth((f - f0) / dur);
  return [l0[0] + (l1[0] - l0[0]) * u, l0[1] + (l1[1] - l0[1]) * u, l0[2] + (l1[2] - l0[2]) * u] as V3;
};
/** satu sub-shot v3: dolly-in + look drift + zoom fov, semua dari frame f0 */
const sub = (f0: number, dur: number, pos: V3, l0: V3, l1: V3, v0: number, v1: number, rate: number) =>
  (f: number) => dolly(pos, drift(l0, l1, f, f0, dur), pushK(f, f0, rate),
    { fov: v0 + (v1 - v0) * smooth((f - f0) / dur) });
/** lateral track/orbit: kamera bergerak menyamping (pos lerp) sambil look
 *  mengikuti subjek — background parallax penuh, metrik Rule 26 naik besar
 *  (translasi terbaca jauh lebih kuat daripada aksi di tempat). */
const track = (f0: number, dur: number, p0: V3, p1: V3, l0: V3, l1: V3, v0: number, v1: number) =>
  (f: number) => {
    const u = smooth((f - f0) / dur);
    const pos = [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u] as V3;
    return { pos, look: drift(l0, l1, f, f0, dur), fov: v0 + (v1 - v0) * u };
  };

// Set geography (world.ts): jalur pemburu z~9 barat; ladang gandum z -26..-4;
// petak tabur di (-6, 2); gerabah di (5.5,-1); kandang x 10..20, z -8..2;
// sawah Yangtze di (-26, 16); desa x 12..30, z -14..4; titik penutup (8, 6).
// v3: tiap shot = 2-3 sub-shot (a/b/c), cut pada ketukan narasi; pctH desain
// dihitung charH=1.9xscale / (2*dist*tan(fov/2)). Pengecualian wide yang
// dipertahankan: S1a + S7a (plakat harus utuh), S2c, S10b (penutup).
// shot 1: pemburu berjalan -12 -> -8.6 di z 9 (senja, dari barat)
// S1a = S1 lama (garis pandang bersih dari pohon (-14,16); plakat utuh).
// S1b tracking head-on dari timur (pemburu berjalan ke arah kamera, 47-66%H);
// kamera selatan dilarang: plakat (-12.2, 5.6) segaris di belakang pemburu
// sehingga terpotong di tepi kiri (f114). S1c CU wajah dari selatan, tegak
// lurus jalur — plakat 31° di luar sumbu pandang, tidak masuk frame (f190).
const S1a = (f: number) => dolly([-10.2, 3.1, 22.5], [-10.6, 1.25, 9], pushK(f, 0, 0.003), { fov: 46 });
const S1b = sub(76, 76, [-3.4, 3.2, 9.2], [-9.85, 1.3, 9.0], [-8.6, 1.3, 9.0], 44, 42, 0.001);
const S1c = sub(152, 77, [-8.6, 1.75, 11.6], [-8.6, 1.9, 9.0], [-8.6, 1.9, 9.0], 40, 38, 0.002);
// shot 2: padang gandum liar keemasan, es mencair di latar utara (tanpa karakter)
// S2a DI DALAM ladang (kepala gandum memenuhi frame, bergoyang); S2b es
// mencair DARI ATAS ladang — kamera lama (y 1.3, di tengah gandum) hanya
// melihat batang raksasa (f350); lempeng es NE di (10.5, -26.5).
// S2c wide pull-back padang + matahari.
const S2a = sub(229, 81, [0.5, 1.15, -4.5], [1.5, 1.25, -13], [3.0, 1.2, -14], 46, 42, 0.004);
const S2b = sub(310, 80, [10.5, 2.8, -13.5], [10.5, 1.0, -26.5], [10.5, 1.0, -26.5], 44, 42, 0.003);
const S2c = (f: number) => dolly([-5.0, 2.4, 8.0], [0, 1.6, -15], pullK(f, 390, 0.003), { fov: 48 });
// shot 3: perempuan berlutut menabur di petak (-6, 2); sow -> melangkah -> sow
// S3a medium sow (~62%H); S3b tracking langkah antarbaris; S3c CU tangan +
// biji jatuh dari SISI TIMUR, profil — kamera selatan lama menatap dada:
// kepala terpotong atas, tangan tersembunyi di balik badan (f596). Look
// mengikuti drift penabur (worldX: z 3.4 -> ~1.0).
const S3a = sub(444, 69, [-6.0, 1.7, 6.8], [-6.0, 0.8, 3.0], [-6.0, 0.8, 3.0], 44, 42, 0.003);
const S3b = sub(513, 53, [-5.2, 1.7, 6.6], [-6.2, 0.8, 3.2], [-6.2, 0.8, 2.5], 44, 42, 0.003);
const S3c = sub(566, 60, [-2.8, 1.4, 1.6], [-6.5, 0.95, 1.9], [-6.5, 0.95, 0.8], 40, 38, 0.002);
// shot 4: tunas di petak yang sama; perempuan menyaksikan, matahari berputar
// S4a medium takjub (~63%H); S4b tracking berjalan mendekat ke tunas;
// S4c medium merayakan + matahari berputar di langit.
const S4a = sub(626, 94, [-1.8, 1.8, 8.6], [-3.4, 1.35, 3.8], [-3.4, 1.35, 3.8], 42, 40, 0.003);
const S4b = sub(720, 80, [-2.6, 1.7, 7.6], [-4.0, 1.0, 3.2], [-4.5, 0.9, 2.7], 42, 40, 0.003);
const S4c = sub(800, 61, [-2.4, 1.9, 7.4], [-4.5, 1.3, 2.7], [-4.5, 1.3, 2.7], 44, 42, 0.004);
// shot 5: panen di tepi ladang (z -5..-6), gerabah di (5.5,-1)
// S5a/S5b ORBIT lateral mengelilingi pemotong (parallax latar penuh —
// mencangkul di tempat hampir tak terbaca metrik Rule 26, step-diff S5 cuma
// 2.83; kamera lama juga menembak tepat segaris batang gandum ke wajah (f968).
// S5c medium perempuan menuang ke gerabah (pour ke-3, t 4.7).
const S5a = track(861, 74, [-4.6, 2.8, 0.6], [-1.4, 2.8, 0.6], [-3.0, 1.0, -5.0], [-3.0, 1.0, -5.0], 42, 40);
const S5b = track(935, 65, [1.0, 2.8, -0.6], [4.0, 2.8, -0.6], [2.5, 1.0, -6.2], [2.5, 1.0, -6.2], 42, 40);
const S5c = sub(1000, 61, [6.8, 1.7, 3.6], [5.0, 0.95, -0.6], [5.0, 0.95, -0.6], 42, 40, 0.003);
// shot 6: ternak masuk kandang dari barat (x 4 -> 15, z -3); penggembala
// berjalan 8 m (t 1.1-5.8) lalu memanggil lagi (t 5.9)
// S6a/S6b tracking medium DARI UTARA jalur (kamera selatan lama menembak
// menembus kandang: domba menutup lensa, penggembala keluar tepi kiri —
// f1098/f1172 tanpa penggembala; look lama juga mendahului langkahnya).
// Gandum di x>8 hanya z<=-16, jadi sisi utara bersih; pohon (8,-14) dihindari
// dengan kamera S6a di x 4.5. S6c dipertahankan (f1233 lolos). S6a: look
// mengikuti LANGKAH NYATA penggembala (diam f1061-1094, jalan f1094-1135) —
// drift() linier lama mendahului langkah 0.9 unit, penggembala keluar tepi
// kanan (f1098); kamera dinaikkan ke 2.8 (gandum depan menutup frame).
const S6a = (f: number) => {
  const u = clamp01((f - 1094) / 41);
  const hx = 5.6 + 2.33 * u, hz = -9.4 + (hx - 5.6) * 0.25;
  // v3-fix3 (perintah Bos): kamera barat-utara + naik (3.0, 3.4, -15.0) —
  // kamera lama (4.5, 2.8, -14) menatap lewat gandum depan + kambing dekat
  // di sudut bawah. Hewan menghadap utara saat digiring, jadi kamera utara
  // = muka hewan; sightline kini di atas kepala gandum (<=1.65).
  return dolly([3.0, 3.4, -15.0], [hx, 1.1, hz], pushK(f, 1061, 0.003), { fov: 40 });
};
const S6b = sub(1135, 75, [10.0, 2.3, -13.5], [7.9, 1.1, -8.8], [12.1, 1.1, -7.8], 44, 42, 0.003);
const S6c = sub(1210, 47, [13.6, 1.8, -2.4], [13.5, 1.15, -7.3], [13.5, 1.15, -7.3], 42, 40, 0.003);
// shot 7: sawah Yangtze (-26, 16), petani membungkuk menanam.
// S7a establishing (plakat + petani utuh — gate stills shot07 dipertahankan;
// dist lama 9.5/fov 46 hanya selebar 4.5 unit: plakat terpotong kiri, petani
// terpotong kanan di f1293 → mundur ke dist ~12, fov 50, lebar 6.3 unit).
// S7b medium menanam (~64%H); S7c CU tangan di lumpur dari TENGGARA —
// petani mundur 0.7 ke selatan (t 2.7-4.1), posisi S7c (-24.4, 17.2);
// kamera barat lama menatap plakat, petani terlempar ke tepi kiri (f1424).
const S7a = (f: number) => dolly([-25.9, 2.4, 28.5], [-25.9, 1.25, 16.6], pushK(f, 1257, 0.002), { fov: 50 });
const S7b = sub(1330, 70, [-23.9, 1.8, 21.4], [-24.6, 1.05, 16.5], [-24.3, 1.05, 16.5], 44, 42, 0.003);
const S7c = sub(1400, 48, [-22.5, 1.3, 20.5], [-24.4, 0.6, 17.2], [-24.4, 0.6, 17.2], 40, 38, 0.002);
// shot 8: desa membesar — tiap sub-shot fokus ke kelompok karakter lain
// (pengangkut -> lumbung -> anak + perempuan); tidak ada wide desa lagi.
// S8a medium pengangkut (~56%H); S8b medium lumbung DARI UTARA (karung di
// (20.4-21.25, -3.1) tepat di depan pekerja dari selatan — kamera dinaikkan
// pun tak menolong, f1585; dari utara pekerja di depan, karung + lumbung
// (22,-5) di belakangnya); S8c medium anak + perempuan.
const S8a = sub(1448, 92, [13.4, 1.9, 4.8], [13.6, 1.1, 0.4], [14.6, 1.1, 0.0], 44, 42, 0.003);
const S8b = sub(1540, 90, [21.4, 2.0, -8.0], [21.5, 1.1, -3.4], [21.5, 1.1, -3.4], 42, 40, 0.003);
const S8c = sub(1630, 77, [15.6, 1.8, 10.8], [16.0, 1.05, 6.0], [16.0, 1.05, 6.0], 44, 42, 0.003);
// shot 9: petani membungkuk di ladang (-2,-10), bayangan memanjang, fajar->gelap
// S9a/S9b ORBIT lateral (mencangkul di tempat: step-diff S9 cuma 4.07).
// S9c medium PROFIL dari timur (~63%H, petani merosot terbaca) — kamera lama
// dist 9.3/fov 46 hanya 24%H, slump tak terbaca (f1892); fajar->gelap tetap
// terbaca dari cahaya, bukan dari framing lebar.
const S9a = track(1707, 83, [-3.8, 1.8, -0.8], [-0.2, 1.8, -0.8], [-2.0, 1.0, -5.8], [-2.0, 1.0, -5.8], 42, 40);
const S9b = track(1790, 75, [-1.8, 1.6, -1.6], [0.0, 1.6, -1.6], [-2.0, 1.0, -5.6], [-2.0, 1.0, -5.6], 40, 38);
const S9c = sub(1865, 54, [3.2, 2.6, -5.8], [-2.0, 1.15, -5.8], [-2.0, 1.15, -5.8], 42, 42, 0.001);
// shot 10: close-up tangan menggenggam biji di (8, 6) -> GLIDE zoom out ke desa + ladang
// S10a CU wajah + tangan (~76%H, kepala utuh di atas pita caption);
// S10b glide zoom-out penutup (plakat PETANI PERTAMA tetap utuh terbaca).
const S10a = sub(1919, 66, [9.2, 1.75, 10.8], [8.0, 1.5, 6.0], [8.0, 1.5, 6.0], 40, 38, 0.003);
const S10b = (f: number) => dolly([1, 6.5, 27], [14, 1.6, -2], 1, { fov: 48 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 76, cut: true, s: S1b }, { f: 152, cut: true, s: S1c }],
  2: [{ f: 229, s: S2a }, { f: 310, cut: true, s: S2b }, { f: 390, cut: true, s: S2c }],
  3: [{ f: 444, s: S3a }, { f: 513, cut: true, s: S3b }, { f: 566, cut: true, s: S3c }],
  4: [{ f: 626, s: S4a }, { f: 720, cut: true, s: S4b }, { f: 800, cut: true, s: S4c }],
  5: [{ f: 861, s: S5a }, { f: 935, cut: true, s: S5b }, { f: 1000, cut: true, s: S5c }],
  6: [{ f: 1061, s: S6a }, { f: 1135, cut: true, s: S6b }, { f: 1210, cut: true, s: S6c }],
  7: [{ f: 1257, s: S7a }, { f: 1330, cut: true, s: S7b }, { f: 1400, cut: true, s: S7c }],
  8: [{ f: 1448, s: S8a }, { f: 1540, cut: true, s: S8b }, { f: 1630, cut: true, s: S8c }],
  9: [{ f: 1707, s: S9a }, { f: 1790, cut: true, s: S9b }, { f: 1865, cut: true, s: S9c }],
  10: [{ f: 1919, s: S10a }, { f: 1985, dur: 91, s: S10b }],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: DOF MATI TOTAL (catatan produksi naskah) ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = SHOTS.map((s) => ({ f: s.a, cInf: 0, focus: () => camAt(s.id, s.a).look }));
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i];
  return { cInf: 0, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => camAt(id, f).look;

// ---------------- caption timing (dipakai Bertani.tsx) ----------------
/** Pecah satu baris VO menjadi potongan caption: maks 9 kata per potongan
 *  (tampil <= 2 baris, 4-6 kata/baris), sisa < 4 kata digabung ke potongan
 *  terakhir. Setiap kata VO tampil tepat satu kali. */
export const captionChunks = (line: string): string[] => {
  const words = line.replace(/,/g, "").split(/\s+/).filter(Boolean);
  if (words.length <= 9) return [words.join(" ")];
  const k = Math.ceil(words.length / 9); // bagi rata: tiap potongan 5-9 kata (<= 2 baris)
  const base = Math.floor(words.length / k), rem = words.length % k;
  const chunks: string[] = [];
  let i = 0;
  for (let c = 0; c < k; c++) {
    const n = base + (c < rem ? 1 : 0);
    chunks.push(words.slice(i, i + n).join(" "));
    i += n;
  }
  return chunks;
};
/** Potongan caption aktif pada frame f + progres kata di dalam shot. */
export const captionAt = (f: number): { text: string; shot: number } => {
  const s = shotAt(f);
  const line = VO[s.id - 1];
  const totalWords = line.replace(/,/g, "").split(/\s+/).filter(Boolean).length;
  const chunks = captionChunks(line);
  const prog = (f - s.a) / (s.b - s.a);
  let acc = 0;
  for (const c of chunks) {
    const w = c.split(/\s+/).length;
    acc += w / totalWords;
    if (prog <= acc) return { text: c, shot: s.id };
  }
  return { text: chunks[chunks.length - 1], shot: s.id };
};
