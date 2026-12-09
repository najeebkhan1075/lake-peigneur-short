// Lake Peigneur (1980). Timed to words.json (211 words, 65.735 s).
export const FPS = 30;
export const TOTAL = 1972;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 18.286; // drill broke through (kick)
export const HIT = 32.148; // whirlpool opened (kick)
export const FLAK = 44.017; // bathtub plug
export const PATCH = 23.589; // Luckily
export const KETTLE = 50.809; // waterfall
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 120, light: "day", crowd: "none", tau: (t) => t },
  { id: 2, a: 120, b: 267, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 267, b: 386, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 386, b: 500, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 500, b: 601, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 601, b: 708, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 708, b: 843, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 843, b: 950, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 950, b: 1067, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1067, b: 1162, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1162, b: 1276, light: "day", crowd: "none", tau: (t) => t },
  { id: 12, a: 1276, b: 1370, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1370, b: 1484, light: "day", crowd: "none", tau: (t) => t },
  { id: 14, a: 1484, b: 1603, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1603, b: 1747, light: "golden", crowd: "none", tau: (t) => t },
  { id: 16, a: 1747, b: 1972, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 3: 8, 5: 8, 7: 8, 9: 8, 12: 8, 13: 8, 15: 8, 16: 8 };
export const FLASH_AT = 120;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([8.5,4.8,16.5],[0,2.3,-1],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-7,4.5,15.3],[0,2.2,-1],pushK(f,60,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([-9,4.7,17],[0,2.2,-1],pushK(f,120,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([7.4,4.4,15.8],[0,2.1,-1],pushK(f,193,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([7,4.5,16],[0,2.8,-1],pushK(f,267,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-5.7,4.2,14.8],[0,2.7,-1],pushK(f,326,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([-8.5,4.7,16.5],[0,2.5,-1],pushK(f,386,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([7,4.4,15.3],[0,2.4,-1],pushK(f,443,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([7.5,6.8,22],[0,5.2,-2],pushK(f,500,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-6.2,6.4,20.5],[0,5.1,-2],pushK(f,550,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([-7,4.5,16],[0,2.8,-1],pushK(f,601,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([5.7,4.2,14.8],[0,2.7,-1],pushK(f,654,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([6.5,4.4,15.5],[0,2.8,-1],pushK(f,708,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-5.3,4.1,14.3],[0,2.7,-1],pushK(f,775,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([-6.5,4.5,16],[0.5,2.9,-1],pushK(f,843,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([5.3,4.2,14.8],[0.5,2.8,-1],pushK(f,896,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([9,5.2,17.5],[0,2.1,-1],pushK(f,950,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-7.4,4.9,16.3],[0,2.0,-1],pushK(f,1008,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([-9,5,17],[0,2.2,-1],pushK(f,1067,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([7.4,4.7,15.8],[0,2.1,-1],pushK(f,1114,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([8,4.6,16],[0,2.3,0],pushK(f,1162,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-6.6,4.3,14.8],[0,2.2,0],pushK(f,1219,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([-7,5.4,19],[0,2.7,-0.5],pushK(f,1276,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([5.7,5.1,17.8],[0,2.6,-0.5],pushK(f,1323,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([9,6.2,17.5],[0,2.8,-2],pushK(f,1370,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([-7.38,5.8,16.3],[0,2.6999999999999997,-2],pushK(f,1427,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([-8,6,17],[0,3,-2],pushK(f,1484,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([6.56,5.6,15.8],[0,2.9,-2],pushK(f,1543,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([8.5,6,17],[0,3,-1],pushK(f,1603,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-6.97,5.6,15.8],[0,2.9,-1],pushK(f,1675,0.0017),{fov:43,roll:0.035});
const S16a=(f:number)=>dolly([-9,4.8,17.5],[0,2.3,-1],pushK(f,1747,0.0017),{fov:45,roll:0});
const S16b=(f:number)=>dolly([7.4,4.5,16.3],[0,2.2,-1],pushK(f,1859,0.0017),{fov:43,roll:-0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:60,dur:26,s:S1b}],
 2:[{f:120,s:S2a},{f:193,dur:26,s:S2b}],
 3:[{f:267,s:S3a},{f:326,dur:26,s:S3b}],
 4:[{f:386,s:S4a},{f:443,dur:26,s:S4b}],
 5:[{f:500,s:S5a},{f:550,dur:26,s:S5b}],
 6:[{f:601,s:S6a},{f:654,dur:26,s:S6b}],
 7:[{f:708,s:S7a},{f:775,dur:26,s:S7b}],
 8:[{f:843,s:S8a},{f:896,dur:26,s:S8b}],
 9:[{f:950,s:S9a},{f:1008,dur:26,s:S9b}],
 10:[{f:1067,s:S10a},{f:1114,dur:26,s:S10b}],
 11:[{f:1162,s:S11a},{f:1219,dur:26,s:S11b}],
 12:[{f:1276,s:S12a},{f:1323,dur:26,s:S12b}],
 13:[{f:1370,s:S13a},{f:1427,dur:26,s:S13b}],
 14:[{f:1484,s:S14a},{f:1543,dur:26,s:S14b}],
 15:[{f:1603,s:S15a},{f:1675,dur:26,s:S15b}],
 16:[{f:1747,s:S16a},{f:1859,dur:26,s:S16b}],
};
const KICKS: [number, number][] = [[HIT, 0.45], [EXPLODE, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:5,focus:()=>[0,2,0]},
{f:120,cInf:0,focus:()=>[0,2,0]},
{f:267,cInf:7,focus:()=>[0,2,0]},
{f:386,cInf:5,focus:()=>[0,2,0]},
{f:500,cInf:7,focus:()=>[0,2,0]},
{f:601,cInf:7,focus:()=>[0,2,0]},
{f:708,cInf:8,focus:()=>[0,2,0]},
{f:843,cInf:7,focus:()=>[0,2,0]},
{f:950,cInf:0,focus:()=>[0,2,0]},
{f:1067,cInf:5,focus:()=>[0,2,0]},
{f:1162,cInf:6,focus:()=>[0,2,0]},
{f:1276,cInf:7,focus:()=>[0,2,0]},
{f:1370,cInf:0,focus:()=>[0,2,0]},
{f:1484,cInf:5,focus:()=>[0,2,0]},
{f:1603,cInf:5,focus:()=>[0,2,0]},
{f:1747,cInf:5,focus:()=>[0,2,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
