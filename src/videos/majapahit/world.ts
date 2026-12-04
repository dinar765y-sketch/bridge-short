// Trowulan as one three.js scene: sky, sawah + canal, the great brick candi
// (Brahu-like), the palace pavilion, a split gapura gate, a market of Kenney
// stalls, and a harbour of jong ships to the north. Ruins (shots 1/9/10) add
// broken walls and fallen columns around the same candi.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, cobbleHD, grassHD, cloudHD } from "../bridge/paint";
import { LIGHTS, LOOK, LightPreset } from "../bridge/lights";
import { TONE, CHAR, untone } from "../bridge/shade";
import { NOINK, noInkFallback } from "../bridge/ink";
import { Pool, Actor, Fx, majapahitStage } from "./cast";
import { FPS, SHOTS, camAt, shipBobAt, retreatAt, departAt, mapProgressAt, mapFadeAt, smooth, clamp01, V3, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_cone", "tree_fat", "tree-high-round", "tree",
  "plant_bushDetailed", "plant_bush", "plant_bushLarge", "grass", "grass_large", "hedge",
  "lantern", "cart", "canoe", "stall-green", "stall-red", "stall-bench",
  "banner-green", "banner-red", "flower_redA", "flower_yellowA"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---- PETA MENYALA (shot 5 + 9): 98 titik cahaya di LANGIT di atas istana ----
// BUKAN papan diagram (larangan mutlak — cacat shot 8 Pisa v2). Titik-titik
// adalah bola emissive kecil dalam satu grup miring di langit (pusat y=34,
// di atas candi — still-test pertama membuktikan y=22 menumpuk tepat di
// puncak candi dan terbaca sebagai kunang-kunang, bukan peta),
// dihubungkan garis cahaya dari Jawa. Koordinat lokal peta: x -9..9,
// y -5..5 (lebar 18 m, tinggi 10 m — muat dalam lebar frame 9:16 pada jarak
// kamera shot 5b ~42 m: lebar terlihat ~20,5 m). th = urutan menyala 0..0,85
// dari jarak ke Jawa (0 = Jawa, menyala pertama; 0,85 = paling jauh).
// Total HARUS 98 (Nagarakretagama 1365): 22 Sumatra + 24 Jawa + 18 Kalimantan
// + 12 Sulawesi + 8 Maluku + 4 Papua + 10 pulau kecil = 98.
const MAP_JAVA: [number, number] = [1.2, 0.7];
const MAP_POINTS: { x: number; y: number; th: number }[] = (() => {
  const pts: [number, number][] = [];
  const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  const cluster = (cx: number, cy: number, rx: number, ry: number, n: number, seed: number) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); pts.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d]); }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, n: number, seed: number) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const u = i / (n - 1), j = (r() - 0.5) * 1.6; pts.push([x0 + (x1 - x0) * u - j * 0.3, y0 + (y1 - y0) * u + j]); }
  };
  line(-8.5, 3.5, -3.5, -2.5, 22, 11);  // Sumatra (diagonal)
  line(-3, 0.5, 5.5, 1.2, 24, 23);      // Jawa (pusat — menyala pertama)
  cluster(2.5, -2.5, 3.2, 2.0, 18, 37); // Kalimantan
  cluster(7.2, -1.2, 1.6, 2.2, 12, 51); // Sulawesi
  cluster(8.2, 1.8, 1.4, 1.0, 8, 67);   // Maluku
  cluster(8.6, 3.2, 0.9, 0.8, 4, 71);   // Papua (ujung timur)
  cluster(5.5, -0.5, 2.5, 1.5, 10, 83); // pulau-pulau kecil
  const dmax = Math.max(...pts.map(([x, y]) => Math.hypot(x - MAP_JAVA[0], y - MAP_JAVA[1])));
  return pts.map(([x, y]) => ({
    x: Math.max(-9, Math.min(9, x)), y: Math.max(-5, Math.min(5, y)),
    th: (Math.hypot(x - MAP_JAVA[0], y - MAP_JAVA[1]) / dmax) * 0.85,
  }));
})();
if (MAP_POINTS.length !== 98) throw new Error(`peta Majapahit harus 98 titik, dapat ${MAP_POINTS.length}`);

const CANDI_H = 26;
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

export class MajapahitWorld {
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
  private candi = new THREE.Group();
  private candiTop = new THREE.Group();
  private pavilion = new THREE.Group();
  private pavilionRoof = new THREE.Group();
  private gapura = new THREE.Group();
  private market = new THREE.Group();
  private ships: THREE.Group[] = [];
  private shipBase: { x: number; z: number; s: number }[] = [];
  private ruins = new THREE.Group();
  private forest = new THREE.Group();
  private sawah = new THREE.Group();
  private mapGroup = new THREE.Group(); // peta langit 98 titik (shot 5 + 9)
  private floorMap = new THREE.Group(); // peta LANTAI 98 titik (shot 5b, RESTILL-1 §4.3)
  private mapDots: THREE.Mesh[] = [];
  private mapHome: THREE.Mesh;
  private mapLines: THREE.LineSegments;
  private mosque = new THREE.Group(); // masjid pertama di pesisir (shot 8)
  private oldLetter = new THREE.Group(); // surat tua di atas bata merah (shot 10)
  private desk = new THREE.Group(); // meja tulis juru tulis + lontar (shot 5, set dressing)
  private banners = new THREE.Group(); // panji perang dua kubu (shot 7, set dressing)
  private canal: THREE.Mesh;
  private harbour: THREE.Mesh;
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
    M.brick = lam("brickMaja", () => ({ map: stoneHD("brickMaja", ["#a8522f", "#96502c", "#b25f38", "#8a4526"], "#6b3a22") }));
    M.brickDark = lam("brickDarkMaja", () => ({ map: stoneHD("brickDarkMaja", ["#7e3f24", "#743a20", "#8a4a2a", "#653520"], "#4a2a18") }));
    M.brickOld = lam("brickOldMaja", () => ({ map: stoneHD("brickOldMaja", ["#8a5a3c", "#7d5040", "#96684a", "#6b4530"], "#4a3226") }));
    M.court = lam("courtMaja", () => ({ map: cobbleHD() }));
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.wood = lam("woodMaja", () => ({ map: stoneHD("woodMaja", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.woodDark = lam("woodDarkMaja", () => ({ color: "#4a3423" }));
    M.iron = lam("ironMaja", () => ({ color: "#3d414c" }));
    M.gold = lam("goldMaja", () => ({ color: "#d9a441" }));
    M.red = lam("redMaja", () => ({ color: "#a02828" }));
    M.dark = lam("darkMaja", () => ({ color: "#2a2622" }));
    M.sail = lam("sailMaja", () => ({ color: "#f1e6c8", side: THREE.DoubleSide }));
    M.water = lam("waterMaja", () => ({ color: "#4a7a8c" }));
    M.paddy = lam("paddyMaja", () => ({ color: "#5d8a3a" }));
    M.paddyWater = lam("paddyWaterMaja", () => ({ color: "#6a9a7a" }));
    M.mosqueWhite = lam("mosqueWhiteMaja", () => ({ color: "#e8e2d0" }));
    M.mosqueGreen = lam("mosqueGreenMaja", () => ({ color: "#2a7a4b" }));
    M.paper = lam("paperMaja", () => ({ color: "#f1e6c8" }));
    M.seal = lam("sealMaja", () => ({ color: "#a02828" }));
    for (const [m, r] of [[M.court, 7], [M.grass, 45]] as const) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) { mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.repeat.set(r, r); }
    }

    // ---- ground: grass far out, brick courtyard, sawah plots to the south ----
    const grassG = new THREE.PlaneGeometry(900, 900); grassG.rotateX(-Math.PI / 2);
    const grass = new THREE.Mesh(grassG, M.grass); grass.position.y = -3.0; grass.receiveShadow = true; R.add(grass);
    const courtG = new THREE.PlaneGeometry(150, 150); courtG.rotateX(-Math.PI / 2);
    const court = new THREE.Mesh(courtG, M.court); court.receiveShadow = true; court.position.y = 0; R.add(court);
    // sawah: flooded paddy plots south of the city (z 40..80), alternating water/green
    for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 3; iz++) {
      const plot = new THREE.Mesh(new THREE.BoxGeometry(13, 0.3, 11), (ix + iz) % 2 ? M.paddyWater : M.paddy);
      plot.position.set(-38 + ix * 15.5, 0.15, 46 + iz * 13); plot.receiveShadow = true; this.sawah.add(plot);
    }
    // rice tufts on the plots (kenney grass clumps)
    for (let i = 0; i < 26; i++) {
      const o = kitClone(kit, i % 3 ? "grass" : "grass_large", 1.1 + (i % 4) * 0.25);
      if (!o) continue;
      o.position.set(-44 + (i * 37 % 88), 0.3, 42 + (i * 23 % 36)); o.rotation.y = i * 1.3; this.sawah.add(o);
    }
    R.add(this.sawah);

    // ---- canal: water strip east-west at z = 30, with canoes ----
    this.canal = new THREE.Mesh(new THREE.BoxGeometry(120, 0.25, 5), M.water);
    this.canal.position.set(0, 0.12, 30); R.add(this.canal);
    for (const [x, ry] of [[-14, 0.2], [10, -0.15], [26, 0.4]] as const) {
      const c = kitClone(kit, "canoe", 2.6);
      if (!c) continue;
      c.position.set(x, 0.3, 30); c.rotation.y = ry; R.add(c);
    }

    // ---- harbour: water plane to the north + jong fleet ----
    const harG = new THREE.PlaneGeometry(400, 120); harG.rotateX(-Math.PI / 2);
    this.harbour = new THREE.Mesh(harG, M.water); this.harbour.position.set(0, -0.4, -110); R.add(this.harbour);
    const shipDefs = [
      { x: -28, z: -62, s: 1.15 }, { x: 0, z: -72, s: 1.3 }, { x: 26, z: -58, s: 1.0 }, { x: -8, z: -88, s: 0.9 },
    ];
    shipDefs.forEach((sd, k) => {
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.7, 2.6), M.wood);
      hull.position.y = 0.85; hull.castShadow = true; ship.add(hull);
      for (const [sx, rz] of [[-3.9, 0.55], [3.9, -0.55]] as const) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 2.4), M.wood);
        end.position.set(sx, 1.6, 0); end.rotation.z = rz; end.castShadow = true; ship.add(end);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9.5, 8), M.woodDark);
      mast.position.y = 5.6; mast.castShadow = true; ship.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), M.sail);
      sail.position.set(0, 6.4, 0); sail.castShadow = true; ship.add(sail);
      const sail2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), M.sail);
      sail2.position.set(0, 3.2, 0); ship.add(sail2);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), M.red);
      flag.position.set(0.8, 10.4, 0); ship.add(flag);
      // ---- deck set-dressing (A5, Fase 1 #6): tong + peti + gulungan tali di geladak ----
      // (di dalam grup kapal — ikut scale + bobbing; pelaut berdiri di antaranya)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 1.0, 10), M.woodDark);
      barrel.position.set(-2.5, 2.2, 0.8); barrel.castShadow = true; ship.add(barrel);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), M.wood);
      crate.position.set(2.5, 2.15, -0.7); crate.castShadow = true; ship.add(crate);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.12, 8, 16), M.woodDark);
      coil.position.set(1.5, 1.82, 0.8); coil.rotation.x = Math.PI / 2; ship.add(coil);
      ship.position.set(sd.x, 0, sd.z); ship.scale.setScalar(sd.s);
      this.ships.push(ship); this.shipBase.push({ x: sd.x, z: sd.z, s: sd.s });
      R.add(ship);
    });

    // ---- the great candi: stepped brick base + tapered 4-sided tower + finial ----
    {
      const base1 = new THREE.Mesh(new THREE.BoxGeometry(16, 2.2, 16), M.brickDark); base1.position.y = 1.1; base1.castShadow = true; base1.receiveShadow = true; this.candi.add(base1);
      const base2 = new THREE.Mesh(new THREE.BoxGeometry(13, 2.0, 13), M.brick); base2.position.y = 3.2; base2.castShadow = true; this.candi.add(base2);
      const base3 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.8, 10.5), M.brickDark); base3.position.y = 5.1; base3.castShadow = true; this.candi.add(base3);
      // tapered tower: 4-sided cylinder reads as a square temple body
      const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 15, 4), M.brick);
      body.position.y = 13.5; body.rotation.y = Math.PI / 4; body.castShadow = true; body.receiveShadow = true; this.candi.add(body);
      const band = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.8, 8.6), M.brickDark); band.position.y = 20.6; band.rotation.y = Math.PI / 4; band.castShadow = true; this.candi.add(band);
      // door on the +z face + steps
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.4, 0.4), M.dark); door.position.set(0, 7.6, 4.75); this.candi.add(door);
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 1.6), M.brickDark); step.position.set(0, 6.15, 5.4); step.receiveShadow = true; this.candi.add(step);
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 1.2), M.brickDark); step2.position.set(0, 0.18, 8.6); step2.receiveShadow = true; this.candi.add(step2);
      // top: stepped cap + finial (hidden in ruin shots — see update())
      const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.0, 1.6, 4), M.brickDark);
      cap1.position.y = 21.8; cap1.rotation.y = Math.PI / 4; cap1.castShadow = true; this.candiTop.add(cap1);
      const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.9, 1.6, 4), M.brick);
      cap2.position.y = 23.4; cap2.rotation.y = Math.PI / 4; cap2.castShadow = true; this.candiTop.add(cap2);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 4), M.gold);
      fin.position.y = 25.2; fin.rotation.y = Math.PI / 4; fin.castShadow = true; this.candiTop.add(fin);
      this.candi.add(this.candiTop);
    }
    R.add(this.candi);

    // ---- palace pavilion (pendopo): brick platform, wooden posts, pyramid roof ----
    {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(18, 1.6, 12), M.brickDark); plat.position.y = 0.8; plat.castShadow = true; plat.receiveShadow = true; this.pavilion.add(plat);
      for (const [x, z] of [[-8, -5], [8, -5], [-8, 5], [8, 5], [0, -5], [0, 5]] as const) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.5, 8), M.wood);
        post.position.set(x, 4.3, z); post.castShadow = true; this.pavilion.add(post);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 4.2, 4), M.woodDark);
      roof.position.y = 9.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; this.pavilionRoof.add(roof);
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), M.gold); ridge.position.y = 11.6; this.pavilionRoof.add(ridge);
      this.pavilion.add(this.pavilionRoof);
      this.pavilion.position.set(-26, 0, -18);
    }
    R.add(this.pavilion);

    // ---- gapura: split gate, two stepped brick pillars at the south entrance ----
    {
      for (const sx of [-1, 1]) {
        const pillar = new THREE.Group();
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6, 3.2), M.brick); p1.position.y = 3; p1.castShadow = true; pillar.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), M.brickDark); p2.position.y = 7.2; p2.castShadow = true; pillar.add(p2);
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), M.brick); p3.position.y = 9.3; p3.castShadow = true; pillar.add(p3);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.6, 4), M.brickDark); tip.position.y = 11; tip.rotation.y = Math.PI / 4; pillar.add(tip);
        pillar.position.set(sx * 4.5, 0, 0); this.gapura.add(pillar);
      }
      this.gapura.position.set(0, 0, 34);
    }
    R.add(this.gapura);

    // ---- market: kenney stalls + carts + lanterns along the canal (x 10..26, z 12..20) ----
    {
      const stalls: [string, number, number, number][] = [
        ["stall-green", 12, 14, 0.4], ["stall-red", 18, 12, -0.3], ["stall-green", 23, 16, 0.9], ["stall-red", 14, 19, 1.8],
      ];
      for (const [kind, x, z, ry] of stalls) {
        const o = kitClone(kit, kind, 2.2);
        if (!o) continue;
        o.position.set(x, 0, z); o.rotation.y = ry; this.market.add(o);
      }
      for (const [x, z, ry] of [[10, 17, 0.5], [25, 12, 2.2]] as const) {
        const c = kitClone(kit, "cart", 1.6);
        if (!c) continue;
        c.position.set(x, 0, z); c.rotation.y = ry; this.market.add(c);
      }
      for (const [x, z] of [[12, 11], [20, 19], [25, 15]] as const) {
        const l = kitClone(kit, "lantern", 1.8);
        if (!l) continue;
        l.position.set(x, 0, z); this.market.add(l);
      }
      const bench = kitClone(kit, "stall-bench", 1.4);
      if (bench) { bench.position.set(17, 0, 17); bench.rotation.y = 0.7; this.market.add(bench); }
      // ---- dagangan di depan los (A5, Fase 1 #6): keranjang + buah + karung ----
      // (primitif sederhana — pedagang S4b beraksi DI ANTARA dagangan ini)
      for (const [bx, bz] of [[13, 15.5], [19, 13.5], [24, 17]] as const) {
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.5, 10), M.woodDark);
        basket.position.set(bx, 0.25, bz); basket.castShadow = true; this.market.add(basket);
        const fruits: [string, number, number, number][] = [
          ["red", -0.15, 0.55, 0], ["green", 0.12, 0.55, 0.1], ["gold", 0, 0.62, -0.12],
        ];
        for (const [kind, fx, fy, fz] of fruits) {
          const mat = kind === "red" ? M.red : kind === "green" ? M.mosqueGreen : M.gold;
          const fr = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat);
          fr.position.set(bx + fx, fy, bz + fz); this.market.add(fr);
        }
      }
      for (const [sx, sz] of [[15, 18], [21, 14]] as const) {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), M.sail);
        sack.scale.set(1, 0.75, 1); sack.position.set(sx, 0.4, sz); sack.castShadow = true; this.market.add(sack);
      }
    }
    R.add(this.market);

    // ---- dermaga pelabuhan (shot 8b, RESTILL-3): peti + tong + tali di jalur pedagang ----
    // Plaza S8b dulu KOSONG (f1733=f1827 identik, tracking tak terbaca — tak ada acuan latar).
    // Peti/tong ini memberi acuan gerak + A5 (set-dressing) di jalur pedagang x -12..-2, z -14..-20.
    {
      const harbor = new THREE.Group();
      const crateMat = M.woodDark;
      const barrelMat = M.wood;
      for (const [cx, cz, cs, ry] of [[-11, -15, 0.9, 0.4], [-9.5, -17, 0.7, 1.1], [-3, -16, 1.0, 0.2], [-2, -19, 0.8, 0.9], [-10, -19.5, 0.6, 0.0]] as const) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(cs, cs, cs), crateMat);
        crate.position.set(cx, cs / 2, cz); crate.rotation.y = ry; crate.castShadow = true; harbor.add(crate);
      }
      for (const [bx, bz] of [[-8, -14.5], [-4.5, -18], [-11.5, -17.5]] as const) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.9, 10), barrelMat);
        barrel.position.set(bx, 0.45, bz); barrel.castShadow = true; harbor.add(barrel);
      }
      // tumpukan tali (torus pipih) di dekat dermaga
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 8, 16), new THREE.MeshStandardMaterial({ color: 0x8a6f4d, roughness: 1 }));
      rope.position.set(-7, 0.12, -16.5); rope.rotation.x = Math.PI / 2; harbor.add(rope);
      R.add(harbor);
    }

    // ---- forest: dense trees ring the city, thickest to the west (shot 2 clearing) ----
    {
      const spots: [number, number, string, number][] = [
        [-42, -20, "tree_oak", 10], [-48, 4, "tree_default", 9], [-38, 22, "tree_detailed", 11], [-52, -38, "tree_cone", 9],
        [44, -28, "tree_fat", 10], [50, 8, "tree_oak", 9], [40, 34, "tree_default", 8], [-30, -44, "tree-high-round", 11],
        [28, -44, "tree", 10], [-14, -52, "tree_detailed", 9], [52, -14, "tree_cone", 8], [-58, 14, "tree_fat", 12],
        [-20, 44, "tree_oak", 8], [34, 44, "tree_default", 9],
      ];
      for (const [x, z, kind, h] of spots) {
        const o = kitClone(kit, kind, h);
        if (!o) continue;
        o.position.set(x, -3, z); o.rotation.y = (x * 13 + z * 7) % 6; this.forest.add(o);
      }
      for (const [x, z] of [[-16, 26], [22, 26], [-10, -28], [16, -30], [30, 22]] as const) {
        const o = kitClone(kit, "plant_bushDetailed", 1.6);
        if (!o) continue;
        o.position.set(x, 0, z); this.forest.add(o);
      }
      // banners along the processional way (shots 3/6)
      for (const [x, z] of [[-6, 26], [6, 26], [-6, 18], [6, 18]] as const) {
        const b = kitClone(kit, (x + z) % 2 ? "banner-green" : "banner-red", 2.4);
        if (!b) continue;
        b.position.set(x, 0, z); this.forest.add(b);
      }
    }
    R.add(this.forest);

    // ---- ruins (shots 1/9/10): broken walls, fallen columns, bushes on the stones ----
    {
      const walls: [number, number, number, number, number, number][] = [
        // x, z, w, h, d, rotY
        [12, 8, 7, 2.2, 1.0, 0.3], [-12, 12, 6, 1.6, 1.0, -0.4], [18, -6, 5, 2.8, 1.0, 1.2],
        [-18, -8, 8, 1.9, 1.0, 0.9], [8, -16, 6, 1.4, 1.0, -0.2], [-8, 24, 7, 2.4, 1.0, 0.5],
      ];
      for (const [x, z, w, h, d, ry] of walls) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.brickOld);
        wall.position.set(x, h / 2, z); wall.rotation.y = ry; wall.castShadow = true; wall.receiveShadow = true; this.ruins.add(wall);
      }
      for (let k = 0; k < 4; k++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 4.5, 10), M.brickOld);
        col.position.set(-14 + k * 3.5, 0.55, -14); col.rotation.z = Math.PI / 2 - 0.12; col.rotation.y = k * 0.4;
        col.castShadow = true; this.ruins.add(col);
      }
      for (const [x, z] of [[15, 10], [-12, 12], [8, -16], [-8, 24]] as const) {
        const b = kitClone(kit, "plant_bush", 1.5);
        if (!b) continue;
        b.position.set(x, 1.2, z); this.ruins.add(b);
      }
      for (const [x, z] of [[6, 20], [-14, 6], [20, 4]] as const) {
        const f = kitClone(kit, "flower_redA", 1.2);
        if (!f) continue;
        f.position.set(x, 0, z); this.ruins.add(f);
      }
    }
    R.add(this.ruins);

    // ---- peta langit (shot 5 + 9): 98 titik cahaya + garis dari Jawa ----
    // Grup miring di langit di atas istana (pusat y=22, condong ke belakang
    // 20 deg) — geometri menyala DI DALAM scene, bukan papan. Titik = bola
    // kecil emissive (warna HDR >1 supaya bloom menangkapnya); garis =
    // LineSegments additive Jawa -> tiap gugus pulau.
    {
      const dotGeo = new THREE.SphereGeometry(0.3, 10, 8); // 0,2 -> 0,3 (Fase 1 #6: titik lebih terbaca dari jauh)
      for (const p of MAP_POINTS) {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(1.9, 1.15, 0.35), transparent: true, opacity: 0, fog: false,
        });
        const dot = new THREE.Mesh(dotGeo, mat);
        dot.position.set(p.x, p.y, 0); dot.layers.set(NOINK);
        this.mapDots.push(dot); this.mapGroup.add(dot);
      }
      // penanda Jawa: bola lebih besar di pusat (menyala pertama, padam terakhir)
      const homeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.3, 0.4), transparent: true, opacity: 0, fog: false });
      this.mapHome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), homeMat);
      this.mapHome.position.set(MAP_JAVA[0], MAP_JAVA[1], 0); this.mapHome.layers.set(NOINK);
      this.mapGroup.add(this.mapHome);
      const hubs: [number, number][] = [[-6, 0.5], [2.5, -2.5], [7.2, -1.2], [8.2, 1.8], [8.6, 3.2], [5.5, -0.5]];
      const linePts: number[] = [];
      for (const [hx, hy] of hubs) linePts.push(MAP_JAVA[0], MAP_JAVA[1], 0.05, hx, hy, 0.05);
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3));
      this.mapLines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({
        color: new THREE.Color(1.8, 1.1, 0.35), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, fog: false,
      }));
      this.mapLines.layers.set(NOINK);
      this.mapGroup.add(this.mapLines);
      this.mapGroup.position.set(0, 34, 0);
      this.mapGroup.rotation.x = -0.35; // condong ke belakang, menghadap kamera selatan
      this.mapGroup.visible = false;
      R.add(this.mapGroup);
    }

    // ---- peta lantai (shot 5b, RESTILL-1 §4.3): 98 titik menyala DI LANTAI istana ----
    // Ganti peta langit (ronde 1: titik langit tak terbaca, cuma 1 titik kecil di f1127).
    // Pola MAP_POINTS yang sama, diproyeksikan ke lantai (y=0,15) di depan juru tulis
    // [-2,14]: pusat peta [-2,10], skala 0,5 (lebar ~7 m, tinggi ~3 m). Titik = bola
    // emissive emas (HDR >1); penanda Jawa = bola emas lebih besar di pusat.
    {
      const dotGeo = new THREE.SphereGeometry(0.2, 10, 8); // RESTILL-7: titik diperkecil 0,28->0,2 (diameter 0,4 m < jarak antar-titik ~0,46 m — diskret di 3D; dulu masih tumpuk + foreshorten)
      for (const p of MAP_POINTS) {
        const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.9, 0.55, 0.1), fog: false, // RESTILL-6: emas lebih gelap (dulu 1.0 — bloom masih menggumpal jadi awan)
        }));
        dot.position.set(-2 + (p.x - MAP_JAVA[0]) * 0.5, 0.15, 10 + (p.y - MAP_JAVA[1]) * 0.5);
        dot.layers.set(NOINK);
        this.floorMap.add(dot);
      }
      const home = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.95, 0.6, 0.12), fog: false, // RESTILL-6: lebih kecil + gelap (dulu 0,6 / 1.0)
      }));
      home.position.set(-2, 0.15, 10); home.layers.set(NOINK);
      this.floorMap.add(home);
      // RESTILL-3: garis penghubung Jawa -> gugus pulau (seperti peta langit) supaya peta lantai terbaca sebagai PETA, bukan blob titik.
      {
        const floorHubs: [number, number][] = [[-6, 0.5], [2.5, -2.5], [7.2, -1.2], [8.2, 1.8], [8.6, 3.2], [5.5, -0.5]];
        const flPts: number[] = [];
        for (const [hx, hy] of floorHubs) flPts.push(-2, 0.16, 10, -2 + (hx - MAP_JAVA[0]) * 0.5, 0.16, 10 + (hy - MAP_JAVA[1]) * 0.5);
        const flGeo = new THREE.BufferGeometry();
        flGeo.setAttribute("position", new THREE.Float32BufferAttribute(flPts, 3));
        const flLines = new THREE.LineSegments(flGeo, new THREE.LineBasicMaterial({
          color: new THREE.Color(0.9, 0.55, 0.1), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, fog: false, // RESTILL-6: lebih gelap
        }));
        flLines.layers.set(NOINK);
        this.floorMap.add(flLines);
      }
      this.floorMap.visible = false;
      R.add(this.floorMap);
    }

    // ---- masjid pertama di pesisir (shot 8): kubah hijau + menara ----
    {
      const base = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), M.mosqueWhite);
      base.position.y = 2; base.castShadow = true; this.mosque.add(base);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.mosqueGreen);
      dome.position.y = 4; dome.castShadow = true; this.mosque.add(dome);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.2, 6), M.gold);
      fin.position.y = 6.6; this.mosque.add(fin);
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 9, 10), M.mosqueWhite);
      minaret.position.set(4.5, 4.5, 0); minaret.castShadow = true; this.mosque.add(minaret);
      const minDome = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.mosqueGreen);
      minDome.position.set(4.5, 9, 0); this.mosque.add(minDome);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.3), M.dark);
      door.position.set(0, 1.2, 3.05); this.mosque.add(door);
      this.mosque.position.set(30, 0, -32);
      this.mosque.visible = false;
      R.add(this.mosque);
    }

    // ---- surat tua di atas bata merah (shot 10, callback hook) ----
    {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.75), M.paper);
      sheet.castShadow = true; this.oldLetter.add(sheet);
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), M.seal);
      seal.position.set(0.12, 0.03, 0.1); this.oldLetter.add(seal);
      this.oldLetter.position.set(12, 2.24, 8);
      this.oldLetter.rotation.y = 0.4;
      this.oldLetter.visible = false;
      R.add(this.oldLetter);
    }

    // ---- meja tulis juru tulis + lontar (shot 5, set dressing) ----
    // Posisi SEMENTARA (di depan juru tulis [-2,0,8]) — posisi/tinggi final
    // mengikuti STANDAR AKSI baru (L 15:50: juru tulis MENULIS, bukan pegang lontar statis).
    {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.8), M.wood);
      top.position.y = 0.75; top.castShadow = true; this.desk.add(top);
      for (const [lx, lz] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]] as const) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.75, 0.09), M.woodDark);
        leg.position.set(lx, 0.375, lz); this.desk.add(leg);
      }
      const lontar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.45), M.paper);
      lontar.position.set(-0.1, 0.8, 0.05); lontar.rotation.y = 0.15; this.desk.add(lontar);
      const ink = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), M.dark);
      ink.position.set(0.45, 0.85, -0.2); this.desk.add(ink);
      this.desk.position.set(-2, 0, 14.6);
      this.desk.visible = false;
      R.add(this.desk);
    }

    // ---- panji perang dua kubu (shot 7, set dressing A5) ----
    // Dua tiang + bendera mengapit halaman istana — menandai "dua kubu" secara visual.
    // FIX probe-p6: dulu x=±10, z=2 (di luar frame 9:16 S7a/S7b, ndc x=-1,37) — kini
    // x=±6, z=1 supaya panji kiri masuk frame S7a (sudut 12,6° < half-angle 12,8°).
    {
      for (const [bx, mat] of [[-6, M.red], [6, M.gold]] as const) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.2, 8), M.woodDark);
        pole.position.set(bx, 2.1, 13); pole.castShadow = true; this.banners.add(pole);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), mat);
        flag.position.set(bx + (bx < 0 ? 0.7 : -0.7), 3.7, 13); this.banners.add(flag);
      }
      this.banners.visible = false;
      R.add(this.banners);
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
    // `dim` carries the light arc's dark beats (shot 7 perebutan takhta 0,55, shot 8 0,8)
    const dim = s.dim ?? 1;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI * dim;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI * dim;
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
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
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
    // ---- per-shot set dressing ----
    const ruinShot = id === 1 || id === 9 || id === 10;
    this.ruins.visible = ruinShot;
    this.candiTop.visible = !ruinShot; // the finial is gone in the ruins
    this.pavilionRoof.visible = !ruinShot; // the pavilion lost its roof
    this.market.visible = id === 4 || id === 6;
    this.harbour.visible = id === 2 || id === 4 || id === 8;
    // ships: full fleet at the peak (4); in shot 2 the Mongol fleet retreats
    // (narrows + sails away, 0 -> 1 across the shot — SWAP dari S3, Fase 1 #6); in shot 8 one straggler
    // sails away (k=1, 0 -> 1 across the shot)
    const retreat = retreatAt(t), depart = departAt(t);
    this.ships.forEach((ship, k) => {
      const base = this.shipBase[k];
      let visible = false, ax = base.x, az = base.z;
      if (id === 4) { visible = true; }
      else if (id === 2) { visible = true; ax = base.x * 0.8; az = base.z - 6 - retreat * 26; }
      else if (id === 8 && k === 1) { visible = true; az = base.z - depart * 34; }
      ship.visible = visible;
      if (!visible) return;
      ship.position.set(ax, shipBobAt(t, k), az);
      ship.rotation.z = 0.03 * Math.sin(t * 0.9 + k);
      ship.rotation.x = 0.02 * Math.sin(t * 0.7 + k * 2);
    });
    // ---- peta langit: nyala di shot 5 (paruh kedua), padam di shot 9 ----
    // Satu rumus untuk keduanya: lit = smooth((p - th)/0,12); shot 5 p naik
    // 0->1 (Jawa dulu, terjauh terakhir), shot 9 p turun 1->0 (terjauh padam
    // dulu, Jawa terakhir — callback "kota hilang dari peta").
    const mapShot = id === 5 || id === 9;
    this.mapGroup.visible = id === 9; // RESTILL-1: peta langit hanya S9; S5b kini peta lantai (floorMap)
    if (this.mapGroup.visible) {
      const p = id === 5 ? mapProgressAt(t) : mapFadeAt(t);
      // Langit golden (shot 9) jauh lebih terang dari langit siang — titik
      // perlu boost supaya tetap terbaca saat memudar (callback "kota hilang
      // dari peta" tidak boleh tenggelam di silau matahari).
      const boost = id === 9 ? 1.6 : 1;
      this.mapDots.forEach((dot, i) => {
        const lit = smooth((p - MAP_POINTS[i].th) / 0.12);
        const mat = dot.material as THREE.MeshBasicMaterial;
        mat.color.setRGB(1.9 * boost, 1.15 * boost, 0.35 * boost);
        mat.opacity = lit;
        dot.scale.setScalar(Math.max(0.001, 0.25 + 0.75 * lit));
      });
      const homeMat = this.mapHome.material as THREE.MeshBasicMaterial;
      homeMat.color.setRGB(2.0 * boost, 1.3 * boost, 0.4 * boost);
      homeMat.opacity = smooth(p / 0.12);
      this.mapHome.scale.setScalar(Math.max(0.001, 0.25 + 0.75 * smooth(p / 0.12)));
      (this.mapLines.material as THREE.LineBasicMaterial).opacity = 0.7 * clamp01(p);
    }
    // ---- masjid pertama (shot 8) + surat tua (shot 10) + meja tulis (shot 5) + panji (shot 7) ----
    this.floorMap.visible = id === 5 && f >= 1127; // peta lantai hanya S5b
    this.mosque.visible = id === 8;
    this.oldLetter.visible = id === 10;
    this.desk.visible = id === 5 && f < 1127; // RESTILL-4: meja hanya S5a (menulis); S5b juru tulis berlutut di peta lantai — meja menutupi peta + gestur menunjuk
    this.banners.visible = id === 7;
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = majapahitStage(id, t, { pos: cam.position, right });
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
