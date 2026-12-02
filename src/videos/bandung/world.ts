// Bandung 1946 as one three.js scene: a divided city (British north / TRI south
// split by the railway), the ultimatum post, the MP3 council pavilion, the
// evacuation road south to the hills, the burning south side, the Dayeuhkolot
// powder depot, and modern Bandung for the closing shot.
// v2 (NASKAH-08-BANDUNG-V2.md): Pak Darma's shop just south of the railway
// (the boundary line), a GLOWING boundary line (shot 2) + GLOWING 12 km fire
// line (shot 7) as diagram-in-the-world, a wall clock at the ultimatum post
// (shot 3), a map lying on the council table (shot 4, diegetic prop — NOT a
// board at the frame edge), and `night` dimming for the fire shots 6-8.
// 10 DIFFERENT sets (format baru 2 Des 14:40) — per-shot visibility switches the
// dressing; 1946 houses + shop hide in shot 10, modern blocks only appear in shot 10.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
// Fire is emissive additive planes + a blast sprite (no extra point lights — the
// golden grade already warms shots 6-8); smoke columns rise in shots 7 and 9.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, cobbleHD, grassHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, bandungStage } from "./cast";
import { FPS, SHOTS, SHOP_POS, camAt, fireAt, blastAt, smooth, V3, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_cone", "tree_fat", "plant_bushDetailed", "plant_bush", "lantern", "cart", "stall-green", "stall-red"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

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

export class BandungWorld {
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
  private houses46 = new THREE.Group();
  private modern = new THREE.Group();
  private tent = new THREE.Group();
  private pavilion = new THREE.Group();
  private depot = new THREE.Group();
  private hills = new THREE.Group();
  private shop = new THREE.Group();
  private boundaryMesh: THREE.Mesh;
  private boundaryMat: THREE.MeshBasicMaterial;
  private fireLineMesh: THREE.Mesh;
  private fireLineMat: THREE.MeshBasicMaterial;
  private fireGlow = new THREE.Group();
  private fireMat: THREE.MeshBasicMaterial;
  private smoke = new THREE.Group();
  private blastSprite: THREE.Sprite;
  private blastMat: THREE.SpriteMaterial;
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

    // ---- materials ----
    M.plaster = lam("plasterBdg", () => ({ map: stoneHD("plasterBdg", ["#f2e8d5", "#e8dcc2", "#f7f0e0", "#dccfb2"], "#b8a988") }));
    M.plaster2 = lam("plaster2Bdg", () => ({ map: stoneHD("plaster2Bdg", ["#e8d8c0", "#dfcdb2", "#efe2c8", "#c9b894"], "#b3a184") }));
    M.roof = lam("roofBdg", () => ({ color: "#a8442e" }));
    M.roof2 = lam("roof2Bdg", () => ({ color: "#7a4a30" }));
    M.wood = lam("woodBdg", () => ({ map: stoneHD("woodBdg", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.iron = lam("ironBdg", () => ({ color: "#3d414c" }));
    M.dark = lam("darkBdg", () => ({ color: "#2a2622" }));
    M.road = lam("roadBdg", () => ({ color: "#5a564e" }));
    M.railbed = lam("railbedBdg", () => ({ color: "#4a4238" }));
    M.khaki = lam("khakiBdg", () => ({ color: "#9a8f68" }));
    M.flag = new THREE.MeshBasicMaterial({ color: "#b03a3a" });
    M.glass = lam("glassBdg", () => ({ color: "#7fa8c8" }));
    M.modern = lam("modernBdg", () => ({ map: stoneHD("modernBdg", ["#e8e4da", "#ddd8cc", "#f0ece2", "#cfc8b8"], "#a89e8a") }));
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.crate = lam("crateBdg", () => ({ color: "#8a6f42" }));
    M.clockFace = lam("clockBdg", () => ({ color: "#f2ead8" }));
    M.awning = lam("awningBdg", () => ({ color: "#b03a3a" }));
    M.map = lam("mapBdg", () => ({
      map: ctex("mapBdg", 256, 160, (g) => {
        g.fillStyle = "#e8dcc2"; g.fillRect(0, 0, 256, 160);
        g.fillStyle = "#9aa578"; g.fillRect(0, 84, 256, 76); // TRI south, green
        g.fillStyle = "#c9b48a"; g.fillRect(0, 0, 256, 76); // British north, khaki
        g.strokeStyle = "#b03a3a"; g.lineWidth = 4; g.setLineDash([10, 6]);
        g.beginPath(); g.moveTo(0, 80); g.lineTo(256, 80); g.stroke(); // boundary line
        g.setLineDash([]);
        g.fillStyle = "#3d414c";
        for (const [x, y] of [[40, 40], [120, 30], [200, 50], [60, 120], [150, 115], [210, 130]] as const) {
          g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
        }
        g.strokeStyle = "#3d414c"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(20, 140); g.lineTo(90, 100); g.lineTo(170, 120); g.lineTo(236, 95); g.stroke(); // road south
      }),
    }));
    for (const [m, r] of [[M.cobble, 7], [M.grass, 45]] as const) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) { mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.repeat.set(r, r); }
    }

    // ---- ground: grass far out; streets + railway as flat boxes ----
    const grassG = new THREE.PlaneGeometry(900, 900); grassG.rotateX(-Math.PI / 2);
    const grass = new THREE.Mesh(grassG, M.grass); grass.position.y = -3.0; grass.receiveShadow = true; R.add(grass);
    const streetX = new THREE.Mesh(new THREE.BoxGeometry(110, 0.12, 9), M.cobble); streetX.position.set(0, 0.06, 10); streetX.receiveShadow = true; R.add(streetX);
    const roadZ = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 62), M.road); roadZ.position.set(0, 0.06, 50); roadZ.receiveShadow = true; R.add(roadZ);
    const railbed = new THREE.Mesh(new THREE.BoxGeometry(110, 0.16, 12), M.railbed); railbed.position.set(0, 0.08, 0); railbed.receiveShadow = true; R.add(railbed);
    for (const z of [-1.6, 1.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(110, 0.1, 0.35), M.iron); rail.position.set(0, 0.18, z); R.add(rail);
    }

    // ---- 1946 houses: north (British side) + south (TRI side), road gap at |x|<5, z>18 ----
    const wallCols = [M.plaster, M.plaster2];
    const roofCols = [M.roof, M.roof2];
    let hi = 0;
    for (let gx = -44; gx <= 44; gx += 8) {
      for (const gz of [-36, -28, -20, -12, 12, 20, 28, 36]) {
        if (Math.abs(gx) < 5 && gz > 10) continue; // evacuation road gap
        if (hh(gx * 3 + gz, 1) < 0.25) continue;
        const w = 4 + hh(hi, 2) * 2.5, h = 3 + hh(hi, 3) * 1.5, d = w * 0.8;
        const x = gx + (hh(hi, 4) - 0.5) * 3, z = gz + (hh(hi, 5) - 0.5) * 2;
        const g = new THREE.Group();
        const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallCols[hi % 2]);
        walls.position.y = h / 2; walls.castShadow = true; walls.receiveShadow = true; g.add(walls);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, 1.9, 4), roofCols[hi % 2]);
        roof.position.y = h + 0.95; roof.rotation.y = Math.PI / 4 + (hh(hi, 6) - 0.5) * 0.4; roof.castShadow = true; g.add(roof);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.2), M.dark);
        door.position.set(0, 0.95, d / 2 + 0.06); g.add(door);
        g.position.set(x, 0, z); g.rotation.y = (hh(hi, 7) - 0.5) * 0.3;
        this.houses46.add(g);
        hi++;
      }
    }
    R.add(this.houses46);

    // ---- Pak Darma's shop (shots 1-9): toko kelontong just south of the railway,
    // front wall facing north toward the boundary line. Darma stands at (0.5, 0, 5).
    {
      const [sx, , sz] = SHOP_POS;
      const walls = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 3), M.plaster);
      walls.position.set(sx, 1.6, sz); walls.castShadow = true; walls.receiveShadow = true; this.shop.add(walls);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.7, 4), M.roof);
      roof.position.set(sx, 4.05, sz); roof.rotation.y = Math.PI / 4; roof.castShadow = true; this.shop.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.2), M.dark);
      door.position.set(sx, 1.0, sz - 1.56); this.shop.add(door);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.1, 1.4), M.awning);
      awning.position.set(sx, 2.7, sz - 2.0); awning.rotation.x = 0.35; awning.castShadow = true; this.shop.add(awning);
      for (const [x, y, z] of [[-2.8, 0.55, 6.8], [2.6, 0.5, 7.0], [-2.5, 1.5, 6.9]] as const) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), M.crate);
        c.position.set(x, y, z); c.rotation.y = (x * 7) % 1; c.castShadow = true; this.shop.add(c);
      }
      const lamp = kitClone(kit, "lantern", 2.0);
      if (lamp) { lamp.position.set(2.2, 0, 6.6); this.shop.add(lamp); }
    }
    R.add(this.shop);

    // ---- modern Bandung (shot 10 only): taller glass + plaster blocks near the centre ----
    const modernSpots: [number, number, number, number][] = [
      [-18, -12, 10, 16], [16, -14, 14, 20], [-24, 6, 8, 12], [22, 8, 12, 18], [-10, 16, 9, 11], [12, 18, 10, 14],
    ];
    for (const [x, z, w, h] of modernSpots) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), M.modern);
      b.position.set(x, h / 2, z); b.castShadow = true; b.receiveShadow = true; this.modern.add(b);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 1.2, w * 0.6), M.glass);
      top.position.set(x, h + 0.6, z); this.modern.add(top);
    }
    R.add(this.modern);

    // ---- British ultimatum post (shots 2-3): khaki tent + flag pole + table ----
    {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.2, 4), M.khaki);
      tent.position.set(-14, 1.6, -14); tent.rotation.y = Math.PI / 4; tent.castShadow = true; this.tent.add(tent);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.5, 6), M.wood);
      pole.position.set(-10.5, 2.75, -14); this.tent.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), M.flag);
      flag.position.set(-9.6, 4.9, -14); flag.rotation.y = Math.PI / 2; this.tent.add(flag);
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.1), M.wood);
      table.position.set(-13, 0.85, -11); table.castShadow = true; this.tent.add(table);
      for (const [dx, dz] of [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]] as const) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), M.wood);
        leg.position.set(-13 + dx, 0.42, -11 + dz); this.tent.add(leg);
      }
      // wall clock on a post beside the table — hands just before midnight
      // (the ultimatum deadline, shot 3 second angle)
      const clockPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6), M.wood);
      clockPost.position.set(-10.8, 1.6, -11.8); this.tent.add(clockPost);
      const cg = new THREE.Group();
      cg.position.set(-10.8, 3.2, -11.8); cg.rotation.y = Math.PI / 4;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 24), M.dark);
      rim.rotation.x = Math.PI / 2; rim.position.z = -0.03; cg.add(rim);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 24), M.clockFace);
      face.rotation.x = Math.PI / 2; cg.add(face);
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.05), M.dark);
      minHand.position.set(0, 0.32, 0.09); cg.add(minHand);
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.05), M.dark);
      hourHand.position.set(-0.1, 0.2, 0.09); hourHand.rotation.z = 0.35; cg.add(hourHand);
      this.tent.add(cg);
    }
    R.add(this.tent);

    // ---- MP3 council pavilion (shot 4): open bale — 4 posts, pitched roof, round table ----
    {
      for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 6), M.wood);
        post.position.set(14 + dx, 1.8, 18 + dz); post.castShadow = true; this.pavilion.add(post);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.2, 4), M.roof);
      roof.position.set(14, 4.7, 18); roof.rotation.y = Math.PI / 4; roof.castShadow = true; this.pavilion.add(roof);
      const table = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 16), M.wood);
      table.position.set(14, 0.85, 18); table.castShadow = true; this.pavilion.add(table);
      const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 0.85, 8), M.dark);
      tleg.position.set(14, 0.42, 18); this.pavilion.add(tleg);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 10), M.wood);
        stool.position.set(14 + Math.sin(a) * 2.2, 0.25, 18 + Math.cos(a) * 2.2); this.pavilion.add(stool);
      }
      // map of the divided city lying flat on the council table (shot 4) —
      // a diegetic prop at the centre of the scene, NOT a board at the frame edge
      const mapGeo = new THREE.PlaneGeometry(2.4, 1.6); mapGeo.rotateX(-Math.PI / 2);
      const map = new THREE.Mesh(mapGeo, M.map);
      map.position.set(14, 1.0, 18); this.pavilion.add(map);
    }
    R.add(this.pavilion);

    // ---- Dayeuhkolot powder depot (shots 1-9): warehouse + crates ----
    {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 6), M.plaster2);
      hall.position.set(-18, 2.25, 34); hall.castShadow = true; hall.receiveShadow = true; this.depot.add(hall);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, 6.6), M.roof2);
      roof.position.set(-18, 4.75, 34); roof.castShadow = true; this.depot.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.25), M.dark);
      door.position.set(-18, 1.5, 37.1); this.depot.add(door);
      const crates: [number, number, number][] = [[-13.5, 0.6, 38.5], [-12.2, 0.5, 37.6], [-13.2, 1.7, 38.2], [-22.5, 0.55, 38], [-21.2, 0.5, 37.2]];
      for (const [x, y, z] of crates) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), M.crate);
        c.position.set(x, y, z); c.rotation.y = (x * 7) % 1; c.castShadow = true; this.depot.add(c);
      }
    }
    R.add(this.depot);

    // ---- hills south (evacuation destination + dawn hill) ----
    for (const [x, z, r, h] of [[-30, 82, 26, 16], [10, 88, 32, 20], [48, 80, 22, 13], [-58, 74, 20, 11]] as const) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20), M.grass);
      hill.position.set(x, h / 2 - 3, z); hill.receiveShadow = true; this.hills.add(hill);
    }
    R.add(this.hills);

    // ---- fire glow: additive orange planes over the south houses (scaled by fireAt) ----
    this.fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff7a1a"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const fireSpots: [number, number][] = [[-28, 14], [-16, 20], [-6, 14], [4, 22], [14, 16], [24, 24], [30, 14], [-22, 30], [8, 32], [20, 32], [-10, 26], [2, 14], [0, 8], [-4, 8]];
    for (const [x, z] of fireSpots) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 6), this.fireMat);
      p.position.set(x, 3, z); p.rotation.y = (x * 13 + z * 7) % 3; this.fireGlow.add(p);
    }
    R.add(this.fireGlow);

    // ---- diagram = world: GLOWING boundary line over the railway (shot 2) +
    // GLOWING 12 km fire line east-west over the south city (shot 7) ----
    this.boundaryMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#7fd4ff"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const bGeo = new THREE.PlaneGeometry(110, 1.4); bGeo.rotateX(-Math.PI / 2);
    this.boundaryMesh = new THREE.Mesh(bGeo, this.boundaryMat);
    this.boundaryMesh.position.set(0, 0.35, 0); this.boundaryMesh.layers.set(NOINK); R.add(this.boundaryMesh);
    this.fireLineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff5a1a"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const flGeo = new THREE.PlaneGeometry(110, 3.2); flGeo.rotateX(-Math.PI / 2);
    this.fireLineMesh = new THREE.Mesh(flGeo, this.fireLineMat);
    this.fireLineMesh.position.set(0, 1.2, 20); this.fireLineMesh.layers.set(NOINK); R.add(this.fireLineMesh);

    // ---- smoke columns (shots 7 + 9) ----
    const smokeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#5a5650"), transparent: true, opacity: 0.32, depthWrite: false });
    for (const [x, z, r] of [[-20, 20, 1.6], [5, 26, 2.0], [18, 16, 1.4], [-8, 32, 1.8]] as const) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, 20, 10), smokeMat);
      col.position.set(x, 10, z); this.smoke.add(col);
    }
    R.add(this.smoke);

    // ---- depot blast flash sprite (scaled by blastAt) ----
    this.blastMat = new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color("#ffd27a"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.blastSprite = new THREE.Sprite(this.blastMat);
    this.blastSprite.position.set(-18, 5, 34); this.blastSprite.scale.setScalar(4); this.blastSprite.layers.set(NOINK);
    this.blastSprite.frustumCulled = false;
    R.add(this.blastSprite);

    // ---- trees + bushes along the road and city edge ----
    const treeSpots: [number, number, string, number][] = [
      [-38, -28, "tree_oak", 9], [44, -30, "tree_default", 8], [-58, 8, "tree_detailed", 10], [58, 14, "tree_cone", 9],
      [-30, 42, "tree_fat", 8], [36, 44, "tree_oak", 9], [-70, -14, "tree_default", 11], [70, -8, "tree_detailed", 10],
      [-8, 30, "tree_oak", 8], [8, 40, "tree_default", 8], [-8, 55, "tree_detailed", 9], [8, 62, "tree_cone", 8],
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
    // ---- modern street stalls (shot 10 only — hidden with the modern group) ----
    for (const [x, z, kind] of [[6, 8, "stall-green"], [-7, 9, "stall-red"], [10, 4, "cart"], [4, 6, "lantern"], [-4, 7, "lantern"]] as const) {
      const o = kitClone(kit, kind, kind === "cart" ? 2.2 : kind === "lantern" ? 2.0 : 3.2);
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = (x * 11 + z * 5) % 3; this.modern.add(o);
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
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    if (s.night) { this.hemi.intensity = L.hemiI * 0.45; this.sun.intensity = L.sunI * 0.4; }
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden" && !s.night;
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    const cloudT = t * 1.5;
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      m.position.set(Math.cos(a) * d + cloudT * 8 - 160, 120 + (i % 4) * 38, Math.sin(a) * d);
    }
    // ---- fire + blast envelopes ----
    const fire = fireAt(t), blast = blastAt(t);
    this.fireGlow.visible = fire > 0.01;
    if (this.fireGlow.visible) {
      this.fireMat.opacity = 0.55 * fire;
      this.fireGlow.scale.y = 0.4 + fire;
    }
    this.smoke.visible = id === 7 || id === 9;
    this.boundaryMesh.visible = id === 2;
    if (this.boundaryMesh.visible) this.boundaryMat.opacity = 0.5 + 0.2 * Math.sin(t * 3);
    this.fireLineMesh.visible = id === 7 && fire > 0.01;
    if (this.fireLineMesh.visible) this.fireLineMat.opacity = 0.75 * fire;
    this.blastMat.opacity = blast;
    this.blastSprite.scale.setScalar(4 + blast * 34);
    // ---- per-shot set dressing (10 different sets) ----
    this.houses46.visible = id !== 10;
    this.shop.visible = id !== 10;
    this.modern.visible = id === 10;
    this.tent.visible = id === 2 || id === 3;
    this.pavilion.visible = id !== 10;
    this.depot.visible = id !== 10;
    this.hills.visible = true;
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = bandungStage(id, t, { pos: cam.position, right });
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
