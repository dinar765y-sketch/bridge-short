// Pisa cast: flat 2D characters in the 3D piazza, reusing the bridge drawing
// kit (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx). Characters are
// front-facing billboards (yawed toward the camera); the bridge's side-view
// marching machinery is not needed here — everyone in Pisa stands, builds,
// engineers, or strolls.
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, KID, fxContact, fxPuff, Outfit, Expr, FrontOpts } from "../bridge/toon";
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

const FOLK = [0, 1, 2, 3, 4, 5].map((v) => (v % 2 ? townsfolk(v) : { ...townsfolk(v), hat: "cap" as const, cap: "#d9a441" }));
const BUILDER = [FOLK[0], FOLK[1], FOLK[2], FOLK[3]]; // civilian work clothes, not soldiers
const ENGINEER = { ...townsfolk(0), hat: "cap" as const, cap: "#f5f0e6" }; // 1990 site engineer, white cap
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

/** everyone with a face in shot `id` at time t (t = seconds within the video) */
export const pisaStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: // two tourists craning up at the lean
      put({ i: 11, o: FOLK[0], okey: "f0" }, 6, 0, 15, { mode: "stand", expr: "grin", headTilt: -0.25 });
      put({ i: 12, o: FOLK[3], okey: "f3" }, -4.5, 0, 17, { mode: "stand", expr: "laugh", headTilt: -0.25 });
      break;
    case 2: { // 1173: builders digging the foundation
      put({ i: 21, o: BUILDER[0], okey: "b0" }, 6.5, 0, 13, { mode: "stand", expr: "neutral", prop: ["hammer", 0.7] });
      put({ i: 22, o: BUILDER[1], okey: "b1" }, 16.5, 0, 6, { mode: "stand", expr: "grin" });
      put({ i: 23, o: BUILDER[2], okey: "b2" }, 7, 0, 6.5, { mode: "stand", expr: "neutral", prop: ["hammer", 0.3] });
      put({ i: 24, o: FOLK[2], okey: "f2" }, 4, 0, 12, { mode: "stand", expr: "stern" });
      break;
    }
    case 3: { // builders on the scaffold, correcting the lean
      put({ i: 31, o: BUILDER[0], okey: "b0" }, 8.6, 7, 2, { mode: "stand", expr: "neutral", prop: ["hammer", 0.8] });
      put({ i: 32, o: BUILDER[3], okey: "b3" }, -8.6, 7, -2, { mode: "stand", expr: "grin" });
      put({ i: 33, o: BUILDER[1], okey: "b1" }, 2, 14, 8.6, { mode: "stand", expr: "neutral", prop: ["hammer", 0.5] });
      break;
    }
    case 4: break; // war pause: empty piazza, time passes
    case 5: { // 1990: engineers around the fenced tower
      put({ i: 51, o: FOLK[1], okey: "f1" }, -9, 0, 9, { mode: "stand", expr: "stern" });
      put({ i: 52, o: ENGINEER, okey: "eng" }, -6, 0, 11, { mode: "stand", expr: "neutral" });
      put({ i: 53, o: FOLK[4], okey: "f4" }, -12, 0, 5, { mode: "stand", expr: "neutral" });
      break;
    }
    case 6: { // reopened 2001: visitors strolling to the door
      for (let i = 0; i < 5; i++) {
        const kid = i === 2;
        const z = 21.5 - ((t - 36.43) * 0.55 + i * 3.2) % 12;
        put({ i: 60 + i, o: kid ? KID : FOLK[i % 6], okey: kid ? "kid" : `f${i % 6}` },
          -3 + i * 1.8 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 0.7 + i * 0.31) % 1), 120), expr: kid ? "laugh" : "smile", wave: kid ? 0.5 + 0.5 * Math.sin(t * 8 + i) : undefined },
          kid ? 0.72 : 1);
      }
      break;
    }
    case 7: { // earthquake: nervous onlookers + dust at the base
      put({ i: 71, o: FOLK[2], okey: "f2" }, 5, 0, 16, { mode: "stand", expr: "nervous" });
      put({ i: 72, o: FOLK[5], okey: "f5" }, -4, 0, 14, { mode: "stand", expr: "shock" });
      put({ i: 73, o: FOLK[0], okey: "f0" }, 0, 0, 20, { mode: "stand", expr: "nervous" });
      for (let n = 0; n < 3; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: -6 + n * 6, y: 1.2, z: 9, w: 2.2, h: 2.2, soft: true });
      }
      break;
    }
    case 8: // the shaking dies out: relief
      put({ i: 81, o: FOLK[3], okey: "f3" }, 4, 0, 15, { mode: "stand", expr: "relief" });
      put({ i: 82, o: FOLK[1], okey: "f1" }, -5, 0, 17, { mode: "stand", expr: "relief_open" });
      break;
    case 9: { // golden evening: visitors admiring the whole tower
      put({ i: 91, o: FOLK[0], okey: "f0" }, 7, 0, 16, { mode: "stand", expr: "smile", headTilt: -0.2 });
      put({ i: 92, o: FOLK[4], okey: "f4" }, -5, 0, 18, { mode: "stand", expr: "grin", headTilt: -0.2 });
      put({ i: 93, o: KID, okey: "kid" }, 1, 0, 19, { mode: "stand", expr: "laugh", headTilt: -0.2 }, 0.72);
      break;
    }
    case 10: { // golden close: a waving kid + visitors (CTA beat, no text on screen)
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
