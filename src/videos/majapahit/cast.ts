// Majapahit cast v2 (NASKAH-06-MAJAPAHIT-V2): flat 2D characters in the 3D
// Trowulan world, reusing the bridge drawing kit (toon.ts) and sprite pool
// (bridge cast.ts Pool/Actor/Fx). Characters are front-facing billboards
// (yawed toward the camera).
// v2 (format baru hasil 8 studi): tokoh jangkar UTUSAN pembawa surat (tokoh
// fiksi) — BERLARI di shot 1 (mode march cepat + condong + debu kaki),
// menerima surat dari Gajah Mada di shot 2, tiba di Trowulan di shot 6.
// Gajah Mada: sumpah tangan terangkat (wave) lalu serah surat (prop
// "letter", baru di toon.ts). Juru tulis shot 5 memegang lontar (prop
// "letter" yang sama). Javanese look from the shared kit: gold/red caps for
// the court, plain hair for commoners, stout build + sash + moustache for
// Gajah Mada.
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, KID, fxContact, fxPuff, Outfit, Expr, FrontOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS, SHOT_STARTS_S, runnerAt } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

// Court: gold cap + deep red jacket. Gajah Mada: stout, gold sash, moustache.
const WIJAYA: Outfit = { ...townsfolk(1), hat: "cap", cap: "#c8352a", jacket: "#8c3b4a", sash: "#d9a441" };
const GAJAH_MADA: Outfit = { ...townsfolk(0), hat: "cap", cap: "#d9a441", jacket: "#5d2f1e", sash: "#d9a441", moustache: "#2a201a", build: "stout" };
const HAYAM_WURUK: Outfit = { ...townsfolk(3), hat: "cap", cap: "#d9a441", jacket: "#7a1f2b", sash: "#e8c45a" };
const SCRIBE: Outfit = { ...townsfolk(4), hat: "hair", hair: "#2a201a", jacket: "#2f5f6a" };
const SOLDIER: Outfit = { ...townsfolk(2), hat: "cap", cap: "#3f6fb5", jacket: "#3d4440" };
// Utusan: ikat kepala merah + jaket biru + selempang emas — langsung dikenali di semua shot.
const UTUSAN: Outfit = { ...townsfolk(5), hat: "cap", cap: "#c8352a", jacket: "#3f6fb5", sash: "#d9a441" };
// Prajurit Mongol (shot 3): topi cokelat gelap + jaket abu — beda dari prajurit Majapahit.
const MONGOL: Outfit = { ...townsfolk(2), hat: "cap", cap: "#6b3a2a", jacket: "#4a4440" };
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => (v % 2 ? { ...townsfolk(v), hat: "hair" as const, hair: "#2a201a" } : { ...townsfolk(v), hat: "cap" as const, cap: "#d9a441" }));
const TRADER = [FOLK[0], FOLK[1], FOLK[2], FOLK[3]]; // market traders, plain clothes
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1): Place => {
  const tmp = new THREE.Vector3();
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const f2: FrontOpts = { ...fo, seed: seedOf(who.i) };
  return {
    key: `F|${who.okey}|${fkey(f2)}`, x, y, z, scale,
    yaw: Math.atan2(cam.pos.x - x, cam.pos.z - z),
    draw: (p: Pen) => bodyFront(p, who.o, f2),
    size: [w, h, k],
  };
};
const blob = (out: Stage, x: number, y: number, z: number, sc = 1) => {
  const cc = hexOf(CONTACT, 1);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p: Pen) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot: 0 });
};
// Debu jalan di kaki pelari (shot 1): 2 kepul bergantian, fase dari waktu.
const dust = (out: Stage, x: number, z: number, t: number) => {
  for (let k = 0; k < 2; k++) {
    const ph = ((t * 1.8 + k * 0.5) % 1);
    out.fx.push({
      key: `dust|run|${k}`, cw: 256, ch: 256, draw: (p: Pen) => fxPuff(p, ph),
      x: x + (k ? 0.35 : -0.3), y: 0.05, z: z + 0.4 + k * 0.3,
      w: 1.7, h: 1.3, flat: true, rot: 0,
    });
  }
};

/** everyone with a face in shot `id` at time t (t = seconds within the video) */
export const majapahitStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: { // HOOK: utusan BERLARI di jalan tanah, surat tergenggam — close-up tracking
      const r = runnerAt(t);
      put({ i: 11, o: UTUSAN, okey: "utusan" }, r.x, 0, r.z,
        { mode: "march", phase: q((t * 1.8) % 1, 120), expr: "stern", tilt: 8, prop: "letter", lift: 75 }, 1.15);
      dust(out, r.x, r.z, t);
      break;
    }
    case 2: { // Sumpah Palapa: Gajah Mada di hadapan istana, lalu surat diserahkan
      // u<0,55: sumpah (tangan terangkat, wave berdenyut); u>=0,55: serah surat.
      const u = clamp01((t - SHOT_STARTS_S[1]) / (SHOT_STARTS_S[2] - SHOT_STARTS_S[1]));
      if (u < 0.55) {
        put({ i: 31, o: GAJAH_MADA, okey: "gm" }, 0, 0, 4,
          { mode: "stand", expr: "stern", wave: 0.75 + 0.25 * Math.sin(t * 2) });
      } else {
        put({ i: 31, o: GAJAH_MADA, okey: "gm" }, 0, 0, 4,
          { mode: "stand", expr: "stern", prop: "letter" });
      }
      put({ i: 32, o: HAYAM_WURUK, okey: "hw" }, -4, 0, 2, { mode: "stand", expr: "neutral" });
      put({ i: 33, o: WIJAYA, okey: "wijaya" }, 4.5, 0, 2, { mode: "stand", expr: "grin" });
      put({ i: 34, o: UTUSAN, okey: "utusan" }, 2.6, 0, 6.4,
        u < 0.55
          ? { mode: "stand", expr: "nervous", headTilt: 0.3 }
          : { mode: "stand", expr: "shock", wave: 0.4 }, 1.1);
      break;
    }
    case 3: { // 1293: Wijaya di hutan Tarik; Mongol mundur ke kapal (latar utara)
      put({ i: 21, o: WIJAYA, okey: "wijaya" }, 4, 0, 10, { mode: "stand", expr: "stern" });
      put({ i: 22, o: SOLDIER, okey: "sold" }, 7.5, 0, 8, { mode: "stand", expr: "neutral" });
      put({ i: 23, o: SOLDIER, okey: "sold" }, 1, 0, 13, { mode: "stand", expr: "grin" });
      // Mongol berjalan menjauh ke arah pelabuhan (z mengecil sepanjang shot)
      const mz = 2 - clamp01((t - SHOT_STARTS_S[2]) / (SHOT_STARTS_S[3] - SHOT_STARTS_S[2])) * 10;
      put({ i: 24, o: MONGOL, okey: "mongol" }, -2, 0, mz, { mode: "march", phase: q((t * 0.7) % 1, 120), expr: "neutral" });
      put({ i: 25, o: MONGOL, okey: "mongol" }, 5.5, 0, mz + 2, { mode: "march", phase: q((t * 0.7 + 0.5) % 1, 120), expr: "nervous" });
      break;
    }
    case 4: { // peak: traders at the market by the harbour
      put({ i: 41, o: TRADER[0], okey: "t0" }, 16, 0, 14, { mode: "stand", expr: "grin" });
      put({ i: 42, o: TRADER[1], okey: "t1" }, 20, 0, 16, { mode: "stand", expr: "laugh" });
      put({ i: 43, o: TRADER[2], okey: "t2" }, 13, 0, 18, { mode: "stand", expr: "smile" });
      put({ i: 44, o: TRADER[3], okey: "t3" }, 22, 0, 12, { mode: "stand", expr: "grin" });
      break;
    }
    case 5: { // 1365: juru tulis membuka lontar (close-up) — lalu peta menyala (world)
      put({ i: 51, o: SCRIBE, okey: "scribe" }, -2, 0, 8,
        { mode: "stand", expr: "neutral", prop: "letter" }, 1.15);
      put({ i: 52, o: HAYAM_WURUK, okey: "hw" }, -6, 0, 10, { mode: "stand", expr: "smile" });
      break;
    }
    case 6: { // Trowulan: utusan tiba menyerahkan surat; warga berjalan di pasar kanal
      // Utusan berjalan dari gapura (z=18) ke halaman (z=13,5) di 3 dtk pertama, lalu serah surat.
      const u2 = clamp01((t - SHOT_STARTS_S[5]) / 3);
      const uz = 18 - 4.5 * u2;
      if (u2 < 1) {
        put({ i: 61, o: UTUSAN, okey: "utusan" }, 1.5, 0, uz,
          { mode: "march", phase: q((t * 1.4) % 1, 120), expr: "stern", tilt: 4 }, 1.1);
      } else {
        put({ i: 61, o: UTUSAN, okey: "utusan" }, 1.5, 0, uz,
          { mode: "stand", expr: "grin", prop: "letter" }, 1.1);
      }
      put({ i: 62, o: HAYAM_WURUK, okey: "hw" }, -1.5, 0, 11, { mode: "stand", expr: "smile", wave: u2 >= 1 ? 0.3 : undefined });
      for (let i = 0; i < 5; i++) {
        const kid = i === 2;
        const z = 21.5 - ((t - SHOT_STARTS_S[5]) * 0.55 + i * 3.2) % 12;
        put({ i: 60 + i, o: kid ? KID : FOLK[i % 6], okey: kid ? "kid" : `f${i % 6}` },
          -3 + i * 1.8 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 0.7 + i * 0.31) % 1), 120), expr: kid ? "laugh" : "smile", wave: kid ? 0.5 + 0.5 * Math.sin(t * 8 + i) : undefined },
          kid ? 0.72 : 1);
      }
      break;
    }
    case 7: { // succession struggle: two camps facing off (istana gelap — dim di world)
      put({ i: 71, o: HAYAM_WURUK, okey: "hw" }, -5, 0, 4, { mode: "stand", expr: "stern" });
      put({ i: 72, o: WIJAYA, okey: "wijaya" }, 5, 0, 4, { mode: "stand", expr: "stern" });
      put({ i: 73, o: SOLDIER, okey: "sold" }, -8, 0, 7, { mode: "stand", expr: "nervous" });
      put({ i: 74, o: SOLDIER, okey: "sold" }, 8, 0, 7, { mode: "stand", expr: "shock" });
      break;
    }
    case 8: { // pelabuhan sepi: satu pedagang terakhir berjalan pergi dari dermaga
      put({ i: 81, o: FOLK[1], okey: "f1" }, -6, 0, -20 + ((t - SHOT_STARTS_S[7]) * 0.9),
        { mode: "march", phase: q((t * 0.7) % 1, 120), expr: "neutral", headTilt: 0.2 });
      break;
    }
    case 9: { // golden evening: two farmers walk past the swallowed palace
      put({ i: 91, o: FOLK[0], okey: "f0" }, 7, 0, 16, { mode: "stand", expr: "neutral", headTilt: -0.2 });
      put({ i: 92, o: FOLK[4], okey: "f4" }, -5, 0, 18, { mode: "stand", expr: "grin", headTilt: -0.2 });
      break;
    }
    case 10: { // golden close: a waving kid + townsfolk at the ruins (CTA beat, no text)
      put({ i: 101, o: KID, okey: "kid" }, 3, 0, 14, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FOLK[2], okey: "f2" }, -2, 0, 16, { mode: "stand", expr: "smile" });
      put({ i: 103, o: FOLK[5], okey: "f5" }, 7, 0, 17, { mode: "stand", expr: "grin" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
