// Majapahit cast — STANDAR AKSI v2 (channel-manager/STANDAR-AKSI-V2.md, 4 Des 2026):
// tiap shot aksi punya START -> END yang terlihat (A1): lengan/tangan berpindah
// (gestur switch di tengah shot + tilt/headTilt interpolasi + posisi bergerak),
// ekspresi berubah ATAU kepala berputar ≥20° (A2), kamera mengikuti aksi (A3,
// lihat story.ts `prog`), karakter ≥30% frame di shot aksi (A4), detail ≥3
// prop/set-dressing per shot (A5, lihat world.ts). Gate stills TIDAK CUKUP —
// A6 MOTION GATE: 3 frame per shot (awal/tengah/akhir) harus menunjukkan
// lengan/prop BERPINDAH. Protagonis visual: UTUSAN (ikat kepala merah + jaket
// biru + selempang emas) — BERLARI di S1, MENERIMA surat di S3, TIBA + SERAH
// SURAT di S6; tiap tokoh sejarah beraksi di shotnya sendiri (bukan figuran).
// Timing: VO Tigor (SHOT_STARTS_S story.ts, 71,5 dtk, 2145 frame).
// Flat 2D characters in the 3D Trowulan world, reusing the bridge drawing kit
// (toon.ts) and sprite pool (bridge cast.ts Pool/Actor/Fx). Characters are
// front-facing billboards (yawed toward the camera).
import * as THREE from "three";
import { Pen, bodyFront, townsfolk, KID, fxContact, fxPuff, Outfit, Expr, FrontOpts } from "../bridge/toon";
import { Pool, Actor, Fx, type Place, type FxPlace, type Stage, type CamInfo } from "../bridge/cast";
import { FPS, SHOTS, SHOT_STARTS_S, runnerAt, shipBobAt, departAt } from "./story";

export { Pool, Actor, Fx };
export type { Place, FxPlace, Stage, CamInfo };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const CONTACT: [number, number, number] = [0.2, 0.21, 0.33];

// Court: gold cap + deep red jacket. Gajah Mada: stout, gold sash, moustache.
const WIJAYA: Outfit = { ...townsfolk(1), hat: "cap", cap: "#c8352a", jacket: "#8c3b4a", sash: "#d9a441" };
const GAJAH_MADA: Outfit = { ...townsfolk(0), hat: "cap", cap: "#d9a441", jacket: "#5d2f1e", sash: "#d9a441", moustache: "#2a201a", build: "stout" };
const HAYAM_WURUK: Outfit = { ...townsfolk(3), hat: "cap", cap: "#d9a441", jacket: "#7a1f2b", sash: "#e8c45a" };
const SCRIBE: Outfit = { ...townsfolk(4), hat: "hair", hair: "#2a201a", jacket: "#2f5f6a" };
const SOLDIER: Outfit = { ...townsfolk(2), hat: "cap", cap: "#3f6fb5", jacket: "#3d4440" };
// Utusan: ikat kepala merah + jaket biru + selempang emas — langsung dikenali di semua shot.
const UTUSAN: Outfit = { ...townsfolk(5), hat: "cap", cap: "#c8352a", jacket: "#3f6fb5", sash: "#d9a441" };
// Prajurit Mongol (shot 3): topi cokelat gelap + jaket abu — beda dari prajurit Majapahit.
const MONGOL: Outfit = { ...townsfolk(2), hat: "cap", cap: "#6b3a2a", jacket: "#4a4440" };
// Kapten kapal terakhir (shot 8): jaket biru gelap + selempang merah + topi emas — beda dari utusan (jaket biru + topi merah).
const CAPTAIN: Outfit = { ...townsfolk(0), hat: "cap", cap: "#d9a441", jacket: "#1f3a5f", sash: "#c8352a" };
// Pelaut geladak (shot 4): rambut biasa + jaket cokelat kerja — beda dari pedagang pasar.
const SAILOR: Outfit = { ...townsfolk(2), hat: "hair", hair: "#2a201a", jacket: "#5a4a3a" };
const FOLK = [0, 1, 2, 3, 4, 5].map((v) => (v % 2 ? { ...townsfolk(v), hat: "hair" as const, hair: "#2a201a" } : { ...townsfolk(v), hat: "cap" as const, cap: "#d9a441" }));
const TRADER = [FOLK[0], FOLK[1], FOLK[2], FOLK[3]]; // market traders, plain clothes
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
// Debu jalan di kaki pelari (shot 1): 2 kepul bergantian, fase dari waktu.
const dust = (out: Stage, x: number, z: number, t: number) => {
  for (let k = 0; k < 2; k++) {
    const ph = ((t * 1.8 + k * 0.5) % 1);
    out.fx.push({
      key: `dust|run|${k}`, cw: 256, ch: 256, draw: (p: Pen) => fxPuff(p, ph),
      x: x + (k ? 0.35 : -0.3), y: 0.05, z: z + 0.4 + k * 0.3,
      w: 1.7, h: 1.3, flat: true, rot: 0,
    });
  }
};

/** everyone with a face in shot `id` at time t (t = seconds within the video) */
export const majapahitStage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const put = (who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1) => {
    out.places.push(person(cam, who, x, y, z, fo, scale));
    blob(out, x, y, z, scale);
  };
  switch (id) {
    case 1: { // HOOK (A1-A6): utusan BERLARI + surat DIANGKAT — lari kontinu + lengan naik di tengah shot
      const r = runnerAt(t);
      const u = clamp01(t / SHOT_STARTS_S[1]);
      const raised = u >= 0.6;
      put({ i: 11, o: UTUSAN, okey: "utusan" }, r.x, 0, r.z,
        {
          mode: "march", phase: q((t * 1.8) % 1, 120),
          expr: raised ? "grin" : "stern", // A2: stern -> grin saat surat diangkat
          tilt: 8, prop: "letter", lift: 75,
          headTilt: -10 + 25 * u, // A2: kepala menoleh 25° (ke surat)
          point: raised, // A1: lengan naik (surat dada -> atas kepala) — POINT, bukan wave: wave front:false sehingga surat tidak digambar (toon.ts prop pass hanya front:true); point front:true, surat terbaca di tangan terangkat
        }, 1.15);
      dust(out, r.x, r.z, t);
      break;
    }
    case 2: { // 1293 (A1-A6): Wijaya MENUNJUK kapal Mongol yang mundur — lengan naik + Mongol menjauh
      const u = clamp01((t - SHOT_STARTS_S[1]) / (SHOT_STARTS_S[2] - SHOT_STARTS_S[1]));
      const pointing = u >= 0.35;
      put({ i: 21, o: WIJAYA, okey: "wijaya" }, 4, 0, 16,
        {
          mode: "stand", expr: pointing ? "grin" : "stern", // A2: stern -> grin (menang)
          point: pointing, // A1: lengan bawah -> menunjuk ke kapal
          tilt: pointing ? 12 : 0, // condong ke depan saat menunjuk
          headTilt: -15 * u, // A2: kepala menoleh ke kapal
        });
      put({ i: 22, o: SOLDIER, okey: "sold" }, 7.5, 0, 14,
        {
          mode: "stand", expr: u >= 0.5 ? "laugh" : "grin", // A2: grin -> laugh (sorak)
          wave: u >= 0.5 ? 0.5 + 0.5 * Math.sin(t * 8) : undefined, // A1: lengan naik bersorak
        });
      // Prajurit-2 MAJU ke pelabuhan (posisi bergerak, bukan diam)
      const sz2 = 19 - 3 * u;
      put({ i: 23, o: SOLDIER, okey: "sold" }, 1, 0, sz2,
        { mode: "march", phase: q((t * 0.7) % 1, 120), expr: "grin" });
      // Mongol berjalan menjauh ke arah pelabuhan (z mengecil sepanjang shot)
      const mz = 8 - clamp01((t - SHOT_STARTS_S[1]) / (SHOT_STARTS_S[2] - SHOT_STARTS_S[1])) * 10;
      put({ i: 24, o: MONGOL, okey: "mongol" }, -2, 0, mz, { mode: "march", phase: q((t * 0.7) % 1, 120), expr: "neutral" });
      put({ i: 25, o: MONGOL, okey: "mongol" }, 5.5, 0, mz + 2, { mode: "march", phase: q((t * 0.7 + 0.5) % 1, 120), expr: "nervous" });
      break;
    }
    case 3: { // Sumpah Palapa (A1-A6): Gajah Mada BERSUMPAH (lengan naik) lalu SERAH SURAT (surat berpindah tangan)
      const u = clamp01((t - SHOT_STARTS_S[2]) / (SHOT_STARTS_S[3] - SHOT_STARTS_S[2]));
      // Gajah Mada: diam -> sumpah (lengan terangkat) -> serah surat -> lengan turun
      const gmFo: FrontOpts =
        u < 0.25
          ? { mode: "stand", expr: "stern" }
          : u < 0.55
            ? { mode: "stand", expr: "stern", wave: 0.75 + 0.25 * Math.sin(t * 2), tilt: 10 } // A1: lengan naik bersumpah
            : u < 0.75
              ? { mode: "stand", expr: "stern", prop: "letter", tilt: 8 } // A1: surat diulurkan (condong ke depan)
              : { mode: "stand", expr: "smile", tilt: 0 }; // A2: stern -> smile (sumpah selesai)
      put({ i: 31, o: GAJAH_MADA, okey: "gm" }, 0, 0, 16, gmFo);
      put({ i: 32, o: HAYAM_WURUK, okey: "hw" }, -4, 0, 14,
        { mode: "stand", expr: u >= 0.5 ? "smile" : "neutral", headTilt: 15 * u }); // A2: menoleh mengikuti serah surat
      put({ i: 33, o: WIJAYA, okey: "wijaya" }, 4.5, 0, 14,
        { mode: "stand", expr: u >= 0.75 ? "laugh" : "grin" }); // A2: grin -> laugh
      // Utusan: menyaksikan -> MELANGKAH MAJU + meraih surat -> MENERIMA + mengangkat surat
      const step = clamp01((u - 0.55) / 0.2); // melangkah maju u 0,55-0,75
      const ux = 2.6 - 1.4 * step, uz = 18.4 - 1.2 * step;
      const utFo: FrontOpts =
        u < 0.55
          ? { mode: "stand", expr: "nervous", headTilt: -15 + 30 * u } // A2: kepala menoleh 30°
          : u < 0.75
            ? { mode: "stand", expr: "shock", reach: true } // A1: meraih surat (kedua lengan ke depan)
            : { mode: "stand", expr: "grin", prop: "letter", point: true }; // A1: surat diangkat (point, bukan wave — wave front:false, surat hilang)
      put({ i: 34, o: UTUSAN, okey: "utusan" }, ux, 0, uz, utFo, 1.1);
      break;
    }
    case 4: { // Puncak (A1-A6): pelaut MENARIK TALI (tangan bergerak berirama) + pedagang BERDAGANG
      const u = clamp01((t - SHOT_STARTS_S[3]) / (SHOT_STARTS_S[4] - SHOT_STARTS_S[3]));
      // --- geladak jong utama (k=1, [0,-72], s=1,3): dek di y = bob + 2,2 ---
      const deckY = shipBobAt(t, 1) + 2.2;
      const pull1 = 0.5 + 0.4 * Math.sin(t * 2.2); // A1: tarikan tali berirama (tangan maju-mundur)
      const pull2 = 0.5 + 0.4 * Math.sin(t * 2.2 + Math.PI);
      put({ i: 41, o: SAILOR, okey: "sail1" }, -2, deckY, -71,
        { mode: "stand", expr: "grin", prop: ["rope", pull1], tilt: 8 + 4 * Math.sin(t * 2.2) });
      put({ i: 42, o: SAILOR, okey: "sail2" }, 2, deckY, -73,
        { mode: "stand", expr: "grin", prop: ["rope", pull2], tilt: 8 + 4 * Math.sin(t * 2.2 + Math.PI) });
      put({ i: 43, o: SAILOR, okey: "sail3" }, 0, deckY, -70,
        {
          mode: "stand", expr: u >= 0.5 ? "laugh" : "grin",
          wave: u >= 0.3 ? 0.5 + 0.5 * Math.sin(t * 6) : undefined, // A1: lengan naik berseru
          headTilt: -20 + 40 * clamp01((u - 0.3) / 0.4), // A2: kepala memindai cakrawala 40°
        });
      // --- pasar: pedagang beraksi di antara dagangan ---
      put({ i: 44, o: TRADER[0], okey: "t0" }, 16, 0, 21, // RESTILL-4: pedagang-0 pindah ke plaza terbuka (dulu [16,14] di balik konter kios [14,19] — hanya kepala terlihat, f880=f1019 identik)
        {
          mode: "stand", expr: "grin", prop: "loaf",
          wave: u >= 0.7 ? 0.5 + 0.5 * Math.sin(t * 5) : undefined, // RESTILL-6: A1: roti DIANGKAT di tengah S4b (dulu u>=0,3 — S4b mulai u=0,52, wave sudah aktif di f880, tak ada perubahan awal->akhir)
          tilt: u >= 0.3 ? 8 : 0,
        });
      put({ i: 45, o: TRADER[1], okey: "t1" }, 20, 0, 16,
        {
          mode: "stand", expr: "laugh",
          wave: u >= 0.4 ? 0.5 + 0.5 * Math.sin(t * 7) : undefined, // A1: lengan naik menjajakan
        });
      put({ i: 46, o: TRADER[2], okey: "t2" }, 13, 0, 18,
        {
          mode: "stand", expr: "smile", prop: "jug",
          reach: u >= 0.3, // A1: kendi dituang (lengan ke depan)
          tilt: u >= 0.3 ? 12 : 0,
        });
      // Pedagang-3 MEMIKUL karung + BERJALAN melintasi pasar (posisi bergerak)
      const t3x = 22 - 2 * u, t3z = 12 + u;
      put({ i: 47, o: TRADER[3], okey: "t3" }, t3x, 0, t3z,
        { mode: "march", phase: q((t * 0.7) % 1, 120), expr: "grin", prop: "loaf" });
      break;
    }
    case 5: { // 1365 (A1-A6): juru tulis MENULIS (quill melintasi lontar) lalu MENGANGKAT quill
      const u = clamp01((t - SHOT_STARTS_S[4]) / (SHOT_STARTS_S[5] - SHOT_STARTS_S[4]));
      const writing = u < 0.5; // S5a (f1020-1127) menulis di meja; S5b (f1127+) berlutut menunjuk peta lantai
      // Menulis: duduk condong di meja, quill bergerak kiri->kanan melintasi lontar
      const sx = -2 + 0.3 * u;
      const sz = writing ? 14 : 11; // RESTILL-4: S5b juru tulis berlutut DI peta lantai (z=11), bukan di meja (z=14) — meja disembunyikan di S5b
      put({ i: 51, o: SCRIBE, okey: "scribe" }, sx, 0, sz,
        writing
          ? { mode: "sit", expr: "neutral", prop: "quill", reach: true, tilt: 15, headTilt: -10 * u } // A1: quill di kertas
          : { mode: "sit", expr: "grin", prop: "quill", reach: true, tilt: 20, headTilt: 25 }, // A1+A2: berlutut/menunduk menunjuk peta lantai (S5b) — sit+reach+condong, quill menunjuk titik menyala
        1.15);
      put({ i: 52, o: HAYAM_WURUK, okey: "hw" }, -6, 0, 16,
        { mode: "stand", expr: u >= 0.7 ? "grin" : "smile", headTilt: 10 * u }); // A2: senang melihat tulisan selesai
      break;
    }
    case 6: { // Trowulan (A1-A6): utusan TIBA (berjalan) + SERAH SURAT (surat berpindah) + MEMBUNGKUK
      // Utusan berjalan dari gapura (z=18) ke halaman (z=12,2) di 3 dtk pertama, lalu serah surat.
      const u2 = clamp01((t - SHOT_STARTS_S[5]) / 3);
      const u6 = clamp01((t - SHOT_STARTS_S[5]) / (SHOT_STARTS_S[6] - SHOT_STARTS_S[5]));
      const ux = 1.5 - 1.3 * u2, uz = 18 - 5.8 * u2;
      const utFo: FrontOpts =
        u2 < 1
          ? { mode: "march", phase: q((t * 1.4) % 1, 120), expr: "stern", tilt: 4 } // A1: berjalan
          : u6 < 0.75
            ? { mode: "stand", expr: "grin", prop: "letter", reach: true } // A1: surat diulurkan (meraih ke depan)
            : { mode: "stand", expr: "relief", tilt: 15 }; // A1+A2: membungkuk, lega (tugas selesai)
      put({ i: 61, o: UTUSAN, okey: "utusan" }, ux, 0, uz, utFo, 1.1);
      const hwFo: FrontOpts =
        u6 < 0.51
          ? { mode: "stand", expr: "smile" }
          : u6 < 0.75
            ? { mode: "stand", expr: "smile", reach: true } // A1: meraih surat
            : { mode: "stand", expr: "grin", prop: "letter", point: true }; // A1: surat diangkat (point, bukan wave — wave front:false, surat hilang)
      put({ i: 62, o: HAYAM_WURUK, okey: "hw" }, -1.5, 0, 11, hwFo);
      for (let i = 0; i < 5; i++) {
        const kid = i === 2;
        const z = 21.5 - ((t - SHOT_STARTS_S[5]) * 0.55 + i * 3.2) % 12;
        put({ i: 60 + i, o: kid ? KID : FOLK[i % 6], okey: kid ? "kid" : `f${i % 6}` },
          -3 + i * 1.8 + (hh(i) - 0.5), 0, z,
          { mode: "stroll", phase: q(((t * 0.7 + i * 0.31) % 1), 120), expr: kid ? "laugh" : "smile", wave: kid ? 0.3 + 0.5 * u6 + 0.2 * Math.sin(t * 8 + i) : undefined },
          kid ? 0.72 : 1);
      }
      break;
    }
    case 7: { // Perebutan takhta (A1-A6): dua kubu BERHADAPAN — tunjuk, lambaian, prajurit maju, tangan ke senjata
      const u = clamp01((t - SHOT_STARTS_S[6]) / (SHOT_STARTS_S[7] - SHOT_STARTS_S[6]));
      put({ i: 71, o: HAYAM_WURUK, okey: "hw" }, -5, 0, 16,
        {
          mode: "stand", expr: "stern",
          point: u >= 0.15, // RESTILL-3: A1: lengan bawah -> menunjuk menuduh (dulu u>=0,3 — di f1407 belum menunjuk)
          tilt: u >= 0.3 ? 12 : 0,
          headTilt: -20 * u, // A2: kepala menoleh 20° ke Wijaya
        });
      put({ i: 72, o: WIJAYA, okey: "wijaya" }, 5, 0, 16,
        {
          mode: "stand", expr: u >= 0.4 ? "grin" : "stern", // A2: stern -> grin (menantang)
          wave: u >= 0.4 ? 0.5 + 0.5 * Math.sin(t * 7) : undefined, // A1: lengan naik menepis
          headTilt: 15 * u, // A2: kepala menoleh menjauh
        });
      // Prajurit kiri MAJU ke tengah (posisi bergerak 2 m di 2 dtk pertama)
      const slz = 19 - 5 * clamp01((t - SHOT_STARTS_S[6]) / (SHOT_STARTS_S[7] - SHOT_STARTS_S[6])); // RESTILL-3: prajurit kiri MAJU TERUS 5 m sepanjang S7 (dulu 2 m di 2 dtk pertama lalu BERHENTI — f1520=f1626 identik)
      put({ i: 73, o: SOLDIER, okey: "sold" }, -8, 0, slz,
        { mode: "march", phase: q((t * 0.8) % 1, 120), expr: u >= 0.5 ? "stern" : "nervous", point: u >= 0.5 }); // RESTILL-4: A1: lengan MENUNJUK ke depan sambil maju (dulu reach — terlalu halus, tak terbaca dari depan, f1520=f1626 identik); A2: nervous -> stern
      put({ i: 74, o: SOLDIER, okey: "sold" }, 8, 0, 19,
        {
          mode: "stand", expr: "shock",
          reach: u >= 0.5, // A1: tangan meraih senjata
        });
      break;
    }
    case 8: { // Pelabuhan sepi (A1-A6): kapten MELAMBAI perpisahan + MENOLEH ke kota; pedagang BERJALAN pergi
      const u = clamp01((t - SHOT_STARTS_S[7]) / (SHOT_STARTS_S[8] - SHOT_STARTS_S[7]));
      // Kapten di geladak kapal terakhir (ikut kapal yang menjauh)
      const dep = departAt(t);
      const capZ = -72 - dep * 34;
      put({ i: 82, o: CAPTAIN, okey: "captain" }, -2.5, shipBobAt(t, 1) + 2.2, capZ,
        {
          mode: "stand", expr: u >= 0.6 ? "smile" : "grin", // A2: grin -> smile (perpisahan)
          wave: u >= 0.2 ? 0.5 + 0.5 * Math.sin(t * 5) : undefined, // A1: lengan naik melambai
          headTilt: -15 + 30 * u, // A2: kepala menoleh 30° (menoleh ke kota)
        });
      // Pedagang terakhir berjalan pergi dari dermaga (posisi bergerak ke utara)
      put({ i: 81, o: FOLK[1], okey: "f1" }, -6, 0, -20 + ((t - SHOT_STARTS_S[7]) * 0.9),
        { mode: "march", phase: q((t * 0.7) % 1, 120), expr: u >= 0.5 ? "nervous" : "neutral", wave: u >= 0.3 ? 0.5 + 0.5 * Math.sin(t * 5) : undefined, headTilt: -10 + 20 * u }); // RESTILL-3: A1: pedagang MELAMBAI perpisahan ke kapal yang berangkat (dulu hanya berjalan — f1733=f1827 identik)
      break;
    }
    case 9: { // Twist (A1-A6): petani BERJALAN di sawah + MENUNJUK reruntuhan + MELINDUNGI mata
      const u = clamp01((t - SHOT_STARTS_S[8]) / (SHOT_STARTS_S[9] - SHOT_STARTS_S[8]));
      // Berjalan ke utara menuju candi (posisi bergerak 0,8 m/dtk) — F1 DI TENGAH JALUR
      // (x=0, segaris dengan candi x=0) supaya petani + candi searah (utara) dan keduanya
      // masuk frame; FIX probe-p6 ronde 3: F1 dulu x=3 (timur) sehingga candi (x=0,
      // barat) jatuh di luar frame kiri (ndc x=-1,65) — kamera menoleh timur-laut
      // sementara candi di barat-laut.
      const f1z = 56 - 0.8 * (t - SHOT_STARTS_S[8]);
      const f2z = 58 - 0.8 * (t - SHOT_STARTS_S[8]);
      put({ i: 91, o: FOLK[0], okey: "f0" }, 0, 0, f1z,
        {
          mode: "march", phase: q((t * 0.7) % 1, 120), expr: u >= 0.4 ? "grin" : "neutral", // A2
          point: u >= 0.15, // A1: lengan bawah -> menunjuk candi — RESTILL-1: dulu u>=0,4 (=S9b aerial, aktor tak terlihat); kini di S9a
          headTilt: -12 * u, // A2: kepala mendongak ke candi
        });
      put({ i: 92, o: FOLK[4], okey: "f4" }, -4, 0, f2z,
        {
          mode: "march", phase: q((t * 0.7 + 0.5) % 1, 120), expr: u >= 0.4 ? "shock" : "neutral", // A2: neutral -> shock
          shield: u >= 0.2, // A1: tangan naik melindungi mata — RESTILL-1: dulu u>=0,4 (=S9b aerial); kini di S9a
          headTilt: -15 * u, // A2: kepala mendongak
        });
      break;
    }
    case 10: { // Outro SUNYI (A1-A6): anak MELAMBAI perpisahan (lengan naik) + warga membungkuk
      const u = clamp01((t - SHOT_STARTS_S[9]) / (SHOT_STARTS_S[10] - SHOT_STARTS_S[9]));
      put({ i: 101, o: KID, okey: "kid" }, 3, 0, 14,
        {
          mode: "stand", expr: u >= 0.3 ? "grin" : "laugh", // A2: laugh -> grin
          wave: u >= 0.3 ? 0.5 + 0.5 * Math.sin(t * 8) : undefined, // A1: lengan bawah -> melambai
          headTilt: -10 + 20 * u, // A2: kepala menoleh 20°
        }, 0.72);
      put({ i: 102, o: FOLK[2], okey: "f2" }, -2, 0, 16,
        {
          mode: "stand", expr: u >= 0.4 ? "laugh" : "smile", // A2
          wave: u >= 0.4 ? 0.5 + 0.5 * Math.sin(t * 7) : undefined, // A1: lengan naik melambai
        });
      put({ i: 103, o: FOLK[5], okey: "f5" }, 7, 0, 17,
        { mode: "stand", expr: "grin", tilt: 15 * u }); // A1: membungkuk perpisahan (badan condong)
      break;
    }
    default: break;
  }
  return out;
};
export { FPS, SHOTS };
