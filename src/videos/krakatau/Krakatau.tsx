// "Letusan Krakatau 1883: Suara Paling Keras dalam Sejarah?": our original 67 s short in the
// flat-characters-in-a-3D-toon-world style (same look as BridgeShort).
// v3 (NASKAH-04-KRAKATAU-V2): Pak Darma the lighthouse keeper, magma cutaway,
// sound rings, dim red sun — shot boundaries provisional, see story.ts.
// One three.js world (world.ts) posed per frame from the story timeline (story.ts).
// Post chain (same as BridgeShort): InkPass -> lens blur pre + main (thin-lens DOF
// per shot from dofAt) -> [bloom (emissive only) + NEUTRAL tone mapping + colour
// grade] (one merged EffectPass), MSAA 4. No text/caption/label anywhere in the
// 3D world. Watermark "INK THE ARCHIVE" is a DOM overlay (top-right, every
// frame) — captions are burned at mux, not in the composition.
// NO fx.ink.dispose() cleanup (commit 8140757): primitives use dispose={null}
// and no useEffect disposes them — that crashed on crossfade unmount.
import React, { useEffect, useMemo, useState, type ReactElement } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { KrakatauWorld, loadKit } from "./world";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur, GrainEffect } from "../bridge/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../bridge/grade";
import { Kit } from "../bridge/build";
import { TOTAL, SHOTS, layersAt, dofAt } from "./story";

export const KRAKATAU_FRAMES = TOTAL;

type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const makeBloom = () => {
  // F-14 (rulebook §3.6 / draft F-13): threshold 1.0 -> 0.85, intensity
  // 0.5 -> 0.65, so the lamp / sun / lava actually glow instead of only
  // clipping HDR > 1.0. Grain ON in the master (was off).
  // D2 (L 07:07 kontras): threshold 0.85 -> 0.80, intensity 0.65 -> 0.75.
  // D2-bis (L 07:26 "kok kayak ngeblur"): VERIFIKASI angka — reconciliation
  // B2 benar untuk commit 93b4f25 (0.65/0.85); 0.75/0.80 adalah perubahan D2
  // sesi ini, BUKAN angka B2. Kini DITURUNKAN lagi: intensity 0.75 -> 0.40,
  // threshold 0.80 -> 0.90 — hanya lampu inti (4.0,3.0,1.2), disc matahari
  // (6.0,4.4,2.4) dan lava yang bloom; langit/laut tidak lagi ikut bersinar
  // (bloom 0.75 + mipmapBlur melembutkan seluruh frame). Kehilangan sebaran
  // luminans dari bloom diganti kontras lighting/tekstur (D2 utama).
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.4, luminanceThreshold: 0.9, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("krakatau kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new KrakatauWorld(kit), [kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 10, nearScale: 1.2 }), // D2-bis (L 07:26 blur): maxCoC 24 -> 10 — audit dofAt (story.ts, dibaca, tidak diubah): titik fokus BENAR di semua close-up (Darma ±1 m dari jarak fokus), jadi blur bukan fokus salah, melainkan CoC 24 px yang mengizinkan foreground/background lembek 10-24 px (S9c: mercusuar 33 m vs fokus 136 m = ~15 px; S6a: pasir depan ~16 px; S10a: figurans depan ~13 px). Cap 10 px menjaga subjek tajam + latar tetap ber-dimensi; usulan cInf per shot ada di laporan D2 (story.ts, koordinator yang terapkan).
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }),
  }), [camera, scene]);
  const post = useMemo(() => {
    const effects: ReactElement[] = [];
    if (on.ink) effects.push(<primitive key="ink" object={fx.ink} dispose={null} />);
    if (on.lens && on.pre) effects.push(<primitive key="pre" object={fx.lens.pre} dispose={null} />);
    if (on.lens) effects.push(<primitive key="lens" object={fx.lens.main} dispose={null} />);
    if (on.bloom) effects.push(<primitive key="bloom" object={fx.bloom} dispose={null} />);
    effects.push(<primitive key="tone" object={fx.tone} dispose={null} />);
    if (on.grade) effects.push(<primitive key="grade" object={fx.grade} dispose={null} />);
    if (on.grain) effects.push(<primitive key="grain" object={fx.grain} dispose={null} />);
    return <EffectComposer multisampling={4}>{effects}</EffectComposer>;
  }, [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  fx.grain.seed = f;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

export const KrakatauShort: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return null;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {/* watermark (uji v3): small, white semi-transparent, every frame, top-right */}
      <div style={{
        position: "absolute", top: 44, right: 44, zIndex: 10, pointerEvents: "none",
        color: "rgba(255,255,255,0.55)", fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: 26, fontWeight: 700, letterSpacing: 4,
      }}>INK THE ARCHIVE</div>
    </AbsoluteFill>
  );
};
