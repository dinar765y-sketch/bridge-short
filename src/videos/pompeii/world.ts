// Pompeii as one three.js scene: a busy Roman town at the foot of Vesuvius,
// the volcano itself with its smoke column, the bay + Misenum terrace to the
// south, falling pumice, the pyroclastic surge, the buried town under smooth
// ash mounds, and the 1748/1863 dig pit with Fiorelli's plaster cast.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, brickHD, cobbleHD, grassHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, pompeiiStage } from "./cast";
import { FPS, SHOTS, camAt, eruptionAt, ashAt, surgeAt, ashDarkAt, buriedAt, digAt, ashFallAt, smooth, V3, ShotDef } from "./story";

const KENNEY = ["tree_cone", "tree_oak", "tree_default", "plant_bush", "plant_bushDetailed", "lantern", "cart", "stall-green", "stall-red", "hedge"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const VESUVIUS: V3 = [-30, 0, -280]; // crater base centre; cone peak ~y 130
const PIT: V3 = [8, 0, 8]; // dig pit centre (shot 9)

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

type Mats = Record<string, THREE.Material>;

export class PompeiiWorld {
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
  private smoke: THREE.Mesh[] = [];
  private craterGlow: THREE.Mesh;
  private surge = new THREE.Group();
  private surgePuffs: THREE.Mesh[] = [];
  private ashFall: THREE.Points;
  private ashFallBase: Float32Array;
  private ashOverlay: THREE.Mesh;
  private ashPatches: THREE.Mesh[] = [];
  private mounds: THREE.Mesh[] = [];
  private pit = new THREE.Group();
  private castFigure = new THREE.Group();
  private oven = new THREE.Group();
  private peel = new THREE.Group(); // oven peel (S1a pull) — blade + handle + loaf, animasi di update()
  private strata = new THREE.Group();
  private breadSlab = new THREE.Group();
  // P5v2 (A1 "ATAU" — prop berubah keadaan): garis tinta S6, debu cetakan S8b,
  // garis telusur S7, puing S4, roti slab S9b (menyusut saat diangkat).
  private inkLine: THREE.Mesh;
  private castDust: THREE.Mesh;
  private traceLine: THREE.Mesh;
  private debris = new THREE.Group();
  private breadLoaf: { m: THREE.Mesh; b: THREE.Vector3 }[] = [];
  private ship = new THREE.Group();
  private terrace = new THREE.Group();
  private town = new THREE.Group();
  private sea: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private tmpC = new THREE.Color();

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

    // ---- materials ----
    M.plaster = lam("plasterPomp", () => ({ map: stoneHD("plasterPomp", ["#e8d9b8", "#dfcda6", "#efe2c2", "#d3bf96"], "#a8894e") }));
    M.plasterRed = lam("plasterRedPomp", () => ({ map: stoneHD("plasterRedPomp", ["#b0563a", "#a34a30", "#bc6042", "#96422c"], "#6e3120") }));
    // Fase 1 §4.2: oven pakai brickHD (bukan plasterRed/stoneHD) — bata merah terbaca
    // sebagai oven roti, bukan dinding plester. brickHD = tekstur bata 1024 (paint.ts).
    M.brick = lam("brickPomp", () => ({ map: brickHD() }));
    M.roof = lam("roofPomp", () => ({ map: stoneHD("roofPomp", ["#b45a32", "#a34e2a", "#c06640", "#93452a"], "#6e3a22") }));
    M.marble = lam("marblePomp", () => ({ map: stoneHD("marblePomp", ["#f7f1e2", "#efe7d3", "#faf5e8", "#e8dec9"], "#c9bb9e") }));
    M.marbleDark = lam("marbleDarkPomp", () => ({ map: stoneHD("marbleDarkPomp", ["#ddd2ba", "#d3c6ab", "#e2d7bf", "#c9bb9e"], "#a89a7e") }));
    M.cobble = lam("cobblePomp", () => ({ map: cobbleHD() }));
    M.grass = lam("grassPomp", () => ({ map: grassHD() }));
    M.wood = lam("woodPomp", () => ({ map: stoneHD("woodPomp", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.dark = lam("darkPomp", () => ({ color: "#2a2622" }));
    M.volcano = lam("volcanoPomp", () => ({ map: stoneHD("volcanoPomp", ["#6e6258", "#63564c", "#7a6c60", "#55483e"], "#3e342c") }));
    M.volcanoTop = lam("volcanoTopPomp", () => ({ map: stoneHD("volcanoTopPomp", ["#4a4038", "#423832", "#54483e", "#38302a"], "#2a241e") }));
    M.ash = lam("ashPomp", () => ({ map: stoneHD("ashPomp", ["#9a938a", "#8d867c", "#a39c92", "#7e776c"], "#5d574e") }));
    M.ashFlat = new THREE.MeshBasicMaterial({ color: "#8d867c", transparent: true, opacity: 0.85 });
    M.sea = lam("seaPomp", () => ({ color: "#3d7ea6" }));
    M.smoke = new THREE.MeshBasicMaterial({ color: "#5a534c", transparent: true, opacity: 0.55, depthWrite: false });
    M.smokeDark = new THREE.MeshBasicMaterial({ color: "#3a3430", transparent: true, opacity: 0.7, depthWrite: false });
    M.glow = new THREE.MeshBasicMaterial({ color: "#ff7a26", transparent: true, opacity: 0.0 });
    M.sail = lam("sailPomp", () => ({ color: "#f1efe6" }));
    M.castWhite = lam("castWhitePomp", () => ({ color: "#efece2" }));
    M.loafFresh = lam("loafFreshPomp", () => ({ color: "#c98f3d" }));
    M.loafBurnt = lam("loafBurntPomp", () => ({ color: "#241f1a" }));
    // Fase 1 §4.2: remah (crumb) roti gosong — lebih terang dari kerak (#241f1a),
    // dipakai untuk "belahan" di atas roti S9 (2 zona: kerak gelap vs remah terang).
    // FIX restill-1: #5a4632 terlalu dekat dengan kerak di cahaya golden (roti
    // terbaca bola gelap, 2 zona TIDAK terbaca = OK-LEMAH) — naik ke #8a6a42.
    M.crumb = lam("crumbPomp", () => ({ color: "#8a6a42" }));
    M.mud = new THREE.MeshBasicMaterial({ map: stoneHD("mudPomp", ["#7a6248", "#6b543a", "#866b4d", "#5d4a33"], "#4a3823") });
    for (const [m, r] of [[M.cobble, 7], [M.grass, 45]] as const) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) { mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.repeat.set(r, r); }
    }

    // ---- ground: grass far out, cobble town ----
    const grassG = new THREE.PlaneGeometry(900, 900); grassG.rotateX(-Math.PI / 2);
    const grass = new THREE.Mesh(grassG, M.grass); grass.position.y = -3.0; grass.receiveShadow = true; R.add(grass);
    const townG = new THREE.PlaneGeometry(220, 220); townG.rotateX(-Math.PI / 2);
    const townGround = new THREE.Mesh(townG, M.cobble); townGround.receiveShadow = true; townGround.position.set(0, 0, -20); R.add(townGround);
    // ---- sea: the bay south of the town (Misenum side) ----
    const seaG = new THREE.PlaneGeometry(700, 340); seaG.rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(seaG, M.sea); this.sea.position.set(0, -0.6, 225); this.sea.receiveShadow = true; R.add(this.sea);

    // ---- Vesuvius: broad cone + dark crater top + glow ----
    {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(150, 130, 32), M.volcano);
      cone.position.set(VESUVIUS[0], 65, VESUVIUS[2]); cone.castShadow = true; this.volcano.add(cone);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(28, 42, 18, 24), M.volcanoTop);
      top.position.set(VESUVIUS[0], 122, VESUVIUS[2]); this.volcano.add(top);
      this.craterGlow = new THREE.Mesh(new THREE.CircleGeometry(26, 24), M.glow);
      this.craterGlow.rotation.x = -Math.PI / 2; this.craterGlow.position.set(VESUVIUS[0], 131.5, VESUVIUS[2]);
      this.volcano.add(this.craterGlow);
      // smoke column: stacked puffs rising and drifting south with the wind
      for (let i = 0; i < 8; i++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), i < 3 ? M.smokeDark : M.smoke);
        s.position.set(VESUVIUS[0] + i * 3.5, 140 + i * 22, VESUVIUS[2] + i * 6);
        s.scale.setScalar(18 + i * 7);
        this.smoke.push(s); this.volcano.add(s);
      }
    }
    R.add(this.volcano);

    // ---- the town: houses with terracotta pyramid roofs, a forum temple, stalls ----
    const house = (x: number, z: number, w: number, d: number, h: number, rot: number, red = false) => {
      const g = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), red ? M.plasterRed : M.plaster);
      walls.position.y = h / 2; walls.castShadow = true; walls.receiveShadow = true; g.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.55, 4), M.roof);
      roof.position.y = h + h * 0.27; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, d / w); roof.castShadow = true; g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, h * 0.5, 0.15), M.dark);
      door.position.set(0, h * 0.25, d / 2 + 0.05); g.add(door);
      for (const sx of [-1, 1]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.22, 0.12), M.dark);
        win.position.set(sx * w * 0.28, h * 0.62, d / 2 + 0.04); g.add(win);
      }
      g.position.set(x, 0, z); g.rotation.y = rot;
      this.town.add(g);
      return g;
    };
    house(-14, -8, 9, 7, 5, 0.1); house(12, -12, 8, 7, 4.5, -0.15); house(-20, 8, 7, 6, 4, 0.2, true);
    house(18, 6, 9, 6, 5, -0.1, true); house(-8, -24, 8, 7, 4.5, 0.05); house(8, -26, 7, 6, 4, 0.0);
    house(-26, -18, 7, 6, 4, 0.3); house(24, -16, 8, 6, 4.5, -0.2);
    // forum temple: steps + columns + architrave + pediment
    {
      const temple = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(16 - i * 1.2, 0.5, 12 - i * 1.2), M.marbleDark);
        step.position.y = 0.25 + i * 0.5; step.receiveShadow = true; temple.add(step);
      }
      for (let k = 0; k < 6; k++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 7, 10), M.marble);
        col.position.set(-6.25 + k * 2.5, 5, 4.5); col.castShadow = true; temple.add(col);
      }
      const arch = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 2), M.marble);
      arch.position.set(0, 9, 4.5); arch.castShadow = true; temple.add(arch);
      const ped = new THREE.Mesh(new THREE.ConeGeometry(11.5, 3.2, 4), M.marbleDark);
      ped.position.set(0, 11.2, 4.5); ped.rotation.y = Math.PI / 4; ped.scale.set(1, 1, 0.32); temple.add(ped);
      const cella = new THREE.Mesh(new THREE.BoxGeometry(10, 7, 8), M.marble);
      cella.position.set(0, 5, -1); cella.castShadow = true; temple.add(cella);
      temple.position.set(-2, 0, -38); temple.rotation.y = 0.08;
      this.town.add(temple);
    }
    // market stalls + cart + lanterns + cypress trees
    for (const [x, z, kind] of [[-6, 10, "stall-green"], [4, 12, "stall-red"], [14, 2, "stall-green"]] as const) {
      const o = kitClone(kit, kind, 3.2);
      if (o) { o.position.set(x, 0, z); o.rotation.y = (x * 7) % 3; this.town.add(o); }
    }
    {
      const o = kitClone(kit, "cart", 2.6);
      if (o) { o.position.set(-10, 0, 2); o.rotation.y = 0.7; this.town.add(o); }
    }
    for (const [x, z] of [[-2, 18], [10, 18], [-12, -2], [16, -6]] as const) {
      const o = kitClone(kit, "lantern", 2.2);
      if (o) { o.position.set(x, 0, z); this.town.add(o); }
    }
    for (const [x, z, h] of [[-32, -6, 9], [30, -2, 8], [-28, 20, 7], [28, 22, 9], [-36, -30, 8], [34, -30, 7]] as const) {
      const o = kitClone(kit, "tree_cone", h);
      if (o) { o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6; this.town.add(o); }
    }
    for (const [x, z] of [[-18, 24], [20, 24], [-30, 12]] as const) {
      const o = kitClone(kit, "tree_oak", 8);
      if (o) { o.position.set(x, 0, z); this.town.add(o); }
    }
    for (const [x, z] of [[-16, 16], [16, 16]] as const) {
      const o = kitClone(kit, "plant_bushDetailed", 1.4);
      if (o) { o.position.set(x, 0, z); this.town.add(o); }
    }
    R.add(this.town);

    // ---- ash overlay + scattered ash patches (streets greying under the fall) ----
    {
      const g = new THREE.PlaneGeometry(220, 220); g.rotateX(-Math.PI / 2);
      this.ashOverlay = new THREE.Mesh(g, (M.ashFlat as THREE.MeshBasicMaterial).clone());
      this.ashOverlay.position.set(0, 0.08, -20); this.ashOverlay.receiveShadow = true; R.add(this.ashOverlay);
      const patchGeo = new THREE.CircleGeometry(1, 20); patchGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const p = new THREE.Mesh(patchGeo, (M.ashFlat as THREE.MeshBasicMaterial).clone());
        const a = i * 2.4, d = 8 + (i % 4) * 7;
        p.position.set(Math.cos(a) * d, 0.12, -20 + Math.sin(a) * d);
        p.scale.setScalar(3 + (i % 3) * 2.5);
        this.ashPatches.push(p); R.add(p);
      }
    }
    // ---- buried mounds: smooth ash domes that hide the town (shots 7-8) ----
    {
      const mGeo = new THREE.SphereGeometry(1, 20, 12);
      for (const [x, z, s] of [[-14, -8, 9], [12, -12, 8], [-20, 8, 7], [18, 6, 9], [-2, -38, 12], [0, -20, 10]] as const) {
        const m = new THREE.Mesh(mGeo, M.ash);
        m.position.set(x, 0.4, z); m.scale.set(s, s * 0.28, s * 0.8);
        this.mounds.push(m); R.add(m);
      }
    }
    // ---- pyroclastic surge: grey puffs racing from the volcano (shot 4) ----
    {
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.smokeDark);
        s.scale.set(26 + i * 8, 12 + i * 3, 20);
        this.surgePuffs.push(s); this.surge.add(s);
      }
    }
    R.add(this.surge);
    // ---- falling pumice + ash: 1200 points, y is a pure function of t ----
    {
      const N_P = 1200;
      const base = new Float32Array(N_P * 3);
      for (let i = 0; i < N_P; i++) {
        base[i * 3] = -45 + Math.random() * 90;
        base[i * 3 + 1] = Math.random() * 60;
        base[i * 3 + 2] = -55 + Math.random() * 110;
      }
      this.ashFallBase = base;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
      const mat = new THREE.PointsMaterial({ color: "#cfc8bc", size: 0.4, transparent: true, opacity: 0 });
      this.ashFall = new THREE.Points(geo, mat);
      this.ashFall.frustumCulled = false;
      R.add(this.ashFall);
    }
    // ---- Misenum terrace (shots 5-6): stone platform + writing desk + scroll ----
    {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(14, 1, 10), M.marbleDark);
      plat.position.set(0, 0.5, 100); plat.receiveShadow = true; this.terrace.add(plat);
      for (let k = 0; k < 5; k++) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), M.marble);
        bal.position.set(-6 + k * 3, 1.5, 95.2); this.terrace.add(bal);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 0.4), M.marble);
      rail.position.set(0, 2.1, 95.2); this.terrace.add(rail);
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.2), M.wood);
      deskTop.position.set(-2, 1.9, 97); deskTop.castShadow = true; this.terrace.add(deskTop);
      for (const [dx, dz] of [[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]] as const) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), M.wood);
        leg.position.set(-2 + dx, 0.95, 97 + dz); this.terrace.add(leg);
      }
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 10), M.sail);
      scroll.rotation.z = Math.PI / 2; scroll.position.set(-2, 2.05, 97); this.terrace.add(scroll);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.7), M.sail);
      sheet.position.set(-1.2, 2.0, 97); sheet.rotation.y = 0.2; this.terrace.add(sheet);
      // P5v2: garis tinta di lembaran — TUMBUH saat Pliny menulis (S6, f1000-1100,
      // update(): scale.x 0.001 -> 1, tumbuh kiri->kanan). Anak sheet (koordinat lokal).
      // Panjang 0.5 m (bukan 0.7): ujung timur garis (x dunia -1.05) tetap IN di CU
      // S6b (fov 30 sempit; garis 0.7 m ujungnya -0.85 = OUT ndc 1.09-1.49, probe v2).
      this.inkLine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.015, 0.05), M.dark);
      this.inkLine.position.set(-0.35, 0.02, 0); sheet.add(this.inkLine);
    }
    R.add(this.terrace);
    // ---- rescue ship (shot 6): hull + mast + sail on the bay ----
    {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 1.1, 1.8), M.wood);
      hull.position.y = 0.4; hull.castShadow = true; this.ship.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 4), M.wood);
      bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(3.2, 0.4, 0); this.ship.add(bow);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.5, 8), M.wood);
      mast.position.y = 3.4; this.ship.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), M.sail);
      sail.position.set(0, 3.6, 0.3); sail.material.side = THREE.DoubleSide; this.ship.add(sail);
      this.ship.position.set(2, -0.2, 80); // FIX restill-1: x=10 terlalu timur —
      // kapal di luar FOV 9:16 dari teras (S5b GAGAL: Pliny melambai ke kapal yang
      // tak terlihat) — x=2 agar Pliny (-2,98) + kapal sama-sama masuk frame S5b.
      this.ship.rotation.y = -0.5;
    }
    R.add(this.ship);
    // ---- dig pit (shot 9): trench + exposed wall + Fiorelli's plaster cast ----
    {
      const [px, pz, W, D, L] = [PIT[0], PIT[2], 7, 2.6, 5];
      for (const [mat, y0, y1] of [[M.ash, 0, 0.85], [M.mud, 0.85, 1.7], [M.ash, 1.7, 2.6]] as [THREE.Material, number, number][]) {
        const h = y1 - y0;
        for (const [w, d, x, z] of [[W, 0.15, 0, -L / 2], [W, 0.15, 0, L / 2], [0.15, L, -W / 2, 0], [0.15, L, W / 2, 0]] as const) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          wall.position.set(px + x, -(y0 + h / 2), pz + z); this.pit.add(wall);
        }
      }
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.15, L), M.mud);
      floor.position.set(px, -D, pz); this.pit.add(floor);
      // exposed house wall fragment at the pit edge
      const frag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.5), M.plasterRed);
      frag.position.set(px - 1.5, 0.8, pz - L / 2 - 0.4); frag.rotation.y = 0.15; frag.castShadow = true; this.pit.add(frag);
      // ash spoil heaps beside the pit
      for (const [hx, hz] of [[px + 5, pz + 1], [px - 5.5, pz - 1]] as const) {
        const heap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.4, 12), M.ash);
        heap.position.set(hx, 0.7, hz); heap.castShadow = true; this.pit.add(heap);
      }
      // the plaster cast: a still white figure lying in the ash (respectful, no gore)
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 6, 12), M.castWhite);
      body.rotation.z = Math.PI / 2 - 0.12; body.position.set(px, -D + 0.35, pz); body.castShadow = true;
      this.castFigure.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), M.castWhite);
      head.position.set(px + 0.95, -D + 0.38, pz + 0.1); head.castShadow = true;
      this.castFigure.add(head);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.6, 4, 8), M.castWhite);
      arm.rotation.z = Math.PI / 2 - 0.5; arm.position.set(px - 0.1, -D + 0.3, pz + 0.45);
      this.castFigure.add(arm);
      this.pit.add(this.castFigure);
      // P5v2: debu abu di atas cetakan — MEMUDAR saat arkeolog menyikat (S8b,
      // update(): opacity 0.75 -> 0, f1451-1556). Kapsul sedikit lebih besar dari
      // badan cetakan, menutupi bentuk putihnya saat masih berdebu; saat disikat,
      // bentuk tubuh muncul (A1: prop berubah keadaan).
      const dustMat = new THREE.MeshBasicMaterial({ color: "#b9ac93", transparent: true, opacity: 0.75 });
      this.castDust = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2, 4, 10), dustMat);
      this.castDust.rotation.z = Math.PI / 2 - 0.12; this.castDust.position.set(px, -D + 0.35, pz);
      this.pit.add(this.castDust);
    }
    R.add(this.pit);
    // ---- bakery oven (shot 1 + shot 4 dilemma bg): brick oven + fresh loaves on the slab and side table ----
    {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.9), M.brick);
      base.position.set(-7, 0.75, 11); base.castShadow = true; this.oven.add(base);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.1), M.marbleDark);
      slab.position.set(-7, 1.62, 11); slab.castShadow = true; this.oven.add(slab);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.5), M.brick);
      chim.position.set(-7.8, 2.4, 10.6); this.oven.add(chim);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.15), M.dark);
      mouth.position.set(-7, 0.75, 12.0); this.oven.add(mouth);
      // Fase 1: oven peel — dayung kayu panjang (gagang + bilah + roti di atasnya).
      // S1a: Titus menariknya keluar dari mulut oven (animasi z di update(): bilah
      // dari z=12.0 (di mulut) ke z=13.5 (keluar, dekat Titus di z=14.5); gagang
      // memanjang +z sampai z~15.1 — tangan push Titus mendarat di gagang.
      // S4a: peel bersandar di mulut oven (posisi istirahat, k=0).
      {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 1.6), M.wood);
        handle.position.set(0, 0.02, 0.8); handle.castShadow = true; this.peel.add(handle);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.9), M.wood);
        blade.position.set(0, 0, -0.15); blade.castShadow = true; this.peel.add(blade);
        const peelLoaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), M.loafFresh);
        peelLoaf.scale.set(1, 0.45, 0.8); peelLoaf.position.set(0, 0.16, -0.15); peelLoaf.castShadow = true;
        this.peel.add(peelLoaf);
        this.peel.position.set(-7, 1.0, 12.0);
        this.oven.add(this.peel);
      }
      const loafGeo = new THREE.SphereGeometry(0.32, 14, 10);
      for (const [lx, lz] of [[-7.6, 11], [-7, 10.9], [-6.4, 11.1]] as const) {
        const loaf = new THREE.Mesh(loafGeo, M.loafFresh);
        loaf.scale.set(1, 0.45, 0.8); loaf.position.set(lx, 1.88, lz); loaf.castShadow = true;
        this.oven.add(loaf);
      }
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.7), M.wood);
      table.position.set(-4.8, 0.45, 11.5); table.castShadow = true; this.oven.add(table);
      for (const [lx, lz] of [[-5.1, 11.5], [-4.5, 11.4]] as const) {
        const loaf = new THREE.Mesh(loafGeo, M.loafFresh);
        loaf.scale.set(1, 0.45, 0.8); loaf.position.set(lx, 1.03, lz); loaf.castShadow = true;
        this.oven.add(loaf);
      }
    }
    R.add(this.oven);
    // ---- strata cutaway (shot 7, DIAGRAM = DUNIA): a cross-section face of the
    // buried town — horizontal ash/pumice/mud bands with a buried roof, a wall
    // fragment and a loaf embedded in the layers. No text, no numbers, no board.
    {
      const bands: [THREE.Material, number, number][] = [
        [M.volcanoTop, 0, 1.4], [M.ash, 1.4, 2.8], [M.mud, 2.8, 4.2],
        [M.plaster, 4.2, 5.6], [M.ash, 5.6, 7.0],
      ];
      for (const [mat, y0, y1] of bands) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(16, y1 - y0, 3.5), mat);
        band.position.set(0, (y0 + y1) / 2, -14); band.castShadow = true; band.receiveShadow = true;
        this.strata.add(band);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 4), M.roof);
      roof.position.set(-4, 3.6, -12.1); roof.rotation.y = Math.PI / 4; roof.castShadow = true;
      this.strata.add(roof);
      const frag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.5), M.plasterRed);
      frag.position.set(4.5, 2.2, -12.1); frag.rotation.y = -0.12; frag.castShadow = true;
      this.strata.add(frag);
      const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), M.wood);
      loaf.scale.set(1, 0.45, 0.8); loaf.position.set(1.5, 4.9, -12.1); loaf.castShadow = true;
      this.strata.add(loaf);
      // P5v2: garis telusur di dinding strata — TUMBUH mengikuti tangan arkeolog
      // (S7, f1167-1350, update(): scale.x 0.001 -> 1, tumbuh dari tangan ke barat).
      // Muka strata di z=-12.25; garis di z=-12.2 (tepat di depannya), y=1.6 (lapisan abu).
      this.traceLine = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.05), M.plaster);
      this.traceLine.position.set(0.8, 1.6, -12.2); this.traceLine.scale.set(0.001, 1, 1);
      this.strata.add(this.traceLine);
    }
    R.add(this.strata);
    // ---- bread callback (shot 9): the carbonised loaf, black but whole, on a stone slab ----
    // Fase 1 §4.2: roti gosong BUKAN bola hitam polos — 2 zona terbaca: kerak gelap
    // (#241f1a) + belahan remah terang (#5a4632) di atasnya + 2 garis retak gelap.
    {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 1.3), M.marbleDark);
      ped.position.set(2, 0.25, 12); ped.castShadow = true; ped.receiveShadow = true;
      this.breadSlab.add(ped);
      const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), M.loafBurnt);
      loaf.scale.set(1, 0.42, 0.72); loaf.position.set(2, 0.72, 12); loaf.castShadow = true;
      this.breadSlab.add(loaf); this.breadLoaf.push({ m: loaf, b: loaf.scale.clone() });
      const split = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), M.crumb);
      split.scale.set(1, 0.35, 0.7); split.position.set(2, 0.95, 12); split.castShadow = true;
      this.breadSlab.add(split); this.breadLoaf.push({ m: split, b: split.scale.clone() });
      for (const [cx, cz, ry] of [[1.85, 12.1, 0.4], [2.15, 11.9, -0.3]] as const) {
        const crack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.08), M.dark);
        crack.position.set(cx, 0.98, cz); crack.rotation.y = ry; this.breadSlab.add(crack);
        this.breadLoaf.push({ m: crack, b: crack.scale.clone() }); // P5v2: retak ikut menyusut
      }
      const crumbGeo = new THREE.SphereGeometry(0.09, 8, 6);
      for (const [cx, cz] of [[1.4, 12.4], [2.6, 11.7], [2.3, 12.5]] as const) {
        const c = new THREE.Mesh(crumbGeo, M.loafBurnt);
        c.position.set(cx, 0.55, cz); this.breadSlab.add(c); // remah TETAP di slab (tidak menyusut)
      }
    }
    R.add(this.breadSlab);
    // ---- P5v2 (A5): puing S4 — genteng jatuh + keranjang terbalik + tumpukan abu
    // di sepanjang jalur lari Titus (x≈0, z 12-18). Muncul saat abu mulai turun
    // (ashAt > 0.3, dari S3; update() mengatur visible) — BUKAN di S1 yang damai.
    {
      for (const [tx, tz, ry] of [[-0.5, 13, 0.4], [0.8, 15.5, -0.3], [-1.2, 17, 0.9], [1.5, 13.5, 0.2]] as const) {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.5), M.roof);
        tile.position.set(tx, 0.05, tz); tile.rotation.y = ry; tile.castShadow = true;
        this.debris.add(tile);
      }
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.5, 10), M.wood);
      basket.rotation.z = Math.PI / 2; basket.position.set(1.2, 0.3, 16.5); basket.castShadow = true;
      this.debris.add(basket);
      for (const [hx, hz, s] of [[-1.5, 14, 1.2], [0.5, 17.5, 1.5], [2, 15, 0.9]] as const) {
        const heap = new THREE.Mesh(new THREE.ConeGeometry(0.7 * s, 0.5 * s, 10), M.ash);
        heap.position.set(hx, 0.2 * s, hz); heap.castShadow = true;
        this.debris.add(heap);
      }
      R.add(this.debris);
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
    // ---- light rig: camera-relative sun frozen per shot; ash darkens everything ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    const dark = ashDarkAt(t);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI * (1 - 0.6 * dark);
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI * (1 - 0.75 * dark);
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
    // ---- sky, fog, sun disc + halo, clouds (shot 8: clouds race — centuries passing) ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => {
      untone(h, su["c" + i].value);
      if (dark > 0) su["c" + i].value.lerp(this.tmpC.set("#3a3632"), dark * 0.8);
    });
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    if (dark > 0) this.fog.color.lerp(this.tmpC.set("#4a4440"), dark * 0.7);
    this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    const cloudT = t * 1.5 + (id === 8 ? (t - 44.33) * 14 : 0);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      m.position.set(Math.cos(a) * d + cloudT * 8 - 160, 120 + (i % 4) * 38, Math.sin(a) * d);
    }
    // ---- volcano: smoke column + crater glow follow the eruption ----
    const er = eruptionAt(t);
    this.volcano.visible = true;
    (this.craterGlow.material as THREE.MeshBasicMaterial).opacity = 0.85 * er;
    this.smoke.forEach((m, i) => {
      const g = er * (0.55 + 0.45 * Math.sin(t * 0.7 + i * 1.3));
      m.scale.setScalar(Math.max(0.001, (18 + i * 7) * (0.4 + 0.6 * er)));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.15 + 0.55 * Math.max(0, g);
      m.visible = er > 0.02;
    });
    // ---- surge: grey wall racing from the volcano toward the town (shot 4) ----
    const sg = surgeAt(t);
    this.surge.visible = sg > 0.01;
    if (this.surge.visible) {
      this.surgePuffs.forEach((m, i) => {
        m.position.set(-30 + i * 14 + sg * 30, 8 + i * 4, -160 + sg * 175 + i * 6);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * sg;
      });
    }
    // ---- falling pumice + ash (shots 2-4) ----
    const af = ashFallAt(t);
    const afMat = this.ashFall.material as THREE.PointsMaterial;
    afMat.opacity = 0.9 * af;
    this.ashFall.visible = af > 0.02;
    if (this.ashFall.visible) {
      const pos = this.ashFall.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const bx = this.ashFallBase[i * 3], by = this.ashFallBase[i * 3 + 1], bz = this.ashFallBase[i * 3 + 2];
        arr[i * 3] = bx;
        arr[i * 3 + 1] = 60 - ((t * 9 + by) % 60);
        arr[i * 3 + 2] = bz;
      }
      pos.needsUpdate = true;
    }
    // ---- ash cover: streets grey over, then the town is buried, then dug out ----
    const ash = ashAt(t), buried = buriedAt(t), dig = digAt(t);
    (this.ashOverlay.material as THREE.MeshBasicMaterial).opacity = 0.85 * ash * (1 - dig);
    this.ashOverlay.visible = ash > 0.02 && dig < 0.5;
    this.ashPatches.forEach((p) => {
      (p.material as THREE.MeshBasicMaterial).opacity = 0.7 * ash;
      p.visible = ash > 0.02;
    });
    // mounds grow with `buried` (base sizes stored inline, same order as construction)
    const moundBase = [9, 8, 7, 9, 12, 10];
    this.mounds.forEach((m, i) => {
      const base = moundBase[i];
      m.visible = buried > 0.02;
      m.scale.set(base, Math.max(0.001, base * 0.28 * buried), base * 0.8);
    });
    // buried town hides under the mounds; the dig pit opens in shot 9
    this.town.visible = buried < 0.5;
    this.pit.visible = dig > 0.02;
    this.terrace.visible = id === 5 || id === 6; // Misenum: S5 Pliny point/wave + S6 write
    this.ship.visible = id === 5 || id === 6;
    if (this.ship.visible) {
      this.ship.position.y = -0.2 + 0.12 * Math.sin(t * 1.1);
      // Fase 1: kapal paman berlayar ke UTARA (-z, menuju Pompeii/bahaya), bukan ke
      // timur (+x, v2). Arah ini yang benar (menyelamatkan orang) + kapal jadi
      // target lambaian Pliny di S6c (di utara teras, searah pandang kamera S6c).
      this.ship.position.z = 80 - (t - 26.865) * 0.55; // sailing toward the danger (S5 start Tigor)
    }
    // shot-gated props: oven (shot 1 + shot 4 dilemma bg — oven = "pilihan" kiri),
    // strata cutaway (shot 7), bread slab (shot 9)
    this.oven.visible = id === 1 || id === 4;
    // Fase 1: peel ditarik keluar selama S1a (t 0-2.67, f 0-80 Tigor) — bilah z 12.0 -> 13.5;
    // di luar S1a peel istirahat di mulut oven (z=12.0). Gagang ikut (group).
    if (id === 1 && t < 2.67) {
      const k = Math.max(0, Math.min(1, t / 2.67));
      this.peel.position.set(-7, 1.0, 12.0 + 1.5 * k);
    } else {
      this.peel.position.set(-7, 1.0, 12.0);
    }
    this.strata.visible = id === 7;
    this.breadSlab.visible = id === 9;
    // ---- P5v2 (A1 "ATAU" — prop berubah keadaan, update per-frame) ----
    // (a) garis tinta TUMBUH saat Pliny menulis (S6, f1000-1100), kiri->kanan.
    const ik = id === 6 ? smooth((f - 1000) / 100) : 0;
    this.inkLine.scale.x = Math.max(0.001, ik);
    this.inkLine.position.x = -0.35 + 0.25 * ik;
    this.inkLine.visible = id === 6 && ik > 0.001;
    // (b) debu cetakan MEMUDAR saat disikat (S8b, f1451-1556): opacity 0.75 -> 0.
    const dk = id === 8 ? smooth((f - 1451) / 105) : 0;
    (this.castDust.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - dk);
    this.castDust.visible = id === 8 && dk < 1;
    // (c) garis telusur TUMBUH mengikuti tangan (S7, f1167-1350).
    const tk = id === 7 ? smooth((f - 1167) / 183) : 0;
    this.traceLine.scale.x = Math.max(0.001, tk);
    this.traceLine.position.x = 0.8 - 0.8 * tk;
    this.traceLine.visible = id === 7 && tk > 0.001;
    // (d) puing S4 muncul saat abu turun (ashAt > 0.3, dari S3), bukan di S1 damai.
    this.debris.visible = ash > 0.3;
    // (e) roti 3D di lempengan MENYUSUT saat diangkat (S9b, f1674-1720) — ia
    // memegang roti itu (toon loaf naik), jadi roti di slab hilang; remah tetap.
    const lk = id === 9 ? smooth((f - 1674) / 46) : 0;
    const ls = Math.max(0.001, 1 - lk);
    this.breadLoaf.forEach(({ m, b }) => m.scale.set(b.x * ls, b.y * ls, b.z * ls));
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = pompeiiStage(id, t, { pos: cam.position, right });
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
