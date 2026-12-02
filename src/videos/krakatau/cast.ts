// Krakatau cast: flat 2D characters on the beach around the volcano, reusing
// the bridge drawing kit (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx).
// Characters are front-facing billboards (yawed toward the camera); fishermen,
// villagers and one 1883 scientist (white cap). No props: the toon kit only
// offers hammer/icecream/shako as held props.
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, KID, fxContact, fxPuff, fxRing, Outfit, Expr, FrontOpts } from "../bridge/toon";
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
const FISHER = [FOLK[0], FOLK[1], FOLK[2]]; // beach fishermen, civilian clothes
const SCIENTIST = { ...townsfolk(0), hat: "cap" as const, cap: "#f5f0e6" }; // 1883 observer, white cap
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
export const krakatauStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: // calm morning: fishermen look up at the quiet volcano
      put({ i: 11, o: FISHER[0], okey: "f0" }, 44, 0, 18, { mode: "stand", expr: "grin", headTilt: -0.25 });
      put({ i: 12, o: FISHER[2], okey: "f2" }, 38, 0, 24, { mode: "stand", expr: "smile", headTilt: -0.25 });
      put({ i: 13, o: KID, okey: "kid" }, 47, 0, 22, { mode: "stand", expr: "laugh", headTilt: -0.2 }, 0.72);
      break;
    case 2: { // May 1883: smoke rises, villagers watch the crater
      put({ i: 21, o: FISHER[0], okey: "f0" }, 42, 0, 14, { mode: "stand", expr: "neutral", headTilt: -0.2 });
      put({ i: 22, o: FOLK[3], okey: "f3" }, 48, 0, 10, { mode: "stand", expr: "stern", headTilt: -0.2 });
      put({ i: 23, o: FOLK[4], okey: "f4" }, 36, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      break;
    }
    case 3: { // 26-27 Aug: explosions, ash column, people recoil
      put({ i: 31, o: FOLK[2], okey: "f2" }, 44, 0, 16, { mode: "stand", expr: "shock" });
      put({ i: 32, o: FOLK[5], okey: "f5" }, 38, 0, 22, { mode: "stand", expr: "shock" });
      put({ i: 33, o: FISHER[1], okey: "f1" }, 50, 0, 14, { mode: "stand", expr: "nervous" });
      for (let n = 0; n < 3; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: 30 + n * 10, y: 2.5, z: 26, w: 3.5, h: 3.5, soft: true });
      }
      break;
    }
    case 4: break; // the biggest blast: no people in frame, the volcano alone
    case 5: { // tsunami: villagers flee inland along the beach
      for (let i = 0; i < 4; i++) {
        const z = 26 - ((t - 27.01) * 1.1 + i * 4.5) % 16;
        put({ i: 50 + i, o: FOLK[i % 6], okey: `f${i % 6}` },
          34 + i * 4.5 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 1.1 + i * 0.31) % 1), 120), expr: "shock" });
      }
      break;
    }
    case 6: { // aftermath: survivors huddled on the grey beach
      put({ i: 61, o: FOLK[2], okey: "f2" }, 42, 0, 16, { mode: "stand", expr: "dazed" });
      put({ i: 62, o: FOLK[4], okey: "f4" }, 47, 0, 20, { mode: "stand", expr: "dazed" });
      put({ i: 63, o: KID, okey: "kid" }, 44, 0, 22, { mode: "stand", expr: "nervous" }, 0.72);
      break;
    }
    case 7: { // the sound heard 4,800 km away: scientist + villager listening, rings spread
      put({ i: 71, o: SCIENTIST, okey: "sci" }, 42, 0, 16, { mode: "stand", expr: "neutral", headTilt: -0.15 });
      put({ i: 72, o: FOLK[3], okey: "f3" }, 48, 0, 20, { mode: "stand", expr: "shock", headTilt: -0.2 });
      for (let n = 0; n < 3; n++) {
        const u = q(((t * 0.25 + n * 0.33) % 1), 60);
        out.fx.push({ key: `ring${n}`, cw: 400, ch: 400, draw: (p: Pen) => fxRing(p, u), x: 0, y: 34, z: 0, w: 30 + u * 90, h: 30 + u * 90, soft: true });
      }
      break;
    }
    case 8: // the darkened world: dazed onlookers under a red sun
      put({ i: 81, o: FOLK[1], okey: "f1" }, 44, 0, 18, { mode: "stand", expr: "dazed" });
      put({ i: 82, o: FOLK[5], okey: "f5" }, 38, 0, 22, { mode: "stand", expr: "dazed" });
      break;
    case 9: { // 1927: a new cone rises from the sea — fishermen smile at it
      put({ i: 91, o: FISHER[0], okey: "f0" }, 40, 0, 12, { mode: "stand", expr: "smile", headTilt: -0.2 });
      put({ i: 92, o: FISHER[1], okey: "f1" }, 46, 0, 16, { mode: "stand", expr: "grin", headTilt: -0.2 });
      put({ i: 93, o: KID, okey: "kid" }, 43, 0, 18, { mode: "stand", expr: "laugh", headTilt: -0.2 }, 0.72);
      break;
    }
    case 10: { // golden close: waving kid + fishermen (CTA beat, no text on screen)
      put({ i: 101, o: KID, okey: "kid" }, 43, 0, 15, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FISHER[2], okey: "f2" }, 38, 0, 18, { mode: "stand", expr: "smile" });
      put({ i: 103, o: FOLK[5], okey: "f5" }, 48, 0, 17, { mode: "stand", expr: "grin" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
