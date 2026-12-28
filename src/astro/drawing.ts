/**
 * A drawing as data: lines, areas, points and names on or in the unit sphere. The lesson drawings in 3D and the figures beside
 * the proofs are both made from this, so neither needs its own geometry.
 */
import { arc, sweep, wedge } from '../scene/curves';
import { add, cosd, cross, scale, sind, unit, type Vec3 } from './sphere';

export type Hue = 'ink' | 'hor' | 'ha' | 'cel' | 'ecl' | 'x';
export interface Line { p: Vec3[]; c?: Hue; w?: number; /** Runs through the inside, so the far side does not hide it. */ in?: boolean; dash?: boolean; arrow?: boolean; o?: number }
export interface Area { /** A spherical triangle, or the edge of a flat piece fanned out from a point. */ tri?: [Vec3, Vec3, Vec3]; edge?: Vec3[]; from?: Vec3; c: Hue; o?: number }
export interface Point { at: Vec3; c?: Hue; size?: number; kind?: 'dot' | 'ring' | 'diamond' }
export interface Name { at: Vec3 | Vec3[]; tex?: string; text?: string; c?: Hue; strong?: boolean; /** Lies on the far side of its anchor, seen from here. */ from?: Vec3; centre?: boolean; rank?: number }
export interface Drawing { lines: Line[]; areas: Area[]; points: Point[]; names: Name[] }

export const O: Vec3 = [0, 0, 0], TOP: Vec3 = [0, 0, 1];
export const blank = (): Drawing => ({ lines: [], areas: [], points: [], names: [] });
export const merge = (...d: (Drawing | null | false | undefined)[]): Drawing => { const q = d.filter((x): x is Drawing => !!x); return { lines: q.flatMap((x) => x.lines), areas: q.flatMap((x) => x.areas), points: q.flatMap((x) => x.points), names: q.flatMap((x) => x.names) }; };
/** Two directions square to k and to each other. */
export function across(k: Vec3): [Vec3, Vec3] { const e = unit(Math.abs(k[2]) > 0.98 ? cross(k, [0, 1, 0]) : cross(TOP, k)); return [e, cross(k, e)]; }
/** The circle at the angular distance d from the great circle whose pole is k. */
export const ringAt = (k: Vec3, d = 0): Vec3[] => { const [e, f] = across(k); return sweep(0, 360, (t) => add(scale(k, sind(d)), scale(add(scale(e, cosd(t)), scale(f, sind(t))), cosd(d)))); };
export const mid = (p: Vec3[]) => p[p.length >> 1];
export const centreOf = (...v: Vec3[]): Vec3 => { const m = v.reduce(add); return scale(m, 1 / (Math.hypot(...m) || 1)); };
/** An angle at corner v between two great circles, with its name inside. */
export function corner(v: Vec3, a: Vec3, b: Vec3, r: number, c: Hue, tex?: string, k = 2.1, text?: string): Drawing {
  const w = wedge(v, a, b, r), d = blank(); if (!w) return d;
  d.lines.push({ p: w.line, c, w: 2 }); if (tex) d.names.push({ at: w.mid(k), tex, text, c, centre: true, rank: 4 });
  return d;
}
/** A flat angle at the point o between the directions u and v, as a filled fan. */
export function fanAngle(o: Vec3, u: Vec3, v: Vec3, r: number, c: Hue, tex?: string, k = 1.45): Drawing {
  const p = arc(unit(u), unit(v)).map((x) => add(o, scale(x, r))), m = unit(add(mid(p), scale(o, -1))), d = blank();
  d.areas.push({ edge: p, from: o, c, o: 0.25 }); d.lines.push({ p, c, w: 1.8, in: true });
  if (tex) d.names.push({ at: add(o, scale(m, r * k)), tex, c, centre: true, rank: 3 });
  return d;
}
/** The little square of a right angle at o, between two directions. */
export const square = (o: Vec3, u: Vec3, v: Vec3, r = 0.06): Line => { const a = scale(unit(u), r), b = scale(unit(v), r); return { p: [add(o, a), add(o, add(a, b)), add(o, b)], c: 'ink', w: 1.2, in: true }; };
export const side = (a: Vec3, b: Vec3, c: Hue, w = 3.6): Line => ({ p: arc(a, b), c, w });
/** A triangle with coloured sides; the names lie outside it. */
export function triangle(v: [Vec3, Vec3, Vec3], hues: [Hue, Hue, Hue], names?: [string, string, string], values?: [string, string, string]): Drawing {
  const from = centreOf(...v), d = blank(); d.areas.push({ tri: v, c: 'x' });
  [[0, 1], [1, 2], [2, 0]].forEach(([i, j], n) => { const l = side(v[i], v[j], hues[n]); d.lines.push(l); if (names?.[n]) d.names.push({ at: [0.5, 0.4, 0.6, 0.3].map((k) => l.p[Math.round((l.p.length - 1) * k)]), from, tex: names[n], text: values?.[n], c: hues[n] === 'ink' ? undefined : hues[n], rank: 3 }); });
  return d;
}
