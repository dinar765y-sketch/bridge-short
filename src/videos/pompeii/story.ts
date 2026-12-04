// Timeline of the Pompeii short — FASE 1 rework (standar D9, 2026-12-04).
// RETIME ke VO Tigor (ElevenLabs, 63.242 dtk) — SHOT_STARTS_S dari
// work/voice/shot_starts_pompeii_tigor.json (parent, terverifikasi 13:21).
// Line starts Tigor: 0 / 5.567 / 13.842 / 20.709 / 26.865 / 31.972 / 38.885 /
// 44.992 / 51.866 / 59.742 s (total 67.5 dtk, 2025f). Shot 10 = twist + outro sunyi
// 4.258 dtk (pola D9). TANPA CTA (Baris 10 CTA dihapus, preseden D9 + P12).
// Baris->shot (naskah Tigor, 139 kata): 1 hook/kota ramai | 2 langit hitam |
// 3 hujan batu | 4 awan panas | 5 Plinius Muda | 6 dua surat | 7 jenazah |
// 8 penggalian 1748 | 9 Fiorelli 1863 | 10 twist + outro sunyi.
// Protagonis TITUS (baker) aktor S1-S4, Plinius Muda S5-S6, Archaeologist/Fiorelli
// S7-S10; 15 verb tubuh berbeda. DOF OFF TOTAL (cInf 0 semua — perintah L, blur OFF).
// S4 = torn + RUN tracking + RESCUE (awan panas: v2 S4+S5 digabung);
// S5 = POINT + WAVE kapal (v2 S6a+S6c); S6 = WRITE 2 setup (v2 S6b, diperpanjang);
// S9 = TOUCH + HOLD roti (callback, 2 setup); S10b = CUT ke CU shard (bukan crane glide).
// Shot plan: 1 bakery close-up (Titus + oven, hook), 2 busy town -> sky blackens,
// 3 pumice rain + ash strata piling, 4 pyroclastic surge (Titus torn -> lari -> tolong),
// 5 Pliny at Misenum (terrace + rescue ship), 6 Pliny writes the two letters,
// 7 DIAGRAM = DUNIA: strata cutaway cross-section of the buried town (NO board/paper,
// NO text/numbers in video), 8 time passes: ash mounds -> dig 1748, 9 Fiorelli 1863
// (bread callback close-up — carbonised loaf, wajah terakhir yang terawetkan),
// 10 Pompeii today (twist) + outro sunyi.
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
// Keyed ke line starts TIGOR: S1 0 / S2 5.567 / S3 13.842 / S4 20.709 / S5 26.865 /
// S6 31.972 / S7 38.885 / S8 44.992 / S9 51.866 / S10 59.742 s.
// eruptionAt: the smoke column over Vesuvius. 0 while the town is at peace,
// ramps up as the sky blackens (shot 2), full through the pumice fall, the
// dilemma and the surge (shots 3-4), thinner seen from Misenum (shot 5-6),
// gone once the town is buried (shots 7+).
export const eruptionAt = (t: number) =>
  lin([[0, 0], [5.567, 0], [9.0, 0.9], [13.842, 1], [26.865, 1], [31.972, 0.55], [38.885, 0], [67.5, 0]], t);
// ashAt: how much of the town is under ash. Builds through shots 2-4, complete
// in shots 5-8 (buried), partly cleared in the ruins shot 10.
export const ashAt = (t: number) =>
  lin([[0, 0], [5.567, 0], [13.842, 0.25], [20.709, 0.7], [26.865, 1], [51.866, 1], [59.742, 0.55], [67.5, 0.4]], t);
// surgeAt: the pyroclastic surge sweeping in during shot 4 only (awan panas).
export const surgeAt = (t: number) =>
  lin([[0, 0], [20.709, 0], [21.7, 0.35], [23.5, 1], [26.865, 1], [27.8, 0], [67.5, 0]], t);
// ashDarkAt: the sky darkening as ash blots out the sun (shots 2-4, peak in 4),
// clear once at Misenum (shot 5, across the bay).
export const ashDarkAt = (t: number) =>
  lin([[0, 0], [5.567, 0], [9.0, 0.35], [13.842, 0.7], [20.709, 0.9], [24.0, 0.9], [26.865, 0], [67.5, 0]], t);
// buriedAt: the smooth ash mounds that hide the town (shots 7-8 only).
export const buriedAt = (t: number) =>
  lin([[0, 0], [38.885, 0], [40.5, 1], [51.866, 1], [53.0, 0], [67.5, 0]], t);
// digAt: the excavation pit is open (shot 8 only).
export const digAt = (t: number) =>
  lin([[0, 0], [44.992, 0], [46.5, 1], [51.866, 1], [53.0, 0], [67.5, 0]], t);
// ashFallAt: pumice + ash raining from the sky (shots 2-4, heaviest in shot 3).
export const ashFallAt = (t: number) =>
  lin([[0, 0], [5.567, 0], [7.5, 0.5], [13.842, 1], [20.709, 1], [26.865, 0.6], [31.972, 0], [67.5, 0]], t);

// ---------------- shots (frames = line starts Tigor x 30) ----------------
// SHOT_STARTS_S Tigor: 0 / 5.567 / 13.842 / 20.709 / 26.865 / 31.972 / 38.885 /
// 44.992 / 51.866 / 59.742 / 67.5 — frame starts 0 / 167 / 415 / 621 / 806 / 959 /
// 1167 / 1350 / 1556 / 1792 / 2025 (shot_starts_pompeii_tigor.json, parent 13:21).
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 167, light: "day" },       // hook: Titus + oven close-up, then busy street
  { id: 2, a: 167, b: 415, light: "day" },     // the morning turns black; the column rises
  { id: 3, a: 415, b: 621, light: "day" },     // pumice rain, roofs collapse, ash piles up
  { id: 4, a: 621, b: 806, light: "day" },     // awan panas: Titus torn -> lari -> tolong
  { id: 5, a: 806, b: 959, light: "day" },     // Misenum: Pliny watches, uncle's ship sails
  { id: 6, a: 959, b: 1167, light: "day" },    // Pliny writes the two letters to Tacitus
  { id: 7, a: 1167, b: 1350, light: "day" },   // DIAGRAM = DUNIA: strata cutaway of the buried town
  { id: 8, a: 1350, b: 1556, light: "golden" }, // time passes: mounds -> dig 1748
  { id: 9, a: 1556, b: 1792, light: "golden" }, // Fiorelli 1863: bread callback, carbonised loaf
  { id: 10, a: 1792, b: TOTAL, light: "golden" }, // today: twist + outro sunyi (f1897-2025)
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

// shot 1: Titus PULL (profile, menarik peel dari oven — kamera dari timur,
// profile hadap kanan-layar, oven di bg kanan), lalu SERVE medium di stall.
// FIX restill-1 S1a: push 0.0008 -> 0.0004 + look ke Titus (-7,14) —
// push lama membuat Titus setengah keluar tepi kiri di f79 (LOLOS-LEMAH).
const S1a = (f: number) => dolly([0, 2.0, 15.5], [-7, 1.2, 14], pushK(f, 0, 0.0004), { fov: 36 });
const S1b = (f: number) => dolly([-1, 2.2, 20.5], [-1, 1.4, 14.25], pushK(f, 80, 0.001), { fov: 40 }); // FIX restill-1b: push 0.002 -> 0.001 (Titus di ndc -0.98 di f166, nyaris keluar)
// P5v2: look TETAP di -1.0 (two-shot Titus + pelanggan). Look yang bergeser ke
// pelanggan (-1.0 -> -0.5, "mengikuti roti") mendorong Titus KELUAR kiri
// (probe v2: Titus ndc -1.24 di f120, -1.35 di f166 = OUT). Kamera mengikuti
// aksi lewat dolly push + reach pelanggan + roti terangkat, bukan look pan.
// shot 2: low on the street, Titus SHIELD menatap kolom — kamera TEPAT di selatan
// Titus (x sama) agar ia di tengah horizontal; kolom di langit atas. fov 54 lebar.
// P5v2 (A3+A4): kamera LEBIH DEKAT (z 18 -> 15.5, Titus 28% -> ~40%) + look
// MENENGADAH mengikuti lengan yang naik (y 2 -> 10, f167-230) ke kolom letusan.
const S2a = (f: number) => dolly([-2, 2.0, 15.5], [-3, 2 + 8 * smooth((f - 167) / 63), -50], pushK(f, 167, 0.0002), { fov: 54 });
const S2b = (f: number) => dolly([-2, 3, 24], [-10, 30, -120], pushK(f, 316, 0.0015), { fov: 50 });
// shot 3: medium — Titus + warga COVER berlindung dari hujan pumice -> street level
// FIX restill-1 S3a: kamera (6,14) di timur = atap merah foreground menutupi Titus
// + 60% frame (OK-LEMAH) — pindah ke selatan Titus (2,16), atap tidak menghalangi.
// P5v2 (A3+A4): kamera LEBIH DEKAT (S3a z 16 -> 14, S3b z 16 -> 14; Titus 28-34% ->
// ~35-40%) + look MENENGADAH mengikuti tangan yang naik ke atas kepala.
const S3a = (f: number) => dolly([2, 4, 14], [2, 1.8 + 0.5 * smooth((f - 415) / 65), 8], pushK(f, 415, 0.002), { fov: 46 });
const S3b = (f: number) => dolly([5, 2.5, 14], [1, 1.5 + 0.5 * smooth((f - 520) / 65), 8], pushK(f, 520, 0.002), { fov: 46 });
// shot 4 (awan panas): dilemma — Titus TORN close-up dari sisi LAIN (front, kamera
// selatan; oven di bg kiri, jalan keluar di kanan), lalu TRACKING low dia lari,
// lalu RESCUE close (membungkuk menolong wanita jatuh).
const S4a = (f: number) => dolly([-4, 2.0, 20], [-7, 1.5, 12], pushK(f, 621, 0.002), { fov: 36 });
// S4b: TRACKING — kamera bergerak ke selatan BERSAMA Titus (lari +z 1.8 m/s dari z=8,
// cast.ts S4b, mulai f683 t=22.767), tetap di baratnya (x=-5) di y=1.2, jadi profile
// run + kaki + abu terbang tetap terbingkai sementara jalanan bergeser.
// BUKAN street wide statis (twin S3b).
const S4b = (f: number) => {
  const z = 8 + (f / FPS - 22.767) * 1.8;
  return { pos: [-5, 1.2, z + 2] as V3, look: [0, 1.2, z] as V3, fov: 46, roll: 0 };
};
// S4c: RESCUE close — Titus membungkuk + reach ke wanita jatuh (kontak tangan).
// P5v2: look MENGIKUTI tangan yang menurun (y 1.2 -> 0.8, f745-782) lalu naik
// sedikit saat ia menarik wanita ke arah aman (0.8 -> 1.0, f782-806).
const S4c = (f: number) => dolly([3, 2.5, 16], [0, 1.2 - 0.4 * smooth((f - 745) / 37) + 0.2 * smooth((f - 782) / 24), 10.5], pushK(f, 745, 0.002), { fov: 46 });
// shot 5 (Plinius Muda): POINT di teras (kolom di seberang teluk) ->
// WAVE ke kapal pamannya yang berlayar menyelamatkan (kapal ke utara, ke Pompeii)
// FIX restill-1: kamera LAMA di x=-2 (tepat di sumbu Pliny-meja) = meja (y=1.9)
// menutupi Pliny (kepala y=1.74) — hanya puncak kepala terlihat (GAGAL).
// Pliny pindah ke (-2,98) (selatan meja, di depan meja); kamera digeser ke x=0
// + S5b mundur jauh agar Pliny + kapal (x=2, world.ts) sama-sama masuk FOV 9:16.
const S5a = (f: number) => dolly([0, 2.2, 104], [-2, 3, 92], pushK(f, 806, 0.001), { fov: 50 }); // FIX restill-1b: look (-2,85) -> (-2,92) — look lama ke kolom jauh = Pliny di ndc -0.96 (tepi kiri); look baru ke Pliny + kolom di bg atas
// P5v2 (t=30s, A3+A4): S5b JAUH LEBIH DEKAT — kamera (-1,106) -> (-2,103.5), Pliny
// 23-25% -> ~35-40% (v1 "cuman di zoom" kota, Pliny kecil). Kapal (2,~78) tetap
// masuk FOV (5° di kanan sumbu pandang, setengah-FOV horizontal ~15°). Look naik
// mengikuti tangan yang melambai (y 2 -> 2.5, f883-920).
const S5b = (f: number) => dolly([-2, 2.2, 103.5], [-1, 2 + 0.5 * smooth((f - 883) / 37), 90], pushK(f, 883, 0.0008), { fov: 50 });
// shot 6 (dua surat): WRITE desk medium -> WRITE CU (quill + kertas dekat).
// 2 setup untuk 208f (6.9 dtk) — framing baru tiap ~3.5 dtk, bukan 1 setup statis.
// FIX restill-1: kamera LAMA (y=2.2/1.8, selatan meja) = meja menutupi Pliny
// DUDUK (kepala y=1.2) — hanya puncak kepala di balik kaki meja (GAGAL).
// Kamera BARU dari ATAS (y=4.5/3.0): garis pandang ke kepala Pliny lewat DI ATAS
// meja (y=2.1 di atas meja 1.9) — meja + kertas + quill + Pliny terlihat.
// FIX restill-2: kamera ATAS restill-1 TIDAK CUKUP — Pliny masih di (-2,95.5)
// UTARA meja (tersembunyi di balik meja) + meja terlalu dekat mengisi frame
// (GAGAL lagi). Pliny PINDAH ke (-2,98) SELATAN meja (cast.ts) + kamera MUNDUR
// (z=102/100) + lebih rendah (y=3.0/2.5) + look ke Pliny+meja (97.5) — Pliny
// di DEPAN meja (tidak terhalang), meja + kertas di belakangnya.
// FIX restill-3: Pliny BERDIRI + membungkuk (cast.ts) — kamera SEDANG (y=2.0,
// bukan ATAS) dari tenggara (S6a) + timur (S6b, profile menulis) — badan +
// reach + quill terlihat penuh (DUDUK dari ATAS = foreshorten, GAGAL).
// P5v2 (t=37s, A3): S6a look MENUNDUK mengikuti tangan yang turun ke kertas
// (y 1.2 -> 0.9, f959-1000); S6b CU: look MENUNDUK ke kertas saat menulis
// (y 1.5 -> 1.1, f1063-1100) lalu MENENGADAH saat ia mengangkat quill + menoleh
// (1.1 -> 1.4, f1100-1140) — kamera mengikuti tangan + kepala, bukan statis.
const S6a = (f: number) => dolly([2, 2.0, 103], [-2, 1.2 - 0.3 * smooth((f - 959) / 41), 97.5], pushK(f, 959, 0.002), { fov: 40 });
const S6b = (f: number) => dolly([0, 2.0, 103], [-2, 1.5 - 0.4 * smooth((f - 1063) / 37) + 0.3 * smooth((f - 1100) / 40), 97.3], pushK(f, 1063, 0.002), { fov: 30 }); // FIX restill-4: kamera TIMUR (2,1.8,98) = Pliny terlalu dekat + kepala setengah keluar kiri (ndc -0.69/-0.77) + quill/kertas TIDAK terlihat (tangan kanan di sisi jauh) + meja di tepi berlawanan (komposisi buruk, GAGAL). Kamera BARU dari SELATAN (0,103) + fov 30 (lebih ketat, fokus tangan + kertas) + look ke tangan/kertas (1.5,97.3) — tangan kanan (timur) + quill terlihat, kertas di atas meja terlihat. Beda dari S6a (tenggara, fov 40, look 1.2): fov + look + posisi kamera = 3/3 beda (R1).
// shot 7: DIAGRAM = DUNIA — strata cutaway, Fiorelli TRACE profile (push) face-on,
// lalu oblique dari sisi lain (sudut berubah = yang terlihat berubah, R7)
// FIX restill-1: kamera LAMA dari timur (8,-10) = strata (0,-14) 4 m di utara
// arkeolog = ~20° di luar FOV horizontal 9:16 (strata TIDAK terlihat, GAGAL).
// Kamera BARU dari barat-daya / tenggara (profile arkeolog + strata di bg).
// P5v2 (A3): look MENGIKUTI tangan yang meluncur di sepanjang strata (x bergeser
// mengikuti push pose, f1167-1330).
const S7a = (f: number) => dolly([-4, 2.0, -7], [1.2 - 0.6 * smooth((f - 1167) / 163), 1.5, -12], pushK(f, 1167, 0.0015), { fov: 40 }); // FIX restill-1c: look (0.5,-13) -> (1.0,-12) — arkeolog (0.8,-11) di ndc 1.16 (keluar kanan) dengan look lama; look baru menengahkan ia + strata
const S7b = (f: number) => dolly([4, 2.5, -7], [0.3 - 0.6 * smooth((f - 1259) / 91), 1.5, -13], pushK(f, 1259, 0.002), { fov: 42 });
// shot 8: medium — archaeologist DIG timbunan abu -> BRUSH di tepi galian
// FIX restill-1 S8a: kamera (11,12) terlalu jauh + look (6.5,6.5) = galian tidak
// terbaca sebagai lubang; S8b: look LAMA (2,12) SALAH (bukan arkeolog/galian) =
// arkeolog raksasa + kepala terpotong + cast TIDAK terlihat (GAGAL).
// Kamera BARU: S8a lebih dekat, look ke galian (7,7); S8b look ke arkeolog+galian.
// FIX restill-2: S8a kamera y=2.5 TERLALU RENDAH — lubang galian (D=2.6 m dalam)
// tidak terbaca dari sudut rendah (OK-LEMAH: pick mengayun tapi galian tidak
// terlihat). Kamera NAIK ke y=4.5 + look ke bawah (-0.5) ke galian (7.5,7.5) +
// arkeolog pindah ke sisi barat galian (5.5,6, cast.ts). S8b kamera BARU dari
// TIMUR (12,8) tinggi (y=4.5) melihat ke bawah ke dalam galian = cetakan plester
// putih (di dasar galian, y=-2.6) terlihat + arkeolog (5.5,8) di tepi barat
// menghadap timur ke cetakan (reach + brush ke cetakan).
// P5v2 (A3+A4): S8a kamera LEBIH DEKAT (10,12) -> (9,11), arkeolog 25-26% -> ~31%,
// + look MENUNDUK ke dalam galian saat ia menggali (y 0.8 -> 0.2, f1350-1451).
const S8a = (f: number) => dolly([9, 3.2, 11], [7, 0.8 - 0.6 * smooth((f - 1350) / 101), 7], pushK(f, 1350, 0.0012), { fov: 46 }); // FIX restill-2b: kamera y=4.5 + look -0.5 = kepala arkeolog OUT di atas frame (ndc 1.04-1.10, probe) — kamera turun ke y=3.5 + look naik ke 0.8 (kepala IN ~0.3, galian IN ~-0.4)
// P5v2 (A3+A4): S8b kamera (11.5,3.0,9.5) fov 32, arkeolog 21-22% -> ~30.4%,
// look TETAP di (6.9->6.75, 0.0, 8) + pushK 0 (kamera STATIS — pengecualian:
// rentang kepala-cetakan ~34° memenuhi frame fov 32°; dolly masuk (pushK 0.001)
// mendorong kepala OUT atas (ndc 1.01) + cetakan tetap OUT (-1.08), probe v2.
// Gerakan shot datang dari aksi (reachK + sapuan + debu memudar), bukan kamera.
// Look bergeser halus 0.15 ke barat mengikuti sapuan tangan (pan, bukan dolly).
// Kandidat teruji (test-s8b-cam2): E2b — tinggi 30.4% PASS, kepala IN (0.92) +
// cetakan IN (-0.97) + CastTop IN; E1b (fov 29) cetakan tepat di tepi (-1.00).
const S8b = (f: number) => dolly([11.5, 3.0, 9.5], [6.9 - 0.15 * smooth((f - 1451) / 105), 0.0, 8], pushK(f, 1451, 0), { fov: 32 }); // FIX restill-3b: kamera (14,3.0,10) = tinggi arkeolog 19.7% FAIL marginal (<20%) di f1451 — 0.5 m lebih dekat
// P5v2: look MENUNDUK ke cetakan (y 0.6 -> 0.0, f1451-1490) — look 0.8->0.4 TIDAK CUKUP: cetakan (y=-1, di dasar galian) tetap OUT bawah frame (probe v2 ndc -1.30/-1.54); look 0.0 menengahkan kepala (ndc ~0.9) + cetakan (ndc ~-0.9).
// shot 9 (Fiorelli 1863): bread callback — roti gosong CU dari utara (roti di
// foreground bawah, arkeolog di belakangnya menjangkau menyentuh) -> HOLD roti
// diangkat (close-up roti + tangan, sudut sisi — setup baru, bukan ulang S9a).
// P5v2 (A3): S9a look MENGIKUTI tangan yang menurun ke roti (y 1.2 -> 0.8,
// f1556-1600); S9b look MENGIKUTI roti yang diangkat ke atas kepala
// (y 1.2 -> 2.2, f1674-1720) — kamera menengadah mengikuti roti.
const S9a = (f: number) => dolly([2.5, 1.8, 8.5], [2, 1.2 - 0.4 * smooth((f - 1556) / 44), 12], pushK(f, 1556, 0.002), { fov: 40 });
const S9b = (f: number) => dolly([2, 2.2, 17], [2, 1.2 + 1.0 * smooth((f - 1674) / 46), 12], pushK(f, 1674, 0.002), { fov: 36 });
// FIX restill-1 S9b: kamera LAMA di tenggara (7,15) = arkeolog PROFILE (bodySide)
// -> prop "loaf" (cabang bodyFront jug) TIDAK digambar = tangan kosong (GAGAL).
// Kamera BARU di selatan (2,17): arkeolog menghadap kamera (front) -> loaf terangkat.
// shot 10: golden medium — pengunjung POINT ke Vesuvius (kamera dekat, Vesuvius di bg atas)
// -> CUT ke CU shard (bukan crane glide — twin S10a)
// FIX restill-1 S10a: look y 4 -> 2.5 (karakter lebih ke tengah, Vesuvius tetap di bg).
// P5v2 (A3+A4): S10a kamera LEBIH DEKAT (z 17 -> 15), pengunjung 24-33% -> ~33%+,
// + look MENENGADAH mengikuti lengan yang naik menunjuk (y 2.5 -> 3, f1792-1830);
// puncak Vesuvius tetap di frame (look ke [0,3,-10]). S10b look MENGIKUTI pecahan
// yang diangkat (y 1.4 -> 2.2, f1930-1970).
const S10a = (f: number) => dolly([0, 2.2, 15], [0, 2.5 + 0.5 * smooth((f - 1792) / 38), -10], pushK(f, 1792, 0.001), { fov: 46 }); // FIX restill-1b: look y 2.5 -> 3 (puncak Vesuvius ndc y 1.01 = di luar frame di y=2.5; y=3 kompromi: karakter tetap di tengah, puncak masuk)
// P5v2: kamera x 1 -> 0 (sejajar pengunjung) — kamera di x=1 + dolly mendekat = pengunjung bergeser ke tepi kiri (probe v2: kepala ndc -1.00 di f1860, kaki OUT). Di x=0 ia tetap di tengah saat kamera mendekat.
const S10b = (f: number) => dolly([2, 2.2, 17], [2, 1.4 + 0.8 * smooth((f - 1930) / 40), 12], pushK(f, 1930, 0.002), { fov: 40 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 80, cut: true, s: S1b },
  ],
  2: [
    { f: 167, s: S2a },
    { f: 316, cut: true, s: S2b },
  ],
  3: [
    { f: 415, s: S3a },
    { f: 520, cut: true, s: S3b },
  ],
  4: [
    { f: 621, s: S4a },
    { f: 683, cut: true, s: S4b },
    { f: 745, cut: true, s: S4c },
  ],
  5: [
    { f: 806, s: S5a },
    { f: 883, cut: true, s: S5b },
  ],
  6: [
    { f: 959, s: S6a },
    { f: 1063, cut: true, s: S6b },
  ],
  7: [
    { f: 1167, s: S7a },
    { f: 1259, cut: true, s: S7b },
  ],
  8: [
    { f: 1350, s: S8a },
    { f: 1451, cut: true, s: S8b },
  ],
  9: [
    { f: 1556, s: S9a },
    { f: 1674, cut: true, s: S9b },
  ],
  10: [
    { f: 1792, s: S10a },
    { f: 1930, cut: true, s: S10b }, // CUT ke CU shard (Fase 1: crane glide v2 = twin S10a)
  ],
};
export const camAt = (id: number, f: number): Cam => run(CAMS[id], f);

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  // DOF OFF TOTAL — cInf 0 di SEMUA entri (perintah L 2026-12-03 18:27: "Gak usah
  // pake blur aja al kayak di 8 video kan gak ada blur"). 8 video awal tidak pakai
  // blur; LensBlur maxCoC + fog + geometri jauh tanpa detail = penyebab blur D7a.
  // focus dipertahankan (dipakai focusAt bila diperlukan) tapi cInf 0 = tajam semua.
  // Frame key = cut frame Tigor (retime 13:24).
  { f: 0, cInf: 0, focus: () => [-5.5, 2.55, 13.5] },
  { f: 80, dur: 40, cInf: 0, focus: () => [0, 4, 0] },
  { f: 167, cInf: 0, focus: () => [-18, 60, -160] },
  { f: 316, cInf: 0 },
  { f: 415, cInf: 0, focus: () => [0, 8, -6] },
  { f: 520, cInf: 0, focus: () => [0, 2, 4] },
  { f: 621, cInf: 0, focus: () => [0, 2.55, 14] },
  { f: 683, cInf: 0, focus: () => [0, 2, 4] },
  { f: 745, cInf: 0, focus: () => [0, 4, -20] },
  { f: 806, cInf: 0, focus: () => [-30, 60, -260] },
  { f: 883, cInf: 0 },
  { f: 959, cInf: 0, focus: () => [-2, 2, 97] },
  { f: 1063, cInf: 0, focus: () => [-2, 1, 96] },
  { f: 1167, cInf: 0, focus: () => [0, 2.5, -14] },
  { f: 1259, cInf: 0, focus: () => [0, 2.5, -14] },
  { f: 1350, cInf: 0 },
  { f: 1451, cInf: 0, focus: () => [8, 0.5, 8] },
  { f: 1556, cInf: 0, focus: () => [2, 0.9, 12] },
  { f: 1674, cInf: 0, focus: () => [2, 1, 12] },
  { f: 1792, cInf: 0, focus: () => [0, 6, -10] },
  { f: 1930, dur: 40, cInf: 0, focus: () => [-10, 10, -60] },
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
