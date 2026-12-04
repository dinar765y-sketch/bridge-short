// Krakatau cast v3: flat 2D characters on the beach around the volcano, reusing
// the bridge drawing kit (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx).
// Characters are front-facing billboards (yawed toward the camera); fishermen,
// villagers, one 1883 scientist (white cap) — and Pak Darma, the lighthouse
// keeper (new in v3, the face of the short: close-ups in shots 1/3/9).
// D8 (3 Des): Darma ACTS — 15 distinct body verbs, one per (sub-)shot, `wave` ONLY
// in S10. New kit (toon.ts, additive): rope/lever array props, jug/palm string props,
// reach (both arms forward-down), cup (hand at the ear), point (straight arm + finger),
// bodySide "row". Side views via sidePerson() (profile card, mirror = facing).
import * as THREE from "three";
import { Pen, bodyFront, bodySide, townsfolk, KID, fxContact, fxPuff, fxSplash, Outfit, Expr, FrontOpts, SideOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS, bellPullAt, lampPullAt, pushBoatZ, rowBoatX, smooth, tsunamiAt } from "./story";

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
const SCIENTIST = { ...townsfolk(0), hat: "cap" as const, cap: "#f5f0e6", jacket: "#e8e2d0" }; // 1883 observer, white cap — D7: jaket krem (dulu biru #3f6fb5, sama dengan FOLK[0], tak teridentifikasi di S7b)
/** Pak Darma, penjaga mercusuar Selat Sunda — TOKOH FIKSI (naskah v2).
 * Navy keeper's jacket, dark keeper's cap, moustache. He is the face of the
 * short: shot 1/3 close-ups use scale 1.5 at ~3.5 m (head + shoulders fill
 * the frame, face >= ~20% frame height) with exaggerated expressions —
 * nervous (worried, hook), shock (blast), relief (rebirth).
 * REWORK (Agen A, 3 Des — RULEBOOK FINAL §4.1): Darma ACTS in most shots —
 * tending the lamp on the gallery, ringing the bell, helping a survivor up
 * (and helping them STAND in S6b), listening, pointing at the red sky,
 * pointing at the new cone, waving. S3a KEPT head-on (rulebook); S4b has
 * NO people (cutaway kept); shot 9 is the CAPE version (no telescope).
 * D8 (3 Des — L rejected D7a: "cuman ngeshot krakatau tanpa ada action dari
 * karakter, dan karakter cuman figuran"): the verbs are REAL now, one distinct
 * body verb per (sub-)shot — S1 MENYALAKAN (lever), S2 MENCATAT (logbook) +
 * MENGARAHKAN (telescope + recoil), S3 BERLARI, S4 MENDORONG (boat),
 * S5 MENDAYUNG (row) + MEMBUNYIKAN (bell, two hands), S6 MENOLONG (fall->sit)
 * + MEMBERI AIR (jug), S7 MENDENGARKAN (cup ear), S8 MENANGKAP ABU (palm) +
 * MENUNJUK (point), S9 MENGARUNGI (wade, west beach) + MENYENTUH (shore),
 * S10 MELAMBAI (the ONLY `wave` left). Shot 9 is the WEST BEACH version now
 * (the cape could never show Anak big — see shot-spec.md §9); S4a is the boat
 * push (was the aerial — the collapse is carried by S4b + the cone behind).
 * Every case below branches on `t` (seconds) at the sub-shot cut times, so
 * each camera angle gets its own pose/position (the cast is per-frame, and
 * the branch times ARE the camera cuts). No back view exists in the kit
 * (billboards always face the camera); "looking up / at the volcano" is
 * headTilt + wave (raised arm) + position, never a faked API. FOLK[0..5]
 * are 6 DISTINCT palettes (townsfolk(v): 6 coats + 4 skins + bonnet/tophat)
 * — shot 6 fields 9 figures / 8 distinct outfits (F-11). */
const DARMA: Outfit = {
  jacket: "#2e4a6b", pants: "#3b3f52", boots: "#4a3426",
  hat: "cap", cap: "#1e3a5f", moustache: "#3a2a1a", skin: "#f5c9a0",
  // D5a (L 11:31 — detail + warna prioritas #1): kancing kuningan terlihat +
  // seragam detail (anyaman/kerah/saku, lihat bodyFront `o.detail` di toon.ts).
  // Tanpa `buttons`, kancing jatuh ke shade(jacket,0.7) = biru gelap di atas
  // biru gelap = tak terbaca (penyebab seragam polos di f1700).
  buttons: "#e8c45a", detail: true,
};
/** Darma's post: lighthouse base on the rocky cape (66, 0, 44). */
const DARMA_POS: [number, number, number] = [63, 0, 48];
/** Darma ON the lamp gallery (gallery top y ~14.95, disc r 3.0 about (66, 44)):
 * shots 1b/2a — he tends the lamp from the gallery edge, sea side. */
const DARMA_GALLERY: [number, number, number] = [64.5, 14.9, 46.3];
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
/** D8: side-view person (bodySide profile card, still yawed toward the camera).
 *  `mirror` flips the profile: false = facing screen-right (the default), true = screen-left.
 *  No contact blob here — callers add blob() explicitly (a rower in a boat gets none). */
const sidePerson = (cam: CamInfo, who: Who, x: number, y: number, z: number, so: SideOpts, scale = 1, mirror = false): Place => {
  const tmp = new THREE.Vector3();
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const s2: SideOpts = { ...so, seed: seedOf(who.i) };
  return {
    key: `S|${who.okey}|${fkey(s2)}`, x, y, z, scale,
    yaw: Math.atan2(cam.pos.x - x, cam.pos.z - z),
    mirror,
    draw: (p: Pen) => bodySide(p, who.o, s2),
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
  /** D8: side-view placement (no blob — callers add blob() where the feet touch ground). */
  const sput = (who: Who, x: number, y: number, z: number, so: SideOpts, scale = 1, mirror = false) => {
    out.places.push(sidePerson(cam, who, x, y, z, so, scale, mirror));
  };
  switch (id) {
    case 1: { // hook: three DIFFERENT setups — close-up (t<2.76) / on the gallery
      // tending the lamp (2.76-5.83) / wide (t>=5.83). Darma looks up as the noon sky blackens.
      if (t < 2.76) {
        // close-up beat (camera ~3.5 m, scale 1.5): worried face fills the frame
        put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.25 }, 1.5);
        put({ i: 12, o: FISHER[0], okey: "f0" }, 44, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 13, o: FISHER[2], okey: "f2" }, 38, 0, 24, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 14, o: KID, okey: "kid" }, 47, 0, 22, { mode: "stand", expr: "nervous", headTilt: -0.2 }, 0.72);
      } else if (t < 5.83) {
        // S1b D8: MENYALAKAN — Darma pulls the lamp-room lever (prop "lever", k =
        // lampPullAt) and the lamp flares (world.ts lampHalo). No more `wave` here.
        // D9: ONE smooth pull (lampPullAt = smoothstep, not a sine pump) + Darma
        // LEANS into the lever (tilt 0.15) so the pull reads as work, not a wave.
        put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_GALLERY, { mode: "stand", expr: "nervous", headTilt: -0.1, tilt: 0.15, prop: ["lever", lampPullAt(t)] }, 1.5);
      } else {
        // S1c wide: Darma back at his post, small (this is the wide)
        put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 12, o: FISHER[0], okey: "f0" }, 44, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 13, o: FISHER[2], okey: "f2" }, 38, 0, 24, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 14, o: KID, okey: "kid" }, 47, 0, 22, { mode: "stand", expr: "nervous", headTilt: -0.2 }, 0.72);
      }
      break;
    }
    case 2: { // May 1883: smoke rises, ships depend on Darma's lamp — he will not leave
      if (t < 12.01) {
        // S2a D8: MENCATAT — Darma on the gallery with the logbook (prop "letter" =
        // the log page at his chest), head DOWN at the page, leaning over it.
        // A different setup from S1b: calm + down + paper, vs lever + flare + nervous.
        put({ i: 21, o: DARMA, okey: "darma" }, ...DARMA_GALLERY, { mode: "stand", expr: "neutral", headTilt: 0.3, tilt: 0.12, prop: "letter" }, 1.5);
      } else {
        // S2b D8b: MENGARAHKAN — Darma IN PROFILE at the telescope eyepiece (his eye
        // AT the eyepiece east end (61.78,1.52,50.80), scale 1.0 so eye height matches
        // the 1.53 m eyepiece), the brass tube running west to the volcano. D8's front
        // Darma stood IN FRONT of the tube (facing the camera) so the aim never read.
        // In the last second he RECOILS (steps back east/south, shock) as the smoke
        // column surges. Camera is tight on him (story.ts).
        const rk = smooth((t - 17.71) / 1.0);
        const dx = 61.9 + 0.7 * rk, dz = 50.85 + 0.9 * rk;
        sput({ i: 21, o: DARMA, okey: "darma" }, dx, 0, dz,
          rk > 0.5
            ? { mode: "stand", expr: "shock" }
            : { mode: "stand", expr: "neutral" }, 1.0, true);
        blob(out, dx, 0, dz, 1.0);
        put({ i: 22, o: FISHER[0], okey: "f0" }, 42, 0, 14, { mode: "stand", expr: "neutral", headTilt: -0.2 });
        put({ i: 23, o: FOLK[3], okey: "f3" }, 48, 0, 10, { mode: "stand", expr: "stern", headTilt: -0.2 });
        put({ i: 24, o: FOLK[4], okey: "f4" }, 36, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      }
      break;
    }
    case 3: { // 26-27 Aug: explosions, ash column
      if (t < 21.45) {
        // S3a KEPT AS-IS per rulebook §4.1: head-on close-up, Darma shielding
        // his face (shock, arm up); the golden ash light + expression make it
        // a different setup from S1a — NO 3/4 redesign, NO foreground puffs.
        put({ i: 31, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "shock", headTilt: -0.3, wave: 0.7 }, 1.5);
      } else {
        // S3b D8: BERLARI — Darma RUNS east across the frame with the fleeing
        // villagers (side march, fast phase 2.2 steps/s, long stride); his position
        // moves (40,32)->(48,26) over the sub-shot, the ash column towering behind.
        // The camera is close now (story.ts) — Darma ~18-25%, not the old 2.3% speck.
        const runK = clamp01((t - 21.45) / 4.24);
        const rx = 40 + 8 * runK, rz = 32 - 6 * runK;
        sput({ i: 31, o: DARMA, okey: "darma" }, rx, 0, rz,
          { mode: "march", phase: q(((t * 2.2) % 1), 120), stride: 1.3, expr: "shock" }, 1.2, false);
        blob(out, rx, 0, rz, 1.2);
        const VILL: [number, number][] = [[42, 20], [38, 24], [46, 16], [40, 26]];
        for (let i = 0; i < 4; i++) {
          const [vx0, vz0] = VILL[i];
          // D9: villagers RUN EAST along the beach (away from the volcano), not
          // north toward it — D8 moved them only in -z (toward the cone, along the
          // view axis, and two of them sat behind the (46,30) bush) so they read as
          // standing still. Now x moves 1.3 m/s ACROSS the frame + z drifts south,
          // phase differs per villager, long stride — the run reads in every frame.
          const run = (t - 21.45) * 1.3 + i * 2.0;
          const x = vx0 + run, z = vz0 + 0.5 * run;
          // D9 fix: `stride` is a SideOpts-only prop (bodySide) — bodyFront has no
          // stride (its march lift is `lift`, default 60); the run's stride reads
          // from the 1.3 m/s position update + the per-villager phase, not a prop.
          put({ i: 32 + i, o: FOLK[(i * 2 + 1) % 6], okey: `f${(i * 2 + 1) % 6}` },
            x, 0, z,
            { mode: "march", phase: q(((t * 2.2 + i * 0.31) % 1), 120), expr: "shock" });
        }
        // D3c r2: v1 puffs sat at GROUND level (30/40/50, y=2.5, z=26) — the n=1
        // puff read in f584 as a white cloud sitting on the beach above the pink
        // villager's head. NOT a world.ts prop (cast.ts fxPuff). Moved to the
        // three secondary flank vents (world.ts vent cones, apex y≈15) so they
        // read as vent smoke on the slope; n=1's vent is on the far flank and
        // stays out of the S3b frame.
        const VENTS: [number, number, number][] = [[18, 16, 12], [-14, 16, 20], [8, 16, -22]];
        for (let n = 0; n < 3; n++) {
          const u = q(((t * 0.5 + n * 0.33) % 1), 30);
          const [vx, vy, vz] = VENTS[n];
          out.fx.push({ key: `puff${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u), x: vx, y: vy, z: vz, w: 6, h: 6, soft: true });
        }
      }
      break;
    }
    case 4: {
      // D8: S4a is the BOAT PUSH now (was the aerial — the collapse is carried by
      // S4b + the cone looming behind). Darma pushes the canoe south into the water:
      // reach arms + lean + the boat slides z 50->56 (pushBoatZ, shared with world.ts),
      // Darma 2.5 m behind it, both moving toward the camera. S4b cutaway KEPT, no people.
      if (t < 29.24) { // S4a only (f<877) — S4b is the cutaway, no people
        // D8b: MENDORONG in PROFILE (bodySide "push", braced lean 14° + hands on the
        // stern) — D8's front reach arms were invisible inside the torso silhouette,
        // so the push never read. Darma stands 0.3 m north of the boat's north end
        // (bz-3.15), facing south (mirror = screen-left from the east camera), hands
        // on the stern as the boat slides z 50->56.
        const bz = pushBoatZ(t);
        sput({ i: 41, o: DARMA, okey: "darma" }, 10, 0, bz - 3.45,
          { mode: "push", pose: 1, expr: "shock" }, 1.2, true);
        blob(out, 10, 0, bz - 3.45, 1.2);
      }
      break;
    }
    case 5: { // tsunami: Darma rows the survivors' boat, then rings the warning bell
      if (t < 38.18) {
        // S5a D8: MENDAYUNG — Darma rows HARD in the red boat (seaBoat[0]), fleeing
        // west across the frame as the wave wall looms behind him. The boat moves
        // x 20->8 (rowBoatX, shared with world.ts); Darma sits in it (bodySide "row",
        // 0.8 Hz stroke), facing east (mirror) — rowers face the stern — paddle
        // dipping on the east side, bow spray at the west end. Camera is close (story.ts).
        const bx = rowBoatX(t);
        // Darma rides the boat: D8b raises him 0.4 m (hip on the thwart, AT the
        // gunwale, not on the boat floor) — D8 sat him so low the gunwale hid his
        // torso/arms/paddle and only his head showed. Camera raised too (story.ts).
        const boatY = 0.1 + 0.12 * Math.sin(t * 1.1) + tsunamiAt(t) * 0.5 * Math.sin(t * 2.0);
        sput({ i: 51, o: DARMA, okey: "darma" }, bx, boatY + 0.3, 118,
          { mode: "row", pose: q(0.5 + 0.5 * Math.sin((t - 33.26) * Math.PI * 2 * 0.8), 120), expr: "shock" }, 1.0, true);
        // bow spray: two splashes cycling at the west (leading) end of the hull
        for (let n = 0; n < 2; n++) {
          const u = q(((t * 0.8 + n * 0.5) % 1), 30);
          out.fx.push({ key: `rowsplash${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxSplash(p, u), x: bx - 3.2 + n * 0.8, y: 0.2, z: 118, w: 2.2, h: 2.2, soft: true });
        }
        // D9: splash AT the paddle blade (east of the boat, where the blade dips)
        // — D8 only had bow spray; the stroke itself had no water contact.
        // Cycles at the stroke rate (0.8 Hz), so a splash fires once per pull.
        const bladeU = q(((t - 33.26) * 0.8) % 1, 30);
        out.fx.push({ key: `bladesplash${bladeU}`, cw: 300, ch: 300, draw: (p: Pen) => fxSplash(p, bladeU), x: bx + 1.6, y: 0.2, z: 118, w: 2.6, h: 2.6, soft: true });
      } else {
        // S5b D8: MEMBUNYIKAN — Darma at the bell (60.0, 46.5), pulling the rope
        // with TWO HANDS (prop "rope", k = bellPullAt — the bell swings in phase,
        // world.ts). Darma moved east from (59,46.5): his hand now lands ON the
        // rope (x=60.2) instead of 1 m short of it. Villagers flee south behind him.
        put({ i: 51, o: DARMA, okey: "darma" }, 60.0, 0, 46.5, { mode: "stand", expr: "shock", headTilt: -0.15, prop: ["rope", bellPullAt(t)] }, 1.35);
        put({ i: 52, o: FOLK[1], okey: "f1" }, 58, 0, 40, { mode: "march", phase: q(((t * 2.0) % 1), 120), expr: "shock" });
        put({ i: 53, o: FOLK[3], okey: "f3" }, 57.2, 0, 41.5, { mode: "march", phase: q(((t * 2.0 + 0.31) % 1), 120), expr: "shock" });
      }
      break;
    }
    case 6: { // aftermath: grey beach, survivors, debris
      if (t < 45.03) {
        // S6a D8b: MENOLONG — the survivor is DOWN (mode "fall", staggering) BESIDE
        // Darma (north-west, screen-right, 1.5 m west + 1.2 m north) so Darma's
        // forward reach arms (D8b: hands outside the torso) extend ONTO him. D8 put
        // the survivor SOUTH of Darma (behind him from the north camera) so the reach
        // pointed at nothing and Darma occluded him. Darma bends over (reach + lean
        // + head down). Across the cut to S6b the survivor STANDS: the helping WORKED,
        // and the verb changes to giving water.
        // D9: Darma bends DEEP (tilt 0.5) + the survivor moves to OPEN SAND right
        // beside him (39.7,19.6 — 0.5 m away, out from behind the bush) so Darma's
        // 1.7*T.a reach hand lands ON the survivor's shoulder (contact, not air).
        put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "neutral", headTilt: 0.2, reach: true, tilt: 0.5 }, 1.2);
        put({ i: 62, o: FOLK[2], okey: "f2" }, 39.7, 0, 19.6, { mode: "fall", expr: "pained" });
        put({ i: 64, o: KID, okey: "kid" }, 41, 0, 26, { mode: "stand", expr: "nervous" }, 0.72);
        put({ i: 65, o: FOLK[0], okey: "f0" }, 37.5, 0, 24, { mode: "stand", expr: "dazed", headTilt: -0.15 });
        put({ i: 66, o: FOLK[1], okey: "f1" }, 41.5, 0, 21, { mode: "stand", expr: "nervous", headTilt: -0.15 });
        put({ i: 67, o: FOLK[3], okey: "f3" }, 38, 0, 26, { mode: "stand", expr: "dazed", headTilt: -0.15 });
        put({ i: 68, o: FOLK[4], okey: "f4" }, 41.5, 0, 25, { mode: "stand", expr: "pained", headTilt: -0.15 });
        put({ i: 69, o: FOLK[5], okey: "f5" }, 40.5, 0, 28, { mode: "stand", expr: "dazed", headTilt: -0.15 });
      } else {
        // S6b D8: MEMBERI AIR — the survivor is UP NOW (standing, reaching for the
        // jug with both arms); Darma offers the clay jug (prop "jug") at chest height,
        // relief on his face. The exchange is two-sided now, not a wave at a bystander.
        // D9: the survivor stands CLOSER (39.6,20.4 — 0.57 m) so Darma's 1.6*T.a jug
        // + the survivor's 1.7*T.a reach MEET (contact). Then the MINUM beat: in the
        // last 1.2 s the survivor DRINKS (jug at his mouth, `drink`), Darma's hands
        // empty — the handover is complete, the tableau moves.
        if (t < 47.48) {
          put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "relief", headTilt: -0.1, prop: "jug" }, 1.2);
          put({ i: 62, o: FOLK[2], okey: "f2" }, 39.6, 0, 20.4, { mode: "stand", expr: "pained", headTilt: -0.1, reach: true });
        } else {
          put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "relief", headTilt: -0.1 }, 1.2);
          put({ i: 62, o: FOLK[2], okey: "f2" }, 39.6, 0, 20.4, { mode: "stand", expr: "relief", headTilt: -0.15, prop: "jug", drink: true });
        }
        put({ i: 63, o: FOLK[4], okey: "f4" }, 40, 0, 24, { mode: "stand", expr: "neutral", headTilt: -0.15 });
        put({ i: 64, o: KID, okey: "kid" }, 41, 0, 26, { mode: "stand", expr: "nervous" }, 0.72);
      }
      break;
    }
    case 7: { // the sound heard 4,800 km away
      // S7a (top-down, t<51.35): the expanding rings themselves are 3D
      // geometry in world.ts; D8 adds Darma to the listening group on the shore
      // (he is a speck here — the rings are the subject, not him).
      if (t < 51.35) {
        put({ i: 71, o: DARMA, okey: "darma" }, 45, 0, 18, { mode: "stand", expr: "neutral", headTilt: -0.2 });
        put({ i: 72, o: SCIENTIST, okey: "sci" }, 42, 0, 16, { mode: "stand", expr: "neutral", headTilt: -0.15 });
        put({ i: 73, o: FOLK[3], okey: "f3" }, 48, 0, 20, { mode: "stand", expr: "shock", headTilt: -0.2 });
      } else {
        // S7b D8: MENDENGARKAN — Darma is the PRIMARY listener now (cup ear, scale
        // 1.4, foreground ~26%, shock — the sound is overwhelming); the scientist
        // writes the reading (letter) behind him, a villager listens beside him.
        // The glowing rings cross the sea behind them.
        // D9: Darma's head tilts UP TOWARD the cupped hand + eyes look to it
        // (look 1) — D8 stared forward while the hand (if it showed) was at his ear.
        put({ i: 71, o: DARMA, okey: "darma" }, 47, 0, 29, { mode: "stand", expr: "shock", headTilt: -0.3, look: 1, cup: true }, 1.4);
        put({ i: 72, o: SCIENTIST, okey: "sci" }, 46.5, 0, 31.5, { mode: "stand", expr: "neutral", headTilt: -0.15, prop: "letter" }, 1.2); // D8 fix2 (probe): (48.8,30.3) still NDC -1.05 — east of Darma maps screen-LEFT from this camera; now behind-west of Darma, writes while he listens
        put({ i: 73, o: FOLK[3], okey: "f3" }, 45.2, 0, 30.3, { mode: "stand", expr: "shock", headTilt: -0.2 }, 1.2); // D8 fix (probe): was (44,31) — out of frame; now the second listener beside Darma
      }
      break;
    }
    case 8: { // the darkened world: dazed onlookers under a red sun, ash falling
      if (t < 61.35) {
        // S8a D8: MENANGKAP ABU — Darma holds out his open palm (prop "palm") to
        // catch the falling ash, head tilted up at the dim red sun; ash falls
        // (world.ts ashfall) around him. The villagers look up beside him.
        // D9: Darma looks UP AT THE PALM (headTilt -0.35 + eyes to it, look 1) —
        // D8 stared forward, so the raised hand read as a wave, not catching.
        put({ i: 81, o: DARMA, okey: "darma" }, 60, 0, 50, { mode: "stand", expr: "dazed", headTilt: -0.35, look: 1, prop: "palm" }, 1.2);
        put({ i: 82, o: FOLK[1], okey: "f1" }, 61, 0, 51, { mode: "stand", expr: "dazed", headTilt: -0.2 });
        put({ i: 83, o: FOLK[4], okey: "f4" }, 59, 0, 52, { mode: "stand", expr: "dazed", headTilt: -0.2 });
      } else {
        // S8b D8: MENUNJUK — Darma POINTS at the red sun (point: straight arm +
        // finger, NOT the wave) — the one pointing shot in the video. The sun is
        // camera-relative (golden az=6/el=7, ~(+0.39,+0.27) in this frame); the
        // arm's line must land on the disc (probe-d8-ndc verifies).
        put({ i: 81, o: DARMA, okey: "darma" }, 44, 0, 18, { mode: "stand", expr: "shock", headTilt: -0.35, point: true }, 1.2);
        put({ i: 82, o: FOLK[1], okey: "f1" }, 45, 0, 19, { mode: "stand", expr: "dazed", headTilt: -0.25 });
        put({ i: 83, o: FOLK[4], okey: "f4" }, 47, 0, 16, { mode: "stand", expr: "dazed", headTilt: -0.2 });
      }
      break;
    }
    case 9: { // 1927: a new cone rises from the sea — Darma relieved.
      // D8: WEST BEACH (was the cape — from the cape Anak reads 1-11% and is
      // occluded by the scree; from the west beach, ≤45 m away, Anak is BIG).
      // Darma WADES the shallows toward the newborn cone (S9a), then TOUCHES the
      // warm new shore (S9b); S9c stays the callback wide from the sea (Darma
      // small at his post — NOT the subject there; the three landmarks are).
      // The steam column still marks Anak (cast.ts fxPuff at (-38,32), y 5-25);
      // from the west beach it rises right behind Darma, not behind a ridge.
      const STEAM: [number, number, number][] = [[-38, 4, 32], [-38, 8, 32], [-38, 12, 32], [-38, 16, 32], [-38, 20, 32]];
      const STEAM_W = [12, 16, 20, 24, 28]; // D9: wider + closer spacing (was 7-20 @ 5 m) — the puffs overlap into ONE billowing column, not 5 separate white balls (D8 "balon mengambang").
      for (let n = 0; n < 5; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        const [sx, sy, sz] = STEAM[n];
        out.fx.push({ key: `anakSteam${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u, "168,160,150"), x: sx, y: sy, z: sz, w: STEAM_W[n], h: STEAM_W[n], soft: true });
      }
      if (t < 68.11) {
        // S9a D8: MENGARUNGI — Darma wades east through the shallows toward Anak
        // (side march, slow phase, short stride; position (-56,42)->(-48,38));
        // splash at his feet, steam column marking the cone ahead of him.
        // D9: he wades IN the water (y -0.7 — the shallow ring sits at his calves,
        // not under his feet on dry sand), SLOW high steps (stride 0.6, stomp 1.5,
        // 1 step/s), NO contact blob (no shadow on sand under water), and a BIG
        // white splash at each footfall (w 3.2, fired per step) — D8 read as
        // walking on dry sand because the water never touched him.
        const wadeK = clamp01((t - 64.49) / 3.62);
        const wx = -56 + 8 * wadeK, wz = 42 - 4 * wadeK;
        sput({ i: 91, o: DARMA, okey: "darma" }, wx, -0.7, wz,
          { mode: "march", phase: q(((t * 1.0) % 1), 120), stride: 0.6, stomp: 1.5, expr: "relief" }, 1.2, false);
        const u = q(((t * 1.0) % 1), 30);
        out.fx.push({ key: `wadesplash${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxSplash(p, u), x: wx, y: -0.2, z: wz, w: 3.2, h: 3.2, soft: true });
      } else if (t < 71.22) {
        // S9b D8: MENYENTUH — Darma bends over the warm new shore (reach + lean +
        // head down), the 1.4-3.9 m cone rising right behind him; the kid looks up
        // at it beside him. Both on the west beach now — feet on sand, not water.
        // D9: Darma KNEELS to touch the new shore (mode "sit" lowers the torso so
        // the `touch` hand lands ON the sole line — a standing bend cannot reach
        // the ground: the arm + 0.55 tilt only drop the hand to ~0.5 m) + the kid
        // POINTS at the cone (point). The kneel is a bow to the newborn land.
        // D9b (fix S9b — parent: "berdiri tegak, tidak sentuh tanah, tidak
        // ada anak menunjuk"): the kneel DID render (sit legs + reach arms are in
        // the texture — verified by draw probe), but it READ as standing, because
        // (1) tilt/headTilt are DEGREES and 0.55/0.6 ≈ 0 — the torso stayed
        // vertical, the head level (same systemic scale issue in every shot's
        // tilt/headTilt 0.1-0.6, left untouched elsewhere — those shots are
        // verified LOLOS); (2) the old touch math stopped 0.33*HH above the
        // ground (fixed in toon.ts: hy from sole now); (3) the kid was OUT of
        // frame (NDC x +1.65..+2.08) — kid moved beside Darma (-45,0,37) and the
        // S9b camera pulled back + re-aimed (story.ts, NDC-verified). Lean 15°
        // toward the cone + head cocked 10° so the bow reads; one hand plants
        // on the sand (the downhill hand under the lean).
        put({ i: 91, o: DARMA, okey: "darma" }, -46, 0, 36, { mode: "sit", expr: "relief", headTilt: 10, reach: true, touch: true, tilt: 15 }, 1.2);
        put({ i: 92, o: KID, okey: "kid" }, -45, 0, 37, { mode: "stand", expr: "laugh", headTilt: -0.25, point: true }, 0.72);
      } else {
        // S9c: wide from the cape — Darma back at his post, small; the wide
        // is about the three landmarks (lighthouse + Anak + old cone)
        // D3d (3 Des): Darma di puncak mound (66,2,47.5) — melawan dinding
        // menara PUTIH (kontras) supaya sosok 2,1%-nya terbaca, bukan
        // menyatu batu gelap di kaki menara seperti di f1796-d3c.
        put({ i: 91, o: DARMA, okey: "darma" }, 66, 2, 47.5, { mode: "stand", expr: "relief", headTilt: -0.2 });
      }
      break;
    }
    case 10: { // golden close: waving kid + fishermen + the keeper, smiling (CTA beat, no text)
      // D8: UNCHANGED staging — this is the ONE place `wave` still lives (the goodbye
      // is the correct verb here). Camera tightened in story.ts (Darma ~21%, was ~12%).
      // D7 re-stage: kamera turun ke pantai (story.ts) — trio ke tepi pasir
      // yang menghadap kamera (dulu (43,15)/(38,18)/(46,16.5): Anak+nelayan
      // terkubur lereng scree, hanya Darma ~7% terbaca).
      // D7a-bis: trio D7a DI-REVERT ke D7 ((45,26)/(48,19)/(44,25) -> trio
      // KELUAR frame kiri, Darma NDC x -1,17 — geser barat + look (49,22)
      // salah arah). Yang menutupi kid di D7 ternyata GEROBAK (50,30), bukan
      // kano/semak: pinhole gerobak x -0,18 y -0,50..-0,17 = TEPAT di atas kid
      // (x -0,02) — gerobak dipindah ke (56,32) di world.ts (keluar frame
      // S10a, tetap di luar frame S8a), trio kembali ke posisi D7 yang terbaca.
      put({ i: 101, o: KID, okey: "kid" }, 51, 0, 27, { mode: "stand", expr: "laugh", wave: 0.5 + 0.5 * Math.sin(t * 8) }, 0.72);
      put({ i: 102, o: FISHER[2], okey: "f2" }, 54, 0, 20, { mode: "stand", expr: "smile" });
      put({ i: 103, o: DARMA, okey: "darma" }, 50, 0, 26, { mode: "stand", expr: "relief", wave: 0.6 + 0.4 * Math.sin(t * 8) }, 1.2);
      // D7: 2 nelayan tambahan di pasir depan — hanya terbaca di S10b crane
      // (di S10a keduanya off-frame kiri, NDC <-2, terverifikasi pinhole).
      put({ i: 104, o: FISHER[0], okey: "f0" }, 44, 0, 30, { mode: "stand", expr: "smile" });
      put({ i: 105, o: FISHER[1], okey: "f1" }, 40, 0, 24, { mode: "stand", expr: "smile" });
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
