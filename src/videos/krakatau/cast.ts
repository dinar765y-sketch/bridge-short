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
    case 1: { // hook: three DIFFERENT setups — close-up (t<2.3) / on the gallery
      // tending the lamp (2.3-4.6) / wide (t>=4.6). Darma looks up as the noon sky blackens.
      if (t < 2.3) {
        // close-up beat (camera ~3.5 m, scale 1.5): worried face fills the frame
        put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.25 }, 1.5);
        put({ i: 12, o: FISHER[0], okey: "f0" }, 44, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 13, o: FISHER[2], okey: "f2" }, 38, 0, 24, { mode: "stand", expr: "nervous", headTilt: -0.25 });
        put({ i: 14, o: KID, okey: "kid" }, 47, 0, 22, { mode: "stand", expr: "nervous", headTilt: -0.2 }, 0.72);
      } else if (t < 4.6) {
        // S1b: Darma ON THE GALLERY, arm raised to the lamp (sea-side medium)
        put({ i: 11, o: DARMA, okey: "darma" }, ...DARMA_GALLERY, { mode: "stand", expr: "nervous", headTilt: -0.2, wave: 0.9 }, 1.5);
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
      if (t < 11.033) {
        // S2a: Darma ON THE GALLERY again, but a DIFFERENT setup from S1b —
        // low angle from the land side, looking up at him and the lamp
        put({ i: 21, o: DARMA, okey: "darma" }, ...DARMA_GALLERY, { mode: "stand", expr: "nervous", headTilt: -0.2, wave: 0.9 }, 1.5);
      } else {
        // S2b: Darma on the cape, arm raised toward the smoking volcano;
        // fishermen on the beach below (medium-wide, volcano behind)
        put({ i: 21, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "nervous", headTilt: -0.2, wave: 0.8 }, 1.2);
        put({ i: 22, o: FISHER[0], okey: "f0" }, 42, 0, 14, { mode: "stand", expr: "neutral", headTilt: -0.2 });
        put({ i: 23, o: FOLK[3], okey: "f3" }, 48, 0, 10, { mode: "stand", expr: "stern", headTilt: -0.2 });
        put({ i: 24, o: FOLK[4], okey: "f4" }, 36, 0, 18, { mode: "stand", expr: "nervous", headTilt: -0.2 });
      }
      break;
    }
    case 3: { // 26-27 Aug: explosions, ash column
      if (t < 18.067) {
        // S3a KEPT AS-IS per rulebook §4.1: head-on close-up, Darma shielding
        // his face (shock, arm up); the golden ash light + expression make it
        // a different setup from S1a — NO 3/4 redesign, NO foreground puffs.
        put({ i: 31, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "shock", headTilt: -0.3, wave: 0.7 }, 1.5);
      } else {
        // S3b: Darma is DOWN ON THE BEACH with the fleeing villagers now
        // (he left the lighthouse to warn them); the eruption towers behind
        put({ i: 31, o: DARMA, okey: "darma" }, 45, 0, 30, { mode: "stand", expr: "shock", headTilt: -0.2, wave: 0.6 }, 1.2);
        const VILL: [number, number][] = [[42, 20], [38, 24], [46, 16], [40, 26]];
        for (let i = 0; i < 4; i++) {
          const [vx, vz0] = VILL[i];
          const z = vz0 - (((t - 18.067) * 1.1 + i * 2.5) % 8);
          put({ i: 32 + i, o: FOLK[(i * 2 + 1) % 6], okey: `f${(i * 2 + 1) % 6}` },
            vx, 0, z,
            { mode: "stroll", phase: q(((t * 1.1 + i * 0.31) % 1), 120), expr: "shock" });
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
      // the biggest blast + magma cutaway. KEPT AS-IS per rulebook §4.1:
      // S4a aerial + S4b cutaway at ~171 m, NO people in either — the
      // volcano / magma chamber is the subject (the earlier plan to put
      // Darma in the S4b foreground is WITHDRAWN with the camera revert).
      break;
    }
    case 5: { // tsunami: Darma rings the warning bell (raised arm); villagers flee inland
      if (t < 30.133) {
        // S5a: the wave shot — Darma is behind the camera (sea side), kept for continuity
        put({ i: 51, o: DARMA, okey: "darma" }, ...DARMA_POS, { mode: "stand", expr: "shock", wave: 0.8 }, 1.2);
        for (let i = 0; i < 4; i++) {
          const z = 26 - ((t - 27.03) * 1.1 + i * 4.5) % 16;
          put({ i: 50 + i, o: FOLK[i % 6], okey: `f${i % 6}` },
            34 + i * 4.5 + (hh(i) - 0.5), 0, z,
            { mode: "stroll", phase: q(((t * 1.1 + i * 0.31) % 1), 120), expr: "shock" });
        }
      } else {
        // S5b: Darma BIG at the bell (scale 1.35, ~28% of frame), arm up to
        // the bell rope; villagers fleeing just behind him by the lighthouse
        // D3b r2: Darma PINDAH dari post (63,48) ke barat lonceng (59,46.5) —
        // di post lama, gundukan mercusuar (y=2) menutupi badan dari kamera
        // selatan; di (59,46.5) kakinya tepat di tepi atas lereng batu
        // (62.5,46.5) r4 — los-bersih dari kamera utara, lengan `wave`
        // (kanan-layar = timur) menunjuk ke lonceng + tali (1,5 m).
        // Warga dipindah ke selatan (lari ke darat), bukan di antara kamera
        // dan Darma lagi (posisi lama (61,51)/(60,53) jadi foreground raksasa).
        put({ i: 51, o: DARMA, okey: "darma" }, 59, 0, 46.5, { mode: "stand", expr: "shock", wave: 0.9 }, 1.35);
        put({ i: 52, o: FOLK[1], okey: "f1" }, 58, 0, 40, { mode: "stroll", phase: q(((t * 1.1) % 1), 120), expr: "shock" });
        put({ i: 53, o: FOLK[3], okey: "f3" }, 57.2, 0, 41.5, { mode: "stroll", phase: q(((t * 1.1 + 0.31) % 1), 120), expr: "shock" });
      }
      break;
    }
    case 6: { // aftermath: grey beach, survivors, debris
      if (t < 36.333) {
        // S6a: Darma HELPS a seated survivor up — arm stretched toward them
        // (their right, screen-right); 5 more survivors huddle behind
        // (F-11: 9 figures, 8 distinct outfits — 6 FOLK palettes + KID + Darma)
        // D7 A1: penyintas DUDUK digeser ke tengah + lebih dekat ke Darma
        // ((39,21.2)->(38.9,20.6), look S6a ikut geser), Darma condong ke
        // penyintas (tilt +0.26), FOLK[0] keluar dari tepi kanan.
        put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "neutral", headTilt: -0.15, wave: 0.6, tilt: 0.26 }, 1.2);
        put({ i: 62, o: FOLK[2], okey: "f2" }, 38.9, 0, 20.6, { mode: "sit", expr: "pained" });
        put({ i: 64, o: KID, okey: "kid" }, 41, 0, 26, { mode: "stand", expr: "nervous" }, 0.72);
        put({ i: 65, o: FOLK[0], okey: "f0" }, 37.5, 0, 24, { mode: "stand", expr: "dazed", headTilt: -0.15 });
        put({ i: 66, o: FOLK[1], okey: "f1" }, 41.5, 0, 21, { mode: "stand", expr: "nervous", headTilt: -0.15 });
        put({ i: 67, o: FOLK[3], okey: "f3" }, 38, 0, 26, { mode: "stand", expr: "dazed", headTilt: -0.15 });
        put({ i: 68, o: FOLK[4], okey: "f4" }, 41.5, 0, 25, { mode: "stand", expr: "pained", headTilt: -0.15 });
        put({ i: 69, o: FOLK[5], okey: "f5" }, 40.5, 0, 28, { mode: "stand", expr: "dazed", headTilt: -0.15 });
      } else {
        // S6b CLOSE-UP (rulebook §4.1 — same beach, NO cut to a wide):
        // the survivor is UP NOW, standing with Darma's support (sit -> stand
        // across the cut = the helping WORKED); a second helper steadies them.
        // No water-sharing: no cup/jug prop exists in the kit or the world
        // (see shot-spec.md §6) — the implemented verb is MENOLONG (helping
        // the injured up), the rulebook's first S6b alternative.
        // D7 A2: penyintas BERDIRI di posisi SAMA (kontinuitas), helper
        // FOLK[4] merapat ((41,22)->(40.6,21.8)), Darma condong (tilt +0.21).
        // D7a: KONTAK MENOLONG (vonis D7: helper MEMISAHKAN Darma-penyintas —
        // pinhole: helper x -0,03 di antara Darma -0,42 dan penyintas +0,54).
        // Penyintas RAPAT ke Darma ((38.9,20.6)->(39.4,20.2), jarak 1,2->0,7 m,
        // NDC x -0,02: kartu bersentuhan tepi, lengan `wave` Darma menjangkau
        // bahunya); helper ke BELAKANG-KANAN ((40.6,21.8)->(40,24), NDC +0,82,
        // dist 9,4 m — di belakang bahu penyintas, bukan di antara mereka);
        // Darma condong lebih (tilt 0.21->0.30) ke arah penyintas.
        put({ i: 61, o: DARMA, okey: "darma" }, 40, 0, 20, { mode: "stand", expr: "neutral", headTilt: -0.15, wave: 0.6, tilt: 0.30 }, 1.2);
        put({ i: 62, o: FOLK[2], okey: "f2" }, 39.4, 0, 20.2, { mode: "stand", expr: "pained", headTilt: -0.15 });
        put({ i: 63, o: FOLK[4], okey: "f4" }, 40, 0, 24, { mode: "stand", expr: "neutral", headTilt: -0.15, wave: 0.5 });
        put({ i: 64, o: KID, okey: "kid" }, 41, 0, 26, { mode: "stand", expr: "nervous" }, 0.72);
      }
      break;
    }
    case 7: { // the sound heard 4,800 km away
      // S7a (top-down, t<43.067): the expanding rings themselves are 3D
      // geometry in world.ts (a top-down aerial needs real rings on the sea,
      // not camera-facing billboards); the two listeners are tiny specks here
      if (t < 43.067) {
        put({ i: 71, o: SCIENTIST, okey: "sci" }, 42, 0, 16, { mode: "stand", expr: "neutral", headTilt: -0.15 });
        put({ i: 72, o: FOLK[3], okey: "f3" }, 48, 0, 20, { mode: "stand", expr: "shock", headTilt: -0.2 });
      } else {
        // S7b: close-medium, scientist + villager LISTENING on the shore —
        // heads tilted up, the glowing rings crossing the sea behind them
        // D7: ilmuwan pegang surat (prop "letter", alat ukur era itu) + scale
        // 1.3->1.4 — jaket krem (di atas) membedakannya dari FOLK[3].
        put({ i: 71, o: SCIENTIST, okey: "sci" }, 47, 0, 29, { mode: "stand", expr: "neutral", headTilt: -0.25, prop: "letter" }, 1.4);
        put({ i: 72, o: FOLK[3], okey: "f3" }, 43, 0, 31, { mode: "stand", expr: "shock", headTilt: -0.2 }, 1.2);
      }
      break;
    }
    case 8: { // the darkened world: dazed onlookers under a red sun, ash falling
      if (t < 50.433) {
        // S8a: Darma + villagers at the cape, looking up at the dim red sun
        put({ i: 81, o: DARMA, okey: "darma" }, 60, 0, 50, { mode: "stand", expr: "dazed", headTilt: -0.25 }, 1.2);
        put({ i: 82, o: FOLK[1], okey: "f1" }, 61, 0, 51, { mode: "stand", expr: "dazed", headTilt: -0.2 });
        put({ i: 83, o: FOLK[4], okey: "f4" }, 59, 0, 52, { mode: "stand", expr: "dazed", headTilt: -0.2 });
      } else {
        // S8b MEDIUM JALAN DESA (rulebook §4.1): Darma + warga MENUNJUK
        // langit merah — arm raised toward the red sun (camera-relative,
        // golden az=6/el=7: the sun sits ~(+0.39,+0.27) in this frame).
        // "Menatap" alone is NOT an action (R3); the verb is MENUNJUK.
        put({ i: 81, o: DARMA, okey: "darma" }, 44, 0, 18, { mode: "stand", expr: "shock", headTilt: -0.3, wave: 0.7 }, 1.2);
        put({ i: 82, o: FOLK[1], okey: "f1" }, 45, 0, 19, { mode: "stand", expr: "dazed", headTilt: -0.25 });
        put({ i: 83, o: FOLK[4], okey: "f4" }, 47, 0, 16, { mode: "stand", expr: "dazed", headTilt: -0.2 });
      }
      break;
    }
    case 9: { // 1927: a new cone rises from the sea — Darma relieved.
      // GANTI TOTAL per rulebook §4.1: DARI ATAS TANJUNG (never the shot-1
      // cameras) — low-angle Darma pointing (t<55.833) / medium Darma + KID
      // looking up (t<57.5) / wide from the cape (t>=57.5). The telescope
      // is NOT the shot-9 action. The cone GROWS 0->1 during the shot
      // (anakAt): S9a it is a 0-1.4 m bump on the sandbar, S9b 1.4-3.9 m,
      // S9c 3.9-11 m — the growth IS the story; see shot-spec.md §9.
      // D3d (3 Des): dari tanjung, kerucut Anak di S9a MUSTAHIL terbaca —
      // sightline menembus scree (-7,3 m) + tinggi baru 1,9 m (1,9%).
      // Yang terbaca = KOLOM UAP di atas vent (-38,32): 5 fxPuff bertumpuk
      // y 5-25 (D5b: 4->5, lebar 7-20) — uap putih lawan langit menandai
      // lokasi Anak selagi kerucutnya masih di balik lereng; di S9c uap yang
      // sama memisahkan Anak dari islet di belakangnya. Berlaku sepanjang
      // shot 9 (kontinuitas antar sub-shot); di S9b uap di luar frame, tak
      // mengganggu. D5b: tint abu-abu "168,160,150" — pisah dari awan putih
      // (di f1650 uap menyatu awan).
      const STEAM: [number, number, number][] = [[-38, 5, 32], [-38, 10, 32], [-38, 15, 32], [-38, 20, 32], [-38, 25, 32]];
      const STEAM_W = [7, 10, 13, 17, 20];
      for (let n = 0; n < 5; n++) {
        const u = q(((t * 0.5 + n * 0.33) % 1), 30);
        const [sx, sy, sz] = STEAM[n];
        out.fx.push({ key: `anakSteam${u}`, cw: 300, ch: 300, draw: (p: Pen) => fxPuff(p, u, "168,160,150"), x: sx, y: sy, z: sz, w: STEAM_W[n], h: STEAM_W[n], soft: true });
      }
      if (t < 55.833) {
        // S9a: low-angle, Darma on the cape pointing NW at the emerging cone
        // (his raised arm, screen-right, points at the cone on the horizon)
        // D5a (3 Des, QA baseline temuan #1 — REVERT v1/r2): staging D3d r4
        // (Darma (20,44) skala 1,5) di-REVERT ke v1 (58.5,51.5) skala 1,2 —
        // Darma kembali ~30% + teropong emas + laut (lihat story.ts S9a).
        // DITERIMA JUJUR: kaki Darma di titik v1 berdiri di atas AIR
        // (r=77,9 > disc pasir r58); tidak ada titik darat yang
        // mempertahankan komposisi ini (batu terdekat NDC +1,77 dari kamera
        // v1). Cacat ini sudah ada di still r2 yang dinilai terbaik.
        put({ i: 91, o: DARMA, okey: "darma" }, 58.5, 0, 51.5, { mode: "stand", expr: "relief", headTilt: -0.2, wave: 0.7 }, 1.2);
      } else if (t < 57.5) {
        // S9b: medium, Darma + the kid looking up together toward the cone
        // D4 (3 Des): f1700-d4 @0.5 MEMBUKTIKAN kid (57,47) berdiri DI AIR
        // (r=73,9 > disc pasir r58; bukan di batu apa pun — kaki di tengah
        // laut biru, tanpa tanah). Darma (60,48) di lereng batu r4
        // (62.5,46.5) tapi kaki y=0 TERKUBUR 0,4 m (permukaan batu +0,41).
        // Pindah ke lereng batu yang sama, kaki menapak permukaan:
        // Darma (60, 0.4, 48) — permukaan 2,6-(2,92/4)*3 = +0,41;
        // kid (59, 0, 47) — permukaan 2,6-(3,54/4)*3 = -0,05.
        // D7: kid (59,47) TERTUTUP kaki Darma (kartu kid seluruhnya di dalam
        // rentang kartu Darma, NDC +0,11..+0,57 vs Darma +0,02..+0,94) —
        // pindah ke kanan-layar Darma di lereng batu yang sama:
        // kid (61, 1.35, 47.3) — permukaan 2,6-(1,68/4)*3 = +1,34; look S9b
        // ikut geser ke (60,47.5) supaya kid (NDC ~+0,3..+0,84) masuk frame.
        put({ i: 91, o: DARMA, okey: "darma" }, 60, 0.4, 48, { mode: "stand", expr: "relief", headTilt: -0.25, wave: 0.5 }, 1.2);
        put({ i: 92, o: KID, okey: "kid" }, 61, 1.35, 47.3, { mode: "stand", expr: "laugh", headTilt: -0.25 }, 0.72);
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
      // REWORK: Darma waves too now (he stands by the kid, arm raised)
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
