// Titanic in the North Atlantic as one three.js scene: night sea + moon + stars,
// the ship (procedural: hull, 4 funnels, 2 masts, lit portholes) that heels,
// pitches and breaks in two, the compartment cutaway (shots 5 + 8, the latter
// with the glowing spillover over the bulkhead tops), the radio room, icebergs,
// lifeboats (Kenney canoes), the rescue ship Carpathia, and the wreck on the
// seabed. update(id, f, camera) poses everything for shot `id` at frame f.
// Shot order is v2 (NASKAH-07-TITANIC-V2.md): 1 lookout close-up, 2 dock,
// 3 radio+ice, 4 lookout+collision, 5 cutaway (5 flooded), 6 lifeboats,
// 7 break+sink, 8 spillover diagram, 9 wreck, 10 sunrise+Carpathia.
// Night is a per-shot override (dark sky stops + dimmed rig + moon/stars),
// same pattern as Krakatau's ash-sky override — the bridge only has
// "day" | "golden" presets, so SHOTS keep those and world.ts darkens the night
// ones. update() is a pure function of (id, f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, titanicStage } from "./cast";
import { FPS, SHOTS, camAt, listAt, pitchAt, sinkAt, sternPitchAt, sternSinkAt, floodAt, spillAt, iceDriftAt, rocketAt, boatDriftAt, BREAK_T, smooth, V3, ShotDef } from "./story";

const KENNEY = ["canoe", "lantern", "cart", "tree_oak", "tree_default", "tree_cone", "plant_bushDetailed", "plant_bush"];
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

// night sky stops (shots 1, 3-7, 9): near-black blue, moonlit horizon band
const NIGHT_SKY = ["#04060d", "#070d1d", "#0d1830", "#0a1226", "#030510"];
// dawn sky for the Carpathia shots is the golden preset; the wreck (shot 9)
// gets the night sky plus a darker seabed fog below.

type Mats = Record<string, THREE.Material>;

/** One ocean liner, built as two halves (bow + stern) so it can break in two.
 *  Axis: bow +X, waterline y=0, deck y=5, funnels top y=20, masts y=26. */
const buildShip = (M: Mats, opts: { funnels: number; len: number; hull: string; deck: string; funnel: string }): { group: THREE.Group; bow: THREE.Group; stern: THREE.Group } => {
  const len = opts.len, half = len / 2;
  const group = new THREE.Group();
  const bow = new THREE.Group();
  const stern = new THREE.Group();
  const hullMat = lam(`hull${opts.funnels}${len}`, () => ({ color: opts.hull }));
  const deckMat = lam(`deck${opts.funnels}${len}`, () => ({ color: opts.deck }));
  const funnelMat = lam(`funnel${opts.funnels}${len}`, () => ({ color: opts.funnel }));
  const blackMat = lam(`black${opts.funnels}${len}`, () => ({ color: "#14161c" }));
  const winMat = new THREE.MeshBasicMaterial({ color: "#ffd98a" });
  const winDark = new THREE.MeshBasicMaterial({ color: "#2a2f3a" });
  const split = 2; // break point, just forward of midship (funnel 3 stays with the bow)
  // ---- bow half: hull front + bow cone + fore superstructure + 2 fore funnels + fore mast
  {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(half + split, 7, 9), hullMat);
    hull.position.set((half + split) / 2 - split, 1.5, 0); hull.castShadow = true; bow.add(hull);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(4.5, 14, 12), hullMat);
    nose.rotation.z = -Math.PI / 2; nose.scale.set(0.78, 1, 1); // flatten world-Y: 9 wide x 7 tall, matches the hull
    nose.position.set(half + 7, 1.5, 0); nose.castShadow = true; bow.add(nose);
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(half - 6, 2.5, 7.5), deckMat);
    deck1.position.set(half / 2, 6.2, 0); deck1.castShadow = true; bow.add(deck1);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(half - 14, 2.5, 6.5), deckMat);
    deck2.position.set(half / 2 - 2, 8.6, 0); deck2.castShadow = true; bow.add(deck2);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 7), deckMat);
    bridge.position.set(half - 12, 10.8, 0); bridge.castShadow = true; bow.add(bridge);
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.8, 7.2), winDark);
    bridgeWin.position.set(half - 12, 11.4, 0); bow.add(bridgeWin);
    // funnels 3-4 (counting from the bow) belong to the bow half
    const fxs = opts.funnels === 4 ? [6, 16] : opts.funnels === 2 ? [8] : [];
    for (const fx of fxs) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 9, 14), funnelMat);
      f.position.set(fx, 14.5, 0); f.castShadow = true; bow.add(f);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 2, 14), blackMat);
      top.position.set(fx, 18, 0); bow.add(top);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 16, 8), blackMat);
    mast.position.set(half - 8, 13, 0); bow.add(mast);
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 10), blackMat);
    nest.position.set(half - 8, 22, 0); bow.add(nest);
  }
  // ---- stern half: hull rear + rounded stern + aft superstructure + funnels 1-2 + aft mast
  {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(half - split, 7, 9), hullMat);
    hull.position.set((-half - split) / 2, 1.5, 0); // spans [-half, -split]
    hull.castShadow = true; stern.add(hull);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(4.5, 14, 10), hullMat);
    tail.scale.set(1.4, 0.78, 1); tail.position.set(-half, 1.5, 0); tail.castShadow = true; stern.add(tail);
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(half - 8, 2.5, 7.5), deckMat);
    deck1.position.set(-half / 2 - 2, 6.2, 0); deck1.castShadow = true; stern.add(deck1);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(half - 16, 2.5, 6.5), deckMat);
    deck2.position.set(-half / 2 - 2, 8.6, 0); deck2.castShadow = true; stern.add(deck2);
    const fxs = opts.funnels === 4 ? [-14, -4] : opts.funnels === 2 ? [-8] : [];
    for (const fx of fxs) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 9, 14), funnelMat);
      f.position.set(fx, 14.5, 0); f.castShadow = true; stern.add(f);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 2, 14), blackMat);
      top.position.set(fx, 18, 0); stern.add(top);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 14, 8), blackMat);
    mast.position.set(-half + 8, 12, 0); stern.add(mast);
  }
  // ---- lit portholes along both sides (both halves carry their own rows)
  for (const [grp, x0, x1] of [[bow, -split, half], [stern, -half, -split]] as const) {
    for (let x = x0 + 3; x < x1 - 2; x += 4) {
      for (const [y, z] of [[2.5, 4.56], [2.5, -4.56], [4.0, 4.56], [4.0, -4.56]] as const) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.15), winMat);
        w.position.set(x, y, z); (grp as THREE.Group).add(w);
      }
    }
  }
  group.add(bow, stern);
  return { group, bow, stern };
};

export class TitanicWorld {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private moonDisc: THREE.Sprite;
  private stars: THREE.Points;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private ship = { group: new THREE.Group(), bow: new THREE.Group(), stern: new THREE.Group() };
  private carpathia = { group: new THREE.Group(), bow: new THREE.Group(), stern: new THREE.Group() };
  private sea: THREE.Mesh;
  private seaBase: Float32Array;
  private cutaway = new THREE.Group();
  private floodCells: THREE.Mesh[] = [];
  private spill = new THREE.Group();
  private spillStream: THREE.Mesh;
  private spillCell: THREE.Mesh;
  private waterMat: THREE.MeshBasicMaterial;
  private waterGlow: THREE.MeshBasicMaterial;
  private radioRoom = new THREE.Group();
  private icebergs: THREE.Group[] = [];
  private boats: THREE.Object3D[] = [];
  private boatBase: [number, number][] = [];
  private wreck = new THREE.Group();
  private seabed: THREE.Mesh;
  private rocket: THREE.Mesh;
  private rocketLight: THREE.PointLight;
  private wreckLight: THREE.PointLight;
  private dock = new THREE.Group();
  private smoke: THREE.Mesh[] = [];
  private smokeMat: THREE.MeshBasicMaterial;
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
    // the moon reuses the disc texture, pale + smaller, for night shots
    this.moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(0.85, 0.9, 1.1), fog: false, depthWrite: false, transparent: true, opacity: 0.95 }));
    this.moonDisc.renderOrder = -0.5; this.moonDisc.frustumCulled = false; this.moonDisc.layers.set(NOINK); R.add(this.moonDisc);
    // stars: 400 points on the upper dome, night only
    {
      const n = 400, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i * 2.39996) % (Math.PI * 2), el = 0.12 + ((i * 0.731) % 1) * 1.35, r = 950;
        pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
        pos[i * 3 + 1] = Math.sin(el) * r;
        pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#dfe8ff", size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
      this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    }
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
    M.sea = lam("seaTitanic", () => ({ color: "#0e2f52" }));
    M.seaNight = lam("seaTitanicNight", () => ({ color: "#081426" }));
    M.ice = lam("iceTitanic", () => ({ color: "#dfeaf2", flatShading: true }));
    M.iceBlue = lam("iceBlueTitanic", () => ({ color: "#a8c8de", flatShading: true }));
    M.wood = lam("woodTitanic", () => ({ map: stoneHD("woodTitanic", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.iron = lam("ironTitanic", () => ({ color: "#3d414c" }));
    M.dark = lam("darkTitanic", () => ({ color: "#2a2622" }));
    M.wall = lam("wallTitanic", () => ({ color: "#e8ddc4" }));
    M.quay = lam("quayTitanic", () => ({ map: stoneHD("quayTitanic", ["#9a938a", "#8a837a", "#a89f94", "#7d766d"], "#5d564e") }));
    const waterMat = new THREE.MeshBasicMaterial({ color: "#1e6fb8", transparent: true, opacity: 0.85 });
    M.water = waterMat; this.waterMat = waterMat;
    // glowing blue for the shot-8 spillover (colour >1 trips the bloom pass,
    // same trick as Krakatau's magma: new THREE.Color(4.0, 3.0, 1.2))
    const waterGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.05, 2.3), transparent: true, opacity: 0.9 });
    M.waterGlow = waterGlow; this.waterGlow = waterGlow;
    M.cellDry = lam("cellDryTitanic", () => ({ color: "#c9b98a" }));
    M.cellWall = lam("cellWallTitanic", () => ({ color: "#4a4640" }));
    M.seabed = lam("seabedTitanic", () => ({ color: "#0a1420" }));

    // ---- sea: big segmented plane, gentle swell always, heave while sinking ----
    const seaG = new THREE.PlaneGeometry(800, 800, 80, 80); seaG.rotateX(-Math.PI / 2);
    this.seaBase = (seaG.attributes.position.array as Float32Array).slice();
    this.sea = new THREE.Mesh(seaG, M.sea);
    this.sea.position.y = -0.6; this.sea.receiveShadow = true; R.add(this.sea);

    // ---- Titanic (4 funnels, 70 m) + Carpathia (2 funnels, 50 m) ----
    this.ship = buildShip(M, { funnels: 4, len: 70, hull: "#1c1e24", deck: "#f1efe6", funnel: "#d8a03c" });
    R.add(this.ship.group);
    this.carpathia = buildShip(M, { funnels: 2, len: 50, hull: "#23262e", deck: "#e8e2d2", funnel: "#c0392b" });
    this.carpathia.group.position.set(-30, 0, -10);
    this.carpathia.group.rotation.y = 0.5;
    R.add(this.carpathia.group);

    // ---- compartment cutaway (shots 5 + 8): hull side profile, 16 cells,
    // the 5 forward cells flood blue as floodAt rises ----
    {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(56, 7, 1.2), M.cellWall);
      hull.position.set(0, 3.5, 0); this.cutaway.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(56, 1, 1.4), M.cellDry);
      deck.position.set(0, 7.4, 0); this.cutaway.add(deck);
      for (let i = 0; i < 16; i++) {
        const x = -26.25 + i * 3.5;
        const cell = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.6, 1.3), M.cellDry);
        cell.position.set(x, 3.4, 0); this.cutaway.add(cell);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.6, 1.35), M.cellWall);
        wall.position.set(x + 1.75, 3.4, 0); this.cutaway.add(wall);
        if (i < 5) {
          const water = new THREE.Mesh(new THREE.BoxGeometry(3.0, 5.4, 1.32), M.water);
          water.position.set(x, 0.7, 0); water.scale.y = 0.01;
          this.cutaway.add(water); this.floodCells.push(water);
        }
      }
      // two funnels on the cutaway silhouette so it still reads as a ship
      const cutFunnelMat = lam("cutFunnel", () => ({ color: "#d8a03c" }));
      for (const fx of [6, 16]) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 9, 12), cutFunnelMat);
        f.position.set(fx, 12, 0); this.cutaway.add(f);
      }
      // ---- spillover (shot 8 only, DIAGRAM = DUNIA): glowing water cresting
      // the bulkhead between cell 5 (index 4, centre x=-12.25) and cell 6
      // (index 5, centre x=-8.75); the wall top is at y=6.2. The stream is a
      // tilted slab arcing over the wall; the cell-6 block rises with spillAt.
      // Lives inside the cutaway group so it inherits the shot-5 list tilt.
      {
        const streamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.15, 2.5), transparent: true, opacity: 0.95 });
        // depth 1.5 > cell depth 1.3: the stream sits proud of the cell faces
        // (like the flood blocks at 1.32) instead of hiding inside them
        this.spillStream = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 1.5), streamMat);
        this.spillStream.position.set(-10.0, 6.0, 0);
        this.spillStream.rotation.z = -0.55;
        this.spill.add(this.spillStream);
        this.spillCell = new THREE.Mesh(new THREE.BoxGeometry(3.0, 5.4, 1.32), M.waterGlow);
        this.spillCell.position.set(-8.75, 0.7, 0);
        this.spillCell.scale.y = 0.01;
        this.spill.add(this.spillCell);
        this.cutaway.add(this.spill);
      }
      this.cutaway.position.set(0, 0, 0);
    }
    R.add(this.cutaway);

    // ---- radio room (shot 4a only): floor, back wall, desk, telegraph key, papers, lamp ----
    {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.2, 7), M.wood);
      floor.position.set(0, -0.1, 0); floor.receiveShadow = true; this.radioRoom.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 0.2), M.wall);
      wall.position.set(0, 2, -3.4); this.radioRoom.add(wall);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.9, 1.6), M.wood);
      desk.position.set(-0.5, 0.45, -2.4); desk.castShadow = true; this.radioRoom.add(desk);
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.3), M.iron);
      key.position.set(-0.5, 0.98, -2.4); this.radioRoom.add(key);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), M.iron);
      lever.position.set(-0.5, 1.2, -2.4); lever.rotation.z = 0.4; this.radioRoom.add(lever);
      const paperMat = lam("paperTitanic", () => ({ color: "#f5f0e6" }));
      for (let i = 0; i < 4; i++) {
        const paper = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.9), paperMat);
        paper.position.set(0.8 + (i % 2) * 0.9, 0.92, -2.2 - Math.floor(i / 2) * 0.5);
        paper.rotation.y = (i - 1.5) * 0.3; this.radioRoom.add(paper);
      }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: "#ffd98a" }));
      lamp.position.set(0, 3.4, 0); this.radioRoom.add(lamp);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.5, 12, 1, true), M.dark);
      shade.position.set(0, 3.7, 0); this.radioRoom.add(shade);
    }
    R.add(this.radioRoom);

    // ---- icebergs (shots 4b-5): faceted white-blue masses ----
    for (const [x, z, s, ry] of [[30, -25, 1.2, 0.4], [-22, -40, 0.9, 1.2], [48, -8, 0.7, 2.1]] as const) {
      const g = new THREE.Group();
      const main = new THREE.Mesh(new THREE.IcosahedronGeometry(7 * s, 0), M.ice);
      main.position.y = 2.5 * s; main.castShadow = true; g.add(main);
      const peak = new THREE.Mesh(new THREE.IcosahedronGeometry(3.5 * s, 0), M.iceBlue);
      peak.position.set(2 * s, 7 * s, -1 * s); g.add(peak);
      const foot = new THREE.Mesh(new THREE.IcosahedronGeometry(4 * s, 0), M.iceBlue);
      foot.position.set(-3 * s, 1 * s, 2 * s); g.add(foot);
      g.position.set(x, 0, z); g.rotation.y = ry;
      R.add(g); this.icebergs.push(g);
    }

    // ---- lifeboats (Kenney canoes, shots 7-8): 5 boats, 2 with people (cast.ts) ----
    const boatSpots: [number, number, number][] = [[-12, 6, 0.4], [-4, -2, -0.5], [4, 10, 1.1], [10, -6, -0.9], [-18, -8, 0.2]];
    for (const [x, z, ry] of boatSpots) {
      const o = kitClone(kit, "canoe", 1.6);
      if (!o) continue;
      o.position.set(x, 0.1, z); o.rotation.y = ry; R.add(o); this.boats.push(o);
      this.boatBase.push([x, z]);
    }

    // ---- the wreck (shot 9 only): seabed + broken bow half-buried + debris + lights ----
    {
      this.seabed = new THREE.Mesh(new THREE.CircleGeometry(140, 32), M.seabed);
      this.seabed.rotation.x = -Math.PI / 2; this.seabed.position.y = -20; this.seabed.receiveShadow = true;
      this.wreck.add(this.seabed);
      const bowWreck = buildShip(M, { funnels: 0, len: 40, hull: "#15171c", deck: "#8a8378", funnel: "#d8a03c" });
      bowWreck.group.position.set(0, -19, 0);
      bowWreck.group.rotation.set(0, 0.7, -0.42);
      bowWreck.group.scale.set(1, 1, 1);
      this.wreck.add(bowWreck.group);
      for (let i = 0; i < 14; i++) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.8 + (i % 3) * 0.5, 0.4, 0.6), M.dark);
        d.position.set(-18 + (i * 3.1) % 36, -19.7, -10 + (i * 2.7) % 20);
        d.rotation.y = i * 0.9; this.wreck.add(d);
      }
      // submersible searchlight cone (translucent) + point light
      const cone = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: "#bcd8ff", transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false }));
      cone.position.set(8, -9, 12); cone.rotation.set(0.5, 0, 0.9); this.wreck.add(cone);
      this.wreckLight = new THREE.PointLight("#cfe0ff", 900, 70, 1.8);
      this.wreckLight.position.set(8, -8, 12); this.wreck.add(this.wreckLight);
      // drifting marine snow (points)
      const n = 220, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = -30 + ((i * 7.3) % 60);
        pos[i * 3 + 1] = -20 + ((i * 3.7) % 14);
        pos[i * 3 + 2] = -20 + ((i * 5.1) % 40);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const snow = new THREE.Points(g, new THREE.PointsMaterial({ color: "#cfe0ff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7 }));
      snow.frustumCulled = false; this.wreck.add(snow);
    }
    R.add(this.wreck);

    // ---- distress rocket (shot 6): red flare sphere + light ----
    this.rocket = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: "#ff3a2a" }));
    this.rocket.frustumCulled = false; R.add(this.rocket);
    this.rocketLight = new THREE.PointLight("#ff3a2a", 0, 90, 1.6);
    R.add(this.rocketLight);

    // ---- Southampton dock (shot 2): quay + crates + lanterns ----
    {
      const quay = new THREE.Mesh(new THREE.BoxGeometry(90, 2, 14), M.quay);
      quay.position.set(0, 0.2, 17); quay.receiveShadow = true; this.dock.add(quay);
      for (const [x, z] of [[-30, 20], [-18, 22], [24, 20], [32, 22]] as const) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), M.wood);
        crate.position.set(x, 2.1, z); crate.rotation.y = x * 0.1; crate.castShadow = true; this.dock.add(crate);
      }
      for (const [x, z] of [[-38, 14], [-8, 14], [14, 14], [38, 14]] as const) {
        const o = kitClone(kit, "lantern", 1.6);
        if (!o) continue;
        o.position.set(x, 1.2, z); this.dock.add(o);
      }
      const cart = kitClone(kit, "cart", 1.4);
      if (cart) { cart.position.set(-22, 1.2, 21); cart.rotation.y = 0.6; this.dock.add(cart); }
    }
    R.add(this.dock);

    // ---- funnel smoke (shot 2): grey puffs above funnels 1-2 ----
    this.smokeMat = new THREE.MeshBasicMaterial({ color: "#8a8578", transparent: true, opacity: 0.45, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.6 + (i % 3) * 0.7, 10, 8), this.smokeMat);
      s.frustumCulled = false; this.smoke.push(s); R.add(s);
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
    const night = s.night;
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot; night dims it to moonlight ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(night ? "#8fa8d8" : L.sky); this.hemi.groundColor.set(night ? "#0a1424" : L.ground);
    this.hemi.intensity = L.hemiI * (night ? 0.45 : 1);
    this.sun.color.set(night ? "#a8c0e8" : L.sunCol); this.sun.intensity = L.sunI * (night ? 0.22 : 1);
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
    // ---- sky, fog, sun/moon disc + halo, stars, clouds ----
    const su = this.skyMat.uniforms;
    const stops = night ? NIGHT_SKY : K.sky.c;
    stops.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    if (night) { untone(id === 9 ? "#050a14" : "#0a1226", this.fog.color); this.fog.near = 40; this.fog.far = id === 9 ? 160 : 380; }
    else { untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar; }
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    this.moonDisc.visible = night && id !== 9;
    this.stars.visible = night;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    if (this.moonDisc.visible) {
      const md = new THREE.Vector3(-0.45, 0.62, -0.64).normalize();
      this.moonDisc.position.copy(cam.position).addScaledVector(md, 900);
      this.moonDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(2.6)));
    }
    if (this.stars.visible) this.stars.position.copy(cam.position);
    const cloudT = t * 1.5;
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      // night dims the clouds to near-invisible dark blue
      const g = night ? 0.16 : 1.1;
      mat.color.setRGB(g, g * 0.97, g * 1.05);
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      m.position.set(Math.cos(a) * d + cloudT * 8 - 160, 120 + (i % 4) * 38, Math.sin(a) * d);
    }
    // ---- sea: gentle swell always; heave near the ship while it sinks ----
    const heave = listAt(t) / 10 + pitchAt(t) / 34;
    const pos = this.sea.geometry.attributes.position as THREE.BufferAttribute;
    {
      for (let i = 0; i < pos.count; i++) {
        const x = this.seaBase[i * 3], z = this.seaBase[i * 3 + 2];
        const d = Math.hypot(x, z);
        let y = 0.12 * Math.sin(0.08 * x + t * 0.9) * Math.cos(0.06 * z - t * 0.7);
        if (heave > 0.01) {
          const near = smooth((90 - d) / 60);
          y += heave * 0.9 * near * Math.sin(0.22 * (x + z) - t * 5) * Math.sin(0.11 * x + t * 2.3);
        }
        pos.array[i * 3 + 1] = y;
      }
      pos.needsUpdate = true;
      this.sea.geometry.computeVertexNormals();
    }
    // ---- the ship: pose per the sinking envelope; hidden in cutaway/radio/wreck shots ----
    const inRoom = id === 3 && f < 436;
    const shipVisible = id === 1 || id === 2 || id === 4 || id === 7 || (id === 3 && !inRoom);
    this.ship.group.visible = shipVisible;
    if (shipVisible) {
      const deg = THREE.MathUtils.degToRad;
      if (t < BREAK_T) {
        this.ship.group.rotation.set(0, 0, -deg(pitchAt(t)));
        this.ship.group.rotation.x = deg(listAt(t));
        this.ship.group.position.y = -sinkAt(t);
        this.ship.bow.rotation.set(0, 0, 0); this.ship.bow.position.y = 0;
        this.ship.stern.rotation.set(0, 0, 0); this.ship.stern.position.y = 0;
      } else {
        // frozen at the break pose; the halves move on their own from here
        this.ship.group.rotation.set(0, 0, -deg(18));
        this.ship.group.rotation.x = deg(10);
        this.ship.group.position.y = -4;
        const dt = t - BREAK_T;
        this.ship.bow.rotation.z = -deg(Math.min(52, dt * 14));
        this.ship.bow.position.y = -Math.min(26, dt * 9);
        this.ship.stern.rotation.z = deg(sternPitchAt(t));
        this.ship.stern.position.y = -(sternSinkAt(t) - 4);
      }
    }
    // ---- Carpathia (shot 10 only, v2): sails away into the sunrise ----
    this.carpathia.group.visible = id === 10;
    if (id === 10) {
      const u = smooth((t - 62.12) / 5.38);
      this.carpathia.group.position.set(-36 - 10 * u, 0.15 * Math.sin(t * 1.1), -6 - 4 * u);
    }
    // ---- cutaway (shots 5 + 8): flood the 5 forward cells; in shot 5 the
    // section lists with the ship (listAt), in shot 8 the water glows and
    // spills over the bulkhead tops into cell 6 (spillAt) ----
    this.cutaway.visible = id === 5 || id === 8;
    if (id === 5 || id === 8) {
      this.cutaway.rotation.z = -THREE.MathUtils.degToRad(listAt(t) * 0.5);
      const fl = floodAt(t);
      for (const cell of this.floodCells) {
        // water block bottom-anchored: spans [0.6, 0.6 + 5.4*fl]
        cell.scale.y = Math.max(0.01, fl);
        cell.position.y = 0.6 + 2.7 * cell.scale.y;
        cell.material = id === 8 ? this.waterGlow : this.waterMat;
      }
      this.spill.visible = id === 8;
      if (id === 8) {
        const sp = spillAt(t);
        // scale X/Y only — Z stays 1 so the stream keeps its 1.5 depth and
        // stays proud of the cell faces (front z=0.75 > cell front 0.65).
        // setScalar(sp) shrank the depth below the cells (1.5*sp < 1.3 for
        // sp<0.87) and the stream hid INSIDE the cell boxes — invisible at
        // f=1450 (sp=0.66) in the first still test.
        this.spillStream.scale.set(Math.max(0.05, sp), Math.max(0.05, sp), 1);
        this.spillCell.scale.y = Math.max(0.01, sp * 0.55);
        this.spillCell.position.y = 0.6 + 2.7 * this.spillCell.scale.y;
      }
    }
    // ---- radio room (shot 3a) ----
    this.radioRoom.visible = inRoom;
    // ---- icebergs (shots 3b-4): drift toward the ship, bob on the swell ----
    const iceVisible = (id === 3 && !inRoom) || id === 4;
    for (let i = 0; i < this.icebergs.length; i++) {
      const g = this.icebergs[i];
      g.visible = iceVisible;
      if (iceVisible) {
        const drift = iceDriftAt(t);
        g.position.x = [30, -22, 48][i] - drift * (i === 0 ? 1 : 0.4);
        g.position.y = 0.15 * Math.sin(t * 0.9 + i * 2.1);
        g.rotation.z = 0.02 * Math.sin(t * 0.7 + i);
      }
    }
    // ---- lifeboats (shot 6): bob + drift away from the wreck site ----
    const boatVisible = id === 6;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      b.visible = boatVisible;
      if (boatVisible) {
        const drift = boatDriftAt(t);
        const [bx, bz] = this.boatBase[i];
        b.position.set(bx - drift * 0.7, 0.1 + 0.12 * Math.sin(t * 1.1 + i * 2.1), bz + drift * 0.25);
        b.rotation.z = 0.04 * Math.sin(t * 0.9 + i);
      }
    }
    // ---- the wreck (shot 9): seabed, broken bow, marine snow ----
    this.wreck.visible = id === 9;
    // ---- distress rocket (shot 7) ----
    const rk = rocketAt(t);
    this.rocket.visible = rk.y > -50;
    if (this.rocket.visible) {
      this.rocket.position.set(6, rk.y, 4);
      const s = 0.9 + rk.burst * 2.2;
      this.rocket.scale.setScalar(s);
      (this.rocket.material as THREE.MeshBasicMaterial).color.set(rk.burst > 0.5 ? "#ff6a3a" : "#ff3a2a");
      this.rocketLight.position.copy(this.rocket.position);
      this.rocketLight.intensity = 60 + rk.burst * 400;
    } else {
      this.rocketLight.intensity = 0;
    }
    // ---- dock (shot 2) + funnel smoke rising ----
    this.dock.visible = id === 2;
    for (let i = 0; i < this.smoke.length; i++) {
      const s = this.smoke[i];
      s.visible = id === 2;
      if (id === 2) {
        const u = ((t * 0.25 + i * 0.17) % 1);
        const fx = i % 2 === 0 ? -14 : -4;
        s.position.set(fx + u * 3, 19 + u * 12, (i % 3 - 1) * 1.5);
        s.scale.setScalar(0.6 + u * 1.6);
        this.smokeMat.opacity = 0.45 * (1 - u);
      }
    }
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = titanicStage(id, t, { pos: cam.position, right });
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
