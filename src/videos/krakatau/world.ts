// Krakatau in the Sunda Strait as one three.js scene: sky, sea, the volcanic
// island (cone + crater + lava + ash plume), a beach village with canoes, the
// tsunami sea, and the small new cone Anak Krakatau rising in shots 9-10.
// update(id, f, camera) poses everything for shot `id` at frame f (pure function).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { V, lam, Kit, kitClone } from "../bridge/build";
import { ctex, stoneHD, grassHD, cloudHD } from "../bridge/paint";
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
  private sea: THREE.Mesh;
  private seaBase: Float32Array;
  private seaDirty = false;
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

    // ---- materials ----
    M.rock = lam("rockKrak", () => ({ map: stoneHD("rockKrak", ["#5a4a42", "#4c3e38", "#6b584e", "#3e3430"], "#2e2622") }));
    M.rockDark = lam("rockDarkKrak", () => ({ map: stoneHD("rockDarkKrak", ["#3a3230", "#332c2a", "#453a34", "#2a2422"], "#1e1a18") }));
    M.sand = lam("sandKrak", () => ({ map: stoneHD("sandKrak", ["#d9c08a", "#cbb07a", "#e2cc96", "#b89c68"], "#8a744e") }));
    M.sea = lam("seaKrak", () => ({ color: "#1a5596" }));
    M.wood = lam("woodKrak", () => ({ map: stoneHD("woodKrak", ["#8a6a44", "#7d5f3c", "#96744e", "#745736"], "#5d4526") }));
    M.thatch = lam("thatchKrak", () => ({ map: stoneHD("thatchKrak", ["#c9a35a", "#b8924e", "#d6b268", "#a8843f"], "#7d6234") }));
    M.wall = lam("wallKrak", () => ({ color: "#e8ddc4" }));
    M.anakRock = lam("anakKrak", () => ({ map: stoneHD("anakKrak", ["#4a3a34", "#41332e", "#57463e", "#332826"], "#241c18") }));
    for (const [m, r] of [[M.sand, 8]] as const) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) { mm.map.wrapS = mm.map.wrapT = THREE.RepeatWrapping; mm.map.repeat.set(r, r); }
    }

    // ---- sea: big segmented plane so the tsunami can heave it ----
    const seaG = new THREE.PlaneGeometry(800, 800, 80, 80); seaG.rotateX(-Math.PI / 2);
    this.seaBase = (seaG.attributes.position.array as Float32Array).slice();
    this.sea = new THREE.Mesh(seaG, M.sea);
    this.sea.position.y = -0.6; this.sea.receiveShadow = true; R.add(this.sea);

    // ---- island: sand disc ----
    const island = new THREE.Mesh(new THREE.CylinderGeometry(58, 62, 3, 40), M.sand);
    island.position.y = -1.5; island.receiveShadow = true; R.add(island);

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
    R.add(this.volcano);

    // ---- ash plume: stacked grey spheres above the crater ----
    this.plumeMat = new THREE.MeshBasicMaterial({ color: "#6e6258", transparent: true, opacity: 0.0, depthWrite: false });
    const plumeSpots: [number, number, number, number][] = [
      [0, 60, 0, 9], [3, 68, -2, 11], [-4, 76, 2, 12], [6, 85, -3, 13], [-6, 93, 3, 12],
      [2, 102, -4, 13], [-8, 110, 2, 12], [5, 118, 4, 11], [0, 126, 0, 10],
    ];
    for (const [x, y, z, r] of plumeSpots) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), this.plumeMat);
      b.position.set(x, y, z); b.frustumCulled = false; this.plumeBalls.push(b); this.plume.add(b);
    }
    R.add(this.plume);

    // ---- Anak Krakatau: small new cone in the sea at (28, -20), grows in shot 9 ----
    const anakCone = new THREE.Mesh(new THREE.ConeGeometry(9, 11, 20), M.anakRock);
    anakCone.position.y = 5.5; anakCone.castShadow = true; this.anak.add(anakCone);
    const anakRim = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.7, 8, 16), M.rockDark);
    anakRim.rotation.x = Math.PI / 2; anakRim.position.y = 11; this.anak.add(anakRim);
    const anakLava = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ color: "#ff8a2a" }));
    anakLava.rotation.x = -Math.PI / 2; anakLava.position.y = 11.1; this.anak.add(anakLava);
    const anakSand = new THREE.Mesh(new THREE.CylinderGeometry(12, 14, 1.5, 20), M.sand);
    anakSand.position.y = 0.4; this.anak.add(anakSand);
    this.anak.position.set(28, -0.6, -20);
    R.add(this.anak);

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
      h.position.set(x, 0, z); h.rotation.y = ry + Math.PI;
      this.village.add(h);
    }
    R.add(this.village);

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
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc + halo, clouds ----
    // eruption shots 3-8 get the ash sky (grey-brown) instead of the preset sky
    const ashShot = id >= 3 && id <= 8;
    const su = this.skyMat.uniforms;
    const stops = ashShot ? ASH_SKY : K.sky.c;
    stops.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    if (ashShot) { untone("#8a7a68", this.fog.color); this.fog.near = 40; this.fog.far = 320; }
    else { untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar; }
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(ashShot ? 1.1 : 1.7)));
      (this.sunDisc.material as THREE.SpriteMaterial).color.set(ashShot ? "#ff5a2a" : "#ffffff").multiplyScalar(ashShot ? 2.0 : 1.0);
      // disc base color is (6.0, 4.4, 2.4) at creation; restore warm white when not ash
      if (!ashShot) (this.sunDisc.material as THREE.SpriteMaterial).color.set(6.0, 4.4, 2.4);
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(ashShot ? 0.5 : 1.3);
    }
    const cloudT = t * 1.5 + (id === 3 || id === 4 ? (t - 13.07) * 10 : 0);
    const ash = ashAt(t);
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
    const collapse = id === 4 ? smooth((t - 19.83) / 7.17) : id > 4 && id <= 6 ? 1 : 0;
    this.volcano.position.y = -7 * collapse;
    this.volcano.rotation.z = -0.03 * collapse;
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
          const front = 320 - (t - 27.01) * 42;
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
