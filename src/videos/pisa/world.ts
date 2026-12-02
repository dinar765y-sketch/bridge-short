// The Piazza dei Miracoli as one three.js scene: sky, piazza, the Leaning Tower
// (8 marble floors, leaning ~4 deg with a banana curve from the builders'
// correction attempts), the Duomo + Baptistery behind it, a soil cutaway pit,
// scaffolding, the 1990 fence + excavator, and a rippling piazza for the quake.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, cobbleHD, grassHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, pisaStage } from "./cast";
import { FPS, SHOTS, camAt, leanAt, bananaAt, swayAt, quakeAt, towerFloors, nightAt, smooth, V3, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_cone", "tree_fat", "plant_bushDetailed", "plant_bush", "lantern", "cart"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const TOWER_H = 56.5;
const FLOOR_Y = [0, 4, 11, 18, 25, 32, 39, 46]; // base + 6 arcade floors + belfry
const bananaOff = (y: number, banana: number) => -banana * 1.4 * Math.sin((Math.PI * y) / TOWER_H);
// night palette for the shot 4 day/night cycle (same 5 sky stops as LOOK.day)
const NIGHT_SKY = ["#232f52", "#2c3c66", "#27345a", "#1d2745", "#121a30"];
const NIGHT_FOG = "#2a3450";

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

export class PisaWorld {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite; private moonDisc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private tmpC = new THREE.Color(); private tmpC2 = new THREE.Color();
  private tv1 = new THREE.Vector3();
  private topV = new THREE.Vector3(); private anchV = new THREE.Vector3();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private tower = new THREE.Group();
  private floors: { g: THREE.Group; yMid: number }[] = [];
  private pit = new THREE.Group();
  private scaffold = new THREE.Group();
  private fence = new THREE.Group();
  private barrier = new THREE.Group(); // crossed planks on the door + sawhorses (shot 5: closed 1990)
  private excavator = new THREE.Group();
  private arm = new THREE.Group();
  private pile = new THREE.Mesh();
  private cables = new THREE.Group(); // holding cables + lead counterweights (shots 5-6)
  private cableA!: THREE.Mesh; private cableB!: THREE.Mesh;
  private cracks = new THREE.Group(); // ground cracks radiating from the base (shots 7-8)
  private piazza: THREE.Mesh;
  private piazzaBase: Float32Array;
  private piazzaDirty = false;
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
    // pale moon for the shot 4 night phases (sun/moon swap 3x while time passes)
    this.moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(0.85, 0.9, 1.0), fog: false, depthWrite: false }));
    this.moonDisc.renderOrder = -0.5; this.moonDisc.frustumCulled = false; this.moonDisc.layers.set(NOINK); R.add(this.moonDisc);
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
    M.marble = lam("marbleHD", () => ({ map: stoneHD("marbleHD", ["#f7f1e2", "#efe7d3", "#faf5e8", "#e8dec9"], "#c9bb9e") }));
    M.marbleDark = lam("marbleDarkHD", () => ({ map: stoneHD("marbleDarkHD", ["#ddd2ba", "#d3c6ab", "#e2d7bf", "#c9bb9e"], "#a89a7e") }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.wood = lam("woodPisa", () => ({ map: stoneHD("woodPisa", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.iron = lam("ironPisa", () => ({ color: "#3d414c" }));
    M.yellow = lam("yellowPisa", () => ({ color: "#e8a91c" }));
    M.dark = lam("darkPisa", () => ({ color: "#2a2622" }));
    M.arch = lam("archPisa", () => ({ color: "#4a4640" }));
    // soil layers are UNLIT (MeshBasicMaterial): the two-tone shade turns shaded
    // browns mauve-purple, but a cutaway of clay/sand/mud must read as earth
    M.clay = new THREE.MeshBasicMaterial({ map: stoneHD("clayHD", ["#a8763e", "#96682f", "#b08248", "#8a5f2c"], "#6b4a26") });
    M.sand = new THREE.MeshBasicMaterial({ map: stoneHD("sandHD", ["#e8c87e", "#dfba6e", "#f0d08e", "#d0a862"], "#a8894e") });
    M.mud = new THREE.MeshBasicMaterial({ map: stoneHD("mudHD", ["#7a6248", "#6b543a", "#866b4d", "#5d4a33"], "#4a3823") });
    M.soil = lam("soilPisa", () => ({ color: "#7a5a38" }));
    M.water = new THREE.MeshBasicMaterial({ color: "#33505e" }); // groundwater glint at the pit bottom
    M.red = lam("redPisa", () => ({ color: "#c0353a" }));
    M.white = lam("whitePisa", () => ({ color: "#f1efe6" }));
    // ground textures cover hundreds of metres: tile them so cobbles/grass read at real scale
    for (const [m, r] of [[M.cobble, 7], [M.grass, 45]] as const) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) { mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.repeat.set(r, r); }
    }

    // ---- ground: grass far out, cobble piazza (segmented so the quake can ripple it) ----
    const grassG = new THREE.PlaneGeometry(900, 900); grassG.rotateX(-Math.PI / 2);
    const grass = new THREE.Mesh(grassG, M.grass); grass.position.y = -3.0; grass.receiveShadow = true; R.add(grass);
    const piaG = new THREE.PlaneGeometry(280, 280, 90, 90); piaG.rotateX(-Math.PI / 2);
    this.piazzaBase = (piaG.attributes.position.array as Float32Array).slice();
    this.piazza = new THREE.Mesh(piaG, M.cobble);
    this.piazza.receiveShadow = true; this.piazza.position.y = 0; R.add(this.piazza);

    // ---- the tower: base + 6 arcade floors + belfry, each floor its own group so the
    // banana curve can offset them per frame ----
    const colGeo = new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8);
    const ringGeo = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 28);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const y0 = FLOOR_Y[i];
      if (i === 0) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.1, 4, 28), M.marble);
        base.position.y = 2; base.castShadow = true; base.receiveShadow = true; g.add(base);
        const trim = new THREE.Mesh(ringGeo(7.9, 0.5), M.marbleDark); trim.position.y = 3.9; trim.castShadow = true; g.add(trim);
        // door on the +z face + steps
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.1, 0.4), M.dark); door.position.set(0, 1.55, 7.95); g.add(door);
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 1.4), M.marbleDark); step.position.set(0, 0.18, 8.1); step.receiveShadow = true; g.add(step);
      } else if (i === 7) {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.2, 7, 24), M.marble);
        core.position.y = 3.5; core.castShadow = true; core.receiveShadow = true; g.add(core);
        // 7 arched openings (dark insets on the belfry wall)
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + 0.22;
          const arch = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.0, 0.25), M.arch);
          arch.position.set(Math.sin(a) * 5.03, 3.6, Math.cos(a) * 5.03); arch.rotation.y = a; g.add(arch);
        }
        const cornice = new THREE.Mesh(ringGeo(5.6, 0.7), M.marbleDark); cornice.position.y = 7.2; cornice.castShadow = true; g.add(cornice);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.0, 1.0, 24), M.marbleDark); cap.position.y = 7.9; g.add(cap);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.2, 24), M.marbleDark); roof.position.y = 9.4; roof.castShadow = true; g.add(roof);
      } else {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.7, 6.6, 28), M.marbleDark);
        core.position.y = 3.3; core.castShadow = true; core.receiveShadow = true; g.add(core);
        for (let k = 0; k < 15; k++) {
          const a = (k / 15) * Math.PI * 2;
          const col = new THREE.Mesh(colGeo, M.marble);
          col.position.set(Math.sin(a) * 6.9, 3.1, Math.cos(a) * 6.9); col.castShadow = true; g.add(col);
        }
        const bot = new THREE.Mesh(ringGeo(7.05, 0.45), M.marble); bot.position.y = 0.22; g.add(bot);
        const top = new THREE.Mesh(ringGeo(7.15, 0.55), M.marble); top.position.y = 6.7; top.castShadow = true; g.add(top);
      }
      g.position.y = y0;
      this.floors.push({ g, yMid: y0 + (i === 0 ? 2 : i === 7 ? 3.5 : 3.3) });
      this.tower.add(g);
    }
    R.add(this.tower);

    // ---- Duomo (behind-left) + Baptistery (behind-right): simple marble masses for depth ----
    const duomo = new THREE.Group();
    const dBody = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 46), M.marble); dBody.position.y = 8; dBody.castShadow = true; duomo.add(dBody);
    const dRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 13.5, 5, 4), M.marbleDark); dRoof.position.y = 18.5; dRoof.rotation.y = Math.PI / 4; dRoof.scale.set(1, 1, 1.8); duomo.add(dRoof);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 5, 20), M.marble); drum.position.set(0, 17, -6); duomo.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(6.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.marbleDark); dome.position.set(0, 19.5, -6); dome.castShadow = true; duomo.add(dome);
    duomo.position.set(-52, 0, -62); duomo.rotation.y = 0.35; R.add(duomo);
    const bapt = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.5, 14, 24), M.marble); bBody.position.y = 7; bBody.castShadow = true; bapt.add(bBody);
    const bDome = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.marbleDark); bDome.position.y = 14; bDome.castShadow = true; bapt.add(bDome);
    const bFin = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.5, 8), M.marbleDark); bFin.position.y = 24.5; bapt.add(bFin);
    bapt.position.set(60, 0, -76); R.add(bapt);

    // ---- trees + bushes around the piazza edge ----
    const treeSpots: [number, number, string, number][] = [
      [-38, -28, "tree_oak", 9], [44, -30, "tree_default", 8], [-58, 8, "tree_detailed", 10], [58, 14, "tree_cone", 9],
      [-30, 42, "tree_fat", 8], [36, 44, "tree_oak", 9], [-70, -14, "tree_default", 11], [70, -8, "tree_detailed", 10],
    ];
    for (const [x, z, kind, h] of treeSpots) {
      const o = kitClone(kit, kind, h);
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6; R.add(o);
    }
    for (const [x, z] of [[-20, 30], [24, 30], [-14, -18], [18, -16]] as const) {
      const o = kitClone(kit, "plant_bushDetailed", 1.4);
      if (!o) continue;
      o.position.set(x, 0, z); R.add(o);
    }

    // ---- soil cutaway pit (shot 2): trench by the tower showing clay / sand / mud ----
    {
      const px = 12, pz = 10, W = 7, D = 2.6, L = 5;
      const layers: [THREE.Material, number, number][] = [[M.clay, 0, 0.85], [M.sand, 0.85, 1.7], [M.mud, 1.7, 2.6]];
      for (const [mat, y0, y1] of layers) {
        const h = y1 - y0;
        for (const [w, d, x, z] of [[W, 0.15, 0, -L / 2], [W, 0.15, 0, L / 2], [0.15, L, -W / 2, 0], [0.15, L, W / 2, 0]] as const) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
          wall.position.set(px + x, -(y0 + h / 2), pz + z); this.pit.add(wall);
        }
      }
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.15, L), M.mud); floor.position.set(px, -D, pz); this.pit.add(floor);
      // groundwater strip at the very bottom — the pit is dug into the water table
      const water = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.08, L - 0.3), M.water);
      water.position.set(px, -D + 0.12, pz); this.pit.add(water);
      // foundation stones at the tower base + dug-out pile
      for (let k = 0; k < 5; k++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.9), M.marbleDark);
        st.position.set(6.5 + k * 0.4, 0.35, 10.5 - (k % 2) * 0.8); st.rotation.y = k * 0.5; this.pit.add(st);
      }
      const pile = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 12), M.soil);
      pile.position.set(px + 5.5, 0.9, pz + 1); pile.castShadow = true; this.pit.add(pile);
    }
    R.add(this.pit);

    // ---- scaffolding (shots 3-4): poles + plank rings around the lower floors ----
    {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 15.5, 6), M.wood);
        pole.position.set(Math.sin(a) * 9.2, 7.75, Math.cos(a) * 9.2); pole.castShadow = true; this.scaffold.add(pole);
      }
      for (const y of [7, 14]) for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.18, 1.1), M.wood);
        plank.position.set(Math.sin(a) * 9.2, y, Math.cos(a) * 9.2); plank.rotation.y = a; plank.castShadow = true; this.scaffold.add(plank);
      }
    }
    R.add(this.scaffold);

    // ---- 1990 fence (shot 5): posts + red/white tape ring ----
    {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), M.wood);
        post.position.set(Math.sin(a) * 15, 0.62, Math.cos(a) * 15); this.fence.add(post);
        const a2 = ((k + 1) / 16) * Math.PI * 2;
        const mx = (Math.sin(a) + Math.sin(a2)) / 2 * 15, mz = (Math.cos(a) + Math.cos(a2)) / 2 * 15;
        const len = 2 * 15 * Math.sin(Math.PI / 16);
        const tape = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.04), k % 2 ? M.red : M.white);
        tape.position.set(mx, 1.1, mz); tape.rotation.y = Math.atan2(Math.sin(a2) - Math.sin(a), Math.cos(a2) - Math.cos(a)) + Math.PI / 2; this.fence.add(tape);
      }
    }
    R.add(this.fence);

    // ---- 1990 closure barriers (shot 5): crossed planks over the door + sawhorses ----
    {
      for (const s of [-1, 1]) { // X across the door (+z face, door at z 7.95)
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.12), M.wood);
        plank.position.set(0, 1.7, 8.25); plank.rotation.z = s * 0.62; plank.castShadow = true; this.barrier.add(plank);
      }
      for (const sx of [-3.6, 3.6]) { // sawhorse flanking the door
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 0.14), M.red);
        top.position.set(sx, 1.05, 10.5); top.castShadow = true; this.barrier.add(top);
        const topW = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.15), M.white);
        topW.position.set(sx - 0.5, 1.05, 10.5); this.barrier.add(topW);
        for (const dx of [-0.8, 0.8]) for (const dz of [-0.35, 0.35]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), M.wood);
          leg.position.set(sx + dx, 0.55, 10.5 + dz); leg.rotation.z = -dx * 0.18; this.barrier.add(leg);
        }
      }
    }
    R.add(this.barrier);

    // ---- excavator (shot 5) on the high side (-x), arm swings as it digs ----
    {
      const tracks = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.8, 1.4), M.dark); tracks.position.y = 0.4; this.excavator.add(tracks);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.3), M.yellow); body.position.y = 1.5; body.castShadow = true; this.excavator.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 1.0), M.dark); cab.position.set(-0.7, 2.2, 0); this.excavator.add(cab);
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 0.3), M.yellow); arm1.position.set(1.2, -0.1, 0); arm1.rotation.z = -0.5; this.arm.add(arm1);
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.28, 0.26), M.yellow); arm2.position.set(2.6, -1.0, 0); arm2.rotation.z = -1.1; this.arm.add(arm2);
      const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.9), M.iron); bucket.position.set(3.3, -1.7, 0); this.arm.add(bucket);
      this.arm.position.set(1.0, 1.9, 0);
      this.excavator.add(this.arm);
      this.excavator.position.set(-10, 0, 7); this.excavator.rotation.y = 3.93; // arm points at the soil pile
    }
    R.add(this.excavator);
    // soil pile being removed (shrinks over shot 5) — world coords, NOT an excavator child
    this.pile = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.9, 14), M.soil);
    this.pile.position.set(-14, 0.95, 11); this.pile.castShadow = true;
    R.add(this.pile);

    // ---- holding cables + lead counterweights (shots 5-6): steel cables from the
    // belfry down to ground anchors on the high (-x) side; re-spanned every frame
    // in update() so they track the tower top as the lean changes 5.5 -> 4 deg ----
    {
      const cableGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 6);
      this.cableA = new THREE.Mesh(cableGeo, M.iron); this.cableB = new THREE.Mesh(cableGeo, M.iron);
      this.cables.add(this.cableA, this.cableB);
      for (const az of [-5, 5]) {
        const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), M.dark);
        anchor.position.set(-20, 0.25, az); anchor.castShadow = true; this.cables.add(anchor);
      }
      for (let k = 0; k < 3; k++) { // stacked lead ingots at the base, high side
        const ingot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 1.4), M.iron);
        ingot.position.set(-9, 0.35 + k * 0.72, -5); ingot.rotation.y = (k % 2 ? -1 : 1) * 0.06; ingot.castShadow = true;
        this.cables.add(ingot);
      }
    }
    R.add(this.cables);

    // ---- quake cracks (shots 7-8): dark fissures radiating from the tower base ----
    {
      const crackDefs: [number, number, number][] = [ // [angle, length, radius]
        [0.4, 6.5, 10.5], [1.2, 5.0, 10], [2.4, 7.5, 11], [3.6, 5.5, 10], [5.1, 6.0, 10.5],
      ];
      for (const [a, len, r] of crackDefs) {
        const crack = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.22), M.dark);
        crack.position.set(Math.sin(a) * r, 0.03, Math.cos(a) * r);
        crack.rotation.y = a + Math.PI / 2; this.cracks.add(crack);
      }
    }
    R.add(this.cracks);
  }

  /** stretch a unit-height cylinder between two world points (holding cables) */
  private spanCable(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(1, len, 1);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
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
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    // v2: warm the shaded side — v1 day shade [0.30,0.29,0.36] + lift [0.05,0.06,0.11]
    // are blue-heavy, so shaded marble read cold grey-blue. Rebalance toward warm
    // cream (red > green > blue) so shade reads as shaded marble. Day shots only;
    // golden already leans warm. Shared LIGHTS (bridge/krakatau) untouched.
    if (s.light === "day") {
      TONE.uShadeCol.value.set(L.shade[0] * 1.12, L.shade[1] * 1.02, L.shade[2] * 0.72);
      TONE.uShadeLift.value.set(L.lift[0] * 1.6, L.lift[1] * 1.2, L.lift[2] * 0.45);
    }
    // shot 4 night phases: dim sun/hemi and the two-tone response with nightAt
    const night = nightAt(t);
    if (night > 0) {
      this.sun.intensity = L.sunI * (1 - 0.8 * night);
      this.hemi.intensity = L.hemiI * (1 - 0.55 * night);
      TONE.uLitCol.value.multiplyScalar(1 - 0.55 * night);
      TONE.uShadeCol.value.multiplyScalar(1 - 0.3 * night);
    }
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, moon, clouds (shot 4: clouds race + sun/moon swap — time passing) ----
    const su = this.skyMat.uniforms;
    if (night > 0) { // shot 4: sky stops + fog lerp day -> night with nightAt
      for (let i = 0; i < 5; i++) {
        this.tmpC.set(K.sky.c[i]).lerp(this.tmpC2.set(NIGHT_SKY[i]), night);
        untone(this.tmpC, su["c" + i].value);
      }
      this.tmpC.set(L.fog).lerp(this.tmpC2.set(NIGHT_FOG), night);
      untone(this.tmpC, this.fog.color);
    } else {
      K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
      untone(L.fog, this.fog.color);
    }
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden" || (id === 4 && night < 0.5);
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    this.moonDisc.visible = id === 4 && night >= 0.5;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    if (this.moonDisc.visible) {
      this.tv1.set(-sunDir.x, Math.abs(sunDir.y), -sunDir.z).normalize();
      this.moonDisc.position.copy(cam.position).addScaledVector(this.tv1, 900);
      this.moonDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.2)));
    }
    const cloudT = t * 1.5 + (id === 4 ? (t - 21.19) * 14 : 0);
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      m.position.set(Math.cos(a) * d + cloudT * 8 - 160, 120 + (i % 4) * 38, Math.sin(a) * d);
    }
    // ---- tower pose: lean + banana curve + quake sway + construction stage ----
    const lean = THREE.MathUtils.degToRad(leanAt(t) + swayAt(t));
    const banana = bananaAt(t);
    this.tower.rotation.z = -lean;
    for (const fl of this.floors) fl.g.position.x = bananaOff(fl.yMid, banana);
    const nFl = towerFloors(id); // shot 2 = 3 floors, shot 3 = 6, rest = full 8
    this.floors.forEach((fl, i) => { fl.g.visible = i < nFl; });
    // ---- per-shot set dressing ----
    this.pit.visible = id === 2 || id === 3; // trench + soil layers: dig (2) and cross-section hero (3)
    this.scaffold.visible = id === 2 || id === 3 || id === 4; // wooden scaffold while building / paused
    this.fence.visible = id === 5;
    this.excavator.visible = id === 5;
    this.pile.visible = id === 5;
    this.barrier.visible = id === 5; // crossed planks on the door + sawhorses: closed 1990
    this.cables.visible = id === 5 || id === 6; // holding cables + lead counterweights
    this.cracks.visible = id === 7 || id === 8; // ground cracks from the quake
    if (this.cables.visible) {
      // cables track the leaning tower top (lean changes 5.5 -> 4 deg across shots 5-6)
      this.tower.updateMatrixWorld(true);
      const top = this.tower.localToWorld(this.topV.set(bananaOff(49.5, banana), 52, 0));
      this.spanCable(this.cableA, top, this.anchV.set(-20, 0, -5));
      this.spanCable(this.cableB, top, this.anchV.set(-20, 0, 5));
    }
    if (id === 5) {
      this.arm.rotation.z = 0.25 * Math.sin(t * 1.4);
      const u = (t - 27.1) / 9.33; // pile shrinks as soil is removed
      this.pile.scale.setScalar(Math.max(0.45, 1 - 0.55 * u));
    }
    // ---- quake ripple + foundation trench: the piazza is flat except in shot 2,
    // where the pit rect is depressed 2.6 m so the soil layers below grade show
    // (a static depression would leak into every other shot) ----
    const q = quakeAt(t);
    const pos = this.piazza.geometry.attributes.position as THREE.BufferAttribute;
    const depress = id === 2 || id === 3;
    if (depress || q > 0.001 || this.piazzaDirty) {
      for (let i = 0; i < pos.count; i++) {
        const x = this.piazzaBase[i * 3], z = this.piazzaBase[i * 3 + 2];
        let y = depress && x > 8.5 && x < 15.5 && z > 7.5 && z < 12.5 ? -2.6 : 0;
        if (q > 0.001) {
          const d = Math.hypot(x, z);
          const env = smooth((d - 8) / 37);
          y += q * 0.55 * env * Math.sin(0.22 * (x + z) - t * 7) * Math.sin(0.11 * x + t * 2.3);
        }
        pos.array[i * 3 + 1] = y;
      }
      pos.needsUpdate = true;
      this.piazza.geometry.computeVertexNormals();
      this.piazzaDirty = depress || q > 0.001;
    }
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = pisaStage(id, t, { pos: cam.position, right });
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
