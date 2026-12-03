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
// REWORK VISUAL (Agen A, 3 Des — RULEBOOK FINAL §4.1, pengalihan brief):
// tiap shot = SETUP benar-benar beda (subjek + jarak + sudut + aksi);
// gerakan kamera saja BUKAN shot baru. Darma beraksi di sebagian besar shot,
// landmark hanya latar/props. Spesifikasi §4.1 MENGGANTIKAN rencana awal:
// S3a DIPERTAHANKAN (CU head-on ~25%, bukan 3/4); S4b DIPERTAHANKAN
// (cutaway ~171 m, skala 0,68 Agen B — TANPA Darma di foreground);
// S6b = close-up lanjutan menolong di pantai (bukan wide); S8b = medium
// jalan desa menunjuk langit merah (bukan close-up); shot 9 TOTAL BARU dari
// ATAS TANJUNG (Darma menunjuk Anak yang tumbuh — teropong BUKAN aksi shot 9);
// S5a = MUNDUR + NAIK / dari atas bukit (0,22,30). Detail per shot + angka
// verifikasi numerik + hitungan R2/R3/A1–A10: work/krakatau-rework/shot-spec.md.
// SHOT_STARTS_S + kurva fisika + frame key kamera TIDAK berubah.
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

// D8: pull cycles shared by cast.ts (arm/prop) and world.ts (bell swing / lamp flare)
// so the hand, the rope and the bell move in phase.
// Bell: S5b runs t 30.13-33.22 — ~2 pulls at 0.7 Hz. Lamp lever: S1b runs t 2.3-4.6.
export const bellPullAt = (t: number) => 0.5 + 0.5 * Math.sin((t - 30.13) * Math.PI * 2 * 0.7);
export const lampPullAt = (t: number) => 0.5 + 0.5 * Math.sin((t - 2.3) * Math.PI * 2 * 1.0);
// D8: the push-boat's slide into the water (S4a runs t 20.91-27.03) — shared by cast.ts
// (Darma's feet) and world.ts (the boat) so the pusher and the boat move together.
// The push starts from rest (smoothstep); the boat ends 6 m south, bow past the waterline.
export const pushBoatZ = (t: number) => 50 + 6 * smooth((t - 20.91) / 6.12);
// D8: the rowboat's westward flight (S5a runs t 27.03-30.13) — shared by cast.ts
// (Darma in the boat) and world.ts (seaBoat[0]). Steady speed: he is already rowing
// hard when the sub-shot starts; the boat ends at its construction x (8), so later
// shots (7/9/10) see it where they always did.
export const rowBoatX = (t: number) => 20 - 12 * clamp01((t - 27.03) / 3.1);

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
  { id: 9, a: SHOT_STARTS_F[8], b: SHOT_STARTS_F[9], light: "day", ash: true },     // 1927: Anak Krakatau — callback dengan TWIST: sudut BARU, bukan ulang shot 1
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
// REWORK (Agen A, rulebook §4.1): shot 1 and shot 9 do NOT share cameras —
// the 1927 callback is shot FROM THE CAPE (S9a low-angle Darma pointing at
// the emerging cone, S9b medium Darma + kid looking up, S9c wide: lighthouse
// + Anak + old cone). Darma on the lamp gallery stands at (64.5, 14.9, 46.3)
// (gallery top y ~14.95); the bell is at (60.5, 0, 46.5), the telescope tripod
// at (66.5, 0, 37.3) (D3c r2 — moved from (61,0,50.5); NOT used in shot 9
// — rulebook), the tsunami wall at
// z ~170-262 (see shot-spec.md). Anak is a SMALL cone (r9 h11 at (-38,32),
// grows 0->1 through shot 9) — from the cape it reads 4-11% tall, never
// "besar"; the growth itself is the shot-9 story (see shot-spec.md §9).
// shot 1: close-up Darma (worried, sky blackening) -> MEDIUM Darma ON THE
// LAMP GALLERY tending the lamp (sea side) -> wide strait, level camera so the
// shore/village/canoes sit in the lower frame and the lighthouse is inset
// (v3 probe: the 163 m wide put the lighthouse on the frame edge and cropped the
//  sand disc — the wide is back at ~230 m like v2, fov 54, look biased between
//  volcano / Anak / lighthouse so all three read in the shot-9 callback)
const S1a = (f: number) => dolly([65.0, 2.8, 50.8], [63, 2.55, 48], pushK(f, 0, 0.002), { fov: 36 });
const S1b = (f: number) => dolly([62, 16.8, 57], [65.5, 15.8, 45.5], pushK(f, 69, 0.002), { fov: 42 });
const S1c = (f: number) => dolly([108, 28, 168], [38, 28, 32], pushK(f, 138, 0.002), { fov: 50 });
// shot 2: close-medium keeper ON THE GALLERY from the land side, low angle
// -> medium-wide of the smoking volcano with Darma on the cape + fishermen
// + a beached canoe in the foreground (not an empty volcano wide).
// S2a TIGHTENED (rulebook R4): camera (57,10.5,52) puts Darma at ~28%
// (was ~24% from (55,10,54)); lamp still in frame at the left edge.
const S2a = (f: number) => dolly([54, 10.5, 54], [66, 15.5, 46.5], pushK(f, 206, 0.002), { fov: 40 }); // D7: base (57,52)->(54,54) — Darma ke tengah, pennant masuk frame
const S2b = (f: number) => dolly([66, 2.2, 58], [61, 1.8, 51], pushK(f, 331, 0.0015), { fov: 46 }); // D8: Darma AT the telescope (61.3,51.3), close — scope + smoke + volcano behind
// shot 3: close-up Darma shielding his face — KEPT AS-IS per rulebook §4.1
// (head-on CU, face ~25%, shock + golden ash light; the rulebook certifies
// it is already a different setup from S1a by action + expression + light,
// so NO 3/4 redesign) -> medium-wide eruption with fleeing villagers +
// Darma on the beach. Camera reconstructed to the rulebook's stated framing
// (face ~25%, head centred, 5.7 m, fov 38 — no v3 backup on disk; see
// shot-spec.md §3): look = Darma's head = the f455 DOF focus.
const S3a = (f: number) => dolly([66.5, 3.2, 52.5], [63, 2.6, 48], pushK(f, 455, 0.002), { fov: 38 });
// D3c r2 (3 Des): v1 GAGAL di f584 — kolom abu DI LUAR frame (plume b2+
// ndc x -1,08…-1,15, y +1,18…+2,01; hanya b0 (-0,94,+0,86) mengintip).
// Kamera PINDAH ke laut selatan (60.5,1.3,85.2) menengadah (look (20,45,0),
// fov 75): pinhole f584 — 9/9 bola plume di frame (puncak (-0,30,+0,65),
// dasar (-0,37,+0,12), diameter 9-14% tinggi frame), kerucut (-0,38,+0,06),
// 4 warga + Darma di pantai bawah (kepala y -0,65…-0,67, kaki -0,70…-0,73,
// ~2,3% — kecil, tapi di frame bersama lereng). DOF f542 cInf 0 (tak berubah).
// D8 fix (probe 3 Des): the old static camera left Darma at 13-14% and the run
// crossing the frame. Tracking camera now — follows Darma's run (mirrors cast.ts),
// ~6.7 m off, Darma ~23% throughout, villagers ahead of him in frame.
const S3b = (f: number) => {
  const t = f / FPS;
  const runK = clamp01((t - 18.067) / 2.84);
  const dx = 40 + 8 * runK, dz = 32 - 6 * runK;
  return dolly([dx + 3, 1.8, dz + 6], [dx + 1, 1.5, dz], pushK(f, 542, 0.0015), { fov: 60 }); // D8 fix2 (probe): look was 1 m ahead — Darma sat at NDC -0.65 (left edge); look on Darma now, NDC ~-0.35 with lead room right
};
// shot 4: high aerial of the collapsing island -> magma cutaway (cut plane faces this camera)
// (v3 probe: the cutaway at ~116 m filled the whole frame with no context —
//  pulled back to ~171 m so the split mountain, sea and sky all read)
// KEPT AS-IS per rulebook §4.1 (aerial -> cutaway, context from Agen B's
// cutaway scale 0.68 at ~171 m — NO Darma in the foreground; the earlier
// low-shore S4b + 0.35 rescale request is WITHDRAWN, see shot-spec.md §4).
// D8 fix (probe 3 Des): the old south camera left Darma at 12-15% (15.8 m away)
// and the boat's bow would swallow the frame as it approached. East-side tracking
// camera now — Darma ~26% beside the boat's stern, bow foreshortened out of frame.
const S4a = (f: number) => {
  const t = f / FPS;
  const bz = pushBoatZ(t);
  return dolly([19, 2, bz], [10, 1.5, bz - 2.5], pushK(f, 627, 0.0015), { fov: 48 }); // D8 fix2 (probe): x 17->19 — Darma was NDC +0.91 (right edge) vs boat -0.59 (left edge); pulled back, Darma ~22-24%, boat in frame left. D8b: look bz-1 -> bz-2.5 — Darma moved 0.95 m north (profile push at bz-3.45) and fell OUT (NDC +1.09); look follows him, boat's north end stays in frame.
};
const S4b = (f: number) => dolly([85, 34, 148], [0, 26, 0], pushK(f, 719, 0.002), { fov: 46 });
// shot 5: REFRAMED per rulebook §4.1 (QA cacat 1): kamera MUNDUR + NAIK —
// dari ATAS BUKIT (di atas lereng bawah kerucut, (0,22,30), 4,8 m di atas
// permukaan lereng) menghadap +z ke laut lepas, sehingga muka gelombang +
// horizon + langit + DUA perahu di air terbaca (perahu (20,120) + (-30,140)
// keduanya di frame di awal shot; dinding gelombang 170 m melintasi seluruh
// lebar frame, puncak ~15 m di tengah shot). Darma di belakang kamera.
// -> medium Darma ringing the warning bell (Darma ~27% of frame, was ~4%)
// D3b r2 (3 Des): v1 GAGAL di f950 — Darma hanya puncak topi (gundukan
// mercusuar y=2 menutupi badan dari kamera selatan (63,2.6,39)) + lonceng
// terpotong tepi kanan + garis kuning tepi kiri = menara (3 m dari kamera).
// KAMERA PINDAH KE UTARA (reverse shot): kamera (58.5,2.6,56) menghadap
// selatan; Darma pindah ke barat lonceng (cast.ts) supaya lengan `wave`
// (ke kanan-layar = timur dari kamera utara) menunjuk ke lonceng, tali
// terbaca gelap-atas-laut, menara + tripod keluar frame (pinhole:
// menara near-edge +1,09; tripod +1,22). Dinding gelombang S5a TIDAK lagi
// di latar S5b (kamera menghadap selatan) — gelombang tetap dibawa S5a.
// D8 fix (probe 3 Des): the old static camera let the rowing boat cross the whole
// frame and exit both sides (Darma OUT at f850 and f890). Tracking camera now —
// follows rowBoatX, Darma ~21% throughout, wave wall looming behind the boat.
const S5a = (f: number) => {
  const t = f / FPS;
  const bx = rowBoatX(t);
  return dolly([bx + 1.5, 3.0, 112], [bx, 1.8, 120], pushK(f, 811, 0.002), { fov: 55 }); // D8b: raised 2.2->3.0 m + look down into the boat (was 2.5 m, looking UP over the gunwale) so Darma's torso/arms/paddle read; wave crest stays in frame (axis -8.5 deg, crest +16 deg = 24.8 deg above axis < 27.5 half-fov). Darma was 19.3% at f850 (D8 fix2: 1 m closer, ~24%); boat bow/stern stay cropped (unavoidable: 6.3 m boat vs 4.2 m frame width at Darma>=20%)
};
const S5b = (f: number) => dolly([58.5, 2.6, 56], [59.8, 1.5, 47], pushK(f, 904, 0.002), { fov: 52 });
// shot 6: medium Darma HELPING a seated survivor (camera north of the beach
// looking south: debris + sea behind), 9 figurans in frame (F-11) ->
// CLOSE-UP lanjutan di pantai yang sama (rulebook §4.1): penyintas yang
// tadi duduk kini BERDIRI ditolong bangkit — komposisi + aksi + konten
// beda dari S6a (uji 2-dari-3), TIDAK cut ke wide kerucut (kembar S1c).
// S6a TIGHTENED (rulebook R4): camera (41,2.8,12) puts Darma at ~33%.
const S6a = (f: number) => dolly([41, 2.8, 12], [38.7, 1.5, 28], pushK(f, 997, 0.002), { fov: 42 }); // D7: look (40,28)->(38.7,28) — penyintas duduk ke tengah frame
const S6b = (f: number) => dolly([36, 2.2, 15], [40, 1.5, 21], pushK(f, 1090, 0.0015), { fov: 42 });
// shot 7: high-angle top-down, sound rings spreading to the horizon -> slow pull-back
// (the horizon itself is carried by the oblique second angle — a true top-down
//  can never show sky at fov 48)
const S7a = (f: number) => dolly([0, 150, 150], [0, 0, 0], pullK(f, 1184, 0.0015), { fov: 48 });
// S7b NEW: close-medium scientist + villager LISTENING on the shore, the
// glowing rings crossing the sea right behind them (not the old oblique wide).
// TIGHTENED (rulebook R4): camera (50,3,19) puts the scientist at ~28%.
const S7b = (f: number) => dolly([53, 2.7, 20.5], [47, 2, 29], pushK(f, 1292, 0.002), { fov: 44 }); // D8 fix (probe): pulled back 7.7->10.4 m so the scientist + listener fit beside Darma (was solo — both out of frame); Darma ~21%
// shot 8: darkened world wide with Darma + villagers in the foreground under
// the dim red sun (the sun is CAMERA-RELATIVE, golden az=6/el=7, so it sits
// ~6 deg off the shot's mean look dir, near frame centre, low — in BOTH
// S8a and S8b) -> MEDIUM JALAN DESA (rulebook §4.1): Darma + warga
// MENUNJUK langit merah (lengan terangkat ke matahari — "menatap pasif"
// bukan aksi menurut R3, jadi kata kerjanya MENUNJUK), abu jatuh terlihat;
// rumah desa di latar. Darma ~27% (kamera (38.5,3,23)).
const S8a = (f: number) => dolly([54, 2.5, 56], [60, 1.5, 50], pushK(f, 1400, 0.0015), { fov: 50 }); // D8 fix (probe): moved in 14->8.5 m — Darma ~23% catching ash (was 14%, figuran); lighthouse behind him
const S8b = (f: number) => dolly([38.5, 3, 23], [46, 1.5, 16], pushK(f, 1513, 0.002), { fov: 52 });
// shot 9: 1927 callback — GANTI TOTAL per rulebook §4.1, DARI ATAS TANJUNG
// (never the shot-1 cameras): low-angle Darma MENUNJUK kerucut Anak yang
// BARU MUNCUL dari laut (Darma besar di kiri, Anak di cakrawala kanan —
// lengan terangkatnya menunjuk ke Anak) -> medium Darma + ANAK (kid)
// menengadah bersama ke arah Anak -> wide dari tanjung: mercusuar +
// Anak + kerucut tua, ketiganya di frame. Teropong BUKAN aksi shot 9.
// GEOMETRI JUJUR (world.ts): Anak kerucut r9 h11 di (-38,32), tumbuh
// 0->1 selama shot 9 (anakAt) — di S9a tingginya 0-1,4 m (tonjolan di atas
// sandbar), di S9b 1,4-3,9 m, di S9c 3,9-11 m; dari tanjung (~105-136 m)
// Anak terbaca 1-11% tinggi frame, TIDAK PERNAH "besar" — lihat
// shot-spec.md §9 (opsi bila parent mau Anak besar: kamera ≤45 m dari
// Anak, pantai barat — bukan tanjung).
// D3c r2 (3 Des): v1 GAGAL di f1650 — teropong (61,50.5) 5 m dari kamera
// menutupi Anak (tabung emas 35% frame) + kaki Darma di atas air (Darma
// (58.5,51.5) di luar disc pasir, tanpa tanah). Darma PINDAH ke lereng batu
// mercusuar (60.5,49.5) — permukaan batu y≈-0,1, kaki menapak; kamera
// pindah ke (70.3,2.2,50.0) menghadap barat (look (0,2,43), fov 50).
// D3d (3 Des, PENGGANTI D3c): v2 GAGAL JUGA di f1650-d3c — Anak TAK
// TERLIHAT, dan kaki TETAP di atas air. Diagnosis pasti (pinhole +
// crop-zoom, bukan tebakan): (1) sightline kamera->puncak Anak menembus
// scree skirt (clearance -7,3 m di t=0,7) — Anak 100% teroklusi, BUKAN
// sekadar kecil; (2) Anak di f1650 baru 1,9 m (ak=0,17) = 1,9% tinggi
// frame — dari kamera tanjung mana pun kerucutnya takkan terbaca sebelum
// ak~1 (puncak baru menggores scree di ak=1,0). OBATNYA: kolom uap
// (cast.ts fxPuff di (-38,32), y 5-20) — puncaknya (y>=15) clear +3,0 m
// di atas scree, putih lawan langit.
// D5a (3 Des, QA baseline temuan #1 — REVERT v1/r2): staging D3d r4
// (Darma (20,44) skala 1,5, kamera (33.8,2.5,42.5) fov 60) menghancurkan
// komposisi v1/r2 ("shot terbaik": Darma 30% + teropong emas + laut):
// Darma jadi 15-18%, lereng cokelat ~50% kanan, pasir datar ~35% bawah.
// REVERT ke nilai 93b4f25 persis: kamera (66,1.8,52)->(26,3,47) fov 50,
// Darma (58.5,51.5) skala 1,2, teropong (61,50.5). DITERIMA JUJUR: kaki
// Darma di titik v1 berdiri di atas AIR (r=77,9 > disc pasir r58) —
// pinhole membuktikan TIDAK ADA titik berpijak di darat yang mempertahankan
// komposisi ini (batu terdekat (60.5,49.5) dari kamera v1 = NDC +1,77,
// di luar frame; tepi disc baru tercapai ~33 m dari kamera, Darma jadi
// ~5%). Cacat kaki-di-air ini SUDAH ADA di still r2 yang dinilai terbaik
// — revert mengembalikan komposisi yang L sukai, bukan menciptakan cacat
// baru. Koreksi klaim D3c: tabung TIDAK menutupi Anak (Anak +0,26,-0,08 vs
// ujung tabung +0,71 — terpisah 0,45 NDC); yang benar: tabung mendominasi
// kanan frame + lengan Darma menunjuk ke arah tabung, bukan Anak. Obat
// Anak = kolom uap D3d (cast.ts, DIPERTAHANKAN): uap y10-20 di NDC
// (+0,25,+0,10..+0,31), tepat di atas Anak, tak tertutup tabung.
// D8 fix (probe 3 Des): the old camera sat ON the wade path — Darma walked behind-left
// of it (NDC -2.91, OUT) and Anak was out right. Tracking camera now — follows the wade
// east along the beach, Darma ~21-25%, Anak + steam ahead of him in frame.
const S9a = (f: number) => {
  const t = f / FPS;
  const wadeK = clamp01((t - 54.2) / 1.63); // mirrors cast.ts S9a wade
  return dolly([-61 + 6 * wadeK, 2, 47 - 4 * wadeK], [-54 + 8 * wadeK, 1.5, 40 - 3 * wadeK], pushK(f, 1626, 0.002), { fov: 55 });
};
const S9b = (f: number) => dolly([-52, 2, 42], [-43, 2, 35], pushK(f, 1675, 0.002), { fov: 50 }); // D8: WEST BEACH — Darma touches the new shore, Anak big behind him (was the cape)
// D3c r2 (3 Des): v1 GAGAL di f1796 — Anak tertutup lereng kerucut tua
// (sightline (95,60)->Anak menabrak scree, clearance -5,8 m ke alas;
// hanya ujung 1-2 m mengintip) + menara blur raksasa (33 m dari kamera,
// fokus 136 m). Kamera PINDAH ke laut tenggara (150,10,130) menghadap
// (0,12,20), fov 65 — BUKAN dari tanjung.
// D3d (3 Des): klaim D3c "10 kamera tanjung diuji, semua gagal —
// keputusan koordinator/parent" TIDAK BENAR soal keputusan (koordinator
// tidak pernah memutuskan itu), TAPI kesimpulan geometrinya TERVERIFIKASI
// firsthand: D3d menguji 13+ kamera tanjung (galeri y=15, crane y=12,
// tanah y=2-6, fov 65-90, look terpusat) — mercusuar SELALU di belakang
// kamera (NaN) atau NDC +2,7..+12 saat kamera mundur; Anak jatuh ke
// tepi kiri (-1,2..-1,7) bila kamera ditarik mundur 30 m+; wide 3
// landmark dari tanjung MUSTAHIL geometris (sebaran sudut Anak-mercusuar
// ~55-70° > hfov). Kamera laut DIPERTAHANKAN, ditarik sedikit lebih dekat
// (130,9,112) fov 68: Anak 3,6%->3,9%, Darma 1,7%->2,1%, teropong 79 m.
// Pinhole f1796 (efektif (116,9,102,7)): Anak (-0,50,-0,04) clearance
// +7,5 m, kerucut tua (+0,28,+0,41), mercusuar (+0,65,+0,08), Darma
// (+0,56,-0,14) — catatan: di still LAMA Anak SUDAH ada di posisi
// pinhole (grid-zoom: rim di px (140,493) = NDC (-0,48,-0,03) TEPAT),
// hanya tak terbaca karena kecil + terpotong pohon + menyatu islet;
// obatnya kolom uap (cast.ts) + Darma melawan dinding menara PUTIH.
const S9c = (f: number) => dolly([130, 9, 112], [0, 12, 20], pushK(f, 1725, 0.0015), { fov: 68 });
// shot 10: golden close, fishermen + waving kid + keeper -> gentle crane up to the whole island
// S10a TIGHTENED (rulebook §4.1: figurans >=10%): camera (35.6,4.1,35.4)
// puts Darma at ~11,5% and the fisherman at ~12,5% (kid 7% — he is a child).
const S10a = (f: number) => dolly([46, 3, 36], [50, 2, 26], pushK(f, 1867, 0.002), { fov: 44 }); // D8: tightened — Darma ~21% (was ~12% from (48,4,44)); trio + golden beach
const S10b = (f: number) => dolly([120, 45, 190], [-8, 18, 5], pushK(f, 1946, 0.0015), { fov: 48 }); // D7: crane naik+mundur (dulu (95,30,150)) — kerucut + pantai + figur depan masuk frame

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
// D7a (3 Des, perintah L 18:27 MENGIKAT): blur DIMATIKAN TOTAL — semua cInf 0
// (passthrough shader lensblur.ts: cInf < 0.25 kembalikan input utuh, kedua
// pass). Usulan cInf D2 (3-6 per shot) MOOT. Verifikasi vs baseline lens-off
// Worker 1 di work/krakatau-rework/dof-test-report.md.
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0, focus: () => [63, 2.6, 48] }, // Darma close-up, sharp
  { f: 69, cInf: 0, focus: () => [65, 15.8, 46] }, // Darma on the lamp gallery (S1b)
  { f: 138, cInf: 0, focus: () => [30, 14, 30] }, // hook wide
  { f: 206, cInf: 0, focus: () => [65, 15.5, 46.5] }, // keeper on the gallery (S2a)
  { f: 331, cInf: 0, focus: () => [61, 2, 51] }, // D8: Darma at the telescope (was the smoking volcano)
  { f: 455, cInf: 0, focus: () => [63, 2.6, 48] }, // Darma shielding his face
  { f: 542, cInf: 0 },
  { f: 627, cInf: 0, focus: () => [10, 1.5, 53] }, // D8: Darma pushing the boat (was the collapsing island aerial)
  { f: 719, cInf: 0, focus: () => [0, 10, 0] }, // magma cutaway (kept, ~171 m — no Darma)
  { f: 811, cInf: 0 }, // wave wide
  { f: 904, cInf: 0, focus: () => [60, 2, 46.5] }, // D8: Darma at the bell rope (was 59 — Darma moved to 60.0 so the hand lands on the rope)
  { f: 997, cInf: 0, focus: () => [40, 1.5, 21] }, // Darma helping the survivor
  { f: 1090, cInf: 0, focus: () => [39.5, 1.5, 20.5] }, // S6b close-up: Darma + survivor helped up
  { f: 1184, cInf: 0 }, // rings wide
  { f: 1292, cInf: 0, focus: () => [47, 2, 29] }, // D8: Darma listening, foreground (was the scientist at (45,30))
  { f: 1400, cInf: 0 }, // darkened world
  { f: 1513, cInf: 0, focus: () => [44, 2, 18] }, // Darma close-up in the ash (S8b)
  { f: 1626, cInf: 0, focus: () => [-50, 2, 40] }, // D8: Darma wading the west beach (was the cape Darma (58.5,51.5))
  { f: 1675, cInf: 0, focus: () => [-45, 2, 37] }, // D8: Darma + kid at the new shore (was the cape pair (59.5,47.5))
  { f: 1725, cInf: 0, focus: () => [-38, 4, 32] }, // Anak cone at keyframe height (S9c wide; koordinator: cInf 4->3 per audit D2; fokus TETAP Anak, bukan look point — Anak subjek shot ini)
  { f: 1867, cInf: 0, focus: () => [50, 2, 26] }, // D8: Darma waving, tightened (was (44,16) — the old trio spot)
  { f: 1946, dur: 40, cInf: 0, focus: () => [-8, 18, 5] },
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
