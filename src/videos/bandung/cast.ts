// Bandung cast v2 (NASKAH-08-BANDUNG-V2.md): flat 2D characters in the 3D city,
// reusing the bridge drawing kit (toon.ts) and sprite pool (bridge cast.ts
// Pool/Actor/Fx). Characters are front-facing billboards (yawed toward the
// camera) — "menoleh ke belakang" (shot 5) is staged by putting the camera
// north of Darma so he faces the camera = faces the city, with headTilt +
// eye `look`; the kit has no true profile turn for a front billboard.
// Pak Darma, the shopkeeper — TOKOH FIKSI — is the face of the short:
// same outfit + same seed (i:11, okey "darma") in shots 1/5/6/9 so the face
// is recognisably the same man; shot 9 is the CALLBACK (same framing as
// shot 1, expr relief instead of nervous). Close-ups use scale 1.5 at
// ~3.5-4 m (pola Krakatau v3).
// TRI fighters = soldier() (green jacket, rifle); the British officer and
// Colonel Nasution = OFFICER (tall shako, sash, sword); civilians = townsfolk /
// PARENT / KID. Every shot is a DIFFERENT set with different people doing
// different things (format baru — no repeated subject).
// CAPTION-SAFE: faces stay in the upper 2/3 of frame; the bottom ~25% is ground
// and legs only, reserved for the synchronised caption layer (Pisa v2 pattern).
// Torch flame (shots 1/6) = small flickering fxBurst billboard beside Darma's
// hand — the kit has no torch prop (Prop = icecream | shako | hammer only).
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, soldier, RIFLEMAN, OFFICER, KID, PARENT, fxContact, fxPuff, fxBurst, Outfit, Expr, FrontOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS, SHOT_STARTS_S, DARMA_SHOP_POS, DARMA_HILL_POS, DARMA_EVAC_X, darmaEvacZ, blastAt } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const TRI = [0, 1, 2, 3].map((v) => soldier(v));
const NASUTION: Outfit = { ...OFFICER, sash: "#c0353a" }; // Colonel A.H. Nasution, Divisi III TRI
const BRITISH: Outfit = { ...OFFICER, jacket: "#6a6a4a", sash: "#1f2a44", moustache: "#8a7a5a" }; // British post officer
/** Pak Darma, penjaga toko kelontong di garis batas — TOKOH FIKSI (naskah v2).
 * Brown shopkeeper's jacket, dark cap, greying moustache, stout build.
 * Same outfit + seed in every appearance: the face of the short. */
const DARMA: Outfit = {
  jacket: "#7a5a34", pants: "#3b3f52", boots: "#4a3426",
  hat: "cap", cap: "#5a4632", moustache: "#8a7a5a", skin: "#f5c9a0", build: "stout",
};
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
/** flickering torch flame billboard beside a hand (shots 1/6). */
const torch = (out: Stage, t: number, x: number, y: number, z: number, w = 1.6) => {
  const fl = q(0.55 + 0.3 * Math.sin(t * 9) + 0.15 * Math.sin(t * 23), 20);
  out.fx.push({ key: `torch|${fl}`, cw: 300, ch: 300, draw: (p: Pen) => fxBurst(p, fl, "#ff9a2a", 8, 30, 120), x, y, z, w, h: w * 1.3, soft: true });
};

/** everyone with a face in shot `id` at time t (t = seconds within the video) */
export const bandungStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: { // hook: Darma CLOSE-UP in front of his shop, torch in hand, dusk
      put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_SHOP_POS, { mode: "stand", expr: "nervous", headTilt: -0.25 }, 1.5);
      torch(out, t, DARMA_SHOP_POS[0] + 0.9, 1.5, DARMA_SHOP_POS[2] - 0.3);
      // one neighbour far behind on the street + thin smoke in the distance
      put({ i: 12, o: FOLK[3], okey: "f3" }, -4, 0, 10, { mode: "stroll", phase: q(((t * 0.7) % 1), 120), expr: "neutral" });
      out.fx.push({ key: `puff-far`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, 0.4), x: 0, y: 8, z: -20, w: 6, h: 6, soft: true });
      break;
    }
    case 2: { // divided city: TRI riflemen guard the south side, British officer north
      put({ i: 21, o: TRI[0], okey: "tri0" }, 6, 0, 10, { mode: "stand", expr: "stern" });
      put({ i: 22, o: TRI[1], okey: "tri1" }, -4, 0, 12, { mode: "stand", expr: "stern" });
      put({ i: 23, o: BRITISH, okey: "bri" }, -14, 0, -12, { mode: "stand", expr: "stern" });
      put({ i: 24, o: RIFLEMAN, okey: "rif" }, -10, 0, -10, { mode: "stand", expr: "neutral" });
      break;
    }
    case 3: { // ultimatum post: British officer hands the letter to the TRI officer
      put({ i: 31, o: BRITISH, okey: "bri" }, -13, 0, -13, { mode: "stand", expr: "stern" });
      put({ i: 32, o: NASUTION, okey: "nas" }, -15.5, 0, -15, { mode: "stand", expr: "stern", headTilt: 0.1 });
      put({ i: 33, o: TRI[2], okey: "tri2" }, -11, 0, -16, { mode: "stand", expr: "nervous" });
      break;
    }
    case 4: { // MP3 council in the pavilion: seated circle, Nasution standing to decide
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        put({ i: 40 + i, o: i % 2 ? FOLK[i] : TRI[i], okey: i % 2 ? `f${i}` : `tri${i}` },
          14 + Math.sin(a) * 2.2, 0, 18 + Math.cos(a) * 2.2,
          { mode: "sit", expr: i === 1 ? "nervous" : "stern" });
      }
      put({ i: 45, o: NASUTION, okey: "nas" }, 14, 0, 14.5, { mode: "stand", expr: "stern" });
      break;
    }
    case 5: { // evacuation road: a column of civilians walking south — Darma in the
      // column, looking back north toward the city (close-up, heavy face)
      for (let i = 0; i < 6; i++) {
        const kid = i === 4;
        const z = 24 + ((t - SHOT_STARTS_S[4]) * 1.1 + i * 4.5) % 34;
        put({ i: 50 + i, o: kid ? KID : FOLK[i % 6], okey: kid ? "kid" : `f${i % 6}` },
          -1.5 + (i % 3) * 1.6 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 0.8 + i * 0.31) % 1), 120), expr: kid ? "nervous" : i === 0 ? "stern" : "neutral" },
          kid ? 0.72 : 1);
      }
      // Darma walks with the column (same pace formula as the camera tracks);
      // he stays till the end, then looks back. Kid is carried in-story — the
      // kit has no carry pose, so the kid walks beside a parent (kompromi).
      put({ i: 11, o: DARMA, okey: "darma" }, DARMA_EVAC_X, 0, darmaEvacZ(t),
        { mode: "stroll", phase: q(((t * 0.8) % 1), 120), expr: "nervous", headTilt: -0.3, look: -0.6 }, 1.5);
      // one TRI rifleman at the rear, urging the column on
      put({ i: 56, o: TRI[3], okey: "tri3" }, 3.5, 0, 24 + ((t - SHOT_STARTS_S[4]) * 1.1) % 34, { mode: "march", phase: q(((t * 0.9) % 1), 120), expr: "stern" });
      break;
    }
    case 6: { // first torch: Darma touches the torch to his wooden shop, 21.00
      put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_SHOP_POS, { mode: "stand", expr: "shock", headTilt: -0.2 }, 1.5);
      torch(out, t, DARMA_SHOP_POS[0] + 0.8, 1.6, 6.4, 2.2);
      put({ i: 62, o: FOLK[3], okey: "f3" }, -2, 0, 12, { mode: "stroll", phase: q(((t * 1.1) % 1), 120), expr: "shock" });
      put({ i: 63, o: KID, okey: "kid" }, 0, 0, 14, { mode: "stroll", phase: q(((t * 1.1 + 0.5) % 1), 120), expr: "shock" }, 0.72);
      for (let n = 0; n < 2; n++) {
        const u = q(((t * 0.4 + n * 0.5) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: -3 + n * 7, y: 2.5, z: 15, w: 3.5, h: 3.5, soft: true });
      }
      break;
    }
    case 7: break; // sea of fire aerial: no people — the burning city itself
    case 8: { // Dayeuhkolot depot: Toha and Ramdan slip in through the DOORWAY —
      // v1 placed them INSIDE the solid hall box (occluded by its walls); v2
      // stages them outside at the door, crates beside them — then the blast
      put({ i: 81, o: TRI[0], okey: "tri0" }, -16.5, 0, 38.5, { mode: "stand", expr: "nervous" });
      put({ i: 82, o: TRI[1], okey: "tri1" }, -19.5, 0, 38.8, { mode: "stand", expr: "nervous" });
      const b = blastAt(t);
      if (b > 0.02) {
        out.fx.push({ key: `blast${q(b, 20)}`, cw: 512, ch: 512, draw: (p: Pen) => fxBurst(p, q(b, 20), "#ffd27a", 12, 40, 260), x: -18, y: 4, z: 34, w: 16, h: 16, soft: true });
      }
      for (let n = 0; n < 2; n++) {
        const u = q(((t * 0.35 + n * 0.5) % 1), 30);
        out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: -21 + n * 6, y: 3, z: 33, w: 4, h: 4, soft: true });
      }
      break;
    }
    case 9: { // dawn hill: survivors look back at the smoking city — quiet hope.
      // Darma CALLBACK: same outfit/seed/scale/framing as shot 1, now calm.
      put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_HILL_POS, { mode: "stand", expr: "relief", headTilt: -0.15 }, 1.5);
      put({ i: 92, o: FOLK[4], okey: "f4" }, 2, 5, 66, { mode: "stand", expr: "relief_open", headTilt: -0.15 });
      put({ i: 93, o: KID, okey: "kid" }, 0, 5, 62, { mode: "stand", expr: "smile", wave: 0.5 + 0.5 * Math.sin(t * 6) }, 0.72);
      put({ i: 94, o: PARENT, okey: "par" }, 4, 5, 64, { mode: "stand", expr: "smile", headTilt: -0.15 });
      // a youth humming the song (expr "whistle" = the closest the kit has)
      put({ i: 95, o: FOLK[1], okey: "f1" }, -2, 5, 64, { mode: "stand", expr: "whistle", headTilt: -0.15 });
      break;
    }
    case 10: { // Bandung today: modern street, a waving kid + strolling visitors (CTA, no text)
      put({ i: 101, o: KID, okey: "kid" }, 3, 0, 10, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FOLK[2], okey: "f2" }, -2, 0, 12, { mode: "stroll", phase: q(((t * 0.7) % 1), 120), expr: "smile" });
      put({ i: 103, o: FOLK[5], okey: "f5" }, 7, 0, 8, { mode: "stand", expr: "grin" });
      put({ i: 104, o: PARENT, okey: "par" }, -5, 0, 9, { mode: "stand", expr: "smile" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
