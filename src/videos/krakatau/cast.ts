// Krakatau cast v3: flat 2D characters on the beach around the volcano, reusing
// the bridge drawing kit (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx).
// Characters are front-facing billboards (yawed toward the camera); fishermen,
// villagers, one 1883 scientist (white cap) — and Pak Darma, the lighthouse
// keeper (new in v3, the face of the short: close-ups in shots 1/3/9).
// No props: the toon kit only offers hammer/icecream/shako as held props
// (Darma's bell-ring is a raised arm, `wave`).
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
const FISHER = [FOLK[0], FOLK[1], FOLK[2]]; // beach fishermen, civilian clothes
const SCIENTIST = { ...townsfolk(0), hat: "cap" as const, cap: "#f5f0e6" }; // 1883 observer, white cap
/** Pak Darma, penjaga mercusuar Selat Sunda — TOKOH FIKSI (naskah v2).
 * Navy keeper's jacket, dark keeper's cap, moustache. He is the face of the
 * short: shot 1/3 close-ups use scale 1.5 at ~3.5 m (head + shoulders fill
 * the frame, face >= ~20% frame height) with exaggerated expressions —
 * nervous (worried, hook), shock (blast), relief (rebirth). */
const DARMA: Outfit = {
  jacket: "#2e4a6b", pants: "#3b3f52", boots: "#4a3426",
  hat: "cap", cap: "#1e3a5f", moustache: "#3a2a1a", skin: "#f5c9a0",
};
/** Darma's post: lighthouse base on the rocky cape (66, 0, 44). */
const DARMA_POS: [number, number, number] = [63, 0, 48];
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
    case 1: { // hook: Darma looks up as the noon sky blackens; fishermen behind him
      // close-up beat (camera ~3.5 m, scale 1.5): worried face fills the frame
      put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.25 }, 1.5);
      put({ i: 12, o: FISHER[0], okey: "f0" }, 44, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.25 });
      put({ i: 13, o: FISHER[2], okey: "f2" }, 38, 0, 24, { mode: "stand", expr: "nervous", headTilt: -0.25 });
      put({ i: 14, o: KID, okey: "kid" }, 47, 0, 22, { mode: "stand", expr: "nervous", headTilt: -0.2 }, 0.72);
      break;
    }
    case 2: { // May 1883: smoke rises, ships depend on Darma's lamp — he will not leave
      put({ i: 21, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      put({ i: 22, o: FISHER[0], okey: "f0" }, 42, 0, 14, { mode: "stand", expr: "neutral", headTilt: -0.2 });
      put({ i: 23, o: FOLK[3], okey: "f3" }, 48, 0, 10, { mode: "stand", expr: "stern", headTilt: -0.2 });
      put({ i: 24, o: FOLK[4], okey: "f4" }, 36, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      break;
    }
    case 3: { // 26-27 Aug: explosions, ash column, Darma shields his face (close-up)
      put({ i: 31, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "shock", headTilt: -0.3 }, 1.5);
      put({ i: 32, o: FOLK[2], okey: "f2" }, 44, 0, 16, { mode: "stand", expr: "shock" });
      put({ i: 33, o: FOLK[5], okey: "f5" }, 38, 0, 22, { mode: "stand", expr: "shock" });
      for (let n = 0; n < 3; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: 30 + n * 10, y: 2.5, z: 26, w: 3.5, h: 3.5, soft: true });
      }
      break;
    }
    case 4: break; // the biggest blast + magma cutaway: no people in frame, the volcano alone
    case 5: { // tsunami: Darma rings the warning bell (raised arm); villagers flee inland
      put({ i: 51, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "shock", wave: 0.8 }, 1.2);
      for (let i = 0; i < 4; i++) {
        const z = 26 - ((t - 27.03) * 1.1 + i * 4.5) % 16;
        put({ i: 50 + i, o: FOLK[i % 6], okey: `f${i % 6}` },
          34 + i * 4.5 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 1.1 + i * 0.31) % 1), 120), expr: "shock" });
      }
      break;
    }
    case 6: { // aftermath: survivors huddled on the grey beach, Darma stares out (medium)
      put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "dazed", headTilt: -0.15 });
      put({ i: 62, o: FOLK[2], okey: "f2" }, 42, 0, 16, { mode: "stand", expr: "dazed" });
      put({ i: 63, o: FOLK[4], okey: "f4" }, 47, 0, 20, { mode: "stand", expr: "dazed" });
      put({ i: 64, o: KID, okey: "kid" }, 44, 0, 22, { mode: "stand", expr: "nervous" }, 0.72);
      break;
    }
    case 7: { // the sound heard 4,800 km away: scientist + villager listening
      // the expanding rings themselves are 3D geometry in world.ts now (top-down
      // aerial needs real rings on the sea, not camera-facing billboards)
      put({ i: 71, o: SCIENTIST, okey: "sci" }, 42, 0, 16, { mode: "stand", expr: "neutral", headTilt: -0.15 });
      put({ i: 72, o: FOLK[3], okey: "f3" }, 48, 0, 20, { mode: "stand", expr: "shock", headTilt: -0.2 });
      break;
    }
    case 8: // the darkened world: dazed onlookers under a red sun, ash falling
      put({ i: 81, o: DARMA, okey: "darma" }, 44, 0, 18, { mode: "stand", expr: "dazed" });
      put({ i: 82, o: FOLK[1], okey: "f1" }, 38, 0, 22, { mode: "stand", expr: "dazed" });
      break;
    case 9: { // 1927: a new cone rises from the sea — Darma relieved, same framing as shot 1
      put({ i: 91, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "relief", headTilt: -0.2 }, 1.5);
      put({ i: 92, o: FISHER[0], okey: "f0" }, 40, 0, 12, { mode: "stand", expr: "smile", headTilt: -0.2 });
      put({ i: 93, o: FISHER[1], okey: "f1" }, 46, 0, 16, { mode: "stand", expr: "grin", headTilt: -0.2 });
      put({ i: 94, o: KID, okey: "kid" }, 43, 0, 18, { mode: "stand", expr: "laugh", headTilt: -0.2 }, 0.72);
      break;
    }
    case 10: { // golden close: waving kid + fishermen + the keeper, smiling (CTA beat, no text)
      put({ i: 101, o: KID, okey: "kid" }, 43, 0, 15, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FISHER[2], okey: "f2" }, 38, 0, 18, { mode: "stand", expr: "smile" });
      put({ i: 103, o: DARMA, okey: "darma" }, 48, 0, 17, { mode: "stand", expr: "relief" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
