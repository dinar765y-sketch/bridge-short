// Pompeii cast: flat 2D characters in the 3D Roman town, reusing the bridge drawing
// kit (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx). Characters are
// front-facing billboards (yawed toward the camera); everyone in Pompeii stands,
// strolls, watches, writes, or digs. Titus is the face of the short: close-ups
// in shots 1 and 4 (scale 1.5, camera ~3.6 m, fov 36 — face >= ~20% frame
// height, pola Bandung/Krakatau v3). Shot 5 (surge), shot 7 (strata cutaway)
// and shot 9 (bread callback) are deliberately empty of people — the cloud,
// the layers and the loaf do the talking; no victim is shown up close.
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
export const pompeiiStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: { // bakery hook: Titus at the oven (close-up) + vendors, strollers, a kid
      put({ i: 11, o: TITUS, okey: "titus" }, -5.5, 0, 13.5, { mode: "stand", expr: "grin" }, 1.5);
      put({ i: 12, o: ROMAN[0], okey: "r0" }, 6, 0, 12, { mode: "stand", expr: "grin" });
      put({ i: 13, o: ROMAN[3], okey: "r3" }, -4, 0, 16, { mode: "stand", expr: "laugh" });
      put({ i: 14, o: KID, okey: "kid" }, 1, 0, 17, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 6) }, 0.72);
      for (let i = 0; i < 3; i++) {
        const z = 20 - ((t * 0.6 + i * 3.4) % 12);
        put({ i: 15 + i, o: ROMAN[(i + 1) % 6], okey: `r${(i + 1) % 6}` },
          -6 + i * 3.4 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 0.7 + i * 0.31) % 1), 120), expr: "smile" });
      }
      break;
    }
    case 2: { // the sky turns black: people look up, alarmed
      put({ i: 21, o: ROMAN[2], okey: "r2" }, 5, 0, 14, { mode: "stand", expr: "shock", headTilt: -0.3 });
      put({ i: 22, o: ROMAN[5], okey: "r5" }, -5, 0, 16, { mode: "stand", expr: "nervous", headTilt: -0.3 });
      put({ i: 23, o: ROMAN[1], okey: "r1" }, 0, 0, 20, { mode: "stand", expr: "shock", headTilt: -0.3 });
      break;
    }
    case 3: { // pumice rain: sheltering, shielding their heads
      put({ i: 31, o: ROMAN[4], okey: "r4" }, 4, 0, 10, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      put({ i: 32, o: ROMAN[0], okey: "r0" }, -4, 0, 12, { mode: "stand", expr: "shock", headTilt: -0.2 });
      for (let n = 0; n < 3; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: -6 + n * 6, y: 1.2, z: 6, w: 2.2, h: 2.2, soft: true });
      }
      break;
    }
    case 4: { // dilemma: Titus close-up, torn — then he runs (stroll, mid-stride).
      // One Titus at a time: close-up until the frame-590 cut (19.67 s), runner after.
      if (t < 19.67) {
        put({ i: 41, o: TITUS, okey: "titus" }, 0, 0, 14, { mode: "stand", expr: "shock", headTilt: -0.3 }, 1.5);
      } else {
        put({ i: 42, o: TITUS, okey: "titus-run" }, 3, 0, 22, { mode: "stroll", phase: q(((t * 1.4) % 1), 120), expr: "nervous" }, 1.2);
      }
      break;
    }
    case 5: break; // the surge: the street is empty, the cloud does the talking
    case 6: // Misenum: young Pliny alone on the terrace, watching the column (desk + ship in frame)
      put({ i: 61, o: PLINY, okey: "pliny" }, -2, 0, 96, { mode: "stand", expr: "nervous", headTilt: -0.3 });
      break;
    case 7: break; // strata cutaway, silent: no people (the layers are the point)
    case 8: { // the dig: archaeologists around the pit, one uncovering the cast
      put({ i: 81, o: ARCHAEOLOGIST, okey: "arch" }, 4, 0, 12, { mode: "stand", expr: "neutral", prop: ["hammer", 0.6] });
      put({ i: 82, o: ROMAN[1], okey: "r1" }, 12, 0, 12, { mode: "stand", expr: "grin" });
      put({ i: 83, o: ROMAN[4], okey: "r4" }, 10, 0, 4, { mode: "stand", expr: "neutral" });
      break;
    }
    case 9: break; // bread callback: the carbonised loaf alone (no people)
    case 10: { // today: visitors among the ruins, golden light
      put({ i: 101, o: ROMAN[0], okey: "r0" }, 6, 0, 16, { mode: "stand", expr: "smile", headTilt: -0.2 });
      put({ i: 102, o: ROMAN[3], okey: "r3" }, -5, 0, 18, { mode: "stand", expr: "grin", headTilt: -0.2 });
      put({ i: 103, o: KID, okey: "kid" }, 1, 0, 19, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
