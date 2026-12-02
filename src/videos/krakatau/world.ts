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
import { ctex, grassHD, cloudHD, planksHD, rep, seaHD, rockHD, sandHD, ashHD, smokeHD, thatchHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, krakatauStage } from "./cast";
import { FPS, SHOTS, camAt, eruptionAt, blastAt, tsunamiAt, ashAt, anakAt, smooth, V3, ShotDef } from "./story";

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
const ASH_SKY = ["#6e6258", "#7d6f60", "#8a7a68", "#6a5a58", "#4a4048"];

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
});

// ---- rework textures (Agen B, reconciled B2): the shared HD painters now
// live in bridge/paint.ts — seaHD / rockHD / sandHD / thatchHD / smokeHD /
// brickHD (T-01/T-03/T-09/T-10/T-15/T-24). Only Krakatau-local canvases
// stay here (wall, lighthouse plaster/red, metal, brass, wave, glass).

// House wall: warm plaster with blotches, hairline cracks, grime at the base.
const wallTex = () => ctex("wallKrakTex", 512, 512, (g, r) => {
  g.fillStyle = "#e8ddc4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 46; i++) {
    const x = r() * 512, y = r() * 512, rad = 18 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, r() < 0.5 ? "rgba(255,255,255,0.09)" : "rgba(120,90,60,0.08)"); gr.addColorStop(1, "rgba(120,90,60,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = "rgba(120,100,80,0.4)"; g.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    let x = r() * 512, y = r() * 300;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 24; y += 12 + r() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  const gr = g.createLinearGradient(0, 400, 0, 512); // grime near the base
  gr.addColorStop(0, "rgba(110,85,55,0)"); gr.addColorStop(1, "rgba(110,85,55,0.22)");
  g.fillStyle = gr; g.fillRect(0, 400, 512, 112);
});

// Lighthouse tower: off-white plaster, faint horizontal bands, rain streaks,
// speckle, moss blotches at both canvas edges (one edge is the tower base).
const lightTex = () => ctex("lightWhiteKrakTex", 512, 512, (g, r) => {
  g.fillStyle = "#f2ede2"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    g.fillStyle = "rgba(120,105,85,0.10)"; g.fillRect(0, y, 512, 3);
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, y + 3, 512, 2);
  }
  for (let i = 0; i < 26; i++) { // rain streaks
    const x = r() * 512, y = r() * 300, h = 60 + r() * 180;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "rgba(110,100,80,0.16)"); gr.addColorStop(1, "rgba(110,100,80,0)");
    g.fillStyle = gr; g.fillRect(x, y, 3 + r() * 5, h);
  }
  for (let i = 0; i < 300; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(90,80,60,0.25)" : "rgba(255,255,255,0.4)";
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2, 0, 7); g.fill();
  }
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
  g.fillStyle = "#a8823c"; g.fillRect(0, 0, 256, 256);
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
const waveTex = () => ctex("waveFaceKrakTex", 512, 512, (g, r) => {
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#f4fbff"); grad.addColorStop(0.12, "#cfeef2");
  grad.addColorStop(0.3, "#4fa8c8"); grad.addColorStop(0.62, "#1e6f9e"); grad.addColorStop(1, "#0d3a63");
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) { // horizontal foam streaks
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
  for (let i = 0; i < 160; i++) { // foam flecks, denser near the crest
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.fillRect(r() * 512, r() * r() * 200, 2 + r() * 6, 1.5 + r() * 2);
  }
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
  private sunCache = new Map<number, THREE.Vector3>();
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
  private lampHalo: THREE.Sprite;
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
  private waveSpray: THREE.Mesh[] = [];
  private waveSprayBase: number[] = [];
  private seaBoats: THREE.Object3D[] = [];
  private birds = new THREE.Group();
  private debris = new THREE.Group();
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
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials (rework: no flat colours on hero surfaces) ----
    // rockHD (paint.ts, T-15/F-05) is shared by cone / cutaway / Anak so the
    // rock reads as the SAME stone in every shot; repeat (4,2) on the main
    // cone = a tile of ~63 x 27.5 m, fractal blotches, NO ashlar courses.
    // bumpMap = the same map (T-3), bumpScale 0.03.
    M.rock = lam("rockKrak", () => { const t = rep(rockHD(), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; });
    M.rockDark = lam("rockDarkKrak", () => { const t = rep(rockHD("rockDarkHD", ["#3a3230", "#332c2a", "#453a34", "#2a2422"], "#1e1a18"), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; });
    M.sand = lam("sandKrak", () => { const t = rep(sandHD(), 6, 6); return { map: t, bumpMap: t, bumpScale: 0.02 }; });
    M.sea = lam("seaKrak", () => ({ map: rep(seaHD(), 6, 6) }));
    M.wood = lam("woodKrak", () => ({ map: planksHD() }));
    M.thatch = lam("thatchKrak", () => ({ map: rep(thatchHD(), 3, 2) }));
    M.wall = lam("wallKrak", () => ({ map: wallTex() }));
    M.anakRock = lam("anakKrak", () => { const t = rep(rockHD(), 4, 2); return { map: t, bumpMap: t, bumpScale: 0.03 }; });
    M.lightWhite = lam("lightWhiteKrak", () => ({ map: lightTex() }));
    M.lightRed = lam("lightRedKrak", () => ({ map: lightRedTex() }));
    // F-06: gallery + lamp-room metal and the brass bell / telescope are
    // Phong now (phong() in build.ts) — Lambert had no specular term, so
    // they read as matte paper. Iron shininess 60, brass (kuningan) 90.
    M.metal = phong("lightMetalKrak", () => { const t = metalTex(); return { map: t, bumpMap: t, bumpScale: 0.02, specular: "#8a8a8a", shininess: 60 }; });
    M.brass = phong("brassKrak", () => { const t = brassTex(); return { map: t, bumpMap: t, bumpScale: 0.02, specular: "#808080", shininess: 90 }; });
    M.glass = lam("glassKrak", () => ({ map: glassTex() }));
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
    const shallow = new THREE.Mesh(new THREE.RingGeometry(57, 96, 48),
      lam("shallowKrak", () => ({ color: "#2a7ab0", transparent: true, opacity: 0.55 })));
    shallow.rotation.x = -Math.PI / 2; shallow.position.y = -0.35; R.add(shallow);
    const shoreFoam = new THREE.Mesh(new THREE.RingGeometry(58, 64, 48),
      lam("shoreFoamKrak", () => ({ color: "#eef8fa", transparent: true, opacity: 0.5 })));
    shoreFoam.rotation.x = -Math.PI / 2; shoreFoam.position.y = -0.2; R.add(shoreFoam);

    // ---- tsunami wave (dedicated mesh, shot 5): a curved wall, NOT the sea heave ----
    // Plane 170 x 16 m, bent: crest curls 7 m toward the island (-z), ends recede
    // +z 12 m (crescent). Sits at z ~170 on the +z sea when tsunamiAt = 1.
    // CONTRACT with Agen A: the new S5a camera faces +z from the cape/beach —
    // from the OLD S5a camera (facing -z) this wall is behind the lens.
    {
      const wg = new THREE.PlaneGeometry(170, 16, 60, 8);
      const wp = wg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wp.count; i++) {
        const x = wp.getX(i), y = wp.getY(i), v01 = (y + 8) / 16;
        wp.setZ(i, -7 * Math.pow(v01, 2.2) + 12 * (x / 85) ** 2);
      }
      wg.computeVertexNormals();
      const waveMat = lam("waveKrak", () => ({ map: waveTex(), side: THREE.DoubleSide }));
      const face = new THREE.Mesh(wg, waveMat);
      face.position.y = 8; face.castShadow = false; this.wave.add(face);
      // second, smaller wall behind it for depth
      const face2 = new THREE.Mesh(wg, waveMat);
      face2.position.set(-25, 5, 52); face2.scale.set(0.6, 0.6, 1); this.wave.add(face2);
      // foam strip at the waterline
      const base = new THREE.Mesh(new THREE.BoxGeometry(168, 0.7, 3),
        new THREE.MeshBasicMaterial({ color: "#f4fbff", transparent: true, opacity: 0.85 }));
      base.position.set(0, 0.4, 1.5); this.wave.add(base);
      // crest foam: white balls along the curled top edge
      for (let i = 0; i < 14; i++) {
        const x = -78 + i * 12, z = -7 + 12 * (x / 85) ** 2;
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.2 + (i % 3) * 0.4, 10, 8), this.waveCrestMat);
        b.position.set(x, 15.2 + (i % 2) * 0.7, z); this.wave.add(b);
      }
      // spray above the crest, animated in update()
      const sprayMat = new THREE.MeshBasicMaterial({ color: "#eaf6fa", transparent: true, opacity: 0.7 });
      for (let i = 0; i < 10; i++) {
        const x = -70 + i * 15.5, z = -7 + 12 * (x / 85) ** 2;
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.7 + (i % 3) * 0.3, 8, 6), sprayMat);
        const y0 = 17.5 + (i % 4) * 0.8;
        s.position.set(x, y0, z - 1); this.waveSpray.push(s); this.waveSprayBase.push(y0); this.wave.add(s);
      }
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
    R.add(this.volcano);

    // ---- ash plume: stacked grey spheres above the crater ----
    // ash plume: mottled smoke texture (smokeHD, F-07) so the stacked balls
    // stop reading as flat translucent discs (v3 t22/t25); colour lives in the map
    this.plumeMat = new THREE.MeshBasicMaterial({ map: smokeHD(7), transparent: true, opacity: 0.0, depthWrite: false });
    const plumeSpots: [number, number, number, number][] = [
      [0, 60, 0, 9], [3, 68, -2, 11], [-4, 76, 2, 12], [6, 85, -3, 13], [-6, 93, 3, 12],
      [2, 102, -4, 13], [-8, 110, 2, 12], [5, 118, 4, 11], [0, 126, 0, 10],
    ];
    for (const [x, y, z, r] of plumeSpots) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), this.plumeMat);
      b.position.set(x, y, z); b.frustumCulled = false; this.plumeBalls.push(b); this.plume.add(b);
    }
    R.add(this.plume);

    // ---- Anak Krakatau: small new cone in the sea west of the island, grows in shot 9 ----
    // Placed at (-38, 32): clear of the old cone from the shot-1/9 callback wide
    // (v3 probe: the old (28, -20) spot sat behind the cone from that camera).
    const anakCone = new THREE.Mesh(new THREE.ConeGeometry(9, 11, 20), M.anakRock);
    anakCone.position.y = 5.5; anakCone.castShadow = true; this.anak.add(anakCone);
    const anakRim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.7, 8, 16), M.rockDark);
    anakRim.rotation.x = Math.PI / 2; anakRim.position.y = 11; this.anak.add(anakRim);
    const anakLava = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: "#ff8a2a" }));
    anakLava.rotation.x = -Math.PI / 2; anakLava.position.y = 11.1; this.anak.add(anakLava);
    const anakSand = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 1.5, 20), M.sand);
    anakSand.position.y = 0.4; this.anak.add(anakSand);
    this.anak.position.set(-38, -0.6, 32);
    R.add(this.anak);

    // ---- lighthouse on the rocky cape at (66, 0, 44) — Pak Darma's post ----
    // (white tower + red band, gallery + lamp room with a glowing lamp, rotating
    // beam; the lamp stays lit through the night shots — the story's anchor)
    const LH: [number, number, number] = [66, 0, 44];
    for (const [dx, dz, r, h] of [[-3.5, 2.5, 4, 3], [3, 3, 3.2, 2.4], [0.5, -3.5, 3.6, 2.8]] as const) {
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), M.rockDark);
      rock.position.set(dx, h / 2 - 0.4, dz); rock.castShadow = true; this.lighthouse.add(rock);
    }
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 2, 16), M.rockDark);
    mound.position.y = 1; mound.castShadow = true; this.lighthouse.add(mound);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.9, 12.5, 16), M.lightWhite);
    tower.position.y = 8.25; tower.castShadow = true; this.lighthouse.add(tower);
    // red band: must clear the tapering tower (r ~2.54 at y 6.9, ~2.38 at y 9.1)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.75, 2.2, 16), M.lightRed);
    band.position.y = 8; band.castShadow = true; this.lighthouse.add(band);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.5, 16), M.metal);
    gallery.position.y = 14.7; gallery.castShadow = true; this.lighthouse.add(gallery);
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 12),
      new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0.9 }));
    lampRoom.position.y = 16.1; this.lighthouse.add(lampRoom);
    const lampCore = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 3.0, 1.2) }));
    lampCore.position.y = 16.1; this.lighthouse.add(lampCore);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 12), M.metal);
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
    const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 46, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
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
    const magma = new THREE.Mesh(trapGeo, new THREE.MeshBasicMaterial({ map: magmaTex(), side: THREE.DoubleSide }));
    magma.rotation.y = CUT_AZ; this.cutaway.add(magma);
    const chamber = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.7, 0.2) }));
    chamber.position.y = 9; chamber.scale.set(1, 0.5, 1); this.cutaway.add(chamber);
    this.cutaway.visible = false;
    R.add(this.cutaway);

    // ---- sound rings (shot 7): glowing rings expanding on the sea, to the horizon ----
    // Thin (3% of radius) and saturated orange — the v3 probe's fat beige bands
    // read as sandbars, not sound.
    for (let n = 0; n < 4; n++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.0, 64),
        new THREE.MeshBasicMaterial({ color: "#ff9a2a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.4; ring.visible = false; ring.layers.set(NOINK);
      this.rings.push(ring); R.add(ring);
    }

    // ---- falling ash (shots 6 + 8) + sulphur veil over the dim sun (shot 8) ----
    const ashMat = new THREE.MeshBasicMaterial({ color: "#3a3230", transparent: true, opacity: 0.75 });
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 37.7) % 160) - 80, sz = ((i * 61.3) % 160) - 80, sd = ((i * 13.1) % 90) / 90;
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
    for (const [x, z, ry] of houseSpots) {
      const h = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3, 3.6), M.wall);
      body.position.y = 1.5; body.castShadow = true; h.add(body);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 3.4, 2.2, 4), M.thatch);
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
    {
      const jm = new THREE.Group();
      for (const px of [45, 50]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), M.wood);
        pole.position.set(px, 1.1, 24); jm.add(pole);
      }
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5, 4), M.rockDark);
      line.rotation.z = Math.PI / 2; line.position.set(47.5, 2.05, 24); jm.add(line);
      const cols = ["#c96a5a", "#5a7ab0", "#e8d27a"];
      for (let i = 0; i < 3; i++) {
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9),
          lam("clothKrak" + i, () => ({ color: cols[i], side: THREE.DoubleSide })));
        cloth.position.set(46 + i * 1.5, 1.6, 24); cloth.rotation.y = 0.15 * (i - 1); jm.add(cloth);
      }
      this.village.add(jm);
    }
    R.add(this.village);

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
    for (let i = 0; i < 5; i++) {
      const dw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.3), M.wood);
      dw.position.set(30 + i * 7, 0.1, 40 - i * 3); dw.rotation.y = i * 1.1; dw.castShadow = true; R.add(dw);
    }
    for (const [x, z, k, hh] of [[-20, 44, "plant_bush", 1.2], [20, 46, "plant_bushDetailed", 1.5], [-48, -6, "plant_bush", 1.1],
      [52, 34, "plant_bushDetailed", 1.4], [38, 32, "plant_bush", 1.0], [62, 26, "plant_bushDetailed", 1.3],
      [44, -32, "plant_bush", 1.2], [-52, 20, "plant_bushDetailed", 1.4], [58, -26, "plant_bush", 1.0], [30, 38, "plant_bushDetailed", 1.2]] as const) {
      const o = kitClone(kit, k, hh);
      if (!o) continue;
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
      const bellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 0.8, 12), M.brass);
      bellMesh.position.y = 2.6; bellMesh.castShadow = true; bell.add(bellMesh);
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 16), M.brass);
      rim2.rotation.x = Math.PI / 2; rim2.position.y = 2.2; bell.add(rim2);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4), M.rockDark);
      rope.position.y = 1.5; bell.add(rope);
      bell.position.set(60.5, 0, 46.5); R.add(bell);
      const scope = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 6), M.wood);
        leg.position.set(Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35);
        leg.rotation.z = Math.cos(a) * 0.35; leg.rotation.x = -Math.sin(a) * 0.35;
        scope.add(leg);
      }
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.7, 10), M.brass);
      tube.rotation.x = Math.PI / 2 - 0.18; tube.position.y = 1.85; scope.add(tube);
      scope.position.set(61, 0, 50.5); R.add(scope);
    }

    // ---- boats in the water (20,0,120) and (-30,0,140): scale reference for the wave ----
    for (const [x, z, ry] of [[20, 120, 0.4], [-30, 140, -0.7]] as const) {
      const o = kitClone(kit, "canoe", 1.0);
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = ry; R.add(o); this.seaBoats.push(o);
    }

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

    // ---- bird flock: dark chevrons high over the strait ----
    {
      const birdMat = new THREE.MeshBasicMaterial({ color: "#26262e" });
      const spots: [number, number, number][] = [
        [-60, 72, 90], [-40, 68, 110], [-20, 76, 80], [0, 70, 120], [25, 78, 95],
        [45, 66, 130], [60, 74, 85], [-75, 64, 140], [80, 70, 110],
      ];
      for (const [x, y, z] of spots) {
        const b = new THREE.Group();
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.28), birdMat);
          wing.position.x = s * 0.42; wing.rotation.z = s * 0.5; b.add(wing);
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

    // ---- foreground bushes near the lighthouse mediums (low, off Darma's sightline) ----
    for (const [x, z, hh] of [[71, 57, 1.6], [55, 58, 1.3], [74, 34, 1.5]] as const) {
      const o = kitClone(kit, "plant_bushDetailed", hh);
      if (!o) continue;
      o.position.set(x, 0, z); R.add(o);
    }

    // ---- canoes (Kenney) beached near the village + trees on the island edge ----
    const canoeSpots: [number, number, number][] = [[54, 26, 0.5], [58, 2, -0.3], [50, -14, 1.1]];
    for (const [x, z, ry] of canoeSpots) {
      const o = kitClone(kit, "canoe", 0.9);
      if (!o) continue;
      o.position.set(x, 0.1, z); o.rotation.y = ry; R.add(o); this.canoes.push(o);
    }
    const treeSpots: [number, number, string, number][] = [
      [-44, 18, "tree_oak", 8], [40, -38, "tree_default", 7], [-38, -30, "tree_cone", 8], [46, -34, "tree_oak", 7],
    ];
    for (const [x, z, kind, h] of treeSpots) {
      const o = kitClone(kit, kind, h);
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6; R.add(o);
    }
    for (const [x, z] of [[-20, 44], [20, 46], [-48, -6], [52, 34]] as const) {
      const o = kitClone(kit, "plant_bushDetailed", 1.4);
      if (!o) continue;
      o.position.set(x, 0, z); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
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
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    // `dim` carries the light arc's dark beats (collapse gloom, dim red sun)
    const dim = s.dim ?? 1;
    // hookDark (rework, shot 1 ONLY): the noon sky blackens over the first ~2 s
    // of the hook. ashAt() is NOT touched (shared curve): at f=45 (t=1.5)
    // hookDark = smooth(0.75) ≈ 0.84, so the sky reads blackened, not bright blue.
    // Shot 2 is a flashback to May, so the cut back to a brighter sky is a time jump.
    const hookDark = id === 1 ? smooth(t / 2.0) : 0;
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
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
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
      this.fog.far = s.light === "day" ? 700 : 750;
    }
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
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(ashSun ? 0.5 : 1.3);
    }
    const cloudT = t * 1.5 + (id === 3 || id === 4 ? (t - 15.16) * 10 : 0);
    const ash = Math.max(ashAt(t), hookDark);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      // ash greys the clouds out as the eruption grows
      const g = 1.1 - 0.55 * ash;
      mat.color.setRGB(g, g * 0.97, g * 0.92);
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      m.position.set(Math.cos(a) * d + cloudT * 8 - 160, 120 + (i % 4) * 38, Math.sin(a) * d);
    }
    // ---- volcano: lava glow + ash plume follow the eruption envelope ----
    const eru = eruptionAt(t), blast = blastAt(t);
    this.lava.visible = eru > 0.25;
    this.lava.scale.setScalar(0.7 + 0.5 * blast + 0.2 * Math.sin(t * 6));
    (this.lava.material as THREE.MeshBasicMaterial).color.setHSL(0.05, 1.0, 0.45 + 0.15 * blast);
    const plumeScale = 0.12 + 0.88 * eru + 0.35 * blast;
    this.plumeMat.opacity = 0.85 * Math.min(1, plumeScale);
    this.plume.visible = plumeScale > 0.05;
    for (let i = 0; i < this.plumeBalls.length; i++) {
      const b = this.plumeBalls[i];
      b.scale.setScalar(plumeScale * (1 + 0.08 * Math.sin(t * 1.3 + i * 1.7)));
      b.position.y += 0; // static stack; scale carries the growth
    }
    // the island itself shrinks a touch as it collapses (shot 4): cone sinks + tilts
    const collapse = id === 4 ? smooth((t - 20.91) / 6.12) : id > 4 && id <= 6 ? 1 : 0;
    this.volcano.position.y = -7 * collapse;
    this.volcano.rotation.z = -0.03 * collapse;
    // magma cutaway: second angle of shot 4 only — the full cone steps aside
    // and the split mountain (back half + glowing magma section) takes its place
    const cutaway = id === 4 && f >= 719;
    this.cutaway.visible = cutaway;
    this.volcano.visible = !cutaway;
    // rework: the 76 m magma trapezoid filled 94% of the 9:16 frame width at
    // the S4b distance (v3 t25) — scale the whole split mountain to 0.68 so the
    // mountain silhouette + sea + sky still read around the cut. Tuned for
    // S4b at ~165-175 m; if Agen A moves S4b, retune this number.
    if (cutaway) { this.cutaway.position.y = -7 * collapse; this.cutaway.rotation.z = -0.03 * collapse; this.cutaway.scale.setScalar(0.68); }
    // lighthouse beam sweeps while the lamp matters (hook, May, tsunami, rebirth, close)
    // — but only for near cameras: from the ~230 m wides a beam cone reads as a
    // pale blob on the volcano (v3 probe), so it stays hidden beyond 100 m
    const lampOn = (id === 1 || id === 2 || id === 5 || id === 9 || id === 10)
      && cam.position.distanceTo(this.v.set(66, 16, 44)) < 100;
    this.beamPivot.visible = lampOn;
    if (lampOn) this.beamPivot.rotation.y = t * 0.55;
    // sound rings (shot 7): four glowing rings racing outward across the sea
    for (let n = 0; n < this.rings.length; n++) {
      const ring = this.rings[n];
      if (id !== 7) { ring.visible = false; continue; }
      const phase = ((t - 39.45) * 16 + n * 55) % 230;
      const r = 8 + phase;
      ring.visible = true;
      ring.scale.setScalar(r);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - phase / 230);
    }
    // falling ash (shots 6 + 8) and the sulphur veil over the dim sun (shot 8)
    const ashFall = id === 6 || id === 8;
    for (let i = 0; i < this.ashfall.length; i++) {
      const flake = this.ashfall[i];
      if (!ashFall) { flake.visible = false; continue; }
      const [bx, bz, sd] = this.ashSeeds[i];
      flake.visible = true;
      flake.position.set(bx + 2 * Math.sin(t + sd * 9), 5 + (((sd * 97 - t * 7) % 85) + 85) % 85, bz);
    }
    this.veil.visible = id === 8;
    // ---- Anak Krakatau grows in shot 9 ----
    const ak = anakAt(t);
    this.anak.visible = ak > 0.01;
    this.anak.scale.set(ak, Math.max(0.01, ak), ak);
    // ---- per-shot set dressing ----
    this.village.visible = id === 1 || id === 2 || id === 5 || id === 6 || id === 9 || id === 10;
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
        let y = 0.12 * Math.sin(0.08 * x + t * 0.9) * Math.cos(0.06 * z - t * 0.7);
        if (ts > 0.001) {
          // wave front racing in from the +z sea toward the island, crest near shore
          const front = 320 - (t - 27.03) * 42;
          const band = Math.exp(-(((z - front) / 26) ** 2));
          const shore = smooth((120 - d) / 60);
          y += ts * 3.2 * band * (0.4 + 0.6 * shore) * Math.sin(0.1 * x + t * 2.0);
          y += ts * 1.1 * shore * Math.sin(0.22 * (x + z) - t * 5);
        }
        pos.array[i * 3 + 1] = y;
      }
      pos.needsUpdate = true;
      this.sea.geometry.computeVertexNormals();
      this.seaDirty = ts > 0.001;
    }
    // ---- dedicated tsunami wall (shot 5): rides in on tsunamiAt, crest ~15 m ----
    // z 262 -> 170 as ts 0 -> 1; height scale 0.35 -> 1.0. Boats pitch in it,
    // birds stay up, debris washes onto the beach for shots 5-8.
    this.wave.visible = id === 5 && ts > 0.02;
    if (this.wave.visible) {
      this.wave.position.z = 262 - 92 * ts;
      this.wave.scale.y = 0.35 + 0.65 * ts;
      this.waveCrestMat.opacity = 0.4 + 0.55 * ts;
      for (let i = 0; i < this.waveSpray.length; i++) {
        this.waveSpray[i].position.y = this.waveSprayBase[i] + 0.5 * Math.sin(t * 2.2 + i * 1.7);
      }
    }
    for (let i = 0; i < this.seaBoats.length; i++) {
      const b = this.seaBoats[i];
      b.visible = id === 1 || id === 2 || id === 5 || id === 7 || id === 9 || id === 10;
      b.position.y = 0.1 + 0.12 * Math.sin(t * 1.1 + i * 2.1) + (id === 5 ? ts * 0.5 * Math.sin(t * 2.0 + i * 2.4) : 0);
      b.rotation.x = (id === 5 ? ts * 0.16 * Math.sin(t * 1.7 + i) : 0.03 * Math.sin(t * 0.9 + i));
      b.rotation.z = 0.04 * Math.sin(t * 0.8 + i * 1.3);
    }
    this.birds.visible = id === 1 || id === 2 || id === 5 || id === 7 || id === 9 || id === 10;
    if (this.birds.visible) this.birds.position.x = 10 * Math.sin(t * 0.07);
    this.debris.visible = id === 5 || id === 6 || id === 7 || id === 8;
    this.ashGround.visible = id === 6 || id === 7 || id === 8;
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = krakatauStage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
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
