/**
 * A telescope on a tilted base: a second altitude and azimuth system that is turned with respect to the true one.
 * Same basis and degrees as sphere.ts. The base is described by three numbers a person can measure or guess:
 *   tilt    how far the base leans from level: the angle from the true zenith Z to its own zenith Z'
 *   toward  the true azimuth it leans to (downhill)
 *   twist   how far the zero of its azimuth dial is turned clockwise, after leaning straight from north
 */
import { acosd, add, altazToVec, cosd, cross, dot, norm180, norm360, scale, separation, sind, unit, type Vec3, vecToAltaz } from './sphere';

export interface Posture { tilt: number; toward: number; twist: number }
/** East', North' and Up' of the base, as true directions. */
export interface Base { E: Vec3; N: Vec3; Z: Vec3 }
export interface Reading { h: number; A: number }

/** Turns v about the unit axis k by x degrees, right-handed. */
const spin = (v: Vec3, k: Vec3, x: number): Vec3 => add(add(scale(v, cosd(x)), scale(cross(k, v), sind(x))), scale(k, dot(k, v) * (1 - cosd(x))));

export function baseOf({ tilt, toward, twist }: Posture): Base {
  const axis = altazToVec(0, toward + 90), lean = (v: Vec3) => spin(v, axis, -tilt);
  const Z = lean([0, 0, 1]);
  // Azimuth runs clockwise seen from above, which is left-handed about Z'.
  return { Z, N: spin(lean([0, 1, 0]), Z, -twist), E: spin(lean([1, 0, 0]), Z, -twist) };
}
/** What the dials of the tilted telescope show for a true direction. */
export function read(v: Vec3, b: Base): Reading {
  const { h, A } = vecToAltaz([dot(v, b.E), dot(v, b.N), dot(v, b.Z)]);
  return { h, A };
}
/** The true direction for a pair of dial numbers. */
export function point({ h, A }: Reading, b: Base): Vec3 {
  const m = altazToVec(h, A);
  return add(add(scale(b.E, m[0]), scale(b.N, m[1])), scale(b.Z, m[2]));
}
export function postureOf(b: Base): Posture {
  const tilt = separation([0, 0, 1], b.Z), toward = tilt < 1e-7 ? 0 : vecToAltaz(b.Z).A;
  const n0 = baseOf({ tilt, toward, twist: 0 }), seen = read(b.N, n0);
  return { tilt, toward, twist: norm360(seen.A) };
}

export interface Hint { /** Where the star truly is. */ sky: Reading; /** What the dials say. */ dial: Reading }
export interface Solved { base: Base; posture: Posture; /** The angle between the stars, true and as read. They must agree. */ apart: [number, number] }
/**
 * The posture from two stars. The angle between them is the same in both systems, so the two triples
 * (star 1, the normal of both, and the third side of the box) must be the same rigid frame seen twice.
 * null when the stars are together or opposite, because then nothing fixes the turn about them.
 */
export function solve(a: Hint, b: Hint): Solved | null {
  const triple = (p: Vec3, q: Vec3): Vec3[] | null => { const n = cross(p, q); if (Math.hypot(...n) < 1e-3) return null; const k = unit(n); return [p, k, cross(p, k)]; };
  const s = [a.sky, b.sky].map((x) => altazToVec(x.h, x.A)), d = [a.dial, b.dial].map((x) => altazToVec(x.h, x.A));
  const S = triple(s[0], s[1]), D = triple(d[0], d[1]);
  if (!S || !D) return null;
  const col = (i: 0 | 1 | 2): Vec3 => add(add(scale(S[0], D[0][i]), scale(S[1], D[1][i])), scale(S[2], D[2][i]));
  const base = { E: col(0), N: col(1), Z: col(2) };
  return { base, posture: postureOf(base), apart: [separation(s[0], s[1]), separation(d[0], d[1])] };
}

/** sin h' = cos i sin h + sin i cos h cos(A - T): the cosine rule in the triangle Z Z' X. */
export const dialAltitude = (h: number, A: number, p: Posture) => 90 - acosd(cosd(p.tilt) * sind(h) + sind(p.tilt) * cosd(h) * cosd(A - p.toward));
/** Dial azimuth counted from downhill, then from the zero of the dial. */
export function dialAzimuth(h: number, A: number, p: Posture): { fromDownhill: number; A: number } {
  const x = A - p.toward, B = (Math.atan2(sind(x) * cosd(h), cosd(p.tilt) * cosd(h) * cosd(x) - sind(p.tilt) * sind(h)) * 180) / Math.PI;
  return { fromDownhill: norm180(B), A: norm360(p.toward + B - p.twist) };
}
