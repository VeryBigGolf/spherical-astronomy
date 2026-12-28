/** Point lists for the scene. Same basis as the maths: x East, y North, z Up. */
import { add, altazToVec, cosd, cross, dot, eclToVec, hadecToVec, scale, separation, sind, unit, type Vec3 } from '../astro/sphere';

const steps = (span: number, res = 2.5) => Math.max(1, Math.ceil(Math.abs(span) / res));
export function sweep(from: number, to: number, f: (x: number) => Vec3, res?: number): Vec3[] {
  const n = steps(to - from, res);
  return Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n));
}
/** Shorter great-circle arc from a to b. */
export function arc(a: Vec3, b: Vec3): Vec3[] {
  const w = separation(a, b);
  if (w < 1e-6) return [a, a];
  let t = add(b, scale(a, -dot(a, b)));
  if (Math.hypot(...t) < 1e-9) t = cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]);
  t = unit(t);
  return sweep(0, w, (x) => add(scale(a, cosd(x)), scale(t, sind(x))));
}
/** Great circle through a and b (not opposite). */
export function circle(a: Vec3, b: Vec3): Vec3[] {
  const t = unit(add(b, scale(a, -dot(a, b))));
  return sweep(0, 360, (x) => add(scale(a, cosd(x)), scale(t, sind(x))));
}
export const midpoint = (p: Vec3[]): Vec3 => p[Math.floor(p.length / 2)];
export const horizonArc = (from: number, to: number) => sweep(from, to, (A) => altazToVec(0, A));
export const parallel = (dec: number, phi: number, a = 0, b = 360) => sweep(a, b, (H) => hadecToVec(H, dec, phi), 2);
export const eclipticArc = (a: number, b: number, phi: number, lst: number) => sweep(a, b, (l) => eclToVec(l, 0, phi, lst));
export const radius = (p: Vec3[], r: number) => p.map((v) => scale(v, r));

/** Arc of an angle at corner v, between the directions to a and b, plus its bisector point. */
/**
 * swell > 0 lets the arc run further from the corner in the middle. On the page every great circle through P or Z leaves
 * the rim along the rim, so a mark of even radius would close up into a straight sliver; a swollen one reads as an angle.
 */
export function wedge(v: Vec3, a: Vec3, b: Vec3, r = 9, swell = 0): { line: Vec3[]; mid: (k: number) => Vec3 } | null {
  const ta = add(a, scale(v, -dot(a, v))), tb = add(b, scale(v, -dot(b, v)));
  if (Math.hypot(...ta) < 1e-6 || Math.hypot(...tb) < 1e-6) return null;
  const u = unit(ta), w = separation(u, unit(tb));
  let n = add(unit(tb), scale(u, -dot(u, unit(tb))));
  if (Math.hypot(...n) < 1e-6) n = cross(v, u);
  n = unit(n);
  const at = (t: number, k: number) => { const q = r * k * (1 + swell * sind(Math.min(90, t))); return add(scale(v, cosd(q)), scale(add(scale(u, cosd(t)), scale(n, sind(t))), sind(q))); };
  return { line: sweep(0, w, (t) => at(t, 1), 6), mid: (k) => at(w / 2, k) };
}

/** The point a share k of the way along the arc from a to b. */
function between(a: Vec3, b: Vec3, k: number): Vec3 {
  const w = separation(a, b), s = sind(w);
  return s < 1e-9 ? a : add(scale(a, sind(w * (1 - k)) / s), scale(b, sind(w * k) / s));
}
/** Filled spherical triangle: positions and indices, evenly spaced along the arcs even when a side is nearly 180°. */
export function triangleMesh(a: Vec3, b: Vec3, c: Vec3, n = 26) {
  const pos: number[] = [], idx: number[] = [];
  const id = (i: number, j: number) => (i * (i + 1)) / 2 + j;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= i; j++) {
    const v = unit(between(between(a, b, i / n), between(a, c, i / n), i ? j / i : 0));
    pos.push(...v);
    if (i < n) { idx.push(id(i, j), id(i + 1, j), id(i + 1, j + 1)); if (j < i) idx.push(id(i, j), id(i + 1, j + 1), id(i, j + 1)); }
  }
  return { pos: new Float32Array(pos), idx };
}
