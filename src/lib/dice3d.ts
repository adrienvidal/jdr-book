/**
 * The MJ's 3D die, drawn as flat SVG polygons: no 3D library.
 * Ported from the validated mock-up docs/maquettes/de-3d.dc.html.
 */
export type Vec = [number, number, number];
export type Mat = [Vec, Vec, Vec];
type Solid = { vs: Vec[]; faces: number[][] };

export const DICE = [4, 6, 8, 10, 12, 20] as const;
export type Die = (typeof DICE)[number];

const norm = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function center(vs: Vec[], f: number[]): Vec {
  const c: Vec = [0, 0, 0];
  for (const i of f) for (let d = 0; d < 3; d++) c[d] += vs[i][d];
  return [c[0] / f.length, c[1] / f.length, c[2] / f.length];
}

// Faces wound counter-clockwise seen from outside
function orient(vs: Vec[], faces: number[][]): number[][] {
  return faces.map((f) => {
    const n = cross(sub(vs[f[1]], vs[f[0]]), sub(vs[f[2]], vs[f[0]]));
    return dot(n, center(vs, f)) < 0 ? f.slice().reverse() : f;
  });
}

// Triangular faces of a regular solid: triples of vertices at the shortest distance
function triFaces(vs: Vec[]): number[][] {
  let m = Infinity;
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) m = Math.min(m, Math.hypot(...sub(vs[i], vs[j])));
  const edge = (i: number, j: number) => Math.abs(Math.hypot(...sub(vs[i], vs[j])) - m) < 1e-6;
  const out: number[][] = [];
  for (let i = 0; i < vs.length; i++)
    for (let j = i + 1; j < vs.length; j++)
      for (let k = j + 1; k < vs.length; k++) if (edge(i, j) && edge(j, k) && edge(i, k)) out.push([i, j, k]);
  return orient(vs, out);
}

// Dual solid: cube from octahedron, dodecahedron from icosahedron
function dual(vs: Vec[], faces: number[][]): Solid {
  const nv = faces.map((f) => norm(center(vs, f)));
  const nf = vs.map((v, i) => {
    const adj = faces.map((f, k) => (f.includes(i) ? k : -1)).filter((k) => k >= 0);
    const u = norm(cross(v, Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const w = cross(v, u);
    const ang = (a: number) => Math.atan2(dot(nv[a], w), dot(nv[a], u));
    return adj.sort((a, b) => ang(a) - ang(b));
  });
  return { vs: nv, faces: orient(nv, nf) };
}

function buildSolids(): Record<Die, Solid> {
  const P = (1 + Math.sqrt(5)) / 2;
  const t = ([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] as Vec[]).map(norm);
  const o: Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const octa = { vs: o, faces: triFaces(o) };
  const ic: Vec[] = [];
  for (const a of [-1, 1]) for (const b of [-P, P]) ic.push([0, a, b], [a, b, 0], [b, 0, a]);
  const icn = ic.map(norm);
  const icosa = { vs: icn, faces: triFaces(icn) };
  // d10: pentagonal trapezohedron, two poles and two staggered rings of five
  const tv: Vec[] = [[0, 0, 1], [0, 0, -1]];
  const tf: number[][] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5, b = a + Math.PI / 5;
    tv.push([Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.11], [Math.cos(b) * 0.95, Math.sin(b) * 0.95, -0.11]);
  }
  for (let k = 0; k < 5; k++) {
    const U = 2 + 2 * k, L = 3 + 2 * k, U2 = 2 + 2 * ((k + 1) % 5), Lp = 3 + 2 * ((k + 4) % 5);
    tf.push([0, U, L, U2], [1, L, U, Lp]);
  }
  return {
    4: { vs: t, faces: triFaces(t) },
    6: dual(o, octa.faces),
    8: octa,
    10: { vs: tv, faces: orient(tv, tf) },
    12: dual(icn, icosa.faces),
    20: icosa,
  };
}

export const SOLIDS = buildSolids();

// ---- rotations
const I3: Mat = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function rot(ax: number, ay: number): Mat {
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
  return [[cy, sx * sy, cx * sy], [0, cx, -sx], [-sy, sx * cy, cx * cy]];
}
function axisAngle(k: Vec, a: number): Mat {
  const c = Math.cos(a), s = Math.sin(a), v = 1 - c;
  return [
    [c + k[0] * k[0] * v, k[0] * k[1] * v - k[2] * s, k[0] * k[2] * v + k[1] * s],
    [k[1] * k[0] * v + k[2] * s, c + k[1] * k[1] * v, k[1] * k[2] * v - k[0] * s],
    [k[2] * k[0] * v - k[1] * s, k[2] * k[1] * v + k[0] * s, c + k[2] * k[2] * v],
  ];
}
// Rotation that brings normal n onto the viewer (+z)
function align(n: Vec): Mat {
  const c = dot(n, [0, 0, 1]);
  if (c > 0.9999) return I3;
  if (c < -0.9999) return [[1, 0, 0], [0, -1, 0], [0, 0, -1]];
  return axisAngle(norm(cross(n, [0, 0, 1])), Math.acos(c));
}
const mul = (A: Mat, B: Mat): Mat => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])) as Mat;
const app = (M: Mat, v: Vec): Vec => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];
const tr = (M: Mat): Mat => [0, 1, 2].map((i) => [0, 1, 2].map((j) => M[j][i])) as Mat;

const faceN = (die: Die, i: number) => norm(center(SOLIDS[die].vs, SOLIDS[die].faces[i]));

/** A face sharing an edge with face i: where the die tips to show the total. */
export function neighbor(die: Die, i: number): number {
  const F = SOLIDS[die].faces, f = F[i];
  const j = F.findIndex((g, k) => k !== i && g.filter((v) => f.includes(v)).length >= 2);
  return j < 0 ? (i + 1) % F.length : j;
}

/** Orientation showing face `top`. */
export const restM = (die: Die, top: number) => align(faceN(die, top));

/** Phase 1: the die rolls (t from 0 to 1) and settles on `top`. sx, sy: spin. */
export function rollM(die: Die, top: number, t: number, sx: number, sy: number): Mat {
  const e = 1 - Math.pow(1 - t, 3);
  return mul(restM(die, top), rot(sx * (1 - e), sy * (1 - e)));
}

/** Phase 3: the die tips from `top` to `top2` (u from 0 to 1), with a slight overshoot. */
export function tipM(die: Die, top: number, top2: number, u: number): Mat {
  const A2 = restM(die, top2), R0 = mul(tr(A2), restM(die, top));
  const ang = Math.acos(Math.max(-1, Math.min(1, (R0[0][0] + R0[1][1] + R0[2][2] - 1) / 2)));
  if (ang < 1e-4) return A2;
  let k: Vec = [R0[2][1] - R0[1][2], R0[0][2] - R0[2][0], R0[1][0] - R0[0][1]];
  // Half-turn: the antisymmetric part vanishes, take the axis from (R + I) / 2
  if (Math.hypot(...k) < 1e-3) {
    const B = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (R0[i][j] + (i === j ? 1 : 0)) / 2));
    const j = [0, 1, 2].reduce((m, x) => (B[x][x] > B[m][m] ? x : m), 0);
    k = [B[0][j], B[1][j], B[2][j]];
  }
  k = norm(k);
  const e = u < 1 ? 1 - Math.pow(1 - u, 3) - Math.sin(u * Math.PI) * 0.06 : 1;
  return mul(A2, axisAngle(k, ang * (1 - e)));
}

export type Face = { pts: string; fill: string; x: string; y: string; fs: number; label: string; gold: boolean; forced: boolean };
export type Frame = { faces: Face[]; shadowRx: number };

const SIZE: Record<Die, number> = { 4: 70, 6: 54, 8: 62, 10: 62, 12: 60, 20: 62 };
const FONT: Record<Die, number> = { 4: 22, 6: 30, 8: 22, 10: 20, 12: 22, 20: 17 };
const LIGHT = norm([-0.35, 0.55, 0.75]);

/**
 * One image of the die in a 200×150 box. `labels` forces the number on some faces
 * (the raw roll, the total); other visible faces take the remaining numbers.
 * `gold`: index of the face showing the total.
 */
export function render3d(die: Die, Mobj: Mat, labels: Record<number, number>, gold = -1, yoff = 0): Frame {
  // A 3/4 view, kept under 16°: the d20 neighbours are 42° apart, so past 21°
  // a random neighbour would face the MJ instead of the result.
  const sol = SOLIDS[die], M = mul(rot(-0.18, 0.22), Mobj);
  const vs = sol.vs.map((v) => app(M, v));
  const used = Object.values(labels);
  const pool: number[] = [];
  for (let k = 1; k <= die; k++) if (!used.includes(k)) pool.push(k);
  const faces: Face[] = [];
  sol.faces.forEach((f, i) => {
    const nr = norm(cross(sub(vs[f[1]], vs[f[0]]), sub(vs[f[2]], vs[f[0]])));
    if (nr[2] <= 0.02) return;
    const k = 0.45 + 0.55 * Math.max(0, dot(nr, LIGHT));
    const fill = `rgb(${Math.round(70 + 120 * k)},${Math.round(30 + 58 * k)},${Math.round(22 + 45 * k)})`;
    const px = (v: Vec) => `${(100 + v[0] * SIZE[die]).toFixed(1)},${(78 - v[1] * SIZE[die] + yoff).toFixed(1)}`;
    const c = center(vs, f), show = nr[2] > 0.4;
    const label = String(i in labels ? labels[i] : pool[i % pool.length]);
    faces.push({
      pts: f.map((j) => px(vs[j])).join(" "),
      fill,
      x: (100 + c[0] * SIZE[die]).toFixed(1),
      y: (78 - c[1] * SIZE[die] + yoff).toFixed(1),
      fs: show ? Math.round(FONT[die] * (0.55 + 0.45 * nr[2]) * (label.length > 2 ? 0.8 : 1)) : 0,
      label: show ? label : "",
      gold: i === gold,
      forced: i in labels,
    });
  });
  return { faces, shadowRx: Math.round(46 + yoff * 0.25) };
}
