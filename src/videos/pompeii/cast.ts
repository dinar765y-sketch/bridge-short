// Pompeii cast — FASE 1 rework (standar D9, 2026-12-04), RETIME ke VO Tigor 13:24.
// Satu protagonis utama = TITUS (baker, ochre tunic, pale cap) — aktor di S1-S4.
// Plinius Muda (17, saksi) = S5-S6. Archaeologist/Fiorelli (white cap) = S7-S10.
// 15 verb tubuh BERBEDA (D8 lesson: satu gesture wave saja BUKAN action):
//   S1 pull (profile push, peel) + serve (loaf) | S2 shield | S3 cover |
//   S4 torn (dilemma) + run (profile tracking) + rescue (reach+tilt) |
//   S5 point + wave (kapal) | S6 write (sit+reach+quill, 2 setup) |
//   S7 trace (profile push) | S8 dig (pick) + brush (reach+brush) |
//   S9 touch (reach+tilt) + hold (loaf diangkat) | S10 point + hold (shard).
// (flee v2 dilebur ke run — satu pelarian, bukan dua; point 2x oleh 2 aktor berbeda.)
// Aturan gesture D9 (toon.ts): tangan >=60u di luar siluet + digambar SETELAH kepala
// bila dekat kepala + KONTAK FISIK eksplisit. tilt/headTilt dalam DERAJAT
// (d9b: 0.1-0.6 ~= 0 — JANGAN pakai nilai kecil). touch mendarat di garis tanah.
// Profile (bodySide) didukung via viewOf + person(fo, so) — pola Krakatau cast.ts
// (Pompeii v2 hanya front view; S1a pull + S4b run + S7 trace butuh profile).
// Shot 5/7/9 TIDAK lagi kosong (v2 sengaja kosong — itu yang membuat Titus figuran
// di D7a: karakter harus AKTOR di 10/10 shot).
import * as THREE from "three";
import { Pen, bodyFront, bodySide, townsfolk, KID, fxContact, fxPuff, Outfit, Expr, FrontOpts, SideOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

// Roman townsfolk: tunics in earth / madder / ochre tones, hair (no modern caps).
// townsfolk(v) already varies the tunic; the hair override keeps them Roman.
const ROMAN = [0, 1, 2, 3, 4, 5].map((v) => ({ ...townsfolk(v), hat: "hair" as const, hair: "#3a2a1a" }));
const PLINY = { ...townsfolk(1), hat: "hair" as const, hair: "#2a2018" }; // 17, dark hair, pale tunic
const TITUS = { ...townsfolk(3), hat: "cap" as const, cap: "#efe8d8" }; // baker: pale cap, ochre tunic
const ARCHAEOLOGIST = { ...townsfolk(0), hat: "cap" as const, cap: "#f5f0e6" }; // 1863 dig, white cap
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
/** P5v2 (STANDAR-AKSI-V2, A1): smoothstep 0..1 + progress dalam sub-shot.
 *  Semua K gestur (shieldK/coverK/tornK/pointK/reachK/liftK/waveK) adalah
 *  prog(f, awal, akhir) — lengan NAIK/MERENTANG/MENURUN sepanjang sub-shot,
 *  bukan pose statis. Ekspresi berubah ≥1× per shot aksi (A2). */
const sm = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const prog = (f: number, a: number, b: number) => sm((f - a) / (b - a));

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz) — pola Krakatau cast.ts.
 *  side = arah jalan tegak lurus sumbu kamera-figur (c < 0.57); mirror = jalan ke kiri layar. */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing — front (bodyFront) or profile (bodySide), dipilih viewOf. */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const tmp = new THREE.Vector3();
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, seed }, s2: SideOpts = { ...so, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror,
    yaw: Math.atan2(cam.pos.x - x, cam.pos.z - z),
    draw: (p: Pen) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};
const blob = (out: Stage, x: number, y: number, z: number, sc = 1) => {
  const cc = hexOf(CONTACT, 1);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p: Pen) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot: 0 });
};

/** everyone with a face in shot `id` at time t (t = seconds within the video).
 *  Cut frame (RETIME Tigor 13:24 — SHOT_STARTS_S [0 / 5.567 / 13.842 / 20.709 /
 *  26.865 / 31.972 / 38.885 / 44.992 / 51.866 / 59.742 / 67.5]):
 *  S1a f0-80, S1b f80-167, S2a f167-316, S2b f316-415, S3a f415-520, S3b f520-621,
 *  S4a f621-683, S4b f683-745, S4c f745-806, S5a f806-883, S5b f883-959,
 *  S6a f959-1063, S6b f1063-1167, S7a f1167-1259, S7b f1259-1350,
 *  S8a f1350-1451, S8b f1451-1556, S9a f1556-1674, S9b f1674-1792,
 *  S10a f1792-1930, S10b f1930-2025.
 *  Batas cut pakai FRAME (bukan detik) agar sinkron dengan kamera (pelajaran f590). */
export const pompeiiStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const f = Math.round(t * FPS);
  /** put: fo = front opts; so = side opts (dipakai bila viewOf memutuskan profile);
   *  dx/dz = arah hadap/jalan (menentukan side vs front + mirror). */
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1, opts: { dx?: number; dz?: number; so?: SideOpts } = {}) => {
    const { dx = 0, dz = 1, so = {} } = opts;
    const view = viewOf(cam, x, z, dx, dz);
    out.places.push(person(cam, who, x, y, z, view, fo, so, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: {
      // S1a (f0-70): TITUS PULL — profile, menarik peel berisi roti keluar dari oven.
      // Berdiri di selatan mulut oven (-7,14.5), hadap utara (-z) ke oven; kamera dari
      // timur (story S1a) -> profile hadap kanan-layar, tangan push ke arah oven/peel.
      // pose 1->0 = tangan mulai TERENTANG (di dalam oven) lalu MENARIK (peel keluar).
      if (f < 80) {
        const k = f / 80;
        put({ i: 11, o: TITUS, okey: "titus" }, -7, 0, 14.5, { mode: "stand", expr: k > 0.5 ? "grin" : "neutral", headTilt: -8 * sm(k) }, 1.5,
          { dx: 0, dz: -1, so: { mode: "push", pose: 1 - k, phase: 0 } });
      } else {
        // S1b (f70-146): TITUS SERVE — front, menyodorkan roti segar ke pelanggan.
        // Tangan kanan (prop loaf) di 1.6*T.a setinggi dada; pelanggan reach menerima.
        // Two-shot rapat (Titus -2, pelanggan 0) — kamera S1b di tengah keduanya;
        // vendor/kid TIDAK di S1b (di luar two-shot, horizontal FOV 9:16 sempit).
        // P5v2: pelanggan MERAIH (reachK 0->1, f80-130) + roti terangkat sedikit
        // ke arahnya (liftK 0.36->0.56) + keduanya neutral->grin saat tangan bertemu.
        const rk = prog(f, 80, 130);
        const lk = 0.36 + 0.2 * prog(f, 80, 167);
        put({ i: 11, o: TITUS, okey: "titus" }, -2, 0, 14.5, { mode: "stand", expr: "grin", prop: "loaf", liftK: lk, headTilt: -5 * prog(f, 80, 167) }, 1.5);
        put({ i: 12, o: ROMAN[0], okey: "r0" }, 0, 0, 14, { mode: "stand", expr: rk > 0.6 ? "grin" : "neutral", reach: true, reachK: rk, headTilt: 8 * rk });
      }
      break;
    }
    case 2: {
      // S2: TITUS SHIELD — tangan kanan datar di dahi, kepala mendongak (headTilt -15
      // derajat = kepala ke belakang/atas), menatap kolom letusan. Ekspresi shock.
      // S2a low street (f146-250) + S2b column wide (f250-319): Titus tetap di frame.
      // P5v2 (t=8s, screenshot L): lengan NAIK menunjuk/menutupi dahi (shieldK 0->1,
      // f167-230) + kepala mendongak progresif + neutral->shock — BUKAN sudah menunjuk
      // sejak frame pertama. Warga ikut bereaksi selangkah kemudian (stagger).
      const sk = prog(f, 167, 230);
      put({ i: 11, o: TITUS, okey: "titus" }, -2, 0, 10, { mode: "stand", expr: sk > 0.5 ? "shock" : "neutral", shield: true, shieldK: sk, headTilt: -20 * sk }, 1.5);
      put({ i: 12, o: ROMAN[1], okey: "r1" }, 3, 0, 12, { mode: "stand", expr: sk > 0.6 ? "shock" : "nervous", shield: true, shieldK: prog(f, 180, 240), headTilt: -18 * prog(f, 180, 240) }, 1,
        { dx: -0.6, dz: 0.8 });
      put({ i: 13, o: ROMAN[4], okey: "r4" }, -5, 0, 14, { mode: "stand", expr: "nervous", shield: true, shieldK: prog(f, 190, 250), headTilt: -15 * prog(f, 190, 250) }, 1,
        { dx: 0.6, dz: 0.8 });
      break;
    }
    case 3: {
      // S3: TITUS COVER — kedua tangan di ATAS kepala, melindungi dari hujan pumice,
      // badan membungkuk (tilt 12 derajat). Warga ikut berlindung. S3a rooftops
      // (f319-410) + S3b street (f410-499).
      // P5v2: kedua tangan NAIK dari sisi ke atas kepala (coverK 0->1, f415-480) +
      // badan makin membungkuk saat hujan makin deras (tilt 12->18) + kepala menunduk
      // (headTilt 0->10) + nervous->shock.
      const ck = prog(f, 415, 480);
      const crouch = 12 + 6 * prog(f, 480, 621);
      put({ i: 11, o: TITUS, okey: "titus" }, 2, 0, 8, { mode: "stand", expr: ck > 0.5 ? "shock" : "nervous", cover: true, coverK: ck, tilt: crouch, headTilt: 10 * ck }, 1.5);
      put({ i: 12, o: ROMAN[2], okey: "r2" }, 5, 0, 10, { mode: "stand", expr: "nervous", cover: true, coverK: prog(f, 430, 495), tilt: 10 + 4 * prog(f, 495, 621), headTilt: 8 * prog(f, 430, 495) });
      put({ i: 13, o: ROMAN[5], okey: "r5" }, -1, 0, 11, { mode: "stand", expr: ck > 0.6 ? "shock" : "nervous", cover: true, coverK: prog(f, 425, 490), tilt: 14 + 4 * prog(f, 490, 621), headTilt: 8 * prog(f, 425, 490) }, 1,
        { dx: 0.8, dz: 0.6 }); // P5v2: hadap kamera (tenggara) — tanpa ini ia flip ke SIDE di S3b (kamera timur, c=0.45) dan coverK tidak ter-render.
      for (let i = 0; i < 3; i++)
        out.fx.push({ key: `pumice|3|${i}`, cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, t + i, "216,203,176"), x: -2 + i * 3.4, y: 2.6 + hh(i, 3) * 1.4, z: 8 + hh(i, 7) * 4, w: 0.28 + hh(i, 5) * 0.16, h: 0.28 + hh(i, 5) * 0.16, flat: false });
      break;
    }
    case 4: {
      // Shot 4 (awan panas, f621-806): TORN -> RUN -> RESCUE (v2 S4+S5 digabung —
      // Tigor Baris 4 = surge; dilema + pelarian + menolong dalam satu shot).
      // Batas frame (bukan detik): kamera cut S4a->S4b di f683, S4b->S4c di f745 —
      // cast HARUS ganti di frame yang sama (pelajaran f590 v2: t<19.67 = f591).
      if (f < 683) {
        // S4a (f621-683): TITUS TORN — dilemma CU dari sisi lain (front, kamera selatan).
        // Oven di bg kiri, jalan keluar di kanan; tangan kiri ke bawah-kiri (oven),
        // tangan kanan ke atas-kanan (pintu/jalan). Ekspresi nervous.
        // P5v2: lengan MERENTANG dari gantung ke diagonal torn (tornK 0->1, f621-660) +
        // kepala menoleh oven->pintu (headTilt +10 -> -10 = 20 derajat, f655-683) +
        // nervous->shock.
        const tk = prog(f, 621, 660);
        put({ i: 11, o: TITUS, okey: "titus" }, -7, 0, 14, { mode: "stand", expr: tk > 0.6 ? "shock" : "nervous", torn: true, tornK: tk, headTilt: 10 - 20 * prog(f, 655, 683) }, 1.5);
      } else if (f < 745) {
        // S4b (f683-745): TITUS RUN — profile TRACKING low, lari ke selatan (+z)
        // menjauhi Vesuvius. Kamera ikut bergerak (story S4b tracking). March cepat,
        // stride 1.3, lean 12 derajat. Abu beterbangan di udara.
        // z mulai 8 di f683 (t=22.767) — lari 1.8 m/s.
        // P5v2: lari SUDAH gerak (march + z + tracking) — tambah nervous->shock
        // di tengah lari (f714, saat surge menyusul).
        const z = 8 + (t - 22.767) * 1.8;
        put({ i: 11, o: TITUS, okey: "titus" }, 0, 0, z, { mode: "stand", expr: f > 714 ? "shock" : "nervous", tilt: 12 }, 1.5,
          { dx: 0, dz: 1, so: { mode: "march", phase: t * 2.2, stride: 1.3, stomp: 1.2 } });
        for (let i = 0; i < 2; i++)
          out.fx.push({ key: `ashfly|4|${i}`, cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, t + i, "200,188,158"), x: -1 + i * 2, y: 1.2 + hh(i, 11) * 1.0, z: z + 1 + hh(i, 13) * 2, w: 0.22, h: 0.22, flat: false });
      } else {
        // S4c (f745-806): TITUS RESCUE — membungkuk (tilt 18 derajat) + reach ke
        // wanita yang jatuh; tangan kanan menyentuh tangan wanita (KONTAK).
        // Wanita mode fall, lengan terangkat ke atas menyambut tangannya.
        // P5v2: tangan MENURUN ke tangan wanita (reachK 0->1, f745-782) + badan
        // makin membungkuk (tilt 18->28) -> setelah KONTAK (f782) ia MENARIK wanita
        // ke arah aman (wanita bergeser 0.4/0.7 m ke Titus, tilt Titus 28->22 =
        // mengangkat) + keduanya nervous/shock->relief.
        const rk = prog(f, 745, 782);
        const haul = prog(f, 782, 806);
        const bend = 18 + 10 * rk - 6 * haul;
        put({ i: 11, o: TITUS, okey: "titus" }, 0, 0, 10, { mode: "stand", expr: rk > 0.7 ? "relief" : "nervous", reach: true, reachK: rk, tilt: bend, headTilt: 10 * rk }, 1.5);
        put({ i: 12, o: ROMAN[2], okey: "r2" }, 0.8 - 0.4 * haul, 0, 11.5 - 0.7 * haul, { mode: "fall", expr: rk > 0.7 ? "relief" : "shock", headTilt: 15 * rk });
      }
      break;
    }
    case 5: {
      // Shot 5 (Plinius Muda, f806-959): PLINY POINT -> WAVE ke kapal paman.
      // S5a (f806-883): Pliny POINT ke kolom letusan di seberang teluk.
      // S5b (f883-959): Pliny WAVE ke kapal pamannya yang berlayar menyelamatkan
      // (kapal ke utara, ke Pompeii — world.ts, berlayar dari t=26.865).
      // P5v2 (t=30s, screenshot L): S5a lengan NAIK menunjuk (pointK 0->1,
      // f806-850) + kepala mendongak; S5b lengan NAIK melambai (waveK 0->1,
      // f883-920) + shock->grin — BUKAN pose statis. Kamera S5b MENDEKAT (story.ts):
      // Pliny ≥30% (v1 23-25% = terlalu kecil, "cuman di zoom" kota).
      if (f < 883) {
        const pk = prog(f, 806, 850);
        put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 98, { mode: "stand", expr: pk > 0.5 ? "shock" : "neutral", point: true, pointK: pk, headTilt: -15 * pk }, 1.2);
      } else {
        const wk = prog(f, 883, 920);
        put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 98, { mode: "stand", expr: wk > 0.6 ? "grin" : "shock", wave: 0.5 + 0.5 * Math.sin(t * 6), waveK: wk, headTilt: -8 * wk }, 1.2);
      }
      break;
    }
    case 6: {
      // Shot 6 (dua surat, f959-1167): PLINY WRITE — duduk di meja (sit) + reach ke
      // meja + quill di tangan kanan (hanya tangan kanan yang menggambar quill).
      // S6a (f959-1063) desk medium + S6b (f1063-1167) write CU: cast SAMA (menulis),
      // kamera yang berubah (story.ts) — jadi tidak ada cabang di sini.
      // FIX restill-2: Pliny LAMA di (-2,95.5) = UTARA meja (z=97) — meja (top 1.9)
      // lebih tinggi dari kepala DUDUK (1.2) + meja di antara kamera (selatan) dan
      // Pliny = Pliny TERSEMBUNYI total (GAGAL, restill-1 kamera ATAS tidak cukup
      // karena meja terlalu dekat + terlalu besar, mengisi frame). Pliny BARU di
      // (-2,98) = SELATAN meja (di depan meja, sama seperti S5) — ia duduk DI
      // DEPAN meja menghadap utara, kepala + reach + quill terlihat di atas meja.
      // FIX restill-3: DUDUK + kamera tinggi = Pliny TERFORESHORTEN — hanya puncak
      // kepala (rambut + mata) terlihat, badan/lengan/quill HILANG (GAGAL lagi,
      // restill-2). Akar masalah: karakter DUDUK dari kamera ATAS tidak terbaca
      // (D9: gesture harus besar + jelas). FIX: Pliny BERDIRI + membungkuk ke meja
      // (tilt 15, menulis sambil berdiri — dramatis, ia menulis tergesa saat
      // letusan) — badan + reach + quill terlihat penuh dari kamera sedang.
      // P5v2 (t=37s, screenshot L): quill BERGERAK menulis — 3 beat: TURUN ke kertas
      // (reachK 0->1, f959-1000, kepala membungkuk) -> MENULIS (f1000-1100: sapuan
      // quill bolak-balik + garis tinta TUMBUH di lembaran, world.ts) -> ANGKAT quill
      // + menengadah (reachK 1->0.2, f1100-1140, neutral->grin). BUKAN wajah statis.
      const down = prog(f, 959, 1000);
      const up = prog(f, 1100, 1140);
      const rk = down * (1 - up) + 0.2 * up;
      const sweep = f >= 1000 && f < 1100 ? 0.22 * Math.sin((f - 1000) * 0.35) : 0;
      const head = 12 * down - 17 * up;
      put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 98, { mode: "stand", expr: up > 0.6 ? "grin" : "neutral", reach: true, reachK: rk, sweepK: sweep, prop: "quill", tilt: 15, headTilt: head }, 1.2);
      break;
    }
    case 7: {
      // S7: FIORELLI/ARCHAEOLOGIST TRACE — profile, membungkuk ke strata cutaway,
      // tangan menelusuri lapisan abu (push, pose 0.6, lean ~8 derajat). S7a face-on
      // (f1110-1220) + S7b oblique (f1220-1330, kamera dari sisi lain).
      // FIX restill-1: arkeolog di (1.5,-11) menghadap barat-laut ke strata (0,-14) —
      // posisi v1 (0,-10) + kamera timur membuat strata 4 m di luar FOV horizontal
      // 9:16 (strata TIDAK terlihat, ia menelusuri tembok kosong = GAGAL).
      // FIX restill-1b: (1.5,-11) -> (0.8,-11) — dari kamera barat-daya S7a ia di
      // ndc 1.50 (keluar kanan); x=0.8 menengahkan ia untuk S7a DAN S7b.
      // P5v2: tangan MELUNCUR di sepanjang strata (push pose 0.15->0.85, f1167-1330;
      // torso ikut condong 2->12 derajat) + garis telusur TUMBUH di dinding strata
      // (world.ts) + neutral->grin saat menemukan lapisan. Kamera mengikuti tangan.
      const pk = 0.15 + 0.7 * prog(f, 1167, 1330);
      put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 0.8, 0, -11, { mode: "stand", expr: prog(f, 1250, 1350) > 0.5 ? "grin" : "neutral" }, 1.2,
        { dx: -0.3, dz: -1, so: { mode: "push", pose: pk, phase: 0 } });
      break;
    }
    case 8: {
      if (f < 1451) {
        // S8a (f1350-1451): ARCHAEOLOGIST DIG — ayun pickaxe (k 0..1 naik-turun)
        // menggali timbunan abu. Gerakan ayun, bukan palu statis.
        // FIX restill-1: k LAMA = 0.5+0.5*sin(t*4) — sin(t*4) ≈ -0.8..-0.99 SELAMA
        // S8a (t*4 = 180..193 rad), jadi k ≈ 0 terus = pick TIDAK PERNAH naik
        // (GAGAL: ia cuma berdiri, pick di bahu). k BARU bersiklus per-frame
        // (periode ~25f, ~4 ayunan selama S8a) + tilt 10 (membungkuk ke galian).
        // FIX restill-2: arkeolog (6,6) -> (5.5,6) = sisi BARAT galian (8,8) — ia
        // tidak lagi berdiri DI ANTARA kamera dan galian; + tilt 10 -> 15 (lean
        // lebih terlihat). Kamera S8a juga naik (story.ts) agar lubang galian
        // terlihat dari atas (kamera rendah y=2.5 = lubang tidak terbaca).
        // P5v2: kepulan debu di titik hantaman setiap kali pick MENOHOK (sin = 1:
        // f≈1356/1381/1407/1432, puff 18 f) + neutral->grin saat cetakan mulai
        // kelihatan (f1400).
        const k = 0.5 + 0.5 * Math.sin((f - 1350) * 0.25);
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 5.5, 0, 6, { mode: "stand", expr: f > 1400 ? "grin" : "neutral", prop: ["pick", k], tilt: 15 }, 1.2);
        for (const sf of [1356, 1381, 1407, 1432]) {
          const pt = (f - sf) / 18;
          if (pt >= 0 && pt <= 1)
            out.fx.push({ key: `digpuff|${sf}`, cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, pt, "200,188,158"), x: 6.5, y: -0.2, z: 7, w: 0.5, h: 0.5, flat: false });
        }
      } else {
        // S8b (f1451-1556): ARCHAEOLOGIST BRUSH — berlutut (sit) di tepi galian +
        // reach + sikat kecil di tangan kanan, membersihkan cetakan plester.
        // FIX restill-2: arkeolog (8,6) -> (5.5,8) = tepi BARAT galian (8,8),
        // menghadap timur ke cetakan (di dalam galian) + kamera (story.ts) — ia
        // tidak lagi duduk DI ANTARA kamera (selatan) dan cetakan = cetakan
        // tersembunyi di balik badannya (OK-LEMAH). Kamera BARU dari timur (12,8)
        // tinggi (y=4.5) melihat ke bawah ke dalam galian = cetakan putih terlihat.
        // P5v2: tangan MENURUN ke cetakan (reachK 0->1, f1451-1490) lalu MENYIKAT
        // bolak-balik (sweepK ±0.3, f1490+) + debu cetakan MEMUDAR saat disikat
        // (world.ts) + neutral->smile saat bentuk tubuh muncul.
        const rk = prog(f, 1451, 1490);
        const sweep = f >= 1490 ? 0.3 * Math.sin((f - 1490) * 0.3) : 0;
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 5.5, 0, 8, { mode: "sit", expr: prog(f, 1500, 1556) > 0.5 ? "smile" : "neutral", reach: true, reachK: rk, sweepK: sweep, prop: "brush" }, 1.2,
          { dx: 0.97, dz: 0.24 }); // P5v2: hadap TIMUR (ke cetakan + kamera) — tanpa ini ia SIDE (kamera timur, hadap selatan c=0.24) dan reachK/sweepK/brush TIDAK ter-render (bodySide, SideOpts kosong = statis).
      }
      break;
    }
    case 9: {
      // Shot 9 (Fiorelli 1863, f1556-1792): bread callback — roti gosong.
      if (f < 1674) {
        // S9a (f1556-1674): ARCHAEOLOGIST TOUCH — membungkuk (tilt 12 derajat) +
        // reach, tangan menyentuh roti gosong di atas lempengan batu (callback S1).
        // Kamera dari utara (story S9a): roti di foreground bawah, arkeolog di belakangnya.
        // P5v2: tangan MENURUN ke roti (reachK 0->1, f1556-1600) + badan makin
        // membungkuk (tilt 12->20) + kepulan abu saat tangan MENDARAT di roti
        // (f1600, 20 f) + neutral->grin.
        const rk = prog(f, 1556, 1600);
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 2, 0, 13.5, { mode: "stand", expr: rk > 0.7 ? "grin" : "neutral", reach: true, reachK: rk, tilt: 12 + 8 * rk, headTilt: 10 * rk }, 1.2,
          { dx: 0, dz: -1 }); // P5v2: hadap UTARA (ke roti + kamera) — tanpa ini ia SIDE/BELAKANG (kamera utara, hadap selatan c=-1.0) dan reachK/tilt TIDAK ter-render (bodySide, SideOpts kosong = statis).
        const pt = (f - 1600) / 20;
        if (pt >= 0 && pt <= 1)
          out.fx.push({ key: "loafpuff|1600", cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, pt, "200,188,158"), x: 2, y: 0.8, z: 12, w: 0.4, h: 0.4, flat: false });
      } else {
        // S9b (f1674-1792): ARCHAEOLOGIST HOLD — mengangkat roti gosong (prop loaf)
        // setinggi dada, menunjukkan "wajah terakhir yang terawetkan" (Fiorelli 1863).
        // Kamera dari sisi (story S9b) — setup baru, bukan ulang S9a.
        // P5v2: roti DIANGKAT dari lempengan ke atas kepala (liftK 0->1, f1674-1720;
        // roti 3D di lempengan MENYUSUT bersamaan, world.ts) + kepala mendongak
        // mengikuti roti + neutral->grin.
        const lk = prog(f, 1674, 1720);
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 2, 0, 12.5, { mode: "stand", expr: lk > 0.5 ? "grin" : "neutral", prop: "loaf", liftK: lk, headTilt: -10 * lk }, 1.2);
      }
      break;
    }
    case 10: {
      if (f < 1930) {
        // S10a (f1792-1930): VISITOR POINT — pengunjung menunjuk Vesuvius (kamera dari
        // timur, Vesuvius di kanan-layar, searah tangan point yang ke atas-kanan).
        // FIX restill-1: KID di (2,12) terpotong di tepi kanan-bawah (terlalu dekat
        // kamera) — pindah ke (1.5,10), sejajar ROMAN[0], keduanya dalam frame.
        // P5v2: lengan pengunjung NAIK menunjuk (pointK 0->1, f1792-1830) + anak
        // NAIK melambai (waveK 0->1, f1800-1840) + kepala mendongak + neutral->grin.
        const pk = prog(f, 1792, 1830);
        put({ i: 41, o: ROMAN[0], okey: "r0" }, 0, 0, 10, { mode: "stand", expr: pk > 0.5 ? "grin" : "neutral", point: true, pointK: pk, headTilt: -12 * pk });
        const wk = prog(f, 1800, 1840);
        put({ i: 42, o: KID, okey: "kid" }, 1.5, 0, 10, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 6), waveK: wk }, 0.72);
      } else {
        // S10b (f1930-2025): ARCHAEOLOGIST HOLD — CU, memegang pecahan tembikar
        // (prop shard) di tangan kanan setinggi dada, reruntuhan di bg.
        // Outro sunyi (f1897-2025) — pola D9: visual bertahan setelah VO habis.
        // P5v2: pecahan DIANGKAT dari dada ke atas kepala (liftK 0->1, f1930-1970)
        // + kepala mendongak + grin.
        const lk = prog(f, 1930, 1970);
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 2, 0, 12, { mode: "stand", expr: "grin", prop: "shard", liftK: lk, headTilt: -8 * lk }, 1.2);
      }
      break;
    }
  }
  return out;
};
