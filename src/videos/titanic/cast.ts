// Titanic cast v2 (NASKAH-07-TITANIC-V2.md): flat 2D characters in the 3D
// Atlantic, reusing the bridge drawing kit (toon.ts) and sprite pool
// (bridge cast.ts Pool/Actor/Fx). Characters are front-facing billboards
// (yawed toward the camera). The lookout anchors shots 1 + 4 (close-up hook,
// then pointing at the berg), passengers wave from the Southampton quay,
// the radio operator works the key, survivors stand in the lifeboats and on
// Carpathia's deck. No props: the toon kit only offers hammer/icecream/shako
// as held props.
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, KID, fxContact, Outfit, Expr, FrontOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS, boatDriftAt, listAt } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
// Carpathia's deck in world coords: the ship (rotation.y 0.5) sails away in
// shot 10 (62.12-67.5 s) — the same position formula as world.ts, so people
// stay ON the deck. (lx, lz) = spot on the deck in the ship's local frame.
const carpathiaAt = (t: number): [number, number] => {
  const u = smooth(Math.max(0, t - 62.12) / 5.38);
  return [-36 - 10 * u, -6 - 4 * u];
};
const onCarpathia = (t: number, lx: number, lz: number): [number, number] => {
  const [cx, cz] = carpathiaAt(t);
  const c = Math.cos(0.5), s = Math.sin(0.5);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
};
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

const FOLK = [0, 1, 2, 3, 4, 5].map((v) => (v % 2 ? townsfolk(v) : { ...townsfolk(v), hat: "cap" as const, cap: "#d9a441" }));
const PASSENGER = [FOLK[0], FOLK[1], FOLK[2], FOLK[3]]; // Edwardian passengers, civilian clothes
const OFFICER = { ...townsfolk(1), hat: "cap" as const, cap: "#f5f0e6" }; // white cap
const LOOKOUT = { ...townsfolk(2), hat: "cap" as const, cap: "#3d414c" };
const OPERATOR = { ...townsfolk(3), hat: "cap" as const, cap: "#3d414c" }; // radio operator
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
export const titanicStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  // no contact blob: for people standing in a lifeboat or in the crow's nest,
  // a flat ground blob would float in mid-air
  const putAir = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
  };
  // the mast-top rides the ship's roll: rotate the nest position by listAt
  const nestPos = (t: number): [number, number, number] => {
    const a = (listAt(t) * Math.PI) / 180;
    return [27, 21.5 * Math.cos(a), 21.5 * Math.sin(a)];
  };
  switch (id) {
    case 1: { // HOOK (BARU v2): the young lookout close-up in the crow's nest,
      // eyes wide (shock) at the black sea + moon; camera pushes in on him
      const [nx, ny, nz] = nestPos(t);
      putAir({ i: 51, o: LOOKOUT, okey: "look" }, nx, ny, nz, { mode: "stand", expr: "shock", headTilt: -0.2 });
      break;
    }
    case 2: { // Southampton: passengers wave from the quay as the ship leaves
      put({ i: 21, o: PASSENGER[0], okey: "p0" }, 2, 1.2, 15, { mode: "stand", expr: "grin", wave: 0.5 + 0.5 * Math.sin(t * 8) });
      put({ i: 22, o: PASSENGER[1], okey: "p1" }, 6, 1.2, 16, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8 + 1) });
      put({ i: 23, o: KID, okey: "kid" }, 9, 1.2, 15, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8 + 2) }, 0.72);
      put({ i: 24, o: PASSENGER[3], okey: "p3" }, 12, 1.2, 16, { mode: "stand", expr: "smile", wave: 0.5 + 0.5 * Math.sin(t * 8 + 3) });
      break;
    }
    case 3: { // radio room (first half of the shot only; ice field after):
      // the operator at the key, taking down ice warnings
      if (t < 14.53) {
        put({ i: 41, o: OPERATOR, okey: "op" }, -0.5, 0, -1.2, { mode: "stand", expr: "stern", headTilt: -0.15 });
      }
      break;
    }
    case 4: { // the lookout in the crow's nest, pointing at the berg (wave: 1
      // = arm raised; the toon kit has no pointing prop)
      const [nx, ny, nz] = nestPos(t);
      putAir({ i: 51, o: LOOKOUT, okey: "look" }, nx, ny, nz, { mode: "stand", expr: "shock", headTilt: -0.2, wave: 1 });
      break;
    }
    case 5: break; // cutaway: the compartments alone, no people
    case 6: { // lifeboats: survivors standing in two of the boats, staring back
      const drift = boatDriftAt(t);
      putAir({ i: 71, o: FOLK[2], okey: "f2" }, -12 - drift * 0.7, 0.15, 6 + drift * 0.25, { mode: "stand", expr: "shock" });
      putAir({ i: 72, o: FOLK[5], okey: "f5" }, 4 - drift * 0.7, 0.15, 10 + drift * 0.25, { mode: "stand", expr: "nervous" });
      putAir({ i: 73, o: KID, okey: "kid" }, -4 - drift * 0.7, 0.15, -2 + drift * 0.25, { mode: "stand", expr: "nervous" }, 0.72);
      break;
    }
    case 7: break; // the sinking: the ship alone, no people in frame
    case 8: break; // spillover diagram: the cutaway alone, no people
    case 9: break; // the wreck: no people, only the submersible's light
    case 10: { // sunrise close: a waving kid + survivors on Carpathia's deck (CTA, no text)
      const [x1, z1] = onCarpathia(t, 12, 1);
      const [x2, z2] = onCarpathia(t, 8, -2);
      const [x3, z3] = onCarpathia(t, -12, 1);
      put({ i: 101, o: KID, okey: "kid" }, x1, 7.45, z1, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FOLK[2], okey: "f2" }, x2, 7.45, z2, { mode: "stand", expr: "smile" });
      put({ i: 103, o: OFFICER, okey: "off" }, x3, 7.45, z3, { mode: "stand", expr: "grin" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
