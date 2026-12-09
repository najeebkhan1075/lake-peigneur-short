// Lake Peigneur (1980): Texaco drill pierced Diamond Crystal salt mine,
// whirlpool drained the lake, barges/rig/tug swallowed, canal reversed
// into a 164 ft waterfall, geysers, nobody died, nine barges refloated.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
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
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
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
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {}; // base presets: day az75/el48, golden az6/el7
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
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
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private lake = new THREE.Group(); private under = new THREE.Group();
  private cross = new THREE.Group(); private tub = new THREE.Group();
  private canal = new THREE.Group(); private rig = new THREE.Group();
  private whirl = new THREE.Group(); private tug = new THREE.Group();
  private boat = new THREE.Group(); private elevator = new THREE.Group();
  private torrent = new THREE.Group(); private plug = new THREE.Group();
  private waterfall = new THREE.Group(); private headframe = new THREE.Group();
  private barges: THREE.Group[] = []; private sinkTrees: THREE.Group[] = [];
  private geysers: THREE.Mesh[] = []; private spray: THREE.Mesh[] = [];
  private alarm: THREE.Mesh | null = null; private drillBit: THREE.Group = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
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
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }

    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const teal = M("lakeTeal", "#2f8fae"), tealD = M("lakeDeep", "#1d6a8c"), foam = M("foam", "#eaf6fa");
    const grassM = lam("grassHD2", () => ({ map: grassHD() }));
    const mud = M("mud", "#8a6a4a"), mudD = M("mudDark", "#6e5238"), sandM = M("sand", "#c9b183");
    const salt = M("salt", "#f7ecd2"), salt2 = M("salt2", "#ecd9b4"), rust = M("rust", "#9a5638");
    const hullM = M("bargeHull", "#4a5566"), hull2 = M("bargeHull2", "#6e4a3a");
    const waterBasic = new THREE.MeshBasicMaterial({ color: "#5fb6d4", transparent: true, opacity: 0.55, depthWrite: false });

    // ---------- drilling rig (derrick on a floating platform) ----------
    {
      const G = this.rig;
      G.add(bx(planks, -3.4, 0, -2.4, 3.4, 0.5, 2.4)); // platform deck
      G.add(bx(hullM, -3.6, -0.7, -2.6, 3.6, 0.05, 2.6)); // barge hull under it
      G.add(bx(red, -3.6, -0.15, 2.55, 3.6, 0.1, 2.68));
      for (const [lx, lz] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]] as const)
        G.add(cableBetween(steelD, V(lx, 0.5, lz), V(lx * 0.28, 7.6, lz * 0.28), 0.14)); // derrick legs
      for (let i = 1; i <= 4; i++) { const y = 0.5 + i * 1.42, s = 1 - i * 0.16;
        G.add(bx(steelD, -1.5 * s, y, -1.2 * s - 0.07, 1.5 * s, y + 0.14, -1.2 * s + 0.07));
        G.add(bx(steelD, -1.5 * s, y, 1.2 * s - 0.07, 1.5 * s, y + 0.14, 1.2 * s + 0.07)); }
      G.add(bx(red, -0.75, 7.6, -0.6, 0.75, 8.25, 0.6)); // crown
      G.add(sph(yellow, 0.34, 0, 8.55, 0));
      const pipe = cyl(steel, 0.17, 0.17, 7.4, 0, 3.9, 0, 12); G.add(pipe); // drill string
      G.add(bx(cream, -3.2, 0.5, -2.2, -1.9, 2.2, -0.9)); // doghouse cabin
      G.add(bx(red, -3.35, 2.2, -2.35, -1.75, 2.5, -0.75));
      G.add(bx(glassSolid, -2.95, 1.35, -0.92, -2.2, 1.95, -0.84));
      for (const tx of [2.2, 2.95]) { G.add(cyl(yellow, 0.42, 0.42, 1.7, tx, 1.35, -1.5, 14)); G.add(sph(yellow, 0.42, tx, 2.2, -1.5)); }
      for (let i = 0; i < 4; i++) G.add(cyl(rust, 0.34, 0.34, 1.05, 2.0 + (i % 2) * 0.85, 1.02, 0.9 + Math.floor(i / 2) * 0.85, 12)); // barrels
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // ---------- barges (eleven in the story; seven readable + tug) ----------
    const makeBarge = (i: number) => {
      const G = new THREE.Group();
      G.add(bx(i % 2 ? hull2 : hullM, -2.5, -0.55, -1.05, 2.5, 0.35, 1.05));
      G.add(bx(planks, -2.4, 0.35, -0.95, 2.4, 0.55, 0.95));
      G.add(bx(M("cargo" + (i % 4), ["#d97b2f", "#2f6f8f", "#7d8c46", "#b54a52"][i % 4]), -1.7, 0.55, -0.7, 0.2, 1.5, 0.7));
      G.add(cyl(yellow, 0.38, 0.38, 1.0, 1.35, 1.05, 0, 14));
      G.add(bx(cream, 0.55, 0.55, -0.75, 1.15, 1.25, -0.15));
      G.traverse((o) => { o.frustumCulled = false; });
      return G;
    };
    for (let i = 0; i < 9; i++) { const b = makeBarge(i); this.barges.push(b); R.add(b); }
    { // tugboat
      const G = this.tug;
      G.add(bx(red, -2.1, -0.5, -0.95, 2.3, 0.45, 0.95));
      G.add(sph(red, 0.95, 2.3, -0.02, 0, 1.15, 0.55, 1)); // bow
      G.add(bx(white, -1.1, 0.45, -0.8, 0.9, 1.85, 0.8));
      G.add(bx(glassSolid, -0.85, 1.2, 0.8, 0.65, 1.68, 0.88));
      G.add(bx(steelD, -1.3, 1.85, -0.95, 1.1, 2.12, 0.95));
      G.add(cyl(black, 0.42, 0.5, 1.7, -1.55, 1.6, 0, 14));
      G.add(cyl(red, 0.45, 0.45, 0.4, -1.55, 2.3, 0, 14));
      G.add(cyl(wood, 0.08, 0.11, 2.6, 1.5, 1.7, 0, 8));
      const tyre = mesh(new THREE.TorusGeometry(0.42, 0.15, 8, 18), black, 0.2, 0.75, 1.0); G.add(tyre);
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    { // fisherman's small boat
      const G = this.boat;
      G.add(bx(M("boatGreen", "#3e7d4a"), -1.7, -0.35, -0.62, 1.7, 0.4, 0.62));
      G.add(sph(M("boatGreen2", "#35705e"), 0.62, 1.7, 0.02, 0, 1.3, 0.62, 1));
      G.add(bx(planks, -1.6, 0.4, -0.55, 1.6, 0.58, 0.55));
      G.add(bx(steelD, -1.95, 0.1, -0.35, -1.6, 0.95, 0.35)); // outboard
      G.add(cyl(yellow, 0.3, 0.36, 0.55, 0.9, 0.85, 0.2, 12)); // bucket
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    { // whirlpool: inverted cone + spiral foam rings (rotates in update)
      const G = this.whirl;
      const cone = mesh(new THREE.CylinderGeometry(4.6, 0.5, 2.4, 36, 1, true),
        twoTone(new THREE.MeshPhongMaterial({ color: "#1d6a8c", specular: "#bfe3f2", shininess: 60, side: THREE.DoubleSide }), 0.12), 0, -0.7, 0);
      G.add(cone);
      G.add(cyl(black, 0.62, 0.62, 0.24, 0, -1.85, 0, 20)); // dark throat
      for (let i = 0; i < 5; i++) {
        const r = 1.0 + i * 0.85, ring = mesh(new THREE.TorusGeometry(r, 0.17 - i * 0.015, 8, 40, 4.4), i % 2 ? foam : teal, 0, 0.42 - i * 0.34, 0);
        ring.rotation.x = Math.PI / 2; ring.rotation.z = i * 1.25; G.add(ring);
      }
      G.traverse((o) => { o.frustumCulled = false; o.castShadow = false; });
      R.add(G);
    }

    // ---------- lake surface: shore, island, houses, trees ----------
    {
      const G = this.lake, b = new Batch();
      b.add(quadUp(-90, 90, -70, 34, 60, 34, -0.06), grassM);
      b.build(G, false);
      const water = mesh(new THREE.PlaneGeometry(150, 52), teal, 0, 0.32, -23.8);
      water.rotation.x = -Math.PI / 2; water.castShadow = false; G.add(water);
      for (let i = 0; i < 18; i++) { // whitecaps / ripples
        const wcap = sph(foam, 1, -34 + ((i * 53) % 68), 0.38, -6 - ((i * 29) % 26), 1.25, 0.1, 0.45);
        wcap.castShadow = false; G.add(wcap);
      }
      // foreground shore strip where cast stands
      G.add(bx(grassM, -40, -0.6, 2.2, 40, 0.45, 15));
      G.add(bx(sandM, -40, 0.28, 1.2, 40, 0.46, 2.6)); // sandy edge
      // Jefferson Island hill + houses (right-back) and far hills
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d9c5a", "#8aa668", "#6e8f52"][i % 3]), 15, -46 + i * 23, -5.5, -40 - (i % 2) * 8, 1.35, 0.48, 0.72);
        hill.castShadow = false; G.add(hill);
      }
      const isl = sph(M("island", "#7d9c5a"), 11, 15, -2.6, -19, 1.25, 0.52, 0.85); G.add(isl);
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
      for (let i = 0; i < 5; i++) {
        const x = 8.5 + i * 3.6, h = 3.6 + ((i * 41) % 3) * 0.7;
        const hg = new THREE.Group(); hg.position.set(x, 1.1 + (i % 2) * 0.7, -20 - (i % 2) * 2.5);
        hg.add(bx(M("islHouse" + (i % 5), cols[i % 5]), -1.7, 0, -1.5, 1.7, h, 1.5));
        const rf = mesh(new THREE.ConeGeometry(2.6, 1.7, 4), lam("islRoof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 0.85, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.88); hg.add(rf);
        hg.add(bx(glassSolid, -0.55, h * 0.42, 1.5, 0.55, h * 0.42 + 1.05, 1.62));
        G.add(hg);
      }
      const b2 = new Batch();
      for (let i = 0; i < 14; i++) {
        const x = -36 + i * 5.6, z = i % 3 === 0 ? 5.5 : -15 - (i % 4) * 3.4;
        if (z > 0 && Math.abs(x) < 16) continue;
        prop(b2, kit, i % 3 ? "tree_oak" : "tree_cone", x, z > 0 ? 0.45 : 0.3, z, 6 + (i % 4));
      }
      for (let i = 0; i < 6; i++) prop(b2, kit, "tree_fat", 6 + i * 3.8, 1.4, -16.5 - (i % 2) * 3, 4.2 + (i % 3) * 0.6);
      b2.build(G, false);
      // dock planks left
      G.add(bx(planks, -13, 0.5, -3.4, -6.5, 0.85, -1.4));
      for (const px of [-12.4, -9.8, -7.2]) G.add(cyl(wood, 0.16, 0.18, 1.3, px, 0.1, -2.4, 8));
      // sinking trees (shot 10): trunk + canopy, tilted in update
      for (let i = 0; i < 4; i++) {
        const tg = new THREE.Group();
        tg.add(cyl(M("trunk", "#8a5a3c"), 0.22, 0.34, 3.4, 0, 1.7, 0, 10));
        tg.add(sph(M("canopy" + (i % 3), ["#5aa83c", "#4c9a37", "#69b545"][i % 3]), 1.35, 0, 4.0, 0, 1, 1.12, 1));
        tg.add(sph(M("canopyB" + (i % 3), ["#69b545", "#5aa83c", "#4c9a37"][i % 3]), 1.25, 1.15, 3.6, 0.3));
        tg.position.set(-12 + i * 8, 0.35, -11 - (i % 2) * 2.5);
        tg.traverse((o) => { o.frustumCulled = false; });
        this.sinkTrees.push(tg); G.add(tg);
      }
      R.add(G);
    }

    // ---------- salt mine cavern underground ----------
    {
      const G = this.under;
      G.add(bx(salt2, -34, -0.4, -8, 34, 0, 12)); // floor
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#e9dcbd" }), -34, 0, -8.6, 34, 13, -7.6)); // back wall (unlit cream)
      G.add(bx(M("saltBand", "#d9c8a4"), -34, 4.6, -7.65, 34, 5.3, -7.55));
      G.add(bx(M("saltBand2", "#cbb691"), -34, 8.8, -7.65, 34, 9.4, -7.55));
      G.add(bx(salt2, -34, 9.6, -8, 34, 10.6, 8)); // ceiling slab
      for (const px of [-11, -5.5, 5.5, 11]) { // salt pillars (dissolve: scale in update via group children order)
        const pil = bx(salt, px - 0.85, 0, -6.2, px + 0.85, 9.6, -4.4);
        pil.name = "pillar"; G.add(pil);
        G.add(bx(M("pillarBand", "#d9c8a4"), px - 0.9, 3.1, -6.25, px + 0.9, 3.75, -4.35));
      }
      for (let i = 0; i < 7; i++) G.add(mesh(new THREE.ConeGeometry(1.15, 1.5, 14), white, -13 + i * 4.3, 0.75, -1.8 - (i % 2) * 1.6)); // salt piles
      // rails + mine cart
      for (const rz of [1.55, 2.35]) { const rail = cyl(steelD, 0.06, 0.06, 30, 0, 0.16, rz, 8); rail.rotation.z = Math.PI / 2; G.add(rail); }
      for (let i = 0; i < 12; i++) G.add(bx(wood, -13.2 + i * 2.4, 0, 1.35, -12.7 + i * 2.4, 0.14, 2.55));
      const cart = new THREE.Group(); cart.position.set(-7.6, 0.25, 1.95);
      cart.add(bx(rust, -1.25, 0.35, -0.75, 1.25, 1.35, 0.75));
      cart.add(sph(white, 0.95, 0, 1.4, 0, 1.25, 0.55, 0.78)); // salt load
      for (const [wx, wz] of [[-0.85, -0.72], [0.85, -0.72], [-0.85, 0.72], [0.85, 0.72]] as const) {
        const wh = cyl(black, 0.34, 0.34, 0.16, wx, 0.34, wz, 14); wh.rotation.x = Math.PI / 2; cart.add(wh);
      }
      G.add(cart);
      // lamps on pillars
      for (const lx of [-8.2, 8.2]) {
        G.add(cyl(steelD, 0.05, 0.05, 1.5, lx, 8.9, -3.2, 8));
        const shadeLamp = mesh(new THREE.ConeGeometry(0.72, 0.68, 16), M("lampShade", "#3e7d4a"), lx, 8.05, -3.2); G.add(shadeLamp);
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, lx, 7.78, -3.2);
        bulb.castShadow = false; G.add(bulb);
      }
      // alarm bell + red lamp (electrician)
      const alarmLamp = sph(new THREE.MeshBasicMaterial({ color: "#ff5a4a" }), 0.3, -5.5, 5.9, -3.15);
      alarmLamp.castShadow = false; this.alarm = alarmLamp; G.add(alarmLamp);
      G.add(cyl(steelD, 0.06, 0.06, 1.0, -5.5, 6.6, -3.15, 8));
      // elevator shaft frame (right) + cage (animated)
      for (const sx of [2.9, 5.7]) G.add(bx(steelD, sx - 0.16, 0, -3.3, sx + 0.16, 10.4, -3.0));
      for (let i = 0; i < 5; i++) G.add(bx(steelD, 2.8, 1.2 + i * 2.2, -3.32, 5.8, 1.42 + i * 2.2, -2.98));
      const cage = this.elevator;
      cage.add(bx(yellow, -1.35, 0, -0.85, 1.35, 0.28, 0.85));
      cage.add(bx(yellow, -1.35, 3.1, -0.85, 1.35, 3.38, 0.85));
      for (const [cx, cz] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]] as const)
        cage.add(bx(steelD, cx - 0.09, 0, cz - 0.09, cx + 0.09, 3.2, cz + 0.09));
      for (let i = 0; i < 5; i++) cage.add(bx(steelD, -1.1 + i * 0.55, 0.3, 0.78, -0.98 + i * 0.55, 3.1, 0.88)); // gate bars
      cage.position.set(4.3, 0, -2.2);
      cage.traverse((o) => { o.frustumCulled = false; });
      G.add(cage);
      // torrent: translucent stream from ceiling hole + pool (animated scale)
      const TO = this.torrent;
      const stream = cyl(waterBasic, 0.55, 0.95, 9.4, 0, 4.9, 0, 16); stream.castShadow = false; stream.layers.set(NOINK); TO.add(stream);
      const pool = cyl(teal, 2.6, 2.6, 0.3, 0, 0.16, 0.4, 26); pool.castShadow = false; TO.add(pool);
      for (let i = 0; i < 6; i++) { const sp = sph(foam, 0.42, Math.cos(i * 1.05) * 1.5, 0.5, 0.4 + Math.sin(i * 1.05) * 1.1, 1.3, 0.55, 1); sp.castShadow = false; TO.add(sp); }
      TO.position.set(-0.6, 0, -4.4); TO.visible = false;
      G.add(TO);
      R.add(G);
    }

    // ---------- cross-section: lake / earth / salt cavern, drill breaks through ----------
    {
      const G = this.cross;
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#e9dcbd" }), -34, 0, -8.6, 34, 4.2, -7.4)); // cavern back (unlit)
      G.add(bx(salt2, -34, -0.4, -8, 34, 0, 11)); // cavern floor (foreground fill)
      for (const px of [-8.5, 8.5]) G.add(bx(salt, px - 1.1, 0, -5.6, px + 1.1, 4.2, -3.6));
      for (let i = 0; i < 5; i++) G.add(mesh(new THREE.ConeGeometry(0.95, 1.25, 14), white, -11 + i * 5.4, 0.62, -2.2 - (i % 2) * 1.4));
      G.add(bx(M("earth", "#8a6a4a"), -34, 4.2, -8.6, 34, 5.7, -2.2)); // earth layer (thick cut face)
      G.add(bx(M("earth2", "#a37c52"), -34, 5.7, -8.6, 34, 6.35, -2.2));
      const waterTop = bx(teal, -34, 6.35, -8.6, 34, 7.0, -2.2); waterTop.castShadow = false; G.add(waterTop);
      G.add(bx(foam, -34, 6.95, -2.35, 34, 7.08, -2.15)); // waterline foam edge
      // mini derrick on a platform above the water + drill string down
      const D = this.drillBit;
      D.add(bx(planks, -3.2, -0.55, -1.9, 3.2, -0.05, 1.9));
      D.add(bx(hullM, -3.4, -1.15, -2.05, 3.4, -0.55, 2.05));
      for (const [lx, lz] of [[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]] as const)
        D.add(cableBetween(steelD, V(lx, 0, lz), V(lx * 0.3, 4.4, lz * 0.3), 0.12));
      for (let i = 1; i <= 3; i++) { const y = i * 1.1, sc = 1 - i * 0.18;
        D.add(bx(steelD, -1.2 * sc, y, 0.9 * sc - 0.06, 1.2 * sc, y + 0.13, 0.9 * sc + 0.06)); }
      D.add(bx(red, -0.65, 4.4, -0.5, 0.65, 4.95, 0.5));
      D.add(sph(yellow, 0.3, 0, 5.2, 0));
      D.add(cyl(steel, 0.16, 0.16, 9.8, 0, -3.4, 0, 12)); // string through earth into cavern
      const bit = mesh(new THREE.ConeGeometry(0.44, 1.15, 12), yellow, 0, -8.75, 0); bit.rotation.x = Math.PI; D.add(bit);
      D.position.set(0, 7.55, -1.55);
      D.traverse((o) => { o.frustumCulled = false; });
      G.add(D);
      const crack = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.5, 0, 4.2, -1.55, 1.5, 0.35, 1);
      crack.castShadow = false; crack.name = "crack"; G.add(crack);
      R.add(G);
    }

    // ---------- bathtub analogy ----------
    {
      const G = this.tub;
      G.add(bx(M("homeFloor", "#b98d5f"), -20, -0.35, -9, 20, 0, 11));
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#f2dfc0" }), -20, 0, -9.2, 20, 12, -8.6));
      G.add(bx(glassSolid, -12, 4.2, -8.65, -6.6, 9.2, -8.5));
      G.add(bx(white, -9.45, 4.2, -8.58, -9.15, 9.2, -8.46));
      G.add(bx(M("curtain", "#b54a52"), -12.7, 4.0, -8.55, -11.7, 9.5, -8.35));
      G.add(bx(M("curtain2", "#b54a52"), -6.9, 4.0, -8.55, -5.9, 9.5, -8.35));
      G.add(bx(wood, 6.4, 5.8, -8.62, 11, 8.8, -8.48));
      G.add(bx(M("pictureLake", "#7fb6c9"), 6.7, 6.1, -8.5, 10.7, 8.5, -8.42));
      G.add(sph(M("pictureHill", "#7d9c5a"), 1.1, 8.7, 6.6, -8.38, 1.7, 0.55, 0.25));
      // giant tub
      const tubG = new THREE.Group(); tubG.position.set(0, 0, -1.6); tubG.scale.setScalar(0.72);
      tubG.add(bx(white, -4.6, 0.55, -2.1, 4.6, 2.9, 2.1));
      tubG.add(bx(M("tubShade", "#e3dccb"), -4.6, 0.55, 2.02, 4.6, 1.15, 2.14));
      const rim = mesh(new THREE.TorusGeometry(3.35, 0.34, 12, 40), white, 0, 2.95, 0);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1.38, 0.66, 1); tubG.add(rim);
      const tubWater = cyl(teal, 3.1, 3.1, 0.3, 0, 2.78, 0, 32); tubWater.scale.z = 0.62; tubWater.castShadow = false; tubG.add(tubWater);
      const miniVortex = mesh(new THREE.CylinderGeometry(1.5, 0.25, 1.1, 26, 1, true),
        twoTone(new THREE.MeshPhongMaterial({ color: "#1d6a8c", side: THREE.DoubleSide }), 0.12), 0.7, 2.45, 0.2);
      miniVortex.name = "miniVortex"; tubG.add(miniVortex);
      for (const [fx, fz] of [[-3.9, -1.6], [3.9, -1.6], [-3.9, 1.6], [3.9, 1.6]] as const)
        tubG.add(cyl(yellow, 0.22, 0.3, 0.6, fx, 0.3, fz, 10)); // claw feet
      // faucet + shower head
      tubG.add(cyl(steel, 0.16, 0.16, 2.6, -4.35, 4.1, 0, 12));
      const spout = cyl(steel, 0.14, 0.14, 1.5, -3.7, 5.35, 0, 12); spout.rotation.z = Math.PI / 2.4; tubG.add(spout);
      tubG.add(sph(red, 0.3, -4.35, 4.85, 0.55)); tubG.add(sph(M("tapBlue", "#2c6aa8"), 0.3, -4.35, 4.85, -0.55));
      // rubber duck
      const duck = new THREE.Group(); duck.position.set(-2.3, 3.05, 0.7); duck.name = "duck";
      duck.add(sph(yellow, 0.62, 0, 0, 0, 1.25, 0.85, 1));
      duck.add(sph(yellow, 0.42, 0.62, 0.5, 0));
      duck.add(sph(M("beak", "#e8762a"), 0.26, 1.05, 0.42, 0, 1.15, 0.55, 0.8));
      tubG.add(duck);
      for (let i = 0; i < 9; i++) { const bub = sph(foam, 0.3 + (i % 3) * 0.13, -3 + ((i * 37) % 60) / 10, 3.0, -1 + ((i * 29) % 20) / 10, 1, 0.6, 1); bub.castShadow = false; tubG.add(bub); }
      G.add(tubG);
      // plug on a chain (lifted in update)
      const P = this.plug;
      P.add(cyl(black, 0.62, 0.72, 0.42, 0, 0, 0, 20));
      P.add(cyl(steel, 0.2, 0.2, 0.35, 0, 0.38, 0, 12));
      for (let i = 0; i < 6; i++) { const link = mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), steelD, i * 0.24, 0.62 + i * 0.3, 0); link.rotation.y = i % 2 ? Math.PI / 2 : 0; P.add(link); }
      P.position.set(0.5, 2.35, -1.45);
      P.traverse((o) => { o.frustumCulled = false; });
      G.add(P);
      const rug = cyl(M("rug", "#2c6aa8"), 4.6, 4.6, 0.08, 0, 0.05, 3.6, 28); rug.scale.z = 0.62; G.add(rug);
      R.add(G);
    }

    // ---------- canal reversed + waterfall + empty basin + headframe/geysers ----------
    {
      const G = this.canal, b = new Batch();
      b.add(quadUp(-90, 90, -70, 34, 60, 34, -0.06), grassM);
      b.build(G, false);
      G.add(bx(mud, -40, -0.6, 1.8, 40, 0.42, 24)); G.add(bx(grassM, -40, 0.42, 2.6, 40, 0.58, 5.6)); // mud lakebed + grass bank
      // empty mud basin (crater) centre-back
      const basin = cyl(mud, 13, 9, 1.1, 0, 0.1, -13, 36); basin.castShadow = false; G.add(basin);
      const basinIn = cyl(mudD, 8.6, 6.4, 0.9, 0, 0.35, -13, 32); basinIn.castShadow = false; G.add(basinIn);
      const puddle = cyl(teal, 5.6, 5.6, 0.34, 0, 0.62, -13, 30); puddle.castShadow = false; G.add(puddle);
      for (let i = 0; i < 10; i++) { const rock = sph(M("rock" + (i % 3), ["#7a7f8a", "#8a8f9a", "#6a707c"][i % 3]), 0.7 + (i % 3) * 0.3, -11 + ((i * 61) % 220) / 10, 0.7, -7 - ((i * 43) % 12), 1.3, 0.6, 1); G.add(rock); }
      // canal channel coming from back-left, elevated, water flowing BACK toward basin
      const chan = new THREE.Group(); chan.position.set(0.4, 6.1, -25); chan.rotation.y = 0.12;
      chan.add(bx(mud, -4.2, -1.4, -15, 4.2, 0, 11));
      const chanWater = bx(teal, -3.2, -0.12, -15, 3.2, 0.32, 11); chanWater.castShadow = false; chan.add(chanWater);
      for (let i = 0; i < 7; i++) { const cap = sph(foam, 0.8, (i % 2 ? 1.1 : -1.1), 0.42, -13 + i * 4.2, 1.5, 0.28, 0.8); cap.castShadow = false; cap.name = "chanCap"; chan.add(cap); }
      G.add(chan);
      // waterfall sheet from canal lip down into basin
      const W = this.waterfall;
      const sheet = bx(new THREE.MeshBasicMaterial({ color: "#4aa8cc", transparent: true, opacity: 0.88 }), -3.4, -6.2, -0.55, 3.4, 0.4, 0.55); sheet.castShadow = false; sheet.layers.set(NOINK); W.add(sheet);
      for (let i = 0; i < 7; i++) {
        const streak = cyl(foam, 0.16, 0.24, 6.4, -2.85 + i * 0.95, -2.9, 0.62, 10);
        streak.castShadow = false; streak.name = "streak"; W.add(streak);
      }
      for (let i = 0; i < 8; i++) { const mist = sph(foam, 0.8, -3 + ((i * 37) % 60) / 10, -5.7 + (i % 3) * 0.3, 0.9, 1.5, 0.55, 1); mist.castShadow = false; mist.name = "mist"; W.add(mist); }
      W.position.set(0.4, 6.7, -14.5); W.rotation.y = 0.08;
      W.traverse((o) => { o.frustumCulled = false; });
      G.add(W);
      // mine headframe + shaft (geyser source)
      const H = this.headframe; H.position.set(7.8, 0.55, -10.5); H.scale.setScalar(0.88);
      for (const [lx, lz] of [[-1.7, -1.2], [1.7, -1.2], [-1.7, 1.2], [1.7, 1.2]] as const)
        H.add(cableBetween(steelD, V(lx, 0, lz), V(lx * 0.32, 6.4, lz * 0.32), 0.15));
      H.add(bx(steelD, -1.15, 6.4, -0.9, 1.15, 7.1, 0.9));
      const wheel = mesh(new THREE.TorusGeometry(0.95, 0.14, 10, 24), red, 0, 5.5, 1.05); H.add(wheel);
      H.add(bx(cream, -3.6, 0, -1.7, -1.9, 2.3, 0.4)); // shaft house
      H.add(bx(red, -3.75, 2.3, -1.85, -1.75, 2.62, 0.55));
      H.add(cyl(black, 1.05, 1.2, 0.7, 0, 0.35, 0, 20)); // shaft mouth
      H.traverse((o) => { o.frustumCulled = false; });
      G.add(H);
      for (let i = 0; i < 3; i++) { // geysers (scale animated)
        const gy = mesh(new THREE.CylinderGeometry(0.55 + i * 0.3, 1.25 + i * 0.35, 7.5, 18, 1, true),
          new THREE.MeshBasicMaterial({ color: "#dff2fa", transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }),
          7.8 - i * 5.0, 4.2, -10.5 + i * 1.6);
        gy.castShadow = false; gy.layers.set(NOINK); gy.visible = false;
        this.geysers.push(gy); G.add(gy);
        const cap = sph(new THREE.MeshBasicMaterial({ color: "#eaf6fa" }), 0.5 + i * 0.12, gy.position.x, 8.1, gy.position.z, 1, 0.85, 1);
        cap.castShadow = false; cap.visible = false; cap.name = "geyserCap" + i; G.add(cap);
      }
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("canalHill" + (i % 3), ["#7d9c5a", "#8aa668", "#6e8f52"][i % 3]), 16, -48 + i * 24, -6, -42 - (i % 2) * 7, 1.4, 0.5, 0.72);
        hill.castShadow = false; G.add(hill);
      }
      const gulf = bx(tealD, -60, 2.2, -38, 60, 3.4, -30); gulf.castShadow = false; G.add(gulf);
      const b2 = new Batch();
      for (let i = 0; i < 12; i++) {
        const x = -34 + i * 6.2, z = i % 3 === 0 ? 6 : -22 - (i % 3) * 4;
        if (Math.abs(x) < 10 && z > 0) continue;
        prop(b2, kit, i % 3 ? "tree_oak" : "tree_cone", x, z > 0 ? 0.55 : 0.2, z, 6 + (i % 4));
      }
      b2.build(G, false);
      R.add(G);
    }
    // spray droplets (torrent / waterfall / geysers)
    for (let i = 0; i < 34; i++) {
      const bub = sph(new THREE.MeshBasicMaterial({ color: "#dff2fa", transparent: true, opacity: 0.5 }),
        0.1 + ((i * 37) % 10) / 55, 0, 0, 0);
      bub.castShadow = false; bub.layers.set(NOINK); bub.visible = false;
      this.spray.push(bub); R.add(bub);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun
(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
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
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = ![3,5,6,7,8,12].includes(id);
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.lake.visible = [1,2,4,9,10,11,16].includes(id);
    this.under.visible = [3,6,7,8].includes(id);
    this.cross.visible = id === 5;
    this.tub.visible = id === 12;
    this.canal.visible = [13,14,15].includes(id);
    this.rig.visible = [1,2,4,9].includes(id);
    this.whirl.visible = [1,9,10].includes(id);
    this.tug.visible = [9,10].includes(id);
    this.boat.visible = [2,11,16].includes(id);
    this.barges.forEach((b) => { b.visible = [1,2,4,9,16].includes(id); });
    this.sinkTrees.forEach((tg) => { tg.visible = id === 10; });
    this.torrent.visible = [6,7].includes(id);
    if (this.alarm) this.alarm.visible = [6,7,8].includes(id) && (Math.sin(t * 9) > -0.25);
    this.geysers.forEach((g) => { g.visible = id === 15; });
    this.canal.traverse((o) => { if (o.name.startsWith("geyserCap")) o.visible = id === 15; });

    // ---- hero posing per shot (anchors from words.json) ----
    const bob = Math.sin(t * 1.4) * 0.1;
    const bargeHome: [number, number, number][] = [[-10,-7,0.4],[-7.5,-11.5,-0.3],[9,-7.5,0.5],[11,-12,-0.4],[-13,-12.5,0.2],[6,-14.5,0.9],[-4.5,-15.5,-0.6],[13.5,-15,0.3],[-15,-8,-0.2]];
    const placeBarges = (sink: number, pop = 0) => {
      this.barges.forEach((b, i) => {
        const [hx, hz, ry] = bargeHome[i];
        const swirl = sink * (0.55 + (i % 3) * 0.22);
        const ang = Math.atan2(hz + 4, hx) + swirl * 1.5;
        const rad = Math.hypot(hx, hz + 4) * (1 - sink * 0.62);
        const popped = i < 7 ? pop : 0; // nine of eleven refloated (seven shown popping)
        b.position.set(Math.cos(ang) * rad, 0.32 + bob * 0.6 - sink * (1.5 + (i % 4) * 0.45) + popped * 2.15, -4 + Math.sin(ang) * rad); b.scale.setScalar(0.82);
        b.rotation.set(sink * (0.32 + (i % 3) * 0.16) * (1 - pop), ry + swirl, sink * 0.4 * (i % 2 ? 1 : -1) * (1 - pop));
      });
    };
    if (id === 1) { // hook: whirlpool already swallowing rig + barges
      const sink = 0.25 + smooth(tau / 3.6) * 0.65;
      this.whirl.position.set(0, 0.45, -4); this.whirl.rotation.y = -t * 2.6;
      this.whirl.scale.setScalar(0.85 + sink * 0.45);
      this.rig.position.set(1.6, 0.35 - sink * 1.9, -4.6);
      this.rig.rotation.set(sink * 0.3, 0.25 + sink * 0.7, sink * 0.38);
      placeBarges(sink * 0.85);
    } else if (id === 2) { // setting: calm shallow lake, rig distant, fisherman
      this.rig.position.set(4.6, 0.32 + bob * 0.5, -9.5); this.rig.rotation.set(0, -0.3, Math.sin(t * 1.2) * 0.015);
      this.boat.position.set(-3.6, 0.32 + bob, 0.6); this.boat.rotation.set(0, 0.35, Math.sin(t * 1.6) * 0.03);
      placeBarges(0);
    } else if (id === 3) { // salt caverns, elevator waiting
      this.elevator.position.y = 0;
    } else if (id === 4) { // Texaco rig hunting oil above the caverns
      this.rig.position.set(0, 0.32 + bob * 0.5, -4.2); this.rig.rotation.set(0, 0.12, Math.sin(t * 1.3) * 0.018);
      placeBarges(0);
    } else if (id === 5) { // drill stuck, then breaks through (kick 18.286)
      const stuck = Math.sin(Math.max(0, tau - 17.728) * 16) * (tau < 18.286 ? 0.16 : 0);
      const brk = smooth((tau - 18.286) / 0.55);
      this.drillBit.position.y = 7.55 + stuck - brk * 0.85;
      this.drillBit.rotation.z = stuck * 0.35 + brk * 0.05;
      this.cross.traverse((o) => { if (o.name === "crack") { o.visible = brk > 0.05; o.scale.set(1.5 * (0.4 + brk), 0.35, 1); } });
    } else if (id === 6 || id === 7) { // torrent dissolves pillars; electrician alarms
      const flow = id === 6 ? smooth((tau - 20.042) / 1.4) : 1;
      this.torrent.scale.set(0.35 + flow * 0.85, 1, 0.35 + flow * 0.85);
      this.under.traverse((o) => { if (o.name === "pillar") o.scale.x = 1 - flow * 0.34; });
      this.elevator.position.y = id === 7 ? smooth((tau - 25.959) / 1.8) * 2.2 : 0;
    } else if (id === 8) { // orderly elevator escape, cage rising in turns
      const cyc = ((tau - 28.094) / 1.75) % 1;
      this.elevator.position.y = Math.sin(Math.min(1, cyc) * Math.PI) * 4.3;
      this.torrent.visible = false;
    } else if (id === 9) { // whirlpool swallows platform + eleven barges
      const sink = smooth((tau - 32.148) / 3.0);
      this.whirl.position.set(0, 0.45, -4); this.whirl.rotation.y = -t * 3.1;
      this.whirl.scale.setScalar(0.55 + sink * 0.85);
      this.rig.position.set(1.2, 0.35 - sink * 3.4, -4.4);
      this.rig.rotation.set(sink * 0.5, 0.2 + sink * 1.1, sink * 0.62);
      this.tug.position.set(-6.4 + sink * 2.6, 0.32 - sink * 1.1, -3.2);
      this.tug.rotation.set(sink * 0.3, 0.5 + sink * 0.8, -sink * 0.42);
      placeBarges(0.12 + sink * 0.88);
    } else if (id === 10) { // tug, trees and land taken
      const sink = smooth((tau - 35.582) / 2.7);
      this.whirl.position.set(0, 0.45, -4); this.whirl.rotation.y = -t * 3.0;
      this.whirl.scale.setScalar(1.35);
      this.tug.position.set(-3.8, 0.32 - sink * 2.5, -3.6);
      this.tug.rotation.set(sink * 0.55, 1.3, -sink * 0.7);
      this.sinkTrees.forEach((tg, i) => {
        tg.position.y = 0.35 - sink * (1.3 + i * 0.4);
        tg.rotation.z = sink * (0.45 + i * 0.14) * (i % 2 ? 1 : -1);
        tg.position.x += 0; // keep deterministic (no accumulation across frames: reset below)
        tg.position.x = (-12 + i * 8) * (1 - sink * 0.38);
      });
    } else if (id === 11) { // seven flee; fisherman races ashore
      const race = smooth((tau - 40.662) / 1.7);
      this.boat.position.set(-3.9 + race * 3.6, 0.32 + Math.abs(Math.sin(t * 7)) * 0.14, -0.9 + race * 1.7);
      this.boat.rotation.set(-race * 0.12, 0.9 - race * 0.5, Math.sin(t * 6) * 0.05);
    } else if (id === 12) { // bathtub plug pulled
      const pull = smooth((tau - 44.017) / 0.9);
      this.plug.position.set(0.5 + pull * 1.0, 2.35 + pull * 1.7, -1.45);
      this.plug.rotation.z = -pull * 0.55;
      this.tub.traverse((o) => {
        if (o.name === "miniVortex") { o.visible = pull > 0.08; o.rotation.y = -t * 4.5; o.scale.setScalar(0.4 + pull * 0.85); }
        if (o.name === "duck") { o.position.x = -2.3 + pull * 2.1; o.rotation.y = -pull * 2.4; o.position.y = 3.05 - pull * 0.35 + Math.sin(t * 5) * 0.05; }
      });
    } else if (id === 13 || id === 14) { // canal reversed; waterfall thundering
      const flow = id === 13 ? smooth((tau - 46.803) / 1.6) : 1;
      this.waterfall.visible = flow > 0.04;
      this.waterfall.scale.y = 0.25 + flow * 0.75;
      this.waterfall.traverse((o) => {
        if (o.name === "streak") o.position.y = -2.9 + Math.sin(t * 7 + o.position.x * 3) * 0.22;
        if (o.name === "mist") o.scale.setScalar(0.85 + Math.sin(t * 3.2 + o.position.x) * 0.22);
      });
      this.canal.traverse((o) => { if (o.name === "chanCap") o.position.z = -13 + (((o.position.z + 13) / 4.2 + Math.floor(t * 0)) % 7) * 4.2; });
    } else if (id === 15) { // four-hundred-foot geysers; nobody died
      const blast = smooth((tau - 54.6) / 1.1);
      this.waterfall.visible = false;
      this.geysers.forEach((g, i) => {
        const pulse = 0.82 + Math.sin(t * 5.2 + i * 2.1) * 0.18;
        g.scale.set(blast * pulse, blast * (0.75 + pulse * 0.4), blast * pulse);
        g.position.y = 0.55 + 3.75 * g.scale.y;
      });
      this.canal.traverse((o) => { if (o.name.startsWith("geyserCap")) { const i = Number(o.name.slice(-1)); o.position.y = 0.55 + 7.5 * this.geysers[i].scale.y; o.scale.set(0.7 + blast * 0.5, 0.85 * (0.7 + blast * 0.5), 0.7 + blast * 0.5); } });
    } else if (id === 16) { // nine barges pop up like corks; refilled golden lake
      const pop = smooth((tau - 59.6) / 1.5);
      placeBarges(0.88, pop);
      this.boat.position.set(-5.2, 0.32 + bob, 0.4); this.boat.rotation.set(0, 0.4, Math.sin(t * 1.5) * 0.03);
    }

    // ---- spray droplets ----
    this.spray.forEach((bub, i) => {
      bub.visible = [6,7,13,14,15].includes(id);
      if (!bub.visible) return;
      const cyc = ((t * 0.34 + i / 34) % 1);
      if (id === 6 || id === 7) bub.position.set(-0.6 + Math.sin(i * 2.3 + t * 3) * 1.5, 0.5 + cyc * 3.4, -4 + ((i * 37) % 24) / 12);
      else if (id === 15) bub.position.set(7.8 - (i % 3) * 5.0 + Math.sin(i * 2.1 + t * 4) * 1.3, 1 + cyc * 7.6, -10.5 + (i % 3) * 1.6 + Math.cos(i + t * 3) * 0.8);
      else bub.position.set(0.4 + Math.sin(i * 2.3 + t * 3) * 3.0, 0.8 + cyc * 5.2, -13.6 + ((i * 37) % 24) / 12);
      bub.scale.setScalar(0.45 + cyc * 0.6);
      (bub.material as THREE.MeshBasicMaterial).opacity = 0.38 * Math.sin(cyc * Math.PI);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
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
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
