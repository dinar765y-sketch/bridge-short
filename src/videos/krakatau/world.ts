// Krakatau in the Sunda Strait as one three.js scene: sky, sea, the volcanic
// island (cone + crater + lava + ash plume), a beach village with canoes, the
// tsunami sea, the small new cone Anak Krakatau rising in shots 9-10 — and,
// new in v3: the lighthouse on the rocky cape (66, 0, 44) with Pak Darma's
// post, the magma cutaway (shot 4: the mountain split open, glowing magma
// chamber as the mountain's own inside — diagram = the world, NO board),
// 3D sound rings on the sea (shot 7), falling ash + sulphur veil (shot 8).
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, phong, Kit, kitClone } from "../bridge/build";
import { ctex, grassHD, cloudKrakHD, planksHD, rep, seaHD, rockHD, sandHD, ashHD, smokeHD, thatchHD, roofHD, brickHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, krakatauStage } from "./cast";
import { FPS, SHOTS, camAt, eruptionAt, blastAt, tsunamiAt, ashAt, anakAt, smooth, bellPullAt, lampPullAt, pushBoatZ, rowBoatX, V3, ShotDef } from "./story";

const KENNEY = ["canoe", "cart", "tree_oak", "tree_default", "tree_cone", "plant_bushDetailed", "plant_bush", "lantern", "stall-green"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});

// ash sky stops for the eruption shots (3-8): grey-brown, darkening the world
// D2: sebaran diperlebar — horizon lebih terang (#6e6258->#8a7a68), zenit nyaris
// hitam-cokelat (#4a4048->#33291f). Dulu 5 stop menumpuk di L~60-100 (langit
// f584 datar); kini gradasi langit golden-berabu punya rentang sendiri.
// D2-bis (QA C §6 cek #1, langit hook BELUM HITAM — f45/f103 lum langit
// 150-212, target <~90): ASH_SKY digelapkan LAGI sampai horizon #453422
// (lum ~53). Hitungan: di f45 skyK = hookDark*0.9 ≈ 0.76, jadi langit =
// 24% langit day (horizon lum ~220) + 76% ASH_SKY → horizon ≈ 93, zenit ≈ 37:
// GELAP dengan gradasi, bukan hitam pekat rata. Di shot 6/8 (ashK≈1) langit
// jadi murni ASH_SKY ini (lum 20-53) — sejalan "dunia gelap"/matahari redup,
// verifikasi di f1456. Awan tetap terbaca (mat.color g≈0.64 di hook).
const ASH_SKY = ["#6b5138", "#644c33", "#59452c", "#4a3822", "#3d2c1a"]; // D6b: dinaikkan moderat (lum ~20-53 -> ~44-82) atas perintah L 13:44 "kecerahan warna biar jreng" — langit tetap cokelat gelap (bukan day), tapi bukan lagi nyaris-hitam; D2-bis sengaja menggelapkan untuk hook, kini kecerahan diprioritaskan L

// magma cutaway texture: dark crust at the top, glowing orange chamber below
// (canvas top = cone top; v maps 0..1 over the trapezoid height)
const magmaTex = () => ctex("magmaCut", 256, 512, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#2a1a12"); grad.addColorStop(0.14, "#4a2010");
  grad.addColorStop(0.3, "#8a2f0e"); grad.addColorStop(0.55, "#ff6a1a");
  grad.addColorStop(0.8, "#ffb03a"); grad.addColorStop(1, "#ffd23e");
  g.fillStyle = grad; g.fillRect(0, 0, 256, 512);
  const chamber = g.createRadialGradient(128, 420, 10, 128, 420, 110);
  chamber.addColorStop(0, "rgba(255, 240, 150, 0.95)"); chamber.addColorStop(0.5, "rgba(255, 140, 40, 0.7)");
  chamber.addColorStop(1, "rgba(255, 106, 26, 0)");
  g.fillStyle = chamber; g.fillRect(0, 300, 256, 212);
  // dark crust cracks near the top (thin, short — thick bars read as debris)
  g.strokeStyle = "rgba(30, 16, 10, 0.85)"; g.lineWidth = 3;
  for (const [x0, y0, x1, y1] of [[60, 20, 95, 60], [195, 15, 160, 70], [120, 40, 128, 95], [75, 85, 105, 115],
    [30, 130, 70, 180], [210, 140, 175, 200], [140, 180, 150, 240], [90, 230, 120, 280]] as const) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // glowing cracks low in the chamber (thin bright veins, not bars)
  g.strokeStyle = "rgba(255, 190, 90, 0.9)"; g.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [[80, 330, 110, 380], [180, 350, 150, 410], [120, 400, 135, 460]] as const) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // D7: gelembung kerak + urat pijar di zona tengah (y 150-330) — gradasi
  // halus + chamber saja terbaca "kap lampu" (permukaan lava tanpa detail).
  g.fillStyle = "rgba(42, 20, 8, 0.7)";
  for (const [x, y, rx, ry] of [[50, 170, 14, 9], [150, 200, 18, 11], [210, 160, 12, 8], [90, 260, 16, 10], [180, 290, 20, 12], [40, 310, 11, 7], [130, 320, 15, 9], [220, 240, 13, 8]] as const) {
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "rgba(255, 190, 90, 0.9)"; g.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [[60, 200, 95, 250], [170, 220, 140, 280], [110, 280, 130, 330]] as const) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
});

// ---- rework textures (Agen B, reconciled B2): the shared HD painters now
// live in bridge/paint.ts — seaHD / rockHD / sandHD / thatchHD / smokeHD /
// brickHD (T-01/T-03/T-09/T-10/T-15/T-24). Only Krakatau-local canvases
// stay here (wall, lighthouse plaster/red, metal, brass, wave, glass).

// House wall: warm plaster with blotches, hairline cracks, grime at the base.
// D5a (L 11:31: dinding rumah abu polos di f1700 — kontras albedo ~15%
// terkompresi jadi abu datar di bawah twoTone): blotch 60->120 + alpha ~2x,
// retak 8->16, grime 0.3->0.5 + plinth gelap di dasar, dan KURSUS PAPAN
// horizontal (garis gelap + highlight tiap 64 px ~ 0,37 m) supaya dinding
// terbaca sebagai papan/plester bertekstur, bukan bidang polos.
const wallTex = () => ctex("wallKrakTex", 512, 512, (g, r) => {
  g.fillStyle = "#e8ddc4"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) { // plank courses: dark seam + light top edge
    g.fillStyle = "rgba(110,85,55,0.35)"; g.fillRect(0, y, 512, 3);
    g.fillStyle = "rgba(255,250,235,0.3)"; g.fillRect(0, y + 3, 512, 2);
  }
  for (let i = 0; i < 120; i++) { // D4: blotches 46->60, alpha ~2x (was 0.09/0.08); D5a: 60->120, alpha -> 0.30
    const x = r() * 512, y = r() * 512, rad = 18 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() < 0.5 ? "rgba(255,255,255,0.3)" : "rgba(120,90,60,0.3)"); gr.addColorStop(1, "rgba(120,90,60,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 4; i++) { // D5a: noda besar pemecah bidang
    const x = r() * 512, y = r() * 512, rad = 60 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(110,82,56,0.3)"); gr.addColorStop(1, "rgba(110,82,56,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = "rgba(120,100,80,0.6)"; g.lineWidth = 1.5; // D4: cracks 5->8, alpha 0.4->0.6; D5a: 8->16
  for (let i = 0; i < 16; i++) {
    let x = r() * 512, y = r() * 300;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 24; y += 12 + r() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 350; i++) { // D4: speckle baru — plester berbutir, bukan polos
    g.fillStyle = r() < 0.5 ? "rgba(90,75,50,0.3)" : "rgba(255,250,235,0.35)";
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2, 0, 7); g.fill();
  }
  const gr = g.createLinearGradient(0, 400, 0, 512); // grime near the base (D5a: 0.3 -> 0.5)
  gr.addColorStop(0, "rgba(110,85,55,0)"); gr.addColorStop(1, "rgba(110,85,55,0.5)");
  g.fillStyle = gr; g.fillRect(0, 400, 512, 112);
  g.fillStyle = "rgba(90,70,45,0.55)"; g.fillRect(0, 500, 512, 12); // dark plinth at the base
});

// Lighthouse tower: off-white plaster, faint horizontal bands, rain streaks,
// speckle, moss blotches at both canvas edges (one edge is the tower base).
// D4: kontras naik ~2x (pita/streak/speckle) — menara di f268/f103 terbaca
// bertekstur, bukan krem polos. Tetap PLESTER (base #f2ede2, tanpa bata).
const lightTex = () => ctex("lightWhiteKrakTex", 512, 512, (g, r) => {
  g.fillStyle = "#f2ede2"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) { // D5b: seam 0.2 -> 0.35 — plester f268 masih krem datar
    g.fillStyle = "rgba(120,105,85,0.35)"; g.fillRect(0, y, 512, 3);
    g.fillStyle = "rgba(255,255,255,0.45)"; g.fillRect(0, y + 3, 512, 2);
  }
  for (let i = 0; i < 36; i++) { // rain streaks (26->36, alpha 0.16->0.3)
    const x = r() * 512, y = r() * 300, h = 60 + r() * 180;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "rgba(110,100,80,0.3)"); gr.addColorStop(1, "rgba(110,100,80,0)");
    g.fillStyle = gr; g.fillRect(x, y, 3 + r() * 5, h);
  }
  for (let i = 0; i < 500; i++) { // speckle 300->500, alpha naik
    g.fillStyle = r() < 0.5 ? "rgba(90,80,60,0.4)" : "rgba(255,255,255,0.55)";
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2, 0, 7); g.fill();
  }
  for (let i = 0; i < 20; i++) { // D5b: grime 10->20, alpha 0.18->0.35 — noda besar pemecah bidang
    const x = r() * 512, y = r() * 512, rad = 20 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(105,90,65,0.35)"); gr.addColorStop(1, "rgba(105,90,65,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 4; i++) { // D5b: +4 noda besar @0.3 — pemecah bidang plester
    const x = r() * 512, y = r() * 512, rad = 60 + r() * 80;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(90,75,55,0.3)"); gr.addColorStop(1, "rgba(90,75,55,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = "rgba(110,95,70,0.6)"; g.lineWidth = 1.3; // D5b: hairline cracks 6->12, alpha 0.45->0.6
  for (let i = 0; i < 12; i++) {
    let x = r() * 512, y = r() * 350;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 20; y += 10 + r() * 28; g.lineTo(x, y); }
    g.stroke();
  }
  g.fillStyle = "rgba(70,58,45,0.55)"; g.fillRect(0, 472, 512, 40); // D5b: plinth gelap di dasar menara
  g.fillStyle = "rgba(255,255,255,0.3)"; g.fillRect(0, 470, 512, 2);
  for (const y0 of [0, 512]) for (let i = 0; i < 10; i++) { // moss at the edges
    const x = r() * 512, y = y0 === 0 ? r() * 46 : 512 - r() * 46, rad = 12 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(110,130,90,0.35)"); gr.addColorStop(1, "rgba(110,130,90,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
});

// Lighthouse red band: worn red paint, rust streaks, chips showing white underneath.
const lightRedTex = () => ctex("lightRedKrakTex", 256, 256, (g, r) => {
  g.fillStyle = "#b03a2e"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const x = r() * 256, y = r() * 256, rad = 8 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() < 0.5 ? "rgba(140,40,25,0.4)" : "rgba(200,90,70,0.3)"); gr.addColorStop(1, "rgba(140,40,25,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 12; i++) { // rust drips from the top edge
    const x = r() * 256, h = 30 + r() * 90;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "rgba(110,60,30,0.5)"); gr.addColorStop(1, "rgba(110,60,30,0)");
    g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 4, h);
  }
  for (let i = 0; i < 40; i++) { // paint chips
    g.fillStyle = "#f2ede2"; g.beginPath(); g.arc(r() * 256, r() * 256, 1.5 + r() * 3, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(60,20,15,0.35)"; g.fillRect(0, 236, 256, 20); // dark bottom edge
});

// Window glass (T-17, facadeHD pattern): mid-tone blue-violet gradient,
// never near-black, + 2 diagonal white glints. The old flat #33507a read
// as a dark hole in the plaster walls.
const glassTex = () => ctex("glassKrakTex", 128, 128, (g) => {
  const gr = g.createLinearGradient(0, 0, 128, 128);
  gr.addColorStop(0, "#8d9cdb"); gr.addColorStop(1, "#5761a8");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(255,255,255,0.5)";
  for (const [a, b] of [[0.3, 9], [0.58, 4.5]] as const) {
    g.save(); g.translate(128 * a, 64); g.rotate(Math.PI / 4); g.fillRect(-b / 2, -128, b, 256); g.restore();
  }
});

// Lamp-room glass (D4): WARM lit glass, not the blue-violet window glass —
// a lamp that reads as switched on. Bright amber vertical gradient (hot
// near-white core band at mid height, deep amber at the base) + 2 white
// glints; the vertical mullions are real geometry below, not paint.
const lampTex = () => ctex("lampKrakTex", 256, 256, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#ffdf9e"); gr.addColorStop(0.35, "#ffe9a8");
  gr.addColorStop(0.55, "#ffc65e"); gr.addColorStop(0.8, "#f2a52e"); gr.addColorStop(1, "#d98a1e");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const core = g.createLinearGradient(0, 88, 0, 168); // hot core band
  core.addColorStop(0, "rgba(255,246,200,0)"); core.addColorStop(0.5, "rgba(255,246,200,0.85)"); core.addColorStop(1, "rgba(255,246,200,0)");
  g.fillStyle = core; g.fillRect(0, 88, 256, 80);
  g.fillStyle = "rgba(255,255,255,0.55)";
  for (const [a, b] of [[0.3, 8], [0.62, 4]] as const) {
    g.save(); g.translate(256 * a, 128); g.rotate(Math.PI / 4); g.fillRect(-b / 2, -256, b, 512); g.restore();
  }
  for (let i = 0; i < 60; i++) { // faint warm speckle so the glass is never one flat tone
    g.fillStyle = r() < 0.5 ? "rgba(120,70,10,0.12)" : "rgba(255,240,190,0.14)";
    g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 2, 0, 7); g.fill();
  }
});

// Gallery / lamp-room metal: dark steel with scratches + fine rust.
const metalTex = () => ctex("lightMetalKrakTex", 256, 256, (g, r) => {
  g.fillStyle = "#3a4048"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    const x = r() * 256, y = r() * 256, l = 12 + r() * 60, a = r() * Math.PI;
    g.strokeStyle = "rgba(200,210,220,0.28)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * 256, y = r() * 256, rad = 4 + r() * 16;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(122,74,48,0.5)"); gr.addColorStop(1, "rgba(122,74,48,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
});

// Brass (bell + telescope tube): brushed gold with patina blotches.
const brassTex = () => ctex("brassKrakTex", 256, 256, (g, r) => {
  g.fillStyle = "#b8924a"; g.fillRect(0, 0, 256, 256); // D5b: base #a8823c -> #b8924a — kuningan lebih terang (lonceng f498)
  for (let i = 0; i < 90; i++) {
    const y = r() * 256;
    g.strokeStyle = r() < 0.5 ? "rgba(230,200,130,0.25)" : "rgba(90,65,25,0.25)"; g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + (r() - 0.5) * 8); g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * 256, y = r() * 256, rad = 10 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(70,90,60,0.3)"); gr.addColorStop(1, "rgba(70,90,60,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
});

// Tsunami face: canvas top = crest (v=1). White foam cap, streaky mid, deep teal base.
// D1 (S5a rework): the v1 face read as a flat grey-blue ribbon — the camera sits
// ABOVE the 16 m crest, the face is backlit (sun +z, face normal -z) and the
// gentle 7 m curl turned the white cap edge-on. New: harder gradient (near-black
// base -> bright aqua under the crest), long VERTICAL water streaks, denser foam
// near the crest. The face is MeshBasicMaterial now (unlit) — its texture
// gradient IS the shading, so the teal survives the backlight.
// D9: gradient DIGELAPKAN (teal dalam, bukan biru langit) — D8 terbaca
// "langit biru bergaris" di S5a; streaks putih dilemahkan supaya dinding air
// terbaca gelap + tegak, bukan langit.
const waveTex = () => ctex("waveFaceKrakTex", 512, 512, (g, r) => {
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#cfe8f0"); grad.addColorStop(0.08, "#b8dce8");
  grad.addColorStop(0.18, "#5aa8c4"); grad.addColorStop(0.35, "#1a6a94");
  grad.addColorStop(0.6, "#0d4a70"); grad.addColorStop(0.85, "#072f4a"); grad.addColorStop(1, "#031224");
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { // long vertical water streaks down the face
    const x = r() * 512, y = 30 + r() * 120, h = 120 + r() * 330;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, `rgba(255,255,255,${0.12 + r() * 0.13})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(x, y, 1.5 + r() * 2.5, h);
  }
  for (let i = 0; i < 36; i++) { // dark vertical shadow streaks (face relief)
    const x = r() * 512, y = 120 + r() * 200, h = 80 + r() * 220;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, `rgba(4,24,44,${0.25 + r() * 0.25})`);
    gr.addColorStop(1, "rgba(4,24,44,0)");
    g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, h);
  }
  for (let i = 0; i < 160; i++) { // horizontal foam streaks
    const y = r() * 512, x = r() * 512, l = 20 + r() * 90;
    g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.4})`; g.lineWidth = 1 + r() * 3;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
  }
  for (let i = 0; i < 60; i++) { // vertical drip streaks under the crest
    const x = r() * 512, y = 30 + r() * 160, h = 20 + r() * 90;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 3, h);
  }
  for (let i = 0; i < 260; i++) { // foam flecks, denser near the crest
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.fillRect(r() * 512, r() * r() * 200, 2 + r() * 6, 1.5 + r() * 2);
  }
});

// D1: crest foam ribbon — irregular white blobs on transparent, dense in the
// middle so the ribbon reads CONTINUOUS, ragged top/bottom edges (never a
// straight line of uniform balls — the v1 failure at f857).
const crestFoamTex = () => ctex("crestFoamKrakTex", 1024, 128, (g, r) => {
  for (let i = 0; i < 110; i++) {
    const x = r() * 1024, y = 34 + r() * 60, rx = 10 + r() * 42, ry = 7 + r() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    gr.addColorStop(0, `rgba(255,255,255,${0.75 + r() * 0.25})`);
    gr.addColorStop(0.7, `rgba(244,251,255,${0.5 + r() * 0.3})`);
    gr.addColorStop(1, "rgba(244,251,255,0)");
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 60; i++) { // small bright flecks across the ribbon
    g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`;
    g.beginPath(); g.arc(r() * 1024, 20 + r() * 96, 1 + r() * 4, 0, 7); g.fill();
  }
});

// D1: foam at the wave foot — dense white at the waterline (canvas bottom),
// ragged top edge fading out.
const baseFoamTex = () => ctex("baseFoamKrakTex", 1024, 64, (g, r) => {
  for (let i = 0; i < 130; i++) {
    const x = r() * 1024, y = 26 + r() * r() * 38, rx = 8 + r() * 34, ry = 4 + r() * 10;
    const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    gr.addColorStop(0, `rgba(255,255,255,${0.7 + r() * 0.3})`);
    gr.addColorStop(0.7, `rgba(244,251,255,${0.45 + r() * 0.3})`);
    gr.addColorStop(1, "rgba(244,251,255,0)");
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 40; i++) { // horizontal streaks along the waterline
    const y = 44 + r() * 20, x = r() * 1024, l = 20 + r() * 90;
    g.strokeStyle = `rgba(255,255,255,${0.3 + r() * 0.4})`; g.lineWidth = 1 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 4); g.stroke();
  }
});

// D1: radial fade for the shallow-water ring, used as its alphaMap — the hard
// outer edge read as a second horizon at f857 (y~80%). RingGeometry UVs are
// planar (centre 0.5,0.5, outer edge r=0.5); the ring itself spans r 0.297-0.5
// in UV space, so the fade sits just inside the outer edge.
const ringFadeTex = () => ctex("ringFadeKrakTex", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,0)");
  gr.addColorStop(0.55, "rgba(255,255,255,0)");
  gr.addColorStop(0.64, "rgba(255,255,255,1)");
  gr.addColorStop(0.88, "rgba(255,255,255,1)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});

// D1: soft contact shadow under a boat — black radial blob on transparent.
const boatShadowTex = () => ctex("boatShadowKrakTex", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(0,0,0,0.85)");
  gr.addColorStop(0.6, "rgba(0,0,0,0.45)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

/** azimuth (atan2(x, z)) the shot-4 cutaway camera looks from — the cut plane faces it */
const CUT_AZ = 0.52;

type Mats = Record<string, THREE.Material>;

export class KrakatauWorld {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private volcano = new THREE.Group();
  private lava: THREE.Mesh; private lavaMat: THREE.MeshBasicMaterial;
  private plume = new THREE.Group();
  private plumeMat: THREE.MeshBasicMaterial;
  private plumeBalls: THREE.Mesh[] = [];
  private anak = new THREE.Group();
  private lighthouse = new THREE.Group();
  private beamPivot = new THREE.Group();
  private scope: THREE.Group; // telescope tripod — D5a: member (bukan const lokal) supaya update() bisa menyembunyikannya di luar S9a
  private bellSwing: THREE.Group; // D8: bell + rim + rope pivot at the beam (y=3.1) — swings in phase with Darma's pull
  private lampHalo: THREE.Sprite;
  private beamMat: THREE.MeshBasicMaterial; // D9: member (was a local const) so update() can brighten the beam during the S1b lamp pull
  private magmaMat: THREE.MeshBasicMaterial; // D9: member so update() can scroll the magma texture (flow) during the S4b cutaway
  private magmaBubbles: THREE.Mesh[] = []; // D9: 5 bright bubbles rising along the magma trapezoid during S4b
  private cutaway = new THREE.Group();
  private rings: THREE.Mesh[] = [];
  private ashfall: THREE.Mesh[] = [];
  private ashSeeds: [number, number, number][] = [];
  private veil: THREE.Mesh;
  private tmpC1 = new THREE.Color(); private tmpC2 = new THREE.Color();
  private sea: THREE.Mesh;
  private ashGround: THREE.Mesh; // ash-covered beach disc (shots 6-8, ashHD)
  private seaBase: Float32Array;
  private seaDirty = false;
  private wave = new THREE.Group();
  private waveCrestMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92 });
  private waveCrestBandMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95 });
  private waveBaseFoamMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 });
  private waveSpray: THREE.Mesh[] = [];
  private seaStacks: THREE.Mesh[] = []; // D7a-bis: tebing latar tsunami — hanya shot 5
  private waveSprayBase: number[] = [];
  private seaBoats: THREE.Object3D[] = [];
  private pushBoat: THREE.Object3D | null = null; // D8: the canoe Darma pushes into the sea (S4a only)
  private seaBoatShadows: THREE.Object3D[] = [];
  private boatFoam: THREE.Object3D[] = []; // D5b: cincin busa perahu (ikut bobbing + visibilitas perahu)
  private birds = new THREE.Group();
  private debris = new THREE.Group();
  private fgDebris = new THREE.Group(); // D5b: puing apung foreground tsunami (shot 5-8)
  private lavaRivulets = new THREE.Group(); // D6: aliran lava di lereng kerucut (shot 3-8)
  private bellProps = new THREE.Group(); // D6: props aksen jenuh dekat lonceng (disembunyikan di shot 9)
  private village = new THREE.Group();
  private canoes: THREE.Object3D[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    // D2: awan 9 -> 14, varian 4 -> 8, radius 480-760 (dulu 620-740) + tinggi
    // 90-250 (dulu 120-234): di close-up f103/f268 langit hampir kosong
    // (1 awan kecil) — awan kini lebih mungkin masuk frame dari sudut mana pun.
    // D2 r3: +3 awan TETAP di sektor utara (i=14,15,16) — dari kamera S5b
    // (58.5,2.6,56)->(59.8,1.5,47) hanya prosedural i=10 yang masuk frustum
    // (bearing +17,2°, elev 7,1°); drift cloudT +220 mendorong sisanya
    // keluar. Posisi dihitung dari kamera S5b (bearing/elevasi terverifikasi
    // Python): A -4,0°/15,0°, B +6,0°/10,9°, C +21,0°/8,0°. Fixed (tanpa
    // drift cloudT) supaya stabil di semua shot yang menghadap utara.
    // D5a: +4 awan TETAP di sektor BARAT / BARAT-LAUT (i=17..20) — langit
    // S9a (kamera menghadap barat) dan S9c (menghadap barat-laut) datar
    // tanpa awan. Posisi dihitung dari kamera S9a (33.8,2.5,42.5, az -92°)
    // dan S9c (130,9,112, az -125°): bearing -70°..-140°, elev 10-15°,
    // jarak ~500 m, lebar 180-240 m (~25° di frame).
    this.cloudMaps = { day: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cloudKrakHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => cloudKrakHD(k, LOOK.golden.cloud)) }; // D7a: cloudKrakHD (tekstur internal + strata + rim) — cloudHD bersama Bridge TIDAK disentuh
    // D6: +5 awan TETAP — 2 di atas S3b (langit f584 kosong), 2 di selatan
    // S5a (langit f857 cokelat datar), 1 di utara-tinggi S1b (langit f103
    // atas datar). Posisi terverifikasi NDC di frame target + tidak
    // mengganggu S5b/S4a/S2b/S9c/S10b.
    // D6b: +9 awan TETAP (ray-cast NDC dari target piksel): f498 atas-tengah,
    // f584 2 pojok atas, f1456 2 atas, f857 atas-kiri, f103 atas-kanan,
    // f268 2 langit biru. Semua recheck IN di frame target + aman (di balik
    // kerucut / di luar frame) di shot lain.
    const cloudFixed: [number, number, number, number][] = [[25, 131, -423, 150], [116, 109, -491, 180], [291, 94, -551, 220],
      [-492, 106, -87, 220], [-463, 128, 124, 200], [-334, 92, -398, 180], [-453, 125, -211, 240],
      [-101, 320, -262, 200], [-245, 251, -221, 180], [0, 177, 505, 200], [-102, 126, 508, 180], [189, 121, -416, 200],
      [-160, 82, -329, 200], [-167, 413, -99, 200], [69, 416, -203, 180], [259, 244, -325, 200], [345, 262, -250, 180], // D6c: f498 cloud (-206,78,-298) TERTUTUP kerucut -> (-160,82,-329) = px (900,150) langit kanan-atas yang terlihat
      [100, 200, 500, 200], [247, 118, -341, 180], [348, 333, -198, 200], [401, 341, -103, 180],
      [407, 246, -108, 180], [445, 187, -99, 180],
      // D7a-bis: +12 awan TETAP RENDAH (ganti 16 awan D7a yang ketinggian —
      // pinhole: NDC y +2,7..+7, JAUH di luar frame dari kamera rendah y~3).
      // Posisi DIVERIFIKASI NDC per frame target (pusat IN, y +0,65..+0,92):
      // S (f1346, kamera y 2,9 menghadap selatan): y 45-73, z 220-245.
      // N (f1906, kamera y 3,9 menghadap utara): y 45-68, z -160..-230.
      // NW (f1985, kamera y 45 menghadap barat-laut): y 130-170.
      // Satu awan w 180-220 di ~200 m = ±24° — 2-3 awan sudah memenuhi lebar frame.
      [0, 45, 220, 180], [-40, 60, 245, 200], [-55, 73, 220, 110],
      [80, 50, -200, 200], [40, 45, -180, 180], [120, 55, -230, 200], [100, 68, -190, 110], [130, 65, -160, 120],
      [-120, 130, -180, 220], [-70, 160, -210, 130], [-180, 140, -120, 200], [-150, 170, -230, 120]]; // D7: +2 awan S2a f268 (ray-cast NDC: (+0.5,+0.3) dan (+0.8,-0.1) — langit kosong ~55%)
    for (let i = 0; i < 49; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 8], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      if (i < 14) {
        const a = (i / 14) * Math.PI * 2 + 0.3, d = 480 + (i % 4) * 70;
        const w = 130 + (i % 5) * 35;
        m.position.set(Math.cos(a) * d, 90 + (i % 5) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      } else {
        const [fx, fy, fz, fw] = cloudFixed[i - 14];
        m.position.set(fx, fy, fz); m.scale.set(fw, fw / 2, 1);
      }
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials (rework: no flat colours on hero surfaces) ----
    // rockHD (paint.ts, T-15/F-05) is shared by cone / cutaway / Anak so the
    // rock reads as the SAME stone in every shot; repeat (4,2) on the main
    // cone = a tile of ~63 x 27.5 m, fractal blotches, NO ashlar courses.
    // bumpMap = the same map (T-3), bumpScale 0.03.
    M.rock = lam("rockKrak", () => { const t = rep(rockHD("rockKrak", ["#2a1c12", "#54433a", "#6b543c", "#8a6a48", "#a08055", "#3a2a1c"], "#33261a"), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; }); // D6b: palet gelap diangkat sedikit (base #241a14 -> #33261a, blotch tergelap #17100b -> #2a1c12) — kerucut f584/f393/f1700 lebih terang tanpa mengubah strata
    M.rockDark = lam("rockDarkKrak", () => { const t = rep(rockHD("rockDarkHD", ["#4a3f38", "#423832", "#554640", "#332b28"], "#2a211c"), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; }); // D5b: palet lebih hangat/terang — batu f498/f1456 terlalu gelap
    // D6: batu tanjung (lereng foreground f498/f950/f1456) — M.rockDark rep
    // (4,2) di kerucut kecil r 3-5 m tile-nya ~16 m: tekstur tak terbaca,
    // lereng datar. Material sendiri rep (1.5,1.5) + palet lebih hangat.
    M.capeRock = lam("capeRockKrak", () => { const t = rep(rockHD("capeRockHD", ["#a08055", "#8a6a48", "#b09468", "#7a6248"], "#6b543c"), 1.5, 1.5); return { map: t, bumpMap: t, bumpScale: 0.04 }; }); // D6c: diangkat lagi (base #54402e -> #6b543c) — lereng 60% f498 + 40% f1456 tetap gelap setelah D6b; strata gelap "22,15,10" tetap beri kontras
    M.sand = lam("sandKrak", () => { const t = rep(sandHD(), 6, 6); return { map: t, bumpMap: t, bumpScale: 0.02 }; });
    // D5a: rep (6,6) -> (12,12) — tile 133 -> 67 m, busur 2-8 m: baru terbaca
    // di medium S9b/S9c (di (6,6) hanya 1-2 busur per bidang pandang).
    M.sea = lam("seaKrak", () => ({ map: rep(seaHD(), 12, 12) }));
    M.wood = lam("woodKrak", () => ({ map: planksHD() }));
    // D5a: rep (3,2) -> (10,2) — SKALA BENAR: keliling atap piramida ~19,2 m,
    // tile thatch = 2 m -> repeat.x ~10 (dulu 3 = jerami direntang 3,2x, pita
    // 0,3 m jadi ~1 m, atap terbaca kuning polos); slant ~4 m -> repeat.y 2.
    M.thatch = lam("thatchKrak", () => ({ map: rep(thatchHD(), 10, 2) }));
    M.wall = lam("wallKrak", () => ({ map: wallTex() }));
    // D5a: variasi dinding + atap desa (aksen warna + tekstur, f1700) —
    // 2 rumah bata merah (brickHD tile 2 m: muka 4,2x3 m -> repeat (2,1.5),
    // bata tetap ukuran asli 0,25 m) + 2 rumah atap genteng merah
    // (roofHD tile 4 m: keliling atap ~19,2 m -> repeat.x 5, slant ~4 m -> 1).
    // Material baru, M.wall/M.thatch global TIDAK ditimpa.
    M.wallBrick = lam("wallBrickKrak", () => { const t = rep(brickHD(), 2, 1.5); return { map: t, bumpMap: t, bumpScale: 0.02 }; });
    M.roofTile = lam("roofTileKrak", () => ({ map: rep(roofHD("#b0503a"), 5, 1) }));
    M.anakRock = lam("anakKrak", () => { const t = rep(rockHD("anakKrak", ["#3a2a1c", "#6b543c", "#8a6a48", "#a08055", "#b08a5e", "#4a3826"], "#4a3826"), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; }); // D9: palet + base DITERANGKAN (base #33261a->#4a3826) — Anak harus terbaca cokelat segar vs kerucut tua yang gelap (D7: palet M.rock, Anak nyaris hitam di f1985)
    M.lightWhite = lam("lightWhiteKrak", () => ({ map: lightTex() }));
    M.lightRed = lam("lightRedKrak", () => ({ map: lightRedTex() }));
    // F-06: gallery + lamp-room metal and the brass bell / telescope are
    // Phong now (phong() in build.ts) — Lambert had no specular term, so
    // they read as matte paper. Iron shininess 60, brass (kuningan) 120 (D5b: 90->120 + specular #a8a8a8 — lonceng f498 butuh kilau).
    M.metal = phong("lightMetalKrak", () => { const t = metalTex(); return { map: t, bumpMap: t, bumpScale: 0.02, specular: "#8a8a8a", shininess: 60 }; });
    M.brass = phong("brassKrak", () => { const t = brassTex(); return { map: t, bumpMap: t, bumpScale: 0.02, specular: "#a8a8a8", shininess: 120 }; });
    M.glass = lam("glassKrak", () => ({ map: glassTex() }));
    // D4: lamp-room glass is lit — warm amber, lam() so it takes scene
    // light like the rest of the tower instead of a flat Basic disc.
    M.lamp = lam("lampKrak", () => ({ map: lampTex() }));
    M.trim = lam("trimKrak", () => ({ color: "#f2ede2" }));
    M.sail = lam("sailKrak", () => ({ color: "#efe8d8", side: THREE.DoubleSide }));
    M.hull = lam("hullKrak", () => ({ color: "#2e3a44" }));
    // back half of the cone for the cutaway: seen from inside through the opening
    M.rockCut = lam("rockCutKrak", () => { const t = rep(rockHD(), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03, side: THREE.DoubleSide }; });

    // ---- sea: big segmented plane so the tsunami can heave it ----
    const seaG = new THREE.PlaneGeometry(800, 800, 80, 80); seaG.rotateX(-Math.PI / 2);
    this.seaBase = (seaG.attributes.position.array as Float32Array).slice();
    this.sea = new THREE.Mesh(seaG, M.sea);
    this.sea.position.y = -0.6; this.sea.receiveShadow = true; R.add(this.sea);
    // shallow water near the island + a foam line at the shore (depth variation
    // the repeating sea texture cannot carry: its UVs tile 6x over 800 m)
    // D1: alphaMap radial fade — the hard outer edge read as a second horizon
    // at f857 (y~80%). The fade softens both edges; the ring keeps its tint.
    // D5a: cincin dangkal ikut bertekstur — dulu warna datar #2a7ab0 alpha 0,55
    // menutup 55% tekstur laut di foreground S9b/S9c (biru rata). Kini peta
    // seaHD (tile 48 m) + tint biru muda + alpha 0,4: laut dangkal tetap
    // lebih terang dari laut dalam, tapi guratan terbaca menembus.
    const shallow = new THREE.Mesh(new THREE.RingGeometry(57, 96, 48),
      lam("shallowKrak", () => ({ map: rep(seaHD(), 4, 4), color: "#8fc0e0", transparent: true, opacity: 0.4, alphaMap: ringFadeTex() })));
    shallow.rotation.x = -Math.PI / 2; shallow.position.y = -0.35; R.add(shallow);
    const shoreFoam = new THREE.Mesh(new THREE.RingGeometry(58, 64, 48),
      lam("shoreFoamKrak", () => ({ color: "#eef8fa", transparent: true, opacity: 0.5 })));
    shoreFoam.rotation.x = -Math.PI / 2; shoreFoam.position.y = -0.2; R.add(shoreFoam);

    // ---- tsunami wave (dedicated mesh, shot 5): a curved wall, NOT the sea heave ----
    // D1 (S5a rework, f857 v1 failed): the 16 m wall from the 22 m hill camera
    // spanned only ~11% of frame height (crest BELOW eye level, face seen from
    // above) and its gentle 7 m curl turned the white cap edge-on — it read as
    // a flat grey-blue ribbon with beads on a string, not a tsunami. New wall:
    // 30 m crest at ts=1 (the 1883 Krakatau tsunami ran up ~30-35 m in places),
    // face vertical for its lower 86% with only the top lip curled over (tight
    // breaking lip, -4 m), face unlit (MeshBasicMaterial — the face is backlit:
    // sun +z, face normal -z, Lambert shade killed the teal in v1). The crest
    // foam is a CONTINUOUS ragged ribbon + irregular flattened lumps, never
    // uniform balls on a line; the old second wall (fully hidden behind the main
    // wall from S5a/S5b) and the hard white base box are deleted.
    // Plane 170 x 30 m, bent: lip curls 4 m toward the island (-z) over the top
    // 14%, ends recede +z 12 m (crescent). Sits at z ~170 on the +z sea when
    // tsunamiAt = 1. CONTRACT with Agen A: the new S5a camera faces +z from
    // the cape/beach — from the OLD S5a camera (facing -z) this wall is behind
    // the lens.
    {
      const wg = new THREE.PlaneGeometry(170, 30, 80, 24);
      const wp = wg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wp.count; i++) {
        const x = wp.getX(i), y = wp.getY(i), v01 = (y + 15) / 30;
        const lip = Math.pow(smooth((v01 - 0.86) / 0.14), 1.5);
        wp.setZ(i, -4 * lip + 12 * (x / 85) ** 2);
      }
      wg.computeVertexNormals();
      // face unlit: the texture gradient IS the shading (dark foot -> bright crest)
      const waveMat = new THREE.MeshBasicMaterial({ map: waveTex(), side: THREE.DoubleSide });
      const face = new THREE.Mesh(wg, waveMat);
      face.position.y = 14.4; face.castShadow = false; this.wave.add(face);
      // crest foam ribbon: continuous ragged band draped over the breaking lip
      const bandG = new THREE.PlaneGeometry(170, 5.5, 40, 1);
      this.waveCrestBandMat = new THREE.MeshBasicMaterial({ map: crestFoamTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.95 });
      const band = new THREE.Mesh(bandG, this.waveCrestBandMat);
      band.position.set(0, 29, -2); band.rotation.x = -0.87; this.wave.add(band);
      // D1 r4: gumpalan crest DIHAPUS total — 22 lump r3 masih terbaca sebagai
      // cincin/loop putih di atas crest pada still 1x (InkPass memberi outline
      // gelap pada tiap bola yang siluetnya terpisah → "manik-manik" lagi,
      // hanya kini menempel di crest, bukan melayang). Pita buih kontinu sudah
      // memberi puncak berbusa yang terbaca; gumpalan hanya ditambah lagi bila
      // terbaca sebagai buih, bukan bola. (Band + foot ribbon dipertahankan.)
      // foam at the foot: ragged ribbon just in front of the face
      const footG = new THREE.PlaneGeometry(170, 2.4, 40, 1);
      const fp = footG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) {
        const x = fp.getX(i);
        fp.setZ(i, 12 * (x / 85) ** 2); // follow the face's crescent
      }
      footG.computeVertexNormals();
      this.waveBaseFoamMat = new THREE.MeshBasicMaterial({ map: baseFoamTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.9 });
      const foot = new THREE.Mesh(footG, this.waveBaseFoamMat);
      foot.position.set(0, 1.2, -1.3); this.wave.add(foot);
      // D1 r4: gumpalan kaki juga DIHAPUS — alasan sama (loop putih di garis
      // buih kaki pada still 1x). Ribbon kaki saja yang tinggal.
      // D1 r3: spray DIHAPUS total — 14 puff r2 terbaca sebagai cincin/loop
      // putih melayang di atas crest (InkPass memberi outline gelap pada bola
      // kecil yang terisolasi → "cheerios"), bukan sebagai buih. Pita + gumpalan
      // crest sudah memberi puncak berbusa; spray hanya ditambah lagi bila
      // terbaca sebagai kabut kontinu, bukan bola terpisah. (waveSpray /
      // waveSprayBase dibiarkan kosong — loop animasi di update() jalan 0x.)
      this.wave.visible = false;
      R.add(this.wave);
    }

    // ---- island: sand disc ----
    const island = new THREE.Mesh(new THREE.CylinderGeometry(58, 62, 3, 40), M.sand);
    island.position.y = -1.5; island.receiveShadow = true; R.add(island);
    // ash-covered beach (shots 6-8): the eruption buries the sand under grey
    // ash (ashHD, T-24). A thin disc 8 cm above the sand so it never
    // z-fights; hidden before the eruption (shots 1-5 are clean sand).
    this.ashGround = new THREE.Mesh(new THREE.CircleGeometry(58, 40),
      lam("ashKrak", () => { const t = rep(ashHD(), 4, 4); return { map: t, bumpMap: t, bumpScale: 0.02, transparent: true, opacity: 0.92 }; }));
    this.ashGround.rotation.x = -Math.PI / 2; this.ashGround.position.y = 0.08;
    this.ashGround.receiveShadow = true; this.ashGround.visible = false; R.add(this.ashGround);

    // ---- the volcano: truncated cone (flat crater top) + crater rim + dark inner disc + lava ----
    // (a sharp ConeGeometry tip poked through the rim torus and read as a floating halo/UFO
    //  from the low shot-1 camera — the flat top lets the rim sit ON the crater edge)
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(8, 40, 55, 32), M.rock);
    cone.position.y = 27.5; cone.castShadow = true; cone.receiveShadow = true; this.volcano.add(cone);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(8, 2.6, 10, 24), M.rockDark);
    rim.rotation.x = Math.PI / 2; rim.position.y = 55; rim.castShadow = true; this.volcano.add(rim);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(7.6, 24), M.rockDark);
    inner.rotation.x = -Math.PI / 2; inner.position.y = 54.4; this.volcano.add(inner);
    this.lavaMat = new THREE.MeshBasicMaterial({ color: "#ff7a26" });
    this.lava = new THREE.Mesh(new THREE.CircleGeometry(6.4, 24), this.lavaMat);
    this.lava.rotation.x = -Math.PI / 2; this.lava.position.y = 54.7; this.volcano.add(this.lava);
    // secondary vents puffing on the flank (small dark cones)
    for (const [x, z, s] of [[18, 12, 1], [-14, 20, 0.8], [8, -22, 0.9]] as const) {
      const vent = new THREE.Mesh(new THREE.ConeGeometry(3.2 * s, 6 * s, 10), M.rockDark);
      vent.position.set(x, 12, z); vent.castShadow = true; this.volcano.add(vent);
    }
    // scree skirt hugging the cone base: grounds the cone on the island and
    // breaks the clean cone-to-sand silhouette (v3: cone met sand in one hard
    // line). Top radius 33 meets the cone flank exactly at y=12 (no ledge).
    const scree = new THREE.Mesh(new THREE.CylinderGeometry(33, 47, 12, 32), M.rockDark);
    scree.position.y = 6; scree.castShadow = true; scree.receiveShadow = true; this.volcano.add(scree);
    // ---- D7a: tekstur kerucut SKALA BESAR — di 230 m (f1985) detail halus
    // rockHD tak terbaca (tile 63 m) dan kerucut tetap massa cokelat datar
    // ~60% frame walau sudah tajam (lens-off). Yang terbaca di jarak itu:
    // (a) 4 PITA STRATA horizontal (silinder terbuka, 0,35 m di depan
    // permukaan lereng r(y)=40-32y/55, warna selang-seling gelap/terang);
    // (b) 7 JURANG gelap vertikal mengikuti lereng (pola grup-azimuth yang
    // sama seperti rivulet: rotation.x -0,527 = kemiringan lereng);
    // (c) 8 BONGKAH besar di lereng (memecah siluet mulus + memberi relief).
    // Semua parented ke this.volcano (ikut collapse + tersembunyi di cutaway).
    for (const [yc, rTop, rBot, col] of [
      [14, 30.7, 33.0, "#2e2118"], [24, 24.9, 27.2, "#7a5f42"],
      [34, 19.1, 21.4, "#241a12"], [44, 13.3, 15.6, "#8a6a48"],
    ] as const) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop + 0.35, rBot + 0.35, 4, 32, 1, true),
        lam(`strataKrak${yc}`, () => ({ color: col })));
      band.position.y = yc; band.castShadow = true; band.receiveShadow = true; this.volcano.add(band);
    }
    for (const azDeg of [10, 30, 55, 80, 130, 200, 300]) {
      const g2 = new THREE.Group();
      g2.rotation.y = (azDeg * Math.PI) / 180;
      const gul = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 0.5), M.rockDark);
      gul.position.set(0, 30, 22.65); gul.rotation.x = -0.527; gul.castShadow = true; g2.add(gul);
      this.volcano.add(g2);
    }
    for (const [azDeg, yb, br, bh] of [
      [25, 18, 2.5, 5], [45, 26, 3, 6], [70, 15, 2, 4], [120, 30, 3.5, 7],
      [200, 22, 2.5, 5], [290, 18, 3, 6], [330, 32, 2, 4.5], [55, 38, 2.5, 5],
    ] as const) {
      const a = (azDeg * Math.PI) / 180, rr = 40 - (32 * yb) / 55;
      const boulder = new THREE.Mesh(new THREE.ConeGeometry(br, bh, 8), M.rockDark);
      boulder.position.set(Math.sin(a) * rr, yb + bh / 2 - 1, Math.cos(a) * rr);
      boulder.castShadow = true; boulder.receiveShadow = true; this.volcano.add(boulder);
    }
    // ---- D6: aliran lava di lereng kerucut (aksen jenuh f584 + S4a) ----
    // 3 rivulet oranye mengikuti garis lereng (tenggelam 0,4 m di permukaan
    // kerucut) di sisi tenggara (az 20/35/50° — menghadap kamera S3b/S4a,
    // terverifikasi NDC). Hanya shot erupsi 3-8 (update()); parented ke
    // this.volcano jadi tersembunyi otomatis di cutaway S4b.
    for (const azDeg of [20, 35, 50]) {
      const g2 = new THREE.Group();
      g2.rotation.y = (azDeg * Math.PI) / 180;
      const riv = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 30, 6),
        new THREE.MeshBasicMaterial({ color: azDeg === 35 ? "#ffb03a" : "#ff7a26" })); // D7: rivulet tengah (az 35, paling menghadap S3b) lebih terang — gradasi panas
      riv.position.set(0, 35, 20.0); riv.rotation.x = -0.527; g2.add(riv);
      this.lavaRivulets.add(g2);
    }
    this.volcano.add(this.lavaRivulets);
    R.add(this.volcano);

    // ---- ash plume: SATU kolom asap kontinu (D6) ----
    // D5b (14 bola + filler + jitter) tetap terbaca sebagai tumpukan bola
    // diskret (tiap bola punya siluet + pola tekstur sendiri). Kini satu
    // LatheGeometry berprofil bergelombang (kolom asap memanjang, siluet
    // kontinu) + 3 puff mahkota besar yang saling tumpang-tindih di puncak.
    // Koordinat LOKAL (dasar y=0 = kawah); grup plume diposisikan di y=56
    // dan diskalakan utuh oleh envelope erupsi di update().
    this.plumeMat = new THREE.MeshBasicMaterial({ map: rep(smokeHD(7, { lit: "#d8c8a8", mid: "#8a7a68", shade: "#33291f" }), 3, 4), transparent: true, opacity: 0.0, depthWrite: false }); // D7: palet asap lebih terang + rep (3,4) — kolom f584 "kaus kaki" halus karena tekstur (2,3) terlalu besar/pudar
    const plumePts: [number, number][] = [
      [6.5, 0], [8.0, 5], [9.5, 12], [11.0, 20], [12.5, 28], [12.0, 36],
      [13.5, 44], [13.0, 52], [14.0, 60], [13.0, 67], [11.5, 72], [9.0, 76], [5.0, 78.5], [0.5, 79.5],
    ];
    const plumeCol = new THREE.Mesh(
      new THREE.LatheGeometry(plumePts.map(([a, b]) => new THREE.Vector2(a, b)), 20), this.plumeMat);
    plumeCol.frustumCulled = false; this.plumeBalls.push(plumeCol); this.plume.add(plumeCol);
    for (const [x, y, z, r] of [[-6, 66, 2, 13], [7, 70, -3, 14], [0, 74, 3, 12]] as const) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), this.plumeMat);
      puff.position.set(x, y, z); puff.scale.set(1.25, 0.55, 1.25); puff.frustumCulled = false;
      this.plumeBalls.push(puff); this.plume.add(puff);
    }
    this.plume.position.y = 56;
    R.add(this.plume);

    // ---- Anak Krakatau: small new cone in the sea west of the island, grows in shot 9 ----
    // Placed at (-38, 32): clear of the old cone from the shot-1/9 callback wide
    // (v3 probe: the old (28, -20) spot sat behind the cone from that camera).
    const anakCone = new THREE.Mesh(new THREE.ConeGeometry(9, 11, 20), M.anakRock);
    anakCone.position.y = 5.5; anakCone.castShadow = true; this.anak.add(anakCone);
    const anakRim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.7, 8, 16), M.rockDark);
    anakRim.rotation.x = Math.PI / 2; anakRim.position.y = 11; this.anak.add(anakRim);
    const anakLava = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), new THREE.MeshBasicMaterial({ color: "#ff8a2a" })); // D5b: r 1.4 -> 2.2 — lava Anak terbaca di S9c
    anakLava.rotation.x = -Math.PI / 2; anakLava.position.y = 11.1; this.anak.add(anakLava);
    const anakSand = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 1.5, 20), M.sand);
    anakSand.position.y = 0.4; this.anak.add(anakSand);
    this.anak.position.set(-38, -0.6, 32);
    R.add(this.anak);

    // ---- lighthouse on the rocky cape at (66, 0, 44) — Pak Darma's post ----
    // (white tower + red band, gallery + lamp room with a glowing lamp, rotating
    // beam; the lamp stays lit through the night shots — the story's anchor)
    const LH: [number, number, number] = [66, 0, 44];
    // D6: M.capeRock (bukan M.rockDark — lereng foreground f498/f950/f1456
    // datar karena tile rockDark ~16 m di batu kecil).
    for (const [dx, dz, r, h] of [[-3.5, 2.5, 4, 3], [3, 3, 3.2, 2.4], [0.5, -3.5, 3.6, 2.8]] as const) {
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), M.capeRock);
      rock.position.set(dx, h / 2 - 0.4, dz); rock.castShadow = true; this.lighthouse.add(rock);
    }
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 2, 16), M.capeRock);
    mound.position.y = 1; mound.castShadow = true; this.lighthouse.add(mound);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.9, 12.5, 16), M.lightWhite);
    tower.position.y = 8.25; tower.castShadow = true; this.lighthouse.add(tower);
    // red band: must clear the tapering tower (r ~2.54 at y 6.9, ~2.38 at y 9.1)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.75, 2.2, 16), M.lightRed);
    band.position.y = 8; band.castShadow = true; this.lighthouse.add(band);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.5, 16), M.metal);
    gallery.position.y = 14.7; gallery.castShadow = true; this.lighthouse.add(gallery);
    // D5b: bounce disc di bawah galeri — bawah galeri f268 LUBANG HITAM
    // (M.metal dalam bayangan, tanpa bounce). Disc menghadap bawah, map halo
    // hangat #a8906c, opacity 0,95.
    const galBounce = new THREE.Mesh(new THREE.CircleGeometry(2.9, 24),
      new THREE.MeshBasicMaterial({ map: haloTex(), color: "#a8906c", transparent: true, opacity: 0.95 }));
    galBounce.rotation.x = Math.PI / 2; galBounce.position.y = 14.42; this.lighthouse.add(galBounce);
    // D5b: lentera gantung Kenney di bawah galeri (2.2, 13.9, 0.8) + tali +
    // core hangat r 0,1 #ffd98a; + lentera di ATAS galeri (-1.8, 14.95, 1.2,
    // terlihat S1b); + pennant merah (-2.2, 15.7, 1.4) sebagai aksen jenuh
    // f103/f268 (standar JRENG L).
    const galLantern = kitClone(kit, "lantern", 0.8);
    if (galLantern) { galLantern.position.set(2.2, 13.9, 0.8); this.lighthouse.add(galLantern); }
    const galRope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), M.rockDark);
    galRope.position.set(2.2, 14.25, 0.8); this.lighthouse.add(galRope);
    const galCore = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: "#ffd98a" }));
    galCore.position.set(2.2, 13.9, 0.8); this.lighthouse.add(galCore);
    // D6b: glow lentera gantung — di f103 ia hanya titik kuning kecil di tepi;
    // sprite halo hangat membuatnya jadi aksen terang yang terbaca.
    const galGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: "#ffd98a", transparent: true, opacity: 0.85, depthWrite: false }));
    galGlow.scale.setScalar(1.6); galGlow.position.set(2.2, 13.9, 0.8); this.lighthouse.add(galGlow);
    const topLantern = kitClone(kit, "lantern", 0.8);
    if (topLantern) { topLantern.position.set(-1.8, 14.95, 1.2); this.lighthouse.add(topLantern); }
    const penPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 4), M.wood);
    penPole.position.set(-2.2, 15.7, 1.4); this.lighthouse.add(penPole);
    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4),
      lam("pennantKrak", () => ({ color: "#b03a2e", side: THREE.DoubleSide })));
    pennant.position.set(-1.9, 15.9, 1.4); pennant.rotation.y = 0.2; this.lighthouse.add(pennant);
    // D6b: pennant KUNING di sisi berlawanan (aksen hue f103/f268 — frame
    // didominasi amber + putih + atap gelap; kuning menambah keluarga hue).
    const penPole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 4), M.wood);
    penPole2.position.set(2.3, 15.7, 1.2); this.lighthouse.add(penPole2);
    const pennant2 = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4),
      lam("pennantYellowKrak", () => ({ color: "#e8a81c", side: THREE.DoubleSide })));
    pennant2.position.set(2.0, 15.9, 1.2); pennant2.rotation.y = -0.2; this.lighthouse.add(pennant2);
    // D4: shell was a flat MeshBasicMaterial #ffe9a8 (bypassed lam/shade/
    // paint/lights/grade entirely) + an HDR core (4.0,3.0,1.2) that blew the
    // whole room out to one pale-yellow disc. Now: lam() warm lamp glass
    // (textured, glints, hot core band) + 6 real metal mullions, core down
    // to (1.6,1.15,0.4) so the room still glows via texture + halo, not a
    // blown-out disc. M.glass/glassTex NOT used here: blue-violet window
    // glass reads as unlit; a lit lamp needs warm amber.
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 12), M.lamp);
    lampRoom.position.y = 16.1; this.lighthouse.add(lampRoom);
    for (let k = 0; k < 6; k++) { // vertical mullions around the lamp room
      const a = (k / 6) * Math.PI * 2 + Math.PI / 12;
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), M.metal);
      mul.position.set(Math.cos(a) * 1.72, 16.1, Math.sin(a) * 1.72);
      mul.rotation.y = -a; this.lighthouse.add(mul);
    }
    const lampCore = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.4) }));
    lampCore.position.y = 16.1; this.lighthouse.add(lampCore);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 12), M.roofTile); // D6b: M.metal -> M.roofTile — atap piramida gelap datar ~25% frame f103/f268, kini genteng terakota bertekstur (selaras atap desa)
    roof.position.y = 18.1; roof.castShadow = true; this.lighthouse.add(roof);
    // stone steps up the mound to the tower door + the door itself (tower
    // radius ~2.83 at y 3, door faces +z toward the village; mound top is y=2)
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.8), M.rockDark);
      step.position.set(0, 0.18 + i * 0.45, 6.4 - i * 0.55); step.castShadow = true; this.lighthouse.add(step);
    }
    const lhDoor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.18), M.rockDark);
    lhDoor.position.set(0, 3.0, 2.8); this.lighthouse.add(lhDoor);
    this.lampHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1.0, 0.85, 0.5), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.lampHalo.position.y = 16.1; this.lampHalo.scale.setScalar(14); this.lampHalo.layers.set(NOINK);
    this.lighthouse.add(this.lampHalo);
    // rotating beam: cone with its apex at the lamp, sweeping the strait.
    // Kept thin and faint (v3 probe: a fat bright cone read as a pale blob
    // plastered on the volcano in the wide shots) and hidden from far cameras
    // (see update(): only within 100 m of the lamp).
    this.beamMat = new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 46, 20, 1, true), this.beamMat);
    beam.rotation.z = Math.PI / 2; beam.position.x = 23; beam.layers.set(NOINK);
    this.beamPivot.position.y = 16.1; this.beamPivot.add(beam); this.lighthouse.add(this.beamPivot);
    this.lighthouse.position.set(...LH);
    R.add(this.lighthouse);

    // ---- magma cutaway (shot 4, second angle): the mountain split open ----
    // Back half of the cone (open side faces the S4b camera at azimuth CUT_AZ)
    // + a trapezoid magma cross-section (the mountain's own glowing inside) +
    // a flattened magma chamber at its foot. NO board, NO paper diagram —
    // the cut IS the world (QA-PISA-V2 shot-8 lesson: a board at the frame
    // edge reads as a defect, not a diagram).
    const halfCone = new THREE.Mesh(new THREE.CylinderGeometry(8, 40, 55, 32, 1, true, 2.09, Math.PI), M.rockCut);
    halfCone.position.y = 27.5; halfCone.castShadow = true; this.cutaway.add(halfCone);
    const trap = new THREE.Shape();
    trap.moveTo(-38, 0); trap.lineTo(38, 0); trap.lineTo(8, 53); trap.lineTo(-8, 53); trap.closePath();
    const trapGeo = new THREE.ShapeGeometry(trap);
    { // ShapeGeometry UVs follow XY coords — remap to 0..1 so the texture fits
      const posA = trapGeo.attributes.position as THREE.BufferAttribute;
      const uvA = trapGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < posA.count; i++) uvA.setXY(i, (posA.getX(i) + 38) / 76, posA.getY(i) / 53);
    }
    // D9: the magma flows during the S4b cutaway — the texture scrolls in update()
    // (ctex is RepeatWrapping) and 5 bright bubbles rise along the trapezoid,
    // so the cut reads as living lava, not a painted triangle.
    this.magmaMat = new THREE.MeshBasicMaterial({ map: magmaTex(), side: THREE.DoubleSide });
    const magma = new THREE.Mesh(trapGeo, this.magmaMat);
    magma.rotation.y = CUT_AZ; this.cutaway.add(magma);
    for (let i = 0; i < 5; i++) {
      const bub = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.25) }));
      bub.visible = false; this.magmaBubbles.push(bub); this.cutaway.add(bub);
    }
    const chamber = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.5, 0.1) })); // D7: lebih hangat + lebih datar (dulu (1.6,0.7,0.2) putih menyilaukan, "telur")
    chamber.position.y = 7; chamber.scale.set(1.3, 0.3, 1); this.cutaway.add(chamber);
    this.cutaway.visible = false;
    R.add(this.cutaway);

    // ---- sound rings (shot 7): glowing rings expanding on the sea, to the horizon ----
    // Thin (3% of radius) and saturated orange — the v3 probe's fat beige bands
    // read as sandbars, not sound.
    for (let n = 0; n < 4; n++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 64), // D7: (0.97->0.94) kompromi — 6% terlalu tipis di S7b, 10% terlalu gemuk di S7a
        new THREE.MeshBasicMaterial({ color: "#ff9a2a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.4; ring.visible = false; ring.layers.set(NOINK);
      this.rings.push(ring); R.add(ring);
    }

    // ---- falling ash (shots 6 + 8) + sulphur veil over the dim sun (shot 8) ----
    const ashMat = new THREE.MeshBasicMaterial({ color: "#3a3230", transparent: true, opacity: 0.75 });
    for (let i = 0; i < 240; i++) { // D7: 48->240 butir + area dipersempit ke jalan desa S8b (x[-10,70] z[-10,50], y 5-30) — abu f1570 TIDAK ADA di 48 butir lama
      const sx = ((i * 37.7) % 80) - 10, sz = ((i * 61.3) % 60) - 10, sd = ((i * 13.1) % 25) / 25;
      this.ashSeeds.push([sx, sz, sd]);
      const flake = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), ashMat);
      flake.visible = false; this.ashfall.push(flake); R.add(flake);
    }
    // D9: ~20 extra flakes clustered in a 3 m radius around (60,50) — Darma's
    // palm in S8a — so the ash is DENSE where his hand catches it (the 240
    // scattered flakes left the palm nearly empty). Harmless in S6 (the
    // cluster is out of the S6a frame).
    for (let i = 0; i < 20; i++) {
      const sx = 60 + ((i * 7.3) % 6) - 3, sz = 50 + ((i * 11.7) % 6) - 3, sd = ((i * 17.9) % 25) / 25;
      this.ashSeeds.push([sx, sz, sd]);
      const flake = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), ashMat);
      flake.visible = false; this.ashfall.push(flake); R.add(flake);
    }
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(760, 760),
      new THREE.MeshBasicMaterial({ color: "#8a6a35", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.veil.rotation.x = -Math.PI / 2; this.veil.position.y = 150; this.veil.visible = false; this.veil.layers.set(NOINK);
    R.add(this.veil);

    // ---- beach village: 7 houses (wall box + thatch prism roof) on the +z shore ----
    const houseSpots: [number, number, number][] = [
      [52, 6, 0.3], [56, -8, -0.4], [48, 20, 0.9], [58, 14, -0.7], [44, 30, 0.2], [60, -18, 0.5], [50, -28, -0.2],
    ];
    for (const [i, [x, z, ry]] of houseSpots.entries()) {
      const h = new THREE.Group();
      // D5a: variasi material per rumah — rumah #2/#3 (paling tengah di
      // frame S9b) berdinding bata merah, rumah #0/#2 beratap genteng merah;
      // sisanya tetap plester + jerami. Aksen warna + tekstur di latar S9b.
      // D5b: genteng ke rumah #1/#4 juga (rumah tengah f1700 = #4 jerami,
      // masih kuning datar) — kini hanya #3/#5/#6 yang jerami.
      const wallMat = (i === 2 || i === 3) ? M.wallBrick : M.wall;
      const roofMat = (i === 0 || i === 1 || i === 2 || i === 4) ? M.roofTile : M.thatch;
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3, 3.6), wallMat);
      body.position.y = 1.5; body.castShadow = true; h.add(body);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 3.4, 2.2, 4), roofMat);
      roof.position.y = 4.1; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.85); roof.castShadow = true; h.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 0.15), M.rockDark);
      door.position.set(0, 0.9, 1.85); h.add(door);
      // windows with white trim + dark glass (v3 walls were blank boxes)
      for (const wx of [-1.25, 1.25]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.06), M.trim);
        trim.position.set(wx, 1.75, 1.83); h.add(trim);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.08), M.glass);
        win.position.set(wx, 1.75, 1.85); h.add(win);
      }
      h.position.set(x, 0, z); h.rotation.y = ry + Math.PI;
      this.village.add(h);
    }
    // village fence along the beach front (z=36) + a clothesline by house (48,20)
    for (let x = 42; x <= 62; x += 2.5) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 6), M.wood);
      post.position.set(x, 0.55, 36); this.village.add(post);
    }
    for (const ry2 of [0.85, 1.05]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.09, 0.09), M.wood);
      rail.position.set(52, ry2, 36); this.village.add(rail);
    }
    // D5a: jemuran kedua di (52,40) — jemuran pertama (47.5,24) di luar frame
    // S9b; yang kedua membawa 3 kain warna (merah/biru/kuning) ke latar S9b.
    const mkClothesline = (cx: number, cz: number) => {
      const jm = new THREE.Group();
      for (const px of [cx - 2.5, cx + 2.5]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), M.wood);
        pole.position.set(px, 1.1, cz); jm.add(pole);
      }
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5, 4), M.rockDark);
      line.rotation.z = Math.PI / 2; line.position.set(cx, 2.05, cz); jm.add(line);
      const cols = ["#c96a5a", "#5a7ab0", "#e8d27a"];
      for (let i = 0; i < 3; i++) {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9),
          lam("clothKrak" + i, () => ({ color: cols[i], side: THREE.DoubleSide })));
        cloth.position.set(cx - 1.5 + i * 1.5, 1.6, cz); cloth.rotation.y = 0.15 * (i - 1); jm.add(cloth);
      }
      this.village.add(jm);
    };
    mkClothesline(47.5, 24);
    mkClothesline(52, 40);
    R.add(this.village);

    // D5b: bushHD() — semak berdaun (batang + 6 bola dedaunan hijau dalam
    // bervariasi + 1 bola bawah gelap) menggantikan kitClone plant_bush /
    // plant_bushDetailed — model Kenney itu bola hijau polos (blob 3-bola di
    // f950/f1796). s ≈ tinggi semak (m).
    const bushHD = (s: number) => {
      const b = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6), M.wood);
      trunk.position.y = 0.25; b.add(trunk);
      const greens = ["#2e7d32", "#388e3c", "#1b5e20", "#43a047", "#33691e", "#2e7d32"];
      const leafSpots: [number, number, number, number][] = [
        [0, 0.75, 0, 0.5], [0.38, 0.62, 0.12, 0.38], [-0.36, 0.64, -0.14, 0.4],
        [0.12, 0.95, -0.18, 0.36], [-0.14, 0.92, 0.2, 0.34], [0.05, 0.6, 0.34, 0.36],
      ];
      for (let i = 0; i < 6; i++) {
        const [x, y, z, rr] = leafSpots[i];
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(rr, 10, 8),
          lam("bushLeafKrak" + i, () => ({ color: greens[i] })));
        leaf.position.set(x, y, z); b.add(leaf);
      }
      const dark = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8),
        lam("bushLeafDarkKrak", () => ({ color: "#14301a" })));
      dark.position.set(0, 0.42, 0); b.add(dark);
      b.scale.setScalar(s);
      return b;
    };

    // ---- beach scatter: pebbles, driftwood, grass tufts (no more empty sand) ----
    const pebbleSpots: [number, number, number][] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i * 2.399) % (Math.PI * 2), d = 44 + (i * 7.3) % 14;
      pebbleSpots.push([Math.cos(a) * d, 0, Math.sin(a) * d]);
    }
    for (const [x, , z] of pebbleSpots) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.25 + (x % 1) * 0.1 + 0.2, 8, 6), M.rockDark);
      p.scale.y = 0.55; p.position.set(x, 0.05, z); R.add(p);
    }
    // D5b: driftwood dipindah — yang terakhir (58,28) r=64,5 mengapung di laut;
    // kini semua r<58 (terakhir (48,32) r=57,6).
    for (let i = 0; i < 5; i++) {
      const dw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.3), M.wood);
      dw.position.set(30 + i * 4.5, 0.1, 40 - i * 2); dw.rotation.y = i * 1.1; dw.castShadow = true; R.add(dw);
    }
    // D5b: bushHD() ganti kitClone plant_bush/plant_bushDetailed (blob polos);
    // koordinat D5b: (62,26)->(53,21), (58,-26)->(50,-22), (52,34)->(46,30) —
    // ketiganya r>58 = mengapung di laut (C2 §8).
    for (const [x, z, hh] of [[-20, 44, 1.2], [20, 46, 1.5], [-48, -6, 1.1],
      [38, 32, 1.0], [58, 18, 1.3], // D9: (46,30) DELETED — it sat ON Darma's S3b run path (40,32)->(48,26) and 5.3 m dead ahead of the S3b camera at f580, eating ~25% of the frame + hiding 2 villagers; (38,32) stays (left edge, verify in the D9 S3b start still)
      [44, -32, 1.2], [-52, 20, 1.4], [50, -22, 1.0], [30, 38, 1.2]] as const) {
      const o = bushHD(hh);
      o.position.set(x, 0, z); R.add(o);
    }

    // ---- warning bell + post (60.5, 0, 46.5) and telescope tripod (61, 0, 50.5) ----
    {
      const bell = new THREE.Group();
      for (const sx of [-0.9, 0.9]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), M.wood);
        post.position.set(sx, 1.6, 0); post.castShadow = true; bell.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.16), M.wood);
      beam.position.y = 3.1; bell.add(beam);
      // D6: profil lonceng D5b terbaca KUBAH di atas PIRING PUTIH (rim torus
      // #ffe9b0 unlit + tube tebal menonjol di luar bibir) + streak putih
      // melayang. Perbaiki: profil berpinggang + flare lebih sempit (lebih
      // tinggi dari lebar), rim KUNINGAN tipis tersembunyi di bawah bibir
      // (M.brass, bukan Basic putih), streak DIHAPUS — kilau dari specular
      // Phong M.brass (shininess 120) yang asli.
      const bellPts = [[0.02, 0.45], [0.07, 0.44], [0.12, 0.40], [0.16, 0.32], [0.15, 0.22], [0.12, 0.12], [0.14, 0.0], [0.20, -0.12], [0.30, -0.24], [0.42, -0.34], [0.49, -0.41], [0.49, -0.45]]
        .map(([a, b]) => new THREE.Vector2(a, b));
      // D8: the bell + rim + rope hang from a swing group pivoting at the beam (y=3.1),
      // so update() can swing them in phase with Darma's pull (bellPullAt).
      const bellSwing = new THREE.Group();
      bellSwing.position.y = 3.1; bell.add(bellSwing); this.bellSwing = bellSwing;
      const bellMesh = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 16), M.brass);
      bellMesh.position.y = 2.6 - 3.1; bellMesh.castShadow = true; bellSwing.add(bellMesh);
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 16), M.brass);
      rim2.rotation.x = Math.PI / 2; rim2.position.y = 2.2 - 3.1; bellSwing.add(rim2);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), lam("ropeKrak", () => ({ color: "#a08055" }))); // D7: tali 0.03->0.05 + cokelat terang (dulu M.rockDark tipis, tak terbaca di f950)
      rope.position.set(-0.3, 1.5 - 3.1, 0); bellSwing.add(rope); // D5b: tali geser x 0 -> -0,3 (ke arah Darma); D8: Darma pindah ke (60.0,46.5) — tangannya mendarat TEPAT di tali ini (x=60.2)
      // D5b: lentera gantung di balok lonceng (aksen hangat f498).
      const bellLantern = kitClone(kit, "lantern", 0.7);
      if (bellLantern) { bellLantern.position.set(0.75, 2.85, 0); bell.add(bellLantern); }
      // D5a: bendera merah kecil di tiang lonceng — aksen merah di ketinggian
      // yang memecah langit biru S9b (lonceng ~7 m dari kamera S9b).
      // D5b: bendera + tiang pindah ke sisi BARAT (-0,9/-1,28) + besar
      // 0,85x0,55 — di timur ia terpotong frame S9b; barat masuk frame S9b
      // dan tetap terlihat S5b. (Tiang ikut pindah — kalau tidak, bendera melayang.)
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 4), M.wood);
      flagPole.position.set(-0.9, 3.5, 0); bell.add(flagPole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55),
        lam("flagKrak", () => ({ color: "#b03a2e", side: THREE.DoubleSide })));
      flag.position.set(-1.28, 3.72, 0); flag.rotation.y = -0.15; bell.add(flag);
      bell.position.set(60.5, 0, 46.5); R.add(bell);
      const scope = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 6), M.wood);
        leg.position.set(Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35);
        leg.rotation.z = Math.cos(a) * 0.35; leg.rotation.x = -Math.sin(a) * 0.35;
        scope.add(leg);
      }
      // D5a (3 Des, QA baseline temuan #1 — REVERT v1/r2): teropong KEMBALI
      // ke (61,0,50.5) + tabung utara-selatan (rotation.x) seperti v1 —
      // elemen emas di kanan frame S9a. eye/rim dd81d63 DIHAPUS (diposisikan
      // untuk tabung barat-timur; di orientasi v1 keduanya melayang di luar
      // sumbu tabung). VISIBILITAS PER-SHOT (update()): hanya S9a
      // (f1626-1674) — dari kamera S9b teropong ini 4,6 m jauhnya, NDC
      // (-0,01,-0,33): tabung kuningan blur raksasa di depan Darma + kid
      // (f1700 tidak pernah di-render di v1/r2, cacat ini belum pernah
      // tertangkap); di S9c ia mengapung di tengah laut (d2-report-r2:168).
      // D5b: tabung diperpendek (1,7->1,2 m) + dimiringkan ke WNW (dir
      // -0,93,0,10,-0,35 ≈14° off sumbu pandang S9a) — foreshortened, bukan
      // batang emas full-length; + eyepiece timur + cincin objektif barat.
      // Ujung +Y tabung (r 0,12, sempit) menghadap timur (eyepiece), ujung
      // -Y (r 0,15, lebar) menghadap barat (objektif, ke arah Anak).
      const scopeDir = new THREE.Vector3(-0.93, 0.10, -0.35).normalize();
      const scopeEast = scopeDir.clone().negate();
      const tubeC = new THREE.Vector3(0, 1.6, 0);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.2, 10), M.brass);
      tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), scopeDir);
      tube.position.copy(tubeC); scope.add(tube);
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 8), M.brass);
      eye.quaternion.copy(tube.quaternion);
      eye.position.copy(tubeC).addScaledVector(scopeEast, 0.7); scope.add(eye);
      const objRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 16),
        new THREE.MeshBasicMaterial({ color: "#ffe9b0" }));
      objRim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), scopeEast);
      objRim.position.copy(tubeC).addScaledVector(scopeDir, 0.58); scope.add(objRim);
      scope.position.set(61, 0, 50.5); R.add(scope); this.scope = scope;
    }

    // ---- boats in the water: scale reference for the wave (D1 S5a rework) ----
    // v1 put them at the frame edges at f857 (ndc -0.83 / +0.99 — the push-in
    // walks them out) and end-on (yaw 0.4/-0.7 aligns the 6.3 m hull with the
    // view axis, so they read ~2% tall). New: centred (ndc ~+/-0.35 at f857),
    // BROADSIDE (yaw ~+/-1.3 — the hull lies across the view, full length
    // readable), first boat painted RED (complementary accent, Hukum 3), each
    // with a soft contact shadow glued to the water (y -0.35, follows x/z).
    // Other shots are unaffected: the boats were out of frame there already.
    const boatShadowMat = new THREE.MeshBasicMaterial({ map: boatShadowTex(), transparent: true, depthWrite: false, opacity: 0.5 });
    const foamMat = new THREE.MeshBasicMaterial({ color: "#eef8fa", transparent: true, opacity: 0.65, depthWrite: false }); // D5b: cincin busa perahu
    // D5a: perahu merah KETIGA di (-10,90) — dua perahu lama (z 118/132) hanya
    // terbaca di shot 5; yang baru masuk frame S9c (jarak ~140 m dari kamera
    // lepas pantai) + shot 1/2/7/10 sebagai aksen merah di laut.
    // D5b: perahu merah (-10,90) skala 1,0 -> 1,5 + cincin busa putih
    // (ikut bobbing di update() via boatFoam) — di f1796 ia tak terbaca.
    for (const [x, z, ry, red, sc] of [[8, 118, 1.25, true, 1.0], [-10, 132, -1.35, false, 1.0], [-10, 90, 1.1, true, 1.5]] as const) {
      const o = kitClone(kit, "canoe", sc);
      if (!o) continue;
      if (red) {
        o.traverse((m) => {
          const mm = m as THREE.Mesh;
          if (mm.isMesh && mm.material) {
            const c = (mm.material as THREE.MeshLambertMaterial).clone();
            c.color.set("#c14a30"); mm.material = c; // D9: merah kano DITERANGKAN (#b03a2e->#c14a30, JRENG — D8 terbaca cokelat kusam)
          }
        });
      }
      o.position.set(x, 0, z); o.rotation.y = ry; R.add(o); this.seaBoats.push(o);
      const sh = new THREE.Group();
      const shM = new THREE.Mesh(new THREE.CircleGeometry(1, 24), boatShadowMat);
      shM.rotation.x = -Math.PI / 2; shM.scale.set(1.2 * sc, 3.5 * sc, 1);
      sh.add(shM); sh.position.set(x, -0.35, z); sh.rotation.y = ry; R.add(sh);
      this.seaBoatShadows.push(sh);
      const foamG = new THREE.Group();
      const foam = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 24), foamMat);
      foam.rotation.x = -Math.PI / 2; foam.scale.set(1.5 * sc, 4.2 * sc, 1); foamG.add(foam);
      foamG.position.set(x, -0.15, z); foamG.rotation.y = ry; R.add(foamG); this.boatFoam.push(foamG);
    }

    // D8: the push-boat (S4a) — a fourth canoe on the south beach, posed by update()
    // (z follows pushBoatZ, bow south into the water). Hidden in every other shot.
    const pb = kitClone(kit, "canoe", 1.0);
    if (pb) { pb.position.set(10, 0, 50); pb.rotation.y = 0.15; R.add(pb); this.pushBoat = pb; }

    // ---- distant ships on the horizon + far islets (depth layers for the wides) ----
    for (const [x, z, s, ry] of [[-190, 250, 1.6, 0.6], [230, -120, 1.4, -2.2]] as const) {
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 3), M.hull);
      hull.position.y = 1.1; ship.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 7, 6), M.wood);
      mast.position.y = 5; ship.add(mast);
      for (const [sx, sy] of [[0, 5.5], [0, 4.2]] as const) {
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), M.sail);
        sail.position.set(sx, sy, 0.2); ship.add(sail);
      }
      ship.position.set(x, -0.4, z); ship.scale.setScalar(s); ship.rotation.y = ry; R.add(ship);
    }
    for (const [x, z, r2, h2] of [[-230, -60, 18, 10], [250, 140, 14, 8]] as const) {
      const islet = new THREE.Mesh(new THREE.ConeGeometry(r2, h2, 12), M.rockDark);
      islet.position.set(x, h2 / 2 - 1, z); R.add(islet);
    }
    // D5b: 2 sea stack (tebing latar tsunami) — lapis latar S5a di belakang gelombang.
    // D7a-bis: disembunyikan di luar shot 5 (update()) — stack (-55,235) TEPAT
    // di tengah frame f1346 (NDC x +0,12, y +0,18..+0,69) dan terbaca sebagai
    // TRAPESIUM ABU raksasa = "kerucut palsu" yang dituduhkan ke tree_cone D7.
    for (const [x, z] of [[-55, 235], [55, 240]] as const) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(6, 11, 38, 12), M.rockDark);
      stack.position.set(x, 18, z); R.add(stack); this.seaStacks.push(stack);
    }

    // ---- bird flock: dark chevrons high over the strait ----
    // D5a: sayap 0,9 -> 1,6 m + 3 ekor RENDAH (y 34-54, sektor barat) —
    // kawanan lama (y 64-78, z 80-140) ~30° di atas garis pandang S9a/S9b,
    // di luar/tepian frame fov 46-60. Posisi rendah dihitung dari kamera S9a
    // (bearing -70°..-120°, elev 10-18°) — masuk frame S9a + S9c, 1 ekor S9b.
    {
      const birdMat = new THREE.MeshBasicMaterial({ color: "#26262e" });
      const spots: [number, number, number][] = [
        [-60, 72, 90], [-40, 68, 110], [-20, 76, 80], [0, 70, 120], [25, 78, 95],
        [45, 66, 130], [60, 74, 85], [-75, 64, 140], [80, 70, 110],
        [-114, 42, 16], [-135, 34, 104], [-105, 54, -37],
        // D7a: +4 burung tinggi — langit f1985 (barat-laut) + f1346 (selatan)
        // + f1906 (utara) masih kosong di antara awan.
        [-150, 90, -80], [-80, 100, -150], [30, 95, 160], [60, 110, -140],
      ];
      for (const [x, y, z] of spots) {
        const b = new THREE.Group();
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.4), birdMat);
          wing.position.x = s * 0.75; wing.rotation.z = s * 0.5; b.add(wing);
        }
        b.position.set(x, y, z); b.rotation.y = (x * 0.7) % 1.2; this.birds.add(b);
      }
      R.add(this.birds);
    }

    // ---- storm debris on the beach (shots 5-8): broken planks, barrels, upturned canoe ----
    {
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.35), M.wood);
        p.position.set(40 + i * 3.4, 0.12, 42 - (i % 3) * 5); p.rotation.set(0.1 * i, i * 0.9, 0.12 * (i % 2 ? 1 : -1));
        this.debris.add(p);
      }
      for (const [x, z] of [[48, 38], [56, 30]] as const) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 10), M.wood);
        barrel.position.set(x, 0.55, z); barrel.rotation.z = Math.PI / 2 - 0.15; this.debris.add(barrel);
      }
      const up = kitClone(kit, "canoe", 1.0);
      if (up) { up.position.set(46, 0.5, 44); up.rotation.set(Math.PI, 0.4, 0); this.debris.add(up); }
      this.debris.visible = false;
      R.add(this.debris);
    }

    // ---- D5b: floating foreground debris for the tsunami (shot 5) ----
    // 3 papan + 1 tong + 1 kano terbalik di laut depan gelombang (x -15..15,
    // z 80-130) — lapis foreground S5a; bobbing + visibilitas di update().
    // D6 (JRENG f857): material aksen jenuh — dipakai fgDebris + props lonceng.
    const redMat = lam("redAccentKrak", () => ({ color: "#b03a2e" }));
    const orangeMat = lam("orangeAccentKrak", () => ({ color: "#d97b29" }));
    const yellowMat = lam("yellowAccentKrak", () => ({ color: "#e8b81c" })); // D6b: kuning (buoy + tutup peti)
    {
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.35), i === 1 ? orangeMat : M.wood);
        p.position.set(-12 + i * 11, 0.12, 88 + (i % 2) * 22); p.rotation.set(0.1 * i, i * 0.9, 0.12 * (i % 2 ? 1 : -1));
        this.fgDebris.add(p);
      }
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 10), redMat);
      barrel.position.set(8, 0.55, 112); barrel.rotation.z = Math.PI / 2 - 0.15; this.fgDebris.add(barrel);
      const up = kitClone(kit, "canoe", 1.0);
      if (up) {
        up.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh && mm.material && !Array.isArray(mm.material)) { const c = (mm.material as THREE.MeshLambertMaterial).clone(); c.color.set("#c14a30"); mm.material = c; } }); // D9: #b03a2e->#c14a30 (kano terbalik, JRENG)
        up.position.set(-4, 0.5, 122); up.rotation.set(Math.PI, 0.4, 0); this.fgDebris.add(up);
      }
      // D6b: 2 buoy KUNING (aksen hue f857 — colorful 68,9, kurang 1,1 dari
      // 70; kuning belum ada di laut foreground). Posisi terverifikasi NDC
      // IN hanya di f857 (kiri + kanan-tengah laut depan).
      for (const [x, z] of [[14, 100], [-14, 105]] as const) {
        const buoy = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.7, 10), yellowMat);
        buoy.position.set(x, 0.35, z); this.fgDebris.add(buoy);
        const buoyTop = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 6), redMat);
        buoyTop.position.set(x, 0.85, z); this.fgDebris.add(buoyTop);
      }
      this.fgDebris.visible = false;
      R.add(this.fgDebris);
    }

    // ---- D5b: props per frame (f498/f950/f584/f1796/f1456) ----
    const mkCrate = (x: number, z: number, s = 1) => {
      const c = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), M.wood);
      box.position.y = 0.45; box.castShadow = true; c.add(box);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.94), M.rockDark);
      lid.position.y = 0.92; c.add(lid);
      c.position.set(x, 0, z); c.rotation.y = (x * 7 + z * 3) % 1.2; c.scale.setScalar(s); R.add(c);
    };
    const mkBarrel = (x: number, z: number) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 10), M.wood);
      b.position.set(x, 0.55, z); b.castShadow = true; R.add(b);
    };
    mkCrate(61.8, 49.8); // f498: peti di samping teropong
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 8, 16), M.wood); // f498: gulungan tali
    coil.rotation.x = Math.PI / 2; coil.position.set(64.8, 0.12, 50.2); R.add(coil);
    mkBarrel(62.3, 44.8); mkCrate(57.5, 44.2); // f950: tong + peti dekat lonceng
    mkCrate(50, 42); mkCrate(57, 39); mkBarrel(55, 43); // f584: peti + tong dekat warga lari
    mkBarrel(68, 40); mkBarrel(70, 44); mkCrate(66, 38); // f1796: tong + peti di kaki mercusuar
    const cart = kitClone(kit, "cart", 1.0); // f1456: gerobak Kenney di desa
    // D7a-bis: (50,30)->(56,32) — gerobak lama TEPAT di garis pandang S10a ke
    // kid (NDC x -0,18, menutupi kid D7); di (56,32) keluar frame S10a
    // (x +2,02) dan tetap di luar frame S8a (x -2,20, sudah di luar sejak D7).
    if (cart) { cart.position.set(56, 0, 32); cart.rotation.y = 0.6; R.add(cart); }
    mkCrate(48, 32); mkCrate(53, 28); // f1456: 2 peti dekat gerobak
    // D6b: tong oranye (59,41) + peti merah (52,40) di pantai — posisi
    // terverifikasi NDC IN di f498/f950/f584/f393/f1700 (f584: peti merah di
    // pantai kanan-bawah; f498/f950: tong oranye di lereng/pantai kiri).
    const ob2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 10), orangeMat);
    ob2.position.set(59, 0.55, 41); ob2.castShadow = true; R.add(ob2);
    const rc2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), redMat);
    rc2.position.set(52, 0.45, 40); rc2.rotation.y = 0.4; rc2.castShadow = true; R.add(rc2);
    const rc2lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.94), lam("redLidKrak", () => ({ color: "#6e2318" })));
    rc2lid.position.set(52, 0.92, 40); rc2lid.rotation.y = 0.4; R.add(rc2lid);

    // ---- D6 (JRENG): aksen jenuh di dekat lonceng — posisi terverifikasi
    // NDC di f498/f950/f1456 (dan f393): tong merah (58.5,44.8) + peti
    // oranye (59.5,45.2) + peti oranye (60.5,50.5). Disembunyikan di shot 9
    // (update()): di S9b tong merah menutupi kaki Darma.
    const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 1.1, 10), redMat);
    rb.position.set(58.5, 0.55, 44.8); rb.castShadow = true; this.bellProps.add(rb);
    for (const [x, z] of [[59.5, 45.2], [60.5, 50.5]] as const) {
      const oc = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), orangeMat);
      oc.position.set(x, 0.45, z); oc.rotation.y = 0.5; oc.castShadow = true; this.bellProps.add(oc);
      // D6b: tutup peti (kotak oranye polos f950 terbaca datar di jarak dekat)
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.94), lam("orangeLidKrak", () => ({ color: "#8a4d1a" })));
      lid.position.set(x, 0.92, z); lid.rotation.y = 0.5; this.bellProps.add(lid);
    }
    R.add(this.bellProps);

    // ---- foreground bushes near the lighthouse mediums (low, off Darma's sightline) ----
    // D5b: 3 semak pindah ke atas mound (y=1,9) — posisi lama (71,57),(55,58),
    // (74,34) r 13-18 m dari sumbu menara = di luar mound, mengapung di
    // lereng/laut; posisi baru r 2,8-3,6 m = di atas mound (top y=2).
    for (const [x, z, hh] of [[68, 46, 1.6], [64, 41, 1.3], [69, 42, 1.5]] as const) {
      const o = bushHD(hh);
      o.position.set(x, 1.9, z); R.add(o);
    }

    // ---- canoes (Kenney) beached near the village + trees on the island edge ----
    // D5a: kano ke-4 MERAH di (28,46) — 3 kano lama di timur (x 50-58) di
    // belakang kamera S9a; yang baru di depan kamera S9a, dekat Darma,
    // sebagai aksen merah di pasir foreground.
    const canoeSpots: [number, number, number, boolean][] = [[54, 26, 0.5, false], [58, 2, -0.3, false], [50, -14, 1.1, false], [28, 46, 0.9, true]];
    for (const [x, z, ry, red] of canoeSpots) {
      const o = kitClone(kit, "canoe", 0.9);
      if (!o) continue;
      if (red) {
        o.traverse((m) => {
          const mm = m as THREE.Mesh;
          if (mm.isMesh && mm.material) {
            const c = (mm.material as THREE.MeshLambertMaterial).clone();
            c.color.set("#c14a30"); mm.material = c; // D9: merah kano DITERANGKAN (#b03a2e->#c14a30, JRENG)
          }
        });
      }
      o.position.set(x, 0.1, z); o.rotation.y = ry; R.add(o); this.canoes.push(o);
    }
    // D2 (tugas 5 — leafHD/scatter, F-10): pohon 4 -> 14. Sepuluh titik baru
    // di tepi pulau (r 40-56, di luar desa/pagar/kano), jenis + tinggi bervariasi.
    // Bukan di jalur kamera wide S1c/S3b (pohon lama di posisi yang sama sudah lolos).
    const treeSpots: [number, number, string, number][] = [
      [-44, 18, "tree_oak", 8], [40, -38, "tree_default", 7], [-38, -30, "tree_cone", 8], [46, -34, "tree_oak", 7],
      [-52, -12, "tree_default", 7], [-46, 30, "tree_oak", 8], [44, -34, "tree_cone", 9], [-20, -48, "tree_oak", 7],
      [24, -46, "tree_default", 8], [-56, 6, "tree_cone", 7], [54, 6, "tree_oak", 7], [14, 48, "tree_default", 7],
      [-8, 50, "tree_oak", 8], [34, 44, "tree_oak", 7], // D7a: tree_cone->tree_oak — di f1346 (S7b) prop ini TEPAT di garis pandang dan terbaca sebagai KERUCUT trapesium abu (kerucut asli 86° off-axis); pohon berdaun lebar terbaca sebagai pohon, bukan gunung palsu
    ]; // D5b: (52,-42)->(44,-34), (60,6)->(54,6), (-50,34)->(-46,30) — ketiganya r>60 = mengapung di laut; kini semua r<58
    for (const [x, z, kind, h] of treeSpots) {
      const o = kitClone(kit, kind, h);
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6; R.add(o);
    }
    // D5b: bushHD() + (52,34)->(46,30) — sama seperti scatter di atas.
    for (const [x, z] of [[-20, 44], [20, 46], [-48, -6], [38, 34]] as const) { // D7a: (46,30)->(38,34) — semak lama di garis pandang trio S10a baru
      const o = bushHD(1.4);
      o.position.set(x, 0, z); R.add(o);
    }
  }

  // D1 r5 (3 Des): REGRESI MATAHARI dari D3b — S5b dibalik jadi reverse shot
  // (kamera utara menghadap selatan, D3b r2 00:47) sementara shotSun MERATAKAN
  // arah pandang kamera SELURUH shot 5 [811,997): 31 sampel S5a (muka +z) +
  // 31 sampel S5b-baru (muka -z) SALING MENIADAKAN di sumbu z -> rata-rata
  // ~+x (0,998; 0,07) -> sunDir ~(0,977; 0,122; 0,174), ~80 derajat dari
  // sumbu pandang S5a -> matahari + halo KELUAR FRAME (r4 sun-zone 55 vs
  // r3 158; lum_mean 76,3 -> 62,5). S5b-lama menghadap +z jadi rata-rata
  // tetap +z dan matahari di frame. Perbaikan: rata-rata HANYA di jendela
  // lokal [f-30, f+30] di dalam shot — di dalam satu sub-shot kamera hanya
  // dolly/zoom (arah pandang TETAP, jadi matahari TETAP beku seperti dulu;
  // shot tanpa reverse TIDAK BERUBAH SAMA SEKALI), sementara di shot yang
  // membalik (S5) tiap sub-shot mendapat mataharinya sendiri. Cache per-shot
  // dihapus karena arah kini bergantung frame (dolly membuat jendela di
  // tengah sub-shot memberi hasil yang sama persis tiap frame).
  private shotSun(id: number, s: ShotDef, L: LightPreset, f: number) {
    let fx = 0, fz = 0, n = 0;
    const a = Math.max(s.a, f - 30), b = Math.min(s.b - 1, f + 30);
    for (let ff = a; ff <= b; ff += 3) {
      const c = camAt(id, ff), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], m = Math.hypot(x, z) || 1;
      fx += x / m; fz += z / m; n++;
    }
    if (!n) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], m = Math.hypot(x, z) || 1; fx = x / m; fz = z / m; n = 1; }
    fx /= n; fz /= n;
    const nn = Math.hypot(fx, fz) || 1; fx /= nn; fz /= nn;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    return new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L, f);
    // `dim` carries the light arc's dark beats (collapse gloom, dim red sun)
    const dim = s.dim ?? 1;
    // hookDark (rework, shot 1 ONLY): the noon sky blackens over the whole of
    // shot 1 (D9: t/2.0->t/8.02 — D8 saturated at 2 s, so the S1c wide at 5.8-8 s
    // still read blue + white clouds; now the sky MENGHITAM progressively
    // across S1a->S1b->S1c, and a smoke column grows with it, see below).
    // ashAt() is NOT touched (shared curve): at f=45 (t=1.5)
    // hookDark = smooth(0.1875) ≈ 0.09, so the hook starts bright and darkens.
    // Shot 2 is a flashback to May, so the cut back to a brighter sky is a time jump.
    const hookDark = id === 1 ? smooth(t / 8.02) : 0;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI * dim * (1 - 0.4 * hookDark);
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI * dim * (1 - 0.4 * hookDark);
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    // D7: override TONE LOKAL per sub-shot (Krakatau saja — preset shared
    // LIGHTS/LOOK TIDAK disentuh; TONE di-set ulang tiap frame di atas, jadi
    // override ini tidak bocor ke shot lain / video lain).
    if (id === 3 && f < 644) { // S3a f561 — lereng paling gelap (lum 54,7): sisi teduh diangkat
      // D7a: lift +0,02 / shade +0,04 — f498 tetap tergelap setelah lens-off (lum 69,3), tekstur ada tapi kontras rendah dalam bayangan; secukupnya, jangan cuci mood golden.
      TONE.uShadeCol.value.set(0.46, 0.33, 0.29); TONE.uShadeLift.value.set(0.10, 0.075, 0.055);
      TONE.uBounce.value.set(0.13, 0.06, 0.02); TONE.uTerm.value = 0.15; TONE.uSat.value = 1.25;
    } else if (id === 3) { // S3b f584 — kolom + kerucut
      // D7a: lift +0,02 / shade +0,04 (sama seperti S3a).
      TONE.uShadeCol.value.set(0.44, 0.31, 0.27); TONE.uShadeLift.value.set(0.09, 0.065, 0.05);
      TONE.uBounce.value.set(0.12, 0.06, 0.02); TONE.uTerm.value = 0.18; TONE.uSat.value = 1.25;
    } else if (id === 7 && f < 1541) { // S7a f1460 — frame paling muram (cf 44, range 102)
      TONE.uLitCol.value.set(1.6, 1.15, 1.05); TONE.uShadeCol.value.set(0.38, 0.27, 0.24);
      TONE.uBounce.value.set(0.10, 0.05, 0.02); TONE.uTerm.value = 0.12; TONE.uSat.value = 1.35;
    } else if (id === 8 && f < 1841) { // S8a f1672 — lereng + Darma
      TONE.uShadeCol.value.set(0.40, 0.28, 0.25); TONE.uShadeLift.value.set(0.08, 0.055, 0.04);
      TONE.uBounce.value.set(0.12, 0.06, 0.02); TONE.uTerm.value = 0.15;
    } else if (id === 10) { // S10 f1906/f1985 — closing golden
      TONE.uShadeCol.value.set(0.44, 0.31, 0.27); TONE.uShadeLift.value.set(0.09, 0.065, 0.045);
      TONE.uBounce.value.set(0.13, 0.065, 0.025); TONE.uTerm.value = 0.15; TONE.uSat.value = 1.25;
    }
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds ----
    // the ash sky blends in by ashAt(t) on `ash` shots (grey May smoke, the
    // darkened world) and clears again as ashAt falls in shot 9; shot 1
    // darkens only halfway (the noon sky blackening is the hook itself)
    const ashK = s.ash ? ashAt(t) : id === 1 ? ashAt(t) * 0.5 : 0;
    // hookDark joins the ash blend for the SKY only (see hookDark above)
    const skyK = Math.max(ashK, hookDark * 0.9);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => {
      this.tmpC1.set(h); this.tmpC2.set(ASH_SKY[i]); this.tmpC1.lerp(this.tmpC2, skyK);
      untone("#" + this.tmpC1.getHexString(), su["c" + i].value);
    });
    // D9: in shot 1 the sky must MENGHITAM progressively — ASH_SKY itself is
    // only dark brown (lum 44-82), so even skyK=0.9 left the S1c wide reading
    // blue + white clouds. Multiply toward black as hookDark -> 1, so the S1c
    // wide shows a black sky + a smoke column (not a bright noon).
    if (id === 1) for (let i = 0; i < 5; i++) su["c" + i].value.multiplyScalar(1 - 0.55 * hookDark);
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    // D7: langit S2a (f268) — gradasi lebih dalam (zenit + horizon); langit
    // kosong ~55% butuh kedalaman, bukan biru pucat rata.
    if (id === 2) { untone("#1e4a9e", su.c4.value); untone("#dcebfb", su.c0.value); }
    this.sky.position.copy(cam.position);
    // Krakatau-local fog (rework): the shared day preset (near 25 / far 300)
    // fogged the cone 74% at the ~227 m wide-shot distance — that IS the pale
    // cone of v3 (t6/t58). near 70 / far 700 keeps aerial perspective (~25%
    // at 227 m) without washing the rock out. Ash haze still closes in, but
    // only to far 480, so the cone stays readable in the eruption shots too.
    if (skyK > 0.02) {
      this.tmpC1.set("#8a7a68"); this.tmpC2.set(L.fog); this.tmpC1.lerp(this.tmpC2, 1 - skyK);
      untone("#" + this.tmpC1.getHexString(), this.fog.color);
      this.fog.near = 55; this.fog.far = 480;
    } else {
      untone(L.fog, this.fog.color);
      this.fog.near = s.light === "day" ? 70 : 90;
      this.fog.far = s.light === "day" ? 900 : 900; // D7a: far 700/750->900 (faktor fog wide 0,25->0,17) — kerucut berhenti tercuci di 230 m; near TIDAK disentuh
    }
    // D7: fog lokal per sub-shot — S7a jauhkan kabut (cincin + laut), S8a
    // matahari redup lebih hadir.
    if (id === 7 && f < 1541) { this.fog.near = 70; this.fog.far = 700; }
    else if (id === 8 && f < 1841) { this.fog.far = 650; }
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    const ashSun = ashK > 0.5; // dim red sun once the ash curtain is thick (shot 8)
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(ashSun ? 1.1 : 1.7)));
      (this.sunDisc.material as THREE.SpriteMaterial).color.set(ashSun ? "#ff5a2a" : "#ffffff").multiplyScalar(ashSun ? 2.0 : 1.0);
      // disc base color is (6.0, 4.4, 2.4) at creation; restore warm white when not ash
      if (!ashSun) (this.sunDisc.material as THREE.SpriteMaterial).color.set(6.0, 4.4, 2.4);
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(ashSun ? 0.8 : 1.3);
    }
    // D7: disc matahari S8a lebih besar (1.7° walau ashSun) — S8b tetap 1.1°.
    // D7a: 1.7->2.4° — disc merah D7 "tidak terlihat jelas" (mungkin tertutup
    // menara / terlalu kecil); kamera S8a juga digeser 2 m (story.ts).
    // D9: S8a 2.4° (f<1841) + S8b 2.2° merah pekat #ff3a10 x2.5 — matahari
    // adalah sasaran TUNJUK Darma di S8b, jadi ia harus BESAR + MERAH.
    if (showSun && id === 8 && f < 1841) this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(2.4)));
    if (showSun && id === 8 && f >= 1841) {
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(2.2)));
      (this.sunDisc.material as THREE.SpriteMaterial).color.set("#ff3a10").multiplyScalar(2.5);
    }
    const cloudT = t * 1.5 + (id === 3 || id === 4 ? (t - 18.71) * 10 : 0);
    const ash = Math.max(ashAt(t), hookDark);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 8];
      // ash greys the clouds out as the eruption grows
      // D5a: shot 9 (abu mulai bersih) diabu-abukan lebih ringan (0,3, bukan
      // 0,55) supaya awan putih tetap kontras di langit S9a/S9c.
      // D9: in shot 1 the clouds darken further with hookDark (g -> 0.2) — the
      // D8 S1c wide still showed white clouds against the "blackened" sky.
      const g = 1.1 - (id === 9 ? 0.3 : 0.55) * ash - (id === 1 ? 0.35 * hookDark : 0);
      mat.color.setRGB(g, g * 0.97, g * 0.92);
      // D2 r3: i>=14 = fixed extra clouds (sektor utara) — keep constructor
      // positions, no cloudT drift.
      // D5a: drift cloudT*8 -> *2 — drift 8x mendorong awan prosedural keluar
      // frustum selama shot 9 (~650 m); *2 (~200 m selama video) awan tetap
      // di langit barat/barat-laut untuk S9a/S9c.
      if (i < 14) {
        const a = (i / 14) * Math.PI * 2 + 0.3, d = 480 + (i % 4) * 70;
        m.position.set(Math.cos(a) * d + cloudT * 2 - 160, 90 + (i % 5) * 40, Math.sin(a) * d);
      }
    }
    // ---- volcano: lava glow + ash plume follow the eruption envelope ----
    const eru = eruptionAt(t), blast = blastAt(t);
    this.lava.visible = eru > 0.25;
    this.lavaRivulets.visible = id >= 3 && id <= 8;
    this.lava.scale.setScalar(0.7 + 0.5 * blast + 0.2 * Math.sin(t * 6));
    (this.lava.material as THREE.MeshBasicMaterial).color.setHSL(0.05, 1.0, 0.45 + 0.15 * blast);
    // D9: a smoke column must be visible in the S1c wide — eruptionAt is 0 in
    // shot 1, so the plume was scale 0.12 / opacity 0.11 (near-invisible). The
    // hook darkening carries a growing smoke column with it (0.45 at hookDark 1).
    const plumeScale = Math.max(0.12 + 0.88 * eru + 0.35 * blast, 0.45 * hookDark);
    this.plumeMat.opacity = 0.95 * Math.min(1, plumeScale); // D7: 0.85->0.95 — kolom f584 lebih pekat
    this.plume.visible = plumeScale > 0.05;
    // D6: kolom asap diskalakan UTUH dari dasar kawah (grup di y=56) —
    // skala per-bola D5b tidak berlaku untuk mesh kontinu.
    this.plume.scale.set(
      plumeScale * (1 + 0.04 * Math.sin(t * 1.3)),
      plumeScale * (1 + 0.02 * Math.sin(t * 1.1 + 2)),
      plumeScale * (1 + 0.04 * Math.sin(t * 1.3 + 1)));
    // D7: kepala plume S4a (f673) terpotong tepi atas — pipihkan kolom 0.6×
    // hanya di S4a (S4b = cutaway, kolom tidak terlihat di sana).
    // D7a: 0.6->0.5 — kepala MASIH menyentuh tepi atas di D7.
    if (id === 4 && f < 877) this.plume.scale.y *= 0.5;
    // the island itself shrinks a touch as it collapses (shot 4): cone sinks + tilts
    // D9: collapse retimed to Tigor (S4a 25.69-29.24, 3.55 s — faster than v3's
    // 6.12 s) + the mountain keeps SUBSIDING into the sea during S4b (extra
    // sink 0->3 m + extra tilt -0.03->-0.06) — the single-mesh cone cannot split
    // into a falling slab without a rebuild, so subsidence + the flowing magma
    // (scroll + bubbles, below) carry the collapse beat.
    const collapse = id === 4 ? smooth((t - 25.69) / 3.55) : id > 4 && id <= 6 ? 1 : 0;
    const extraSink = id === 4 && f >= 877 ? 3 * smooth((t - 29.24) / 4.02) : 0;
    this.volcano.position.y = -7 * collapse - extraSink;
    this.volcano.rotation.z = -0.03 * collapse - 0.03 * (extraSink / 3);
    // magma cutaway: second angle of shot 4 only — the full cone steps aside
    // and the split mountain (back half + glowing magma section) takes its place
    const cutaway = id === 4 && f >= 877;
    this.cutaway.visible = cutaway;
    this.volcano.visible = !cutaway;
    // rework: the 76 m magma trapezoid filled 94% of the 9:16 frame width at
    // the S4b distance (v3 t25) — scale the whole split mountain to 0.68 so the
    // mountain silhouette + sea + sky still read around the cut. Tuned for
    // S4b at ~165-175 m; if Agen A moves S4b, retune this number.
    if (cutaway) {
      this.cutaway.position.y = -7 * collapse - extraSink; this.cutaway.rotation.z = -0.03 * collapse - 0.03 * (extraSink / 3); this.cutaway.scale.setScalar(0.68);
      // D9: the magma FLOWS — texture scrolls upward (flow) + 5 bright bubbles
      // rise along the trapezoid (x narrows with height: -38..38 at y 0 to
      // -8..8 at y 53; the cutaway is scaled 0.68, so local coords are used).
      if (this.magmaMat.map) this.magmaMat.map.offset.y = (t * 0.08) % 1;
      for (let i = 0; i < this.magmaBubbles.length; i++) {
        const bub = this.magmaBubbles[i];
        const u = ((t * 0.25 + i * 0.2) % 1);
        const y = 4 + u * 44, halfW = 38 - (30 * y) / 53;
        bub.visible = true;
        bub.position.set((i % 2 === 0 ? -1 : 1) * halfW * (0.3 + 0.5 * ((i * 0.37) % 1)), y, 0);
        bub.scale.setScalar(0.7 + 0.6 * u);
      }
    } else {
      for (const bub of this.magmaBubbles) bub.visible = false;
    }
    // lighthouse beam sweeps while the lamp matters (hook, May, tsunami, rebirth, close)
    // — but only for near cameras: from the ~230 m wides a beam cone reads as a
    // pale blob on the volcano (v3 probe), so it stays hidden beyond 100 m
    const lampOn = (id === 1 || id === 2 || id === 5 || id === 9 || id === 10)
      && cam.position.distanceTo(this.v.set(66, 16, 44)) < 100;
    this.beamPivot.visible = lampOn;
    if (lampOn) this.beamPivot.rotation.y = t * 0.55;
    // D9: the lamp IGNITES during S1b — ONE deliberate pull (lampPullAt, a
    // smoothstep across S1b 2.76-5.83 s, not a sine pump) — the halo swells to
    // 28 at full pull (14 x (1+1.0)) then settles to 14 after S1b, and the beam
    // brightens with the pull (0.08 -> 0.20). Base scale 14 (constructor).
    if (id === 1 && f >= 83) this.lampHalo.scale.setScalar(14 * (1 + 1.0 * lampPullAt(t)));
    else this.lampHalo.scale.setScalar(14);
    if (lampOn) this.beamMat.opacity = 0.08 + (id === 1 ? 0.12 * lampPullAt(t) : 0);
    // D8: the bell swings in phase with Darma's pull (S5b only; k=1 = hand down = +0.12).
    this.bellSwing.rotation.z = (id === 5 && f >= 1145) ? 0.12 * (2 * bellPullAt(t) - 1) : 0;
    // sound rings (shot 7): four glowing rings racing outward across the sea
    for (let n = 0; n < this.rings.length; n++) {
      const ring = this.rings[n];
      if (id !== 7) { ring.visible = false; continue; }
      const phase = ((t - 48.68) * 16 + n * 55) % 230;
      const r = 8 + phase;
      ring.visible = true;
      ring.scale.setScalar(r);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.45 * (1 - phase / 230); // D7: lantai 0.5 (dulu 0 di ujung) — cincin tidak hilang sebelum mencapai horizon
    }
    // falling ash (shots 6 + 8) and the sulphur veil over the dim sun (shot 8)
    const ashFall = id === 6 || id === 8;
    for (let i = 0; i < this.ashfall.length; i++) {
      const flake = this.ashfall[i];
      if (!ashFall) { flake.visible = false; continue; }
      const [bx, bz, sd] = this.ashSeeds[i];
      flake.visible = true;
      flake.position.set(bx + 2 * Math.sin(t + sd * 9), 5 + (((sd * 97 - t * 7) % 25) + 25) % 25, bz); // D7: y 5-30 (dulu 5-90, ikut seed baru)
    }
    this.veil.visible = id === 8;
    // D7: veil S8a lebih tipis (0.08) — matahari redup lebih hadir; S8b tetap 0.16.
    // D7a: S8a 0.08->0.05 — disc merah lebih hadir.
    (this.veil.material as THREE.MeshBasicMaterial).opacity = (id === 8 && f < 1841) ? 0.05 : 0.16;
    // ---- Anak Krakatau grows in shot 9 ----
    const ak = anakAt(t);
    this.anak.visible = ak > 0.01;
    this.anak.scale.set(ak, Math.max(0.01, ak), ak);
    // ---- per-shot set dressing ----
    this.village.visible = id === 1 || id === 2 || id === 5 || id === 6 || id === 8 || id === 9 || id === 10; // D7: +id 8 — rumah #0 (52,6) satu-satunya rumah di frame S8b (f1570 TANPA rumah)
    for (let i = 0; i < this.canoes.length; i++) {
      const cn = this.canoes[i];
      cn.visible = id === 1 || id === 2 || id === 9 || id === 10;
      cn.position.y = 0.1 + 0.08 * Math.sin(t * 1.1 + i * 2.1);
      cn.rotation.z = 0.03 * Math.sin(t * 0.9 + i);
    }
    // ---- tsunami sea: gentle swell always, big heave on the tsunami envelope ----
    const ts = tsunamiAt(t);
    const pos = this.sea.geometry.attributes.position as THREE.BufferAttribute;
    if (ts > 0.001 || this.seaDirty) {
      for (let i = 0; i < pos.count; i++) {
        const x = this.seaBase[i * 3], z = this.seaBase[i * 3 + 2];
        const d = Math.hypot(x, z);
        // D5a: swell 0,12 -> 0,25 m, frekuensi 0,08/0,06 -> 0,15/0,12
        // (panjang gelombang ~80 -> ~42 m) — computeVertexNormals pada sel
        // 10 m menghasilkan pita cahaya yang lebih rapat di laut foreground.
        let y = 0.25 * Math.sin(0.15 * x + t * 0.9) * Math.cos(0.12 * z - t * 0.7);
        if (ts > 0.001) {
          // wave front racing in from the +z sea toward the island, crest near shore
          const front = 320 - (t - 33.26) * 42;
          const band = Math.exp(-(((z - front) / 26) ** 2));
          const shore = smooth((120 - d) / 60);
          y += ts * 3.2 * band * (0.4 + 0.6 * shore) * Math.sin(0.1 * x + t * 2.0);
          y += ts * 1.1 * shore * Math.sin(0.22 * (x + z) - t * 5);
        }
        // D1: the tsunami shore-swell (up to +1.1 m) pokes THROUGH the shallow
        // ring (y -0.35) in diagonal stripes — the dark wedge in the f857
        // foreground (z 77-89). Cap the sea under the ring annulus so the
        // surface stays just below it; the chop outside the ring is untouched.
        // D5a: cap berlaku SELALU di annulus (bukan hanya saat tsunami),
        // karena swell 0,25 m kini mencapai level cincin juga.
        if (d > 58 && d < 100) y = Math.min(y, 0.2);
        pos.array[i * 3 + 1] = y;
      }
      pos.needsUpdate = true;
      this.sea.geometry.computeVertexNormals();
      this.seaDirty = ts > 0.001;
    }
    // ---- dedicated tsunami wall (shot 5): rides in on tsunamiAt, crest ~30 m (D1 rework) ----
    // z 262 -> 170 as ts 0 -> 1; height scale 0.35 -> 1.0. Boats pitch in it,
    // birds stay up, debris washes onto the beach for shots 5-8.
    this.wave.visible = id === 5 && ts > 0.02;
    if (this.wave.visible) {
      this.wave.position.z = 262 - 92 * ts;
      this.wave.scale.y = 0.35 + 0.65 * ts;
      this.waveCrestMat.opacity = 0.4 + 0.55 * ts;
      this.waveCrestBandMat.opacity = 0.35 + 0.6 * ts;
      this.waveBaseFoamMat.opacity = 0.3 + 0.6 * ts;
      for (let i = 0; i < this.waveSpray.length; i++) {
        this.waveSpray[i].position.y = this.waveSprayBase[i] + 0.5 * Math.sin(t * 2.2 + i * 1.7);
      }
    }
    // D6: frustum dihitung DI SINI (sebelum loop perahu) — bayangan + busa
    // perahu digerakkan olehnya; sebelumnya frustum baru dihitung di bawah
    // (setelah loop) sehingga bayangan tak bisa digerakkan.
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < this.seaBoats.length; i++) {
      const b = this.seaBoats[i];
      b.visible = id === 1 || id === 2 || id === 5 || id === 7 || id === 9 || id === 10;
      // D8: boat 0 rows west during S5a (rowBoatX, shared with cast.ts — Darma sits in it).
      if (id === 5 && i === 0) b.position.x = rowBoatX(t);
      // D8: shadow follows the boat's x/z now (it only followed y before — a moving
      // boat would leave its shadow behind).
      this.seaBoatShadows[i].position.x = b.position.x; this.seaBoatShadows[i].position.z = b.position.z;
      // D6: bayangan perahu HANYA bila perahunya di frame — bayangan oval
      // gelap tanpa perahu di f1700/f393 adalah patch gelap seaHD D5a
      // (diperbaiki di paint.ts) + bayangan yang tak digerakkan ini.
      this.seaBoatShadows[i].visible = b.visible && this.frustum.intersectsSphere(this.sph.set(b.position, 4));
      b.position.y = 0.1 + 0.12 * Math.sin(t * 1.1 + i * 2.1) + (id === 5 ? ts * 0.5 * Math.sin(t * 2.0 + i * 2.4) : 0);
      b.rotation.x = (id === 5 ? ts * 0.16 * Math.sin(t * 1.7 + i) : 0.03 * Math.sin(t * 0.9 + i));
      b.rotation.z = 0.04 * Math.sin(t * 0.8 + i * 1.3);
    }
    // D5b: cincin busa ikut perahu (visibilitas + bobbing); puing foreground
    // tsunami hanya shot 5-8, mengapung pelan.
    for (let i = 0; i < this.boatFoam.length; i++) {
      const fg = this.boatFoam[i];
      fg.visible = this.seaBoatShadows[i].visible;
      fg.position.y = this.seaBoats[i].position.y - 0.25;
      fg.position.x = this.seaBoats[i].position.x; fg.position.z = this.seaBoats[i].position.z; // D8: foam follows a moving boat
    }
    this.fgDebris.visible = id === 5 || id === 6 || id === 7 || id === 8;
    if (this.fgDebris.visible) this.fgDebris.position.y = 0.1 + 0.12 * Math.sin(t * 1.1);
    this.birds.visible = id === 1 || id === 2 || id === 5 || id === 7 || id === 9 || id === 10;
    if (this.birds.visible) this.birds.position.x = 10 * Math.sin(t * 0.07);
    for (const st of this.seaStacks) st.visible = id === 5; // D7a-bis: stack hanya latar tsunami (f857); di f1346 terbaca trapesium abu di tengah laut
    // D5a: teropong HANYA di S9a (f1626-1674) — lihat komentar di konstruktor:
    // di S9b ia 4,6 m dari kamera (NDC -0,01,-0,33, tabung blur raksasa di
    // depan Darma + kid); di S9c ia mengapung di laut. Pola yang sama dengan
    // village/boats/debris di atas.
    // D8: the push-boat slides into the water with Darma's push (S4a only, f<877).
    if (this.pushBoat) {
      this.pushBoat.visible = id === 4 && f < 877;
      if (this.pushBoat.visible) {
        this.pushBoat.position.z = pushBoatZ(t);
        this.pushBoat.position.y = 0.1 + 0.08 * Math.sin(t * 1.1);
        this.pushBoat.rotation.z = 0.03 * Math.sin(t * 0.9);
      }
    }
    // D8: the telescope is ALSO the shot-2 action now (Darma aims it at the smoke).
    // D9: S9a window retimed to Tigor (f1935-2042; was f1626-1674) + S2b f>=360.
    this.scope.visible = (id === 9 && f >= 1935 && f < 2043) || (id === 2 && f >= 360);
    // D6: props lonceng disembunyikan di shot 9 — di S9b tong merah menutupi
    // kaki Darma (terverifikasi NDC).
    this.bellProps.visible = id !== 9;
    this.debris.visible = id === 5 || id === 6 || id === 7 || id === 8;
    this.ashGround.visible = id === 6 || id === 7 || id === 8;
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = krakatauStage(id, t, { pos: cam.position, right });
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    noInkFallback(this.root);
    return focus;
  }
}
