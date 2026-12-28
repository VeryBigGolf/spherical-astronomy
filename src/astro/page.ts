/**
 * The page: how the sphere becomes the flat figure drawn in textbooks. No rendering, no DOM.
 *
 * Textbook figures of the celestial sphere share one construction, and it is not a photograph of a globe:
 *   1. the rim of the drawing is the observer's meridian, so P, Z, N and S sit on it at their true angles;
 *   2. the half of the sky you face (west, as a rule) is pressed flat onto that disc;
 *   3. seen exactly side on, every circle square to the meridian would be a straight line, so the west point is
 *      pulled a little off centre and each of those circles opens into a half ellipse that meets the rim smoothly.
 *
 * press() does this to one point. Write the point as X (its place in the meridian plane: south, up) and w (its height
 * above that plane, toward the viewer). With s the place of the west point on the page:
 *   X' = X + w [ s - (s·X) X ]        w' = (1 - flat) w
 * On the meridian w = 0, so nothing moves. On the unit sphere |X'|^2 = 1 - w^2 (1 - 2 w s·X - |s - (s·X) X|^2) <= 1 for
 * |s| < 0.4, so no curve can leave the rim, and w has no first-order radial part there, so every curve ends tangent to it.
 */
import { cosd, sind, type Vec3 } from './sphere';

/** Distance of the west (or east) point from the centre of the page, as a share of the radius. */
export const BOW = 0.3;
export type Page2 = [number, number]; // south, up
export interface Press { flat: number; /** +1: the page shows the west half; -1: the east half. */ side: number; bow: Page2 }

/** Halfway between square to the horizon and square to the equator, so that both open up at every latitude. */
export function bowFor(phi: number): Page2 {
  const b = ((90 - Math.abs(phi)) / 2) * (phi < 0 ? -1 : 1);
  return [BOW * sind(b), -BOW * cosd(b)];
}
export function press(v: Vec3, { flat, side, bow }: Press): Vec3 {
  const s = -v[1], u = v[2], w = -v[0] * side, k = bow[0] * s + bow[1] * u;
  return [v[0] * (1 - flat), -(s + flat * w * (bow[0] - k * s)), u + flat * w * (bow[1] - k * u)];
}
/** The finished drawing: [right, up] as the reader sees it, radius 1. West page: south is on the right. */
export function onPage(v: Vec3, p: Omit<Press, 'flat'>): Page2 {
  const q = press(v, { ...p, flat: 1 });
  return [-q[1] * (p.side < 0 ? -1 : 1), q[2]];
}
/** Height toward the reader: above 0 is drawn, below 0 is the hidden half. */
export const height = (v: Vec3, side: number) => -v[0] * side;

/** The direction whose place on the page is (south, up). Points outside the rim go to the nearest point on it. */
export function unpress(south: number, up: number, side: 1 | -1, bow: Page2): Vec3 {
  const r = Math.hypot(south, up);
  if (r >= 1) return [0, -south / r, up / r];
  // For a trial height w, X' = X + w[s - (s·X)X] gives X outright: X = (X' - w s) / (1 - w k), where k = s·X solves
  // k - w k^2 = s·X' - w|s|^2. The right w is the one that puts the point on the sphere: |X|^2 + w^2 = 1.
  const at = (w: number): Page2 => {
    const c = bow[0] * south + bow[1] * up - w * (bow[0] ** 2 + bow[1] ** 2), k = (2 * c) / (1 + Math.sqrt(1 - 4 * w * c));
    return [(south - w * bow[0]) / (1 - w * k), (up - w * bow[1]) / (1 - w * k)];
  };
  let lo = 0, hi = 1;
  for (let i = 0; i < 48; i++) { const w = (lo + hi) / 2, [s, u] = at(w); if (s * s + u * u + w * w < 1) lo = w; else hi = w; }
  const w = (lo + hi) / 2, [s, u] = at(w);
  return [-w * side || 0, -s, u];
}
