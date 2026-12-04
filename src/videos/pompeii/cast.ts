// Pompeii cast — FASE 1 rework (standar D9, 2026-12-04).
// Satu protagonis utama = TITUS (baker, ochre tunic, pale cap) — aktor di S1-S5.
// Plinius Muda (17, saksi) = S6. Archaeologist/Fiorelli (white cap) = S7-S10.
// 16 verb tubuh BERBEDA (D8 lesson: satu gesture wave saja BUKAN action):
//   S1 pull (profile push, peel) + serve (loaf) | S2 shield | S3 cover |
//   S4 torn (dilemma) + run (profile tracking) | S5 flee (front march) + rescue (reach+tilt) |
//   S6 point + write (sit+reach+quill) + wave | S7 trace (profile push) |
//   S8 dig (pick) + brush (reach+brush) | S9 touch (reach+tilt) | S10 point + hold (shard).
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
 *  Cut frame (v2 structure — Fase 2 retime ke VO Tigor): S1a f0-70, S1b f70-146,
 *  S2a f146-250, S2b f250-319, S3a f319-410, S3b f410-499, S4a f499-590, S4b f590-679,
 *  S5a f679-760, S5b f760-857, S6a f857-940, S6b f940-1020, S6c f1020-1110,
 *  S7a f1110-1220, S7b f1220-1330, S8a f1330-1480, S8b f1480-1634, S9 f1634-1804,
 *  S10a f1804-1935, S10b f1935-2025. */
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
      if (f < 70) {
        const k = f / 70;
        put({ i: 11, o: TITUS, okey: "titus" }, -7, 0, 14.5, { mode: "stand", expr: "grin" }, 1.5,
          { dx: 0, dz: -1, so: { mode: "push", pose: 1 - k, phase: 0 } });
      } else {
        // S1b (f70-146): TITUS SERVE — front, menyodorkan roti segar ke pelanggan.
        // Tangan kanan (prop loaf) di 1.6*T.a setinggi dada; pelanggan reach menerima.
        // Two-shot rapat (Titus -2, pelanggan 0) — kamera S1b di tengah keduanya;
        // vendor/kid TIDAK di S1b (di luar two-shot, horizontal FOV 9:16 sempit).
        put({ i: 11, o: TITUS, okey: "titus" }, -2, 0, 14.5, { mode: "stand", expr: "grin", prop: "loaf" }, 1.5);
        put({ i: 12, o: ROMAN[0], okey: "r0" }, 0, 0, 14, { mode: "stand", expr: "grin", reach: true });
      }
      break;
    }
    case 2: {
      // S2: TITUS SHIELD — tangan kanan datar di dahi, kepala mendongak (headTilt -15
      // derajat = kepala ke belakang/atas), menatap kolom letusan. Ekspresi shock.
      // S2a low street (f146-250) + S2b column wide (f250-319): Titus tetap di frame.
      put({ i: 11, o: TITUS, okey: "titus" }, -2, 0, 10, { mode: "stand", expr: "shock", shield: true, headTilt: -15 }, 1.5);
      put({ i: 12, o: ROMAN[1], okey: "r1" }, 3, 0, 12, { mode: "stand", expr: "shock", shield: true, headTilt: -12 });
      put({ i: 13, o: ROMAN[4], okey: "r4" }, -5, 0, 14, { mode: "stand", expr: "nervous", shield: true, headTilt: -10 });
      break;
    }
    case 3: {
      // S3: TITUS COVER — kedua tangan di ATAS kepala, melindungi dari hujan pumice,
      // badan membungkuk (tilt 12 derajat). Warga ikut berlindung. S3a rooftops
      // (f319-410) + S3b street (f410-499).
      put({ i: 11, o: TITUS, okey: "titus" }, 2, 0, 8, { mode: "stand", expr: "nervous", cover: true, tilt: 12 }, 1.5);
      put({ i: 12, o: ROMAN[2], okey: "r2" }, 5, 0, 10, { mode: "stand", expr: "nervous", cover: true, tilt: 10 });
      put({ i: 13, o: ROMAN[5], okey: "r5" }, -1, 0, 11, { mode: "stand", expr: "shock", cover: true, tilt: 14 });
      for (let i = 0; i < 3; i++)
        out.fx.push({ key: `pumice|3|${i}`, cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, t + i, "216,203,176"), x: -2 + i * 3.4, y: 2.6 + hh(i, 3) * 1.4, z: 8 + hh(i, 7) * 4, w: 0.28 + hh(i, 5) * 0.16, h: 0.28 + hh(i, 5) * 0.16, flat: false });
      break;
    }
    case 4: {
      // Batas frame (bukan detik): kamera cut S4a->S4b di f590, cast HARUS ganti di
      // f590 juga. t<19.67 = f591 (19.67s = f590.1) — 1 frame mismatch bikin f590
      // menampilkan TORN (-7,14) lewat kamera tracking S4b (OUT). Pakai f<590.
      if (f < 590) {
        // S4a (f499-590): TITUS TORN — dilemma CU dari sisi lain (front, kamera selatan).
        // Oven di bg kiri, jalan keluar di kanan; tangan kiri ke bawah-kiri (oven),
        // tangan kanan ke atas-kanan (pintu/jalan). Ekspresi nervous.
        put({ i: 11, o: TITUS, okey: "titus" }, -7, 0, 14, { mode: "stand", expr: "nervous", torn: true }, 1.5);
      } else {
        // S4b (f590-679): TITUS RUN — profile TRACKING low, lari ke selatan (+z)
        // menjauhi Vesuvius. Kamera ikut bergerak (story S4b tracking). March cepat,
        // stride 1.3, lean 12 derajat. Abu beterbangan di udara.
        const z = 8 + (t - 19.67) * 1.8;
        put({ i: 11, o: TITUS, okey: "titus" }, 0, 0, z, { mode: "stand", expr: "nervous", tilt: 12 }, 1.5,
          { dx: 0, dz: 1, so: { mode: "march", phase: t * 2.2, stride: 1.3, stomp: 1.2 } });
        for (let i = 0; i < 2; i++)
          out.fx.push({ key: `ashfly|4|${i}`, cw: 64, ch: 64, draw: (p: Pen) => fxPuff(p, t + i, "200,188,158"), x: -1 + i * 2, y: 1.2 + hh(i, 11) * 1.0, z: z + 1 + hh(i, 13) * 2, w: 0.22, h: 0.22, flat: false });
      }
      break;
    }
    case 5: {
      if (t < 25.33) {
        // S5a (f679-760): TITUS FLEE — front march ke arah kamera, lari dari surge.
        // Lean 15 derajat, ekspresi shock; dinding surge di belakang (utara, world.ts).
        const z = 2 + (t - 22.63) * 2.0;
        put({ i: 11, o: TITUS, okey: "titus" }, 0, 0, z, { mode: "march", phase: t * 2.0, tilt: 15, expr: "shock" }, 1.5);
      } else {
        // S5b (f760-857): TITUS RESCUE — membungkuk (tilt 18 derajat) + reach ke
        // wanita yang jatuh; tangan kanan menyentuh tangan wanita (KONTAK).
        // Wanita mode fall, lengan terangkat ke atas menyambut tangannya.
        put({ i: 11, o: TITUS, okey: "titus" }, 0, 0, 10, { mode: "stand", expr: "nervous", reach: true, tilt: 18 }, 1.5);
        put({ i: 12, o: ROMAN[2], okey: "r2" }, 0.8, 0, 11.5, { mode: "fall", expr: "shock" });
      }
      break;
    }
    case 6: {
      // S6: PLINIUS MUDA (17) — saksi dari seberang teluk.
      if (t < 31.33) {
        // S6a (f857-940): Pliny POINT ke kolom letusan di seberang teluk.
        put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 96, { mode: "stand", expr: "shock", point: true }, 1.2);
      } else if (t < 34.0) {
        // S6b (f940-1020): Pliny WRITE — duduk di meja (sit) + reach ke meja +
        // quill di tangan kanan (hanya tangan kanan yang menggambar quill).
        put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 95.5, { mode: "sit", expr: "neutral", reach: true, prop: "quill" }, 1.2);
      } else {
        // S6c (f1020-1110): Pliny WAVE ke kapal pamannya yang berlayar menyelamatkan.
        put({ i: 21, o: PLINY, okey: "pliny" }, -2, 0, 96, { mode: "stand", expr: "grin", wave: 0.5 + 0.5 * Math.sin(t * 6) }, 1.2);
      }
      break;
    }
    case 7: {
      // S7: FIORELLI/ARCHAEOLOGIST TRACE — profile, membungkuk ke strata cutaway,
      // tangan menelusuri lapisan abu (push, pose 0.6, lean ~8 derajat). S7a face-on
      // (f1110-1220) + S7b oblique (f1220-1330, kamera dari sisi lain).
      put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 0, 0, -10, { mode: "stand", expr: "neutral" }, 1.2,
        { dx: 0, dz: -1, so: { mode: "push", pose: 0.6, phase: 0 } });
      break;
    }
    case 8: {
      if (t < 49.33) {
        // S8a (f1330-1480): ARCHAEOLOGIST DIG — ayun pickaxe (k 0..1 naik-turun)
        // menggali timbunan abu. Gerakan ayun, bukan palu statis.
        const k = 0.5 + 0.5 * Math.sin(t * 4);
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 6, 0, 6, { mode: "stand", expr: "neutral", prop: ["pick", k] }, 1.2);
      } else {
        // S8b (f1480-1634): ARCHAEOLOGIST BRUSH — berlutut (sit) di tepi galian +
        // reach + sikat kecil di tangan kanan, membersihkan cetakan plester.
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 8, 0, 6, { mode: "sit", expr: "neutral", reach: true, prop: "brush" }, 1.2);
      }
      break;
    }
    case 9: {
      // S9 (f1634-1804): ARCHAEOLOGIST TOUCH — membungkuk (tilt 12 derajat) + reach,
      // tangan menyentuh roti gosong di atas lempengan batu (callback S1).
      // Kamera dari utara (story S9a): roti di foreground bawah, arkeolog di belakangnya.
      put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 2, 0, 13.5, { mode: "stand", expr: "neutral", reach: true, tilt: 12 }, 1.2);
      break;
    }
    case 10: {
      if (t < 64.5) {
        // S10a (f1804-1935): VISITOR POINT — pengunjung menunjuk Vesuvius (kamera dari
        // timur, Vesuvius di kanan-layar, searah tangan point yang ke atas-kanan).
        put({ i: 41, o: ROMAN[0], okey: "r0" }, 0, 0, 10, { mode: "stand", expr: "grin", point: true });
        put({ i: 42, o: KID, okey: "kid" }, 2, 0, 12, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 6) }, 0.72);
      } else {
        // S10b (f1935-2025): ARCHAEOLOGIST HOLD — CU, memegang pecahan tembikar
        // (prop shard) di tangan kanan setinggi dada, reruntuhan di bg.
        put({ i: 31, o: ARCHAEOLOGIST, okey: "arch" }, 2, 0, 12, { mode: "stand", expr: "grin", prop: "shard" }, 1.2);
      }
      break;
    }
  }
  return out;
};
