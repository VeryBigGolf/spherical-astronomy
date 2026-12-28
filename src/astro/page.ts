/**
 * The page: how the sphere becomes a flat figure, seen from any direction. No rendering, no DOM.
 *
 * A page has a frame: n points at the reader, r to the right, u up. Write a point as X (its place on the page: right, up)
 * and w (its height above the page). Pressing it flat along n gives the honest view from that corner, with the outline of
 * the sphere as the rim.
 *
 * One case needs more care, and it is the one in every textbook. Seen exactly side on, the horizon or the equator would be a
 * straight line. So the point that faces the reader is pulled a little off centre, to s, and those circles open into half
 * ellipses that still meet the rim smoothly:
 *   X' = X + w [ s - (s·X) X ]        w' = (1 - flat) w
 * On the rim w = 0, so nothing moves: from the west the rim is the meridian, with P, Z, N and S at their true angles. On the
 * unit sphere |X'|^2 = 1 - w^2 (1 - 2 w s·X - |s - (s·X) X|^2) <= 1 for |s| < 0.4, so no curve can leave the rim, and w has
 * no first-order radial part there, so every curve ends tangent to it. bowFor() lets s fade out as soon as the circles are
 * open by themselves.
 */
import { add, altazToVec, cosd, cross, dot, equatorialBasis, scale, sind, type Vec3 } from './sphere';

/** Furthest that the facing point is moved from the centre of the page, as a share of the radius. */
export const BOW = 0.3;
export type Page2 = [number, number]; // right, up
export interface Frame { n: Vec3; r: Vec3; u: Vec3 }
export interface Press { flat: number; frame: Frame; bow: Page2 }

/**
 * The frame of a reader who stands at azimuth az and altitude alt. With lean = 0 the zenith is up, as on the ground.
 * With lean = 1 the celestial pole is up, as in a drawing of the Earth; az and alt then count around the pole.
 */
export function frameFor(az: number, alt: number, phi = 0, lean = 0): Frame {
  const t = (90 - phi) * lean, c = cosd(t), s = sind(t), turn = (v: Vec3): Vec3 => (lean ? [v[0], v[1] * c + v[2] * s, -v[1] * s + v[2] * c] : v);
  const n = turn(altazToVec(alt, az)), a = altazToVec(0, az), u = turn(add(scale(a, -sind(alt)), [0, 0, cosd(alt)]));
  return { n, u, r: cross(u, n) };
}
/** Moves the facing point so that horizon and equator both open up; 0 when the chosen direction already shows them open. */
export function bowFor(phi: number, f: Frame): Page2 {
  const Z: Vec3 = [0, 0, 1], P = scale(equatorialBasis(phi).P, phi < 0 ? -1 : 1), full = Math.hypot(...add(Z, P));
  const need = (c: number) => Math.max(0, Math.min(1, c >= 0 ? 1 - c / BOW : 1 + c / 0.17));
  const m = add(scale(Z, need(dot(Z, f.n))), scale(P, need(dot(P, f.n))));
  return [(-BOW * dot(m, f.r)) / full, (-BOW * dot(m, f.u)) / full];
}
/** Height toward the reader: above 0 is drawn, below 0 is the hidden half. */
export const height = (v: Vec3, f: Frame) => dot(v, f.n);

export function press(v: Vec3, { flat, frame: f, bow }: Press): Vec3 {
  const x = dot(v, f.r), y = dot(v, f.u), w = dot(v, f.n), k = bow[0] * x + bow[1] * y;
  const X = x + flat * w * (bow[0] - k * x), Y = y + flat * w * (bow[1] - k * y), W = w * (1 - flat);
  return add(add(scale(f.r, X), scale(f.u, Y)), scale(f.n, W));
}
/** The finished drawing: [right, up] as the reader sees it, radius 1. */
export function onPage(v: Vec3, p: Omit<Press, 'flat'>): Page2 {
  const q = press(v, { ...p, flat: 1 });
  return [dot(q, p.frame.r), dot(q, p.frame.u)];
}
/** The direction on the near half whose place on the page is (x, y). Points outside the rim go to the nearest point on it. */
export function unpress(x: number, y: number, f: Frame, bow: Page2): Vec3 {
  const r = Math.hypot(x, y), out = (a: number, b: number, w: number) => add(add(scale(f.r, a), scale(f.u, b)), scale(f.n, w));
  if (r >= 1) return out(x / r, y / r, 0);
  // For a trial height w, X' = X + w[s - (s·X)X] gives X outright: X = (X' - w s) / (1 - w k), where k = s·X solves
  // k - w k^2 = s·X' - w|s|^2. The right w is the one that puts the point on the sphere: |X|^2 + w^2 = 1.
  const at = (w: number): Page2 => {
    const c = bow[0] * x + bow[1] * y - w * (bow[0] ** 2 + bow[1] ** 2), k = (2 * c) / (1 + Math.sqrt(1 - 4 * w * c));
    return [(x - w * bow[0]) / (1 - w * k), (y - w * bow[1]) / (1 - w * k)];
  };
  let lo = 0, hi = 1;
  for (let i = 0; i < 48; i++) { const w = (lo + hi) / 2, [a, b] = at(w); if (a * a + b * b + w * w < 1) lo = w; else hi = w; }
  const w = (lo + hi) / 2;
  return out(...at(w), w);
}
