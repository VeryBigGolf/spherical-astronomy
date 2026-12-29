/**
 * Turning the axes: one star, two frames that share the x-axis. The lesson and the proof draw the same picture, and the real
 * pairs of systems (equator and ecliptic, horizon and equator) are again the same picture with other names on it.
 */
import { blank, centreOf, corner, type Drawing, fanAngle, type Hue, merge, type Name, O, ringAt, square, TOP, triangle } from './astro/drawing';
import { deg } from './astro/format';
import { acosd, add, altazToVec, cosd, cross, dot, equToHor, hourAngle, norm180, OBLIQUITY, scale, sind, type Vec3 } from './astro/sphere';
import { arc, sweep } from './scene/curves';
import type { State } from './store';

/** x points to the reader and to the left, z up. Seen straight along x, y runs to the right. */
export const FRONT = 245, E1 = altazToVec(0, FRONT), E2 = cross(TOP, E1);
export interface Turn { psi: number; theta: number; chi: number }
export const turned = (chi: number) => ({ y: add(scale(E2, cosd(chi)), scale(TOP, sind(chi))), z: add(scale(E2, -sind(chi)), scale(TOP, cosd(chi))) });
/** The place with longitude and latitude in the frame that is turned by chi. */
const placeIn = (chi: number, lon: number, lat: number): Vec3 => { const f = turned(chi); return add(scale(add(scale(E1, cosd(lon)), scale(f.y, sind(lon))), cosd(lat)), scale(f.z, sind(lat))); };
export const polarPoint = (psi: number, theta: number): Vec3 => placeIn(0, psi, theta);
/** x, y, z before and after the turn, and the new angles, measured on the drawing itself. */
export function measure(t: Turn) {
  const X = polarPoint(t.psi, t.theta), f = turned(t.chi), x = dot(X, E1), y1 = dot(X, f.y), z1 = dot(X, f.z);
  return { X, x, y: dot(X, E2), z: X[2], y1, z1, psi1: (Math.atan2(y1, x) * 180) / Math.PI, theta1: 90 - acosd(z1) };
}

/* ---------- pieces ---------- */
const D = (x: Partial<Drawing>): Drawing => ({ ...blank(), ...x });
const axis = (d: Vec3, tex: string, hue: Hue): Drawing => D({ lines: [{ p: [0, 0.3, 0.6, 0.85, 1.1].map((r) => scale(d, r)), c: hue, w: 1.6, in: true, arrow: true }], names: [{ at: scale(d, 1.15), tex, c: hue, rank: 0, centre: true }] });
const theStar = (at: Vec3): Drawing => D({ points: [{ at, c: 'x', size: 6 }], names: [{ at, tex: 'X', c: 'x', strong: true, rank: 0 }] });
const bar = (p: Vec3, q: Vec3, c: Hue, w: number, tex?: string, from?: Vec3): Drawing => D({ lines: [{ p: [p, q], c, w, in: true }], names: tex ? [{ at: scale(add(p, q), 0.5), tex, c, from, rank: 1 }] : [] });
const oldAxes = () => merge(axis(E1, 'x', 'ink'), axis(E2, 'y', 'ha'), axis(TOP, 'z', 'ha'), D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.6 }] }));
const newAxes = (chi: number) => { const f = turned(chi); return chi < 0.5 ? blank() : merge(axis(f.y, "y'", 'ecl'), axis(f.z, "z'", 'ecl'), D({ lines: [{ p: ringAt(f.z), c: 'ecl', w: 1.6 }] })); };
const fan = (o: Vec3, u: Vec3, v: Vec3, r: number, c: Hue, tex: string, k?: number) => (dot(u, v) > 0.9999 ? blank() : fanAngle(o, u, v, r, c, tex, k));

/** From the centre along x, along y and up to the star. */
export function legs(t: Turn): Drawing {
  const { X, x } = measure(t), foot = polarPoint(t.psi, 0), G = scale(foot, cosd(t.theta)), a = scale(E1, x);
  return merge(oldAxes(), theStar(X), fanAngle(O, E1, foot, 0.3, 'cel', '\\psi'), fanAngle(O, foot, X, 0.42, 'ha', '\\theta', 1.25), bar(O, X, 'ink', 1.3), bar(O, G, 'ink', 1),
    bar(O, a, 'ink', 3, 'x', G), bar(a, G, 'ha', 3, 'y', O), bar(G, X, 'cel', 3, 'z', O));
}
export function bothFrames(t: Turn): Drawing {
  const f = turned(t.chi), X = measure(t).X;
  return merge(oldAxes(), newAxes(t.chi), theStar(X), bar(O, X, 'ink', 1.3), fan(O, E2, f.y, 0.5, 'x', '\\chi', 1.25), fan(O, TOP, f.z, 0.5, 'x', '\\chi', 1.25));
}
/** Seen along x: the steps y and z are the long sides of two right triangles, whose short sides run along the new axes. */
export function pieces(t: Turn, part: 'y' | 'z'): Drawing {
  const m = measure(t), f = turned(t.chi), c = cosd(t.chi), s = sind(t.chi), Y = scale(E2, m.y), P = add(Y, scale(TOP, m.z)), F = scale(f.y, m.y * c), Q = add(Y, scale(f.y, m.z * s)), G = scale(f.y, m.y1), back = (v: Vec3) => scale(v, -1);
  const frame = merge(axis(E2, 'y', 'ha'), axis(TOP, 'z', 'ha'), t.chi < 0.5 ? null : merge(axis(f.y, "y'", 'ecl'), axis(f.z, "z'", 'ecl')), theStar(P),
    D({ areas: [{ edge: [F, Y], from: O, c: 'ha', o: 0.15 }, { edge: [Q, P], from: Y, c: 'cel', o: 0.15 }] }), bar(O, Y, 'ha', 2, 'y', P), bar(Y, P, 'cel', 2, 'z', O),
    fan(O, E2, f.y, 0.18, 'x', '\\chi', 1.5), fan(P, back(TOP), back(f.z), 0.18, 'x', '\\chi', 1.5));
  if (t.chi < 0.5) return frame;
  const right = D({ lines: [square(F, back(f.y), back(f.z), 0.045), square(Q, back(f.y), f.z, 0.045)] }), thin = (p: Vec3, q: Vec3) => D({ lines: [{ p: [p, q], w: 1.1, in: true, dash: true }] });
  if (part === 'y') return merge(frame, right, thin(F, Y), thin(Q, P), bar(O, F, 'ha', 5, 'y\\cos\\chi', Y), bar(F, G, 'cel', 5), bar(Y, Q, 'cel', 5, 'z\\sin\\chi', P), D({ points: [{ at: G, c: 'ecl', size: 4.6 }] }));
  /* what is left between y' and the star is the new z, so it is drawn again on its own axis */
  const up = scale(f.z, m.z1), aside = (v: Vec3) => add(v, scale(f.y, 0.07));
  return merge(frame, right, thin(O, F), thin(Y, Q), bar(aside(Q), aside(P), 'cel', 5), bar(F, Y, 'ha', 5, 'y\\sin\\chi', E2), bar(Q, G, 'ha', 5), bar(G, P, 'ecl', 5), bar(O, up, 'ecl', 5), thin(P, up), D({ points: [{ at: up, c: 'ecl', size: 4.6 }], names: [{ at: add(Q, add(scale(f.y, 0.26), scale(f.z, m.z * c * 0.3))), tex: 'z\\cos\\chi', c: 'cel', centre: true, rank: 1 }] }));
}

/* ---------- the same picture with other names ---------- */
interface Cast { old: Hue; lon: Hue; now: Hue; x: Partial<Name>; z: Partial<Name>; z1: Partial<Name>; circles?: [string, string]; psi: string; theta: string; psi1: string; theta1: string; chi: string; marks?: Name[] }
const GENERAL: Cast = { old: 'ha', lon: 'cel', now: 'ecl', x: { tex: 'x' }, z: { tex: 'z' }, z1: { tex: "z'" }, psi: '\\psi', theta: '\\theta', psi1: "\\psi'", theta1: "\\theta'", chi: '\\chi' };
const ECLIPTIC: Cast = { old: 'ha', lon: 'cel', now: 'ecl', x: { text: '♈\uFE0E', c: 'ecl' }, z: { text: 'NCP' }, z1: { text: 'NEP' }, circles: ['Celestial equator', 'Ecliptic'], psi: '\\alpha', theta: '\\delta', psi1: '\\lambda', theta1: '\\beta', chi: '\\varepsilon' };
const HORIZON: Cast = {
  old: 'hor', lon: 'hor', now: 'ha', x: { text: 'W', c: 'hor' }, z: { tex: 'Z' }, z1: { text: 'NCP' }, circles: ['Horizon', 'Celestial equator'], psi: '270^\\circ-A', theta: 'h', psi1: '90^\\circ-H', theta1: '\\delta', chi: '90^\\circ-\\phi',
  marks: [{ at: E2, text: 'S', c: 'hor', rank: 1 }, { at: scale(E1, -1), text: 'E', c: 'hor', rank: 3 }, { at: scale(E2, -1), text: 'N', c: 'hor', rank: 1 }],
};
function addresses(t: Turn, n: Cast, values: boolean): Drawing {
  const m = measure(t), z1 = turned(t.chi).z, v = (x: number) => (values ? `= ${deg(x, 1)}` : undefined), foot = polarPoint(t.psi, 0), foot1 = placeIn(t.chi, m.psi1, 0);
  const lon = sweep(0, t.psi, (a) => polarPoint(a, 0)), lat = sweep(0, t.theta, (a) => polarPoint(t.psi, a)), lon1 = sweep(0, m.psi1, (a) => placeIn(t.chi, a, 0)), lat1 = sweep(0, m.theta1, (a) => placeIn(t.chi, m.psi1, a));
  const pick = (p: Vec3[]) => [0.5, 0.35, 0.65].map((k) => p[Math.round((p.length - 1) * k)]);
  return merge(D({
    areas: [{ edge: ringAt(TOP), from: O, c: n.old, o: 0.08 }, { edge: ringAt(z1), from: O, c: n.now, o: 0.09 }],
    lines: [{ p: ringAt(TOP), c: n.old, w: 2 }, { p: ringAt(z1), c: n.now, w: 2 }, { p: [O, E1], w: 1.4, in: true }, { p: [O, TOP], c: n.old, w: 1.4, in: true }, { p: [O, z1], c: n.now, w: 1.4, in: true }, { p: arc(TOP, foot), c: n.old, w: 1.1 }, { p: arc(z1, foot1), c: n.now, w: 1.1 },
      { p: lon, c: n.lon, w: 4.2, arrow: true }, { p: lat, c: n.old, w: 4 }, { p: lon1, c: n.now, w: 4.2, arrow: true }, { p: lat1, c: n.now, w: 4 }],
    points: [{ at: TOP, c: n.old, size: 4.6 }, { at: z1, c: n.now, size: 4.6 }, { at: E1, c: n.x.c ?? 'ink', size: 5, kind: n === ECLIPTIC ? 'diamond' : 'dot' }],
    names: [{ at: E1, strong: true, rank: 0, from: TOP, ...n.x }, { at: TOP, c: n.old, strong: true, rank: 0, ...n.z }, { at: z1, c: n.now, strong: true, rank: 0, ...n.z1 },
      { at: pick(lon), tex: n.psi, text: n === HORIZON ? undefined : v(t.psi), c: n.lon, from: O, rank: 2 }, { at: pick(lat), tex: n.theta, text: v(t.theta), c: n.old, rank: 2 }, { at: pick(lon1), tex: n.psi1, text: n === HORIZON ? undefined : v(m.psi1), c: n.now, from: TOP, rank: 2 }, { at: pick(lat1), tex: n.theta1, text: v(m.theta1), c: n.now, rank: 2 },
      ...(n.marks ?? []), ...(n.circles ? [{ at: [205, 235, 150, 330].map((a) => polarPoint(a, 0)), text: n.circles[0], c: n.old, rank: 7 }, { at: [120, 150, 215, 330].map((a) => placeIn(t.chi, a, 0)), text: n.circles[1], c: n.now, rank: 7 }] : [])],
  }), theStar(m.X), fan(O, TOP, z1, 0.42, 'x', n.chi, n === HORIZON ? 1.4 : 1.2));
}
/** The two poles and the star. Its parts are the angles of both frames. */
export function poles(t: Turn): Drawing {
  const m = measure(t), z1 = turned(t.chi).z, from = centreOf(TOP, z1, m.X);
  return merge(D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.4 }, { p: ringAt(z1), c: 'ecl', w: 1.4 }], points: [{ at: TOP, c: 'ha', size: 4.6 }, { at: z1, c: 'ecl', size: 4.6 }], names: [{ at: TOP, tex: 'z', c: 'ha', strong: true, rank: 0, from }, { at: z1, tex: "z'", c: 'ecl', strong: true, rank: 0, from }] }),
    theStar(m.X), triangle([TOP, z1, m.X], ['ha', 'x', 'hor'], ['c', 'a', 'b']), corner(TOP, z1, m.X, 5, 'ink', 'A', 1.8), corner(z1, TOP, m.X, 8, 'ink', 'B', 1.8), corner(m.X, TOP, z1, 8, 'ink', 'C', 1.8));
}

/* ---------- the lesson ---------- */
export const STEP = { legs: 0, turn: 1, y: 2, z: 3, angles: 4, who: 5, ecliptic: 6, horizon: 7, horizontal: 8, triangle: 9 } as const;
type Sky = Pick<State, 'turn' | 'ra' | 'dec' | 'lst' | 'phi'>;
/** The turn that a step is about: free, or a real pair of systems. */
export function turnOf(step: number, s: Sky): Turn {
  if (step === STEP.who || step === STEP.ecliptic) return { psi: s.ra, theta: s.dec, chi: OBLIQUITY };
  if (step === STEP.horizon || step === STEP.horizontal) { const p = equToHor(hourAngle(s.lst, s.ra), s.dec, s.phi); return { psi: norm180(270 - p.A), theta: p.h, chi: 90 - s.phi }; }
  return s.turn;
}
export function turning(step: number, s: Sky, values = true): Drawing {
  const t = turnOf(step, s);
  switch (step) {
    case STEP.legs: return legs(t);
    case STEP.turn: return bothFrames(t);
    case STEP.y: return pieces(t, 'y');
    case STEP.z: return pieces(t, 'z');
    case STEP.angles: return addresses(t, GENERAL, values);
    case STEP.horizon: case STEP.horizontal: return addresses(t, HORIZON, values);
    case STEP.triangle: return poles(t);
    default: return addresses(t, ECLIPTIC, values);
  }
}
/** Where the drawing of a step is seen from. */
export const seenFrom = (step: number): { az: number; alt: number } => (step === STEP.y || step === STEP.z ? { az: FRONT, alt: 0 } : step === STEP.triangle ? { az: 270, alt: 60 } : step === STEP.horizon || step === STEP.horizontal ? { az: 275, alt: 22 } : { az: 228, alt: 22 });
