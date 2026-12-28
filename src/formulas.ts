/**
 * Every formula of the app, each with the drawing it comes from and a proof in small steps. The order is the order of the
 * argument: meanings, then any spherical triangle, then the sky. `check` works out both sides from the geometry, by two
 * different routes, so that the page (and the tests) can compare them.
 */
import { blank, centreOf, corner, type Drawing, fanAngle, type Hue, merge, mid, O, ringAt, side, square, TOP, triangle } from './astro/drawing';
import { baseOf, read } from './astro/mount';
import { acosd, add, altazToVec, cosd, cross, dot, equatorialBasis, equToEcl, equToGal, equToHor, GALAXY, hadecToVec, OBLIQUITY, parallactic, scale, separation, sind, tand, unit, type Vec3 } from './astro/sphere';
import { angleAt, ecliptic, equatorEcliptic, star, twilight } from './lessons';
import { arc, sweep } from './scene/curves';
import type { TopicId } from './topics';

export type FormulaId = 'pole' | 'lst' | 'culmination' | 'limits' | 'small' | 'cosine' | 'sine' | 'four' | 'axes' | 'five' | 'angles' | 'right' | 'area'
  | 'altitude' | 'azimuth' | 'parallactic' | 'rise' | 'twilight' | 'ecliptic' | 'sun' | 'galactic' | 'separation' | 'other';
export type Values = Record<string, number>;
export interface Var { id: string; sym: string; name: string; min: number; max: number; at: number; c?: Hue }
export interface View { az: number; alt: number }
export interface ProofStep { say: string; tex?: string; draw: (v: Values) => Drawing; view?: View }
export interface Check { name: string; left: number; right: number }
export interface Formula {
  id: FormulaId; part: 'meaning' | 'triangle' | 'sky'; name: string; tex: string[];
  /** When to use it, and where it comes from. */ use: string; from: string;
  vars: Var[]; view?: View; /** Half the width of the drawing, in radii. */ reach?: number; /** The point in the middle of the drawing, when it is not the centre of the ball. */ centre?: Vec3;
  /** What a narrow panel shows instead of the first line; empty for only the name. */ short?: string;
  /** Proofs that this one stands on. */ needs?: FormulaId[]; see?: [TopicId, number];
  proof: ProofStep[]; check: (v: Values) => Check[]; note?: string;
}
export const PARTS = [
  { id: 'meaning', name: 'From the meanings', about: 'Draw the lines and add the arcs. There is nothing to remember.' },
  { id: 'triangle', name: 'Any spherical triangle', about: 'First the cosine and sine rules, then the four-part formula, then turning the axes, which gives them all again.' },
  { id: 'sky', name: 'On the sky', about: 'The same rules, with the poles and the star as corners.' },
] as const;

/* ---------- symbols ---------- */
const k = (c: string, s: string) => `\\htmlClass{k-${c}}{${s}}`;
const lines = (...l: string[]) => `\\begin{aligned}${l.join('\\\\[2pt]')}\\end{aligned}`;
const a = k('x', 'a'), b = k('hor', 'b'), c = k('ha', 'c');
const f = '\\phi', h = k('hor', 'h'), Az = k('hor', 'A'), H = k('ha', 'H'), de = k('ha', '\\delta'), al = k('cel', '\\alpha'), LST = k('cel', '\\mathrm{LST}'), la = k('ecl', '\\lambda'), be = k('ecl', '\\beta'), ep = k('x', '\\varepsilon'), q = k('x', 'q');
const R90 = '90^\\circ', AR = '♈\uFE0E', LI = '♎\uFE0E';

/* ---------- variables ---------- */
const V = (id: string, sym: string, name: string, min: number, max: number, at: number, hue?: Hue): Var => ({ id, sym, name, min, max, at, c: hue });
const PHI = (min = 5, max = 75, at = 40) => V('phi', f, 'Latitude', min, max, at), DEC = (min = -30, max = 60, at = 20) => V('dec', de, 'Declination', min, max, at, 'ha'), HA = (min = 15, max = 165, at = 50) => V('H', H, 'Hour angle', min, max, at, 'ha');
const SIDES = [V('b', b, 'Side b', 25, 50, 48, 'hor'), V('c', c, 'Side c', 25, 50, 42, 'ha'), V('A', 'A', 'Angle A', 30, 110, 70)];

/* ---------- pieces of drawings ---------- */
type P3 = { A: Vec3; B: Vec3; C: Vec3 };
/** A at the top, B to the left, C to the right. */
const hang = (v: Values): P3 => ({ A: TOP, B: altazToVec(90 - v.c, 275 + v.A / 2), C: altazToVec(90 - v.b, 275 - v.A / 2) });
/** A and B on a level circle, C above it. */
const stand = (v: Values): P3 & { t: Vec3 } => { const A = altazToVec(0, 275 + v.c / 2), t = unit(add(altazToVec(0, 275 - v.c / 2), scale(A, -cosd(v.c)))); return { A, t, B: altazToVec(0, 275 - v.c / 2), C: add(scale(A, cosd(v.b)), scale(add(scale(t, cosd(v.A)), scale(TOP, sind(v.A))), sind(v.b))) }; };
const parts = ({ A, B, C }: P3) => ({ a: separation(B, C), b: separation(A, C), c: separation(A, B), A: angleAt(A, B, C), B: angleAt(B, A, C), C: angleAt(C, A, B) });
const at = (v: Vec3, tex: string, from?: Vec3, hue?: Hue) => ({ at: v, tex, from, c: hue, strong: true, rank: 0 });
const D = (x: Partial<Drawing>): Drawing => ({ ...blank(), ...x });
const abc = (t: P3, letters = true, values = true): Drawing => merge(triangle([t.A, t.B, t.C], ['ha', 'x', 'hor'], values ? ['c', 'a', 'b'] : undefined), letters && D({ names: [at(t.A, 'A', centreOf(t.A, t.B, t.C)), at(t.B, 'B', centreOf(t.A, t.B, t.C)), at(t.C, 'C', centreOf(t.A, t.B, t.C))], points: [t.A, t.B, t.C].map((x) => ({ at: x, size: 3.6 })) }));
const spokes = (...v: Vec3[]): Drawing => D({ lines: v.map((x) => ({ p: [O, x], w: 1.3, in: true })), points: [{ at: O, size: 3 }], names: [{ at: O, tex: 'O', rank: 1, from: centreOf(...v) }] });
const flat = (p: Vec3[], hue: Hue, o = 0.16): Drawing => D({ areas: [{ edge: p.slice(1), from: p[0], c: hue, o }] });
const seg = (p: Vec3, r: Vec3, hue: Hue, tex?: string, from?: Vec3, w = 2.4): Drawing => D({ lines: [{ p: [p, r], c: hue, w, in: true }], names: tex ? [{ at: scale(add(p, r), 0.5), tex, c: hue, from, rank: 2 }] : [] });

/** Horizon, N E S W and the zenith. */
const ground = (): Drawing => D({
  areas: [{ edge: ringAt(TOP), from: O, c: 'hor', o: 0.09 }], lines: [{ p: ringAt(TOP), c: 'hor', w: 1.8 }], points: [{ at: TOP, size: 3.4 }],
  names: [at(TOP, 'Z'), ...['N', 'E', 'S', 'W'].map((text, i) => ({ at: altazToVec(0, 90 * i), text, c: 'hor' as Hue, rank: 1 }))],
});
const equator = (phi: number, w = 1.6): Drawing => { const e = ringAt(equatorialBasis(phi).P); return D({ lines: [{ p: e, c: 'ha', w }] }); };
const poleOf = (phi: number) => equatorialBasis(phi).P;
/** The point of the meridian at the angle t from Z towards N. */
const onMeridian = (t: number): Vec3 => [0, sind(t), cosd(t)];
const along = (from: number, to: number, hue: Hue, tex?: string, r = 1, w = 4): Drawing => { const p = sweep(from, to, (t) => scale(onMeridian(t), r)); return D({ lines: [{ p, c: hue, w, in: r !== 1 }], names: tex ? [{ at: mid(p), tex, c: hue, from: O, rank: 1 }] : [] }); };
const meridian = (): Drawing => D({ lines: [{ p: sweep(0, 360, onMeridian), w: 1.6 }] });
const polar = (phi: number): Drawing => D({ points: [{ at: poleOf(phi), c: 'ha', size: 4.4 }], names: [at(poleOf(phi), 'P', undefined, 'ha')] });
const theStar = (x: Vec3, tex = 'X'): Drawing => D({ points: [{ at: x, c: 'x', size: 6 }], names: [at(x, tex, undefined, 'x')] });
const pzx = (v: Values, names = true): Drawing => { const X = hadecToVec(v.H, v.dec, v.phi), P = poleOf(v.phi); return merge(ground(), triangle([P, TOP, X], ['ink', 'hor', 'ha'], names ? ['90^\\circ-\\phi', '90^\\circ-h', '90^\\circ-\\delta'] : undefined), polar(v.phi), theStar(X)); };
const angP = (v: Values) => corner(poleOf(v.phi), TOP, hadecToVec(v.H, v.dec, v.phi), 11, 'ha', 'H', 1.6), angZ = (v: Values) => corner(TOP, poleOf(v.phi), hadecToVec(v.H, v.dec, v.phi), 11, 'hor', '360^\\circ-A', 2.4), angX = (v: Values) => corner(hadecToVec(v.H, v.dec, v.phi), poleOf(v.phi), TOP, 11, 'x', 'q');
const SKY: View = { az: 292, alt: 38 }, RIM: View = { az: 270, alt: 4 }, OPEN: View = { az: 280, alt: 20 }, FACE: View = { az: 275, alt: 50 };

/** The axes of the change of axes: x towards the reader, z up. */
const E1 = altazToVec(0, 245), E2 = cross(TOP, E1);
const polarPoint = (psi: number, theta: number): Vec3 => add(scale(add(scale(E1, cosd(psi)), scale(E2, sind(psi))), cosd(theta)), scale(TOP, sind(theta)));
const turned = (chi: number) => ({ y: add(scale(E2, cosd(chi)), scale(TOP, sind(chi))), z: add(scale(E2, -sind(chi)), scale(TOP, cosd(chi))) });
const axis = (d: Vec3, tex: string, hue: Hue): Drawing => D({ lines: [{ p: [O, scale(d, 1.22)], c: hue, w: 1.6, in: true, arrow: true }], names: [{ at: scale(d, 1.3), tex, c: hue, rank: 0, centre: true }] });
const oldAxes = () => merge(axis(E1, 'x', 'ink'), axis(E2, 'y', 'ha'), axis(TOP, 'z', 'ha'), D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.6 }] }));
const newAxes = (chi: number) => { const t = turned(chi); return merge(axis(t.y, "y'", 'ecl'), axis(t.z, "z'", 'ecl'), D({ lines: [{ p: ringAt(t.z), c: 'ecl', w: 1.6 }] })); };
const newAngles = (v: Values) => { const X = polarPoint(v.psi, v.theta), t = turned(v.chi), y = dot(X, t.y), z = dot(X, t.z), x = dot(X, E1); return { X, x, y, z, psi: (Math.atan2(y, x) * 180) / Math.PI, theta: 90 - acosd(z) }; };

const RULE = { cosine: `\\cos ${a}=\\cos ${b}\\cos ${c}+\\sin ${b}\\sin ${c}\\cos A` };

/** The hour angle at which the altitude has come down to h, found by halving the afternoon again and again: no formula is used. */
const sinksTo = (h: number, dec: number, phi: number) => { let a = 0, b = 180; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (90 - separation(TOP, hadecToVec(m, dec, phi)) > h) a = m; else b = m; } return a; };

export const FORMULAS: Formula[] = [
  /* ================= from the meanings ================= */
  {
    id: 'pole', part: 'meaning', name: 'The pole is as high as your latitude', tex: [`\\text{altitude of the pole}=${f}`], see: ['earth', 4],
    use: 'You know the latitude and want to place the pole, or you measured the pole and want the latitude.', from: 'Three right angles along your meridian.',
    vars: [PHI(5, 85)], view: RIM,
    proof: [
      { say: 'Look from the west at your meridian. The latitude is the angle at the centre of the Earth between the equator and you. Carried out to the sky, it is the arc from the celestial equator to Z.', tex: `\\text{equator to }Z=${f}`, draw: (v) => merge(ground(), meridian(), equator(v.phi), polar(v.phi), along(0, -v.phi, 'x', '\\phi')) },
      { say: 'The pole P is 90° from the equator. So the arc from Z to P is what is left.', tex: `ZP=${R90}-${f}`, draw: (v) => merge(ground(), meridian(), equator(v.phi), polar(v.phi), along(0, -v.phi, 'x', '\\phi', 1, 2.4), along(0, 90 - v.phi, 'ink', '90^\\circ-\\phi')) },
      { say: 'The horizon is 90° from Z. The arc from Z to N is 90°, and P takes away 90° − ϕ of it.', tex: `PN=${R90}-(${R90}-${f})=${f}`, draw: (v) => merge(ground(), meridian(), equator(v.phi), polar(v.phi), along(0, 90 - v.phi, 'ink', '90^\\circ-\\phi', 1, 2.4), along(90 - v.phi, 90, 'x', '\\phi')) },
    ],
    check: (v) => [{ name: 'Altitude of P, in degrees', left: 90 - separation(poleOf(v.phi), TOP), right: v.phi }],
    note: 'South of the equator it is the SCP that is up, above S, and its altitude is |ϕ|.',
  },
  {
    id: 'lst', part: 'meaning', name: 'Sidereal time, hour angle and right ascension', tex: [`${LST}=${H}+${al}`], see: ['time', 3],
    use: 'You know the time and the star, and want to know where the star is now.', from: `LST is the hour angle of ${AR}. Everything else is adding arcs on the equator.`,
    vars: [V('lst', LST, 'Sidereal time', 60, 200, 140, 'cel'), V('ra', al, 'Right ascension', 20, 50, 45, 'cel')], view: { az: 270, alt: 58 },
    proof: [
      { say: `Look down on the equator from above the NCP. Your meridian stays still. The sky turns to the west, which is clockwise here. The LST is the hour angle of ${AR}: how far it has gone from your meridian.`, tex: `${LST}=H_{\\text{equinox}}`, draw: (v) => clock(v, 1) },
      { say: `The right ascension of X starts at ${AR} and runs the other way, to the east.`, draw: (v) => clock(v, 2) },
      { say: 'The rest of the way, from the meridian to the hour circle of X, is by definition the hour angle of X.', tex: `${H}+${al}=${LST}`, draw: (v) => clock(v, 3) },
    ],
    check: (v) => { const t = clockAngles(v); return [{ name: 'H of X, in degrees', left: t.H, right: v.lst - v.ra }]; },
    note: 'If H comes out negative, add 360° or 24h. A star is on your meridian when H = 0, so then LST = α.',
  },
  {
    id: 'culmination', part: 'meaning', name: 'Highest and lowest', tex: [`${h}_{\\text{highest}}=${R90}-|${f}-${de}|`, `${h}_{\\text{lowest}}=|${f}+${de}|-${R90}`], see: ['turning', 4],
    use: 'The star is on the meridian. There is no triangle to solve, only arcs to add.', from: 'All the arcs lie on one circle, your meridian.',
    vars: [PHI(10, 80, 45), DEC(-30, 80, 60)], view: RIM,
    proof: [
      { say: 'When a star crosses the meridian, the pole, Z and the star are on one circle. Z is ϕ from the equator, and the star is δ from it. So they are ϕ − δ apart.', tex: `Z X=|${f}-${de}|`, draw: (v) => merge(ground(), meridian(), equator(v.phi), polar(v.phi), theStar(onMeridian(v.dec - v.phi)), along(-v.phi, 0, 'ink', '\\phi', 0.88, 2), along(-v.phi, v.dec - v.phi, 'ha', '\\delta', 0.74, 2), along(0, v.dec - v.phi, 'x')) },
      { say: 'The horizon is 90° from Z, and the altitude is the rest.', tex: `${h}_{\\text{highest}}=${R90}-|${f}-${de}|`, draw: (v) => { const t = v.dec - v.phi, up = t >= 0 ? 90 : -90; return merge(ground(), meridian(), equator(v.phi), polar(v.phi), theStar(onMeridian(t)), along(0, t, 'x', undefined, 1, 2.4), along(t, up, 'hor', 'h')); } },
      { say: 'Half a day later the star is on the other side of the pole, and still 90° − δ from it. The pole is ϕ above N, so subtract.', tex: `${h}_{\\text{lowest}}=${f}-(${R90}-${de})=${f}+${de}-${R90}`, draw: (v) => { const t = 180 - v.phi - v.dec; return merge(ground(), meridian(), equator(v.phi), polar(v.phi), theStar(onMeridian(t)), along(90 - v.phi, t, 'ha', '90^\\circ-\\delta'), along(90 - v.phi, 90, 'ink', '\\phi', 1.14, 2)); } },
    ],
    check: (v) => [{ name: 'Highest, in degrees', left: equToHor(0, v.dec, v.phi).h, right: 90 - Math.abs(v.phi - v.dec) }, { name: 'Lowest, in degrees', left: equToHor(180, v.dec, v.phi).h, right: Math.abs(v.phi + v.dec) - 90 }],
    note: 'For the Sun at noon this is the usual 90° − ϕ + δ. The bars make it work in the south too.',
  },
  {
    id: 'limits', part: 'meaning', name: 'Always up, or never up', tex: [`\\text{never sets: }${de}\\ge ${R90}-${f}`, `\\text{never rises: }${de}\\le ${f}-${R90}`], see: ['turning', 4], needs: ['culmination'],
    use: 'Before you calculate a rising time, check that the star rises at all. It is also the rule for the midnight Sun.', from: 'The lowest or the highest point touches the horizon.',
    vars: [PHI(15, 80, 50)], view: { az: 275, alt: 8 },
    proof: [
      { say: 'The path of a star is a circle around the pole. If its lowest point is on the horizon at N, its distance from the pole is ϕ.', tex: lines(`${R90}-${de}&=${f}`, `${de}&=${R90}-${f}`), draw: (v) => merge(ground(), meridian(), polar(v.phi), D({ lines: [{ p: ringAt(poleOf(v.phi), 90 - v.phi), c: 'x', w: 2.6 }] }), along(90 - v.phi, 90, 'ha', '90^\\circ-\\delta')) },
      { say: 'Closer to the pole, the whole circle is above the horizon: the star never sets. It is circumpolar.', tex: `${de}\\ge ${R90}-${f}`, draw: (v) => merge(ground(), meridian(), polar(v.phi), D({ lines: [{ p: ringAt(poleOf(v.phi), 90 - v.phi), c: 'x', w: 1.2, dash: true }, { p: ringAt(poleOf(v.phi), 90 - v.phi * 0.6), c: 'x', w: 2.8 }] })) },
      { say: 'Around the other pole it is the same with the opposite sign. There the whole circle stays below.', tex: `${de}\\le -(${R90}-${f})`, draw: (v) => merge(ground(), meridian(), polar(v.phi), D({ lines: [{ p: ringAt(poleOf(v.phi), v.phi - 90), c: 'x', w: 1.2, dash: true }, { p: ringAt(poleOf(v.phi), -90 + v.phi * 0.6), c: 'x', w: 2.8 }] })) },
    ],
    check: (v) => [{ name: 'Lowest altitude at the limit, in degrees', left: equToHor(180, 90 - v.phi, v.phi).h, right: 0 }, { name: 'Highest altitude at the other limit', left: equToHor(0, v.phi - 90, v.phi).h, right: 0 }],
    note: 'For the Sun, δ is at most 23.4°. So the midnight Sun begins at ϕ = 90° − 23.4° = 66.6°. In the south, use |ϕ| and swap the signs of δ.',
  },
  {
    id: 'small', part: 'meaning', name: 'Length along a small circle', tex: [`s=\\Delta${al}\\,\\cos ${de}`], see: ['circles', 1],
    use: 'You move along a parallel: how far does a star go, or how wide is a small field in the sky?', from: 'A small circle has a smaller radius.',
    vars: [DEC(0, 80, 50), V('gap', `\\Delta${al}`, 'Difference in α', 20, 100, 60, 'cel')], view: { az: 275, alt: 24 },
    proof: [
      { say: 'The ball has radius 1. The parallel at declination δ is a circle too. Its centre M is on the axis and its radius is the side MX of a flat triangle.', tex: `MX=\\cos ${de}`, draw: (v) => { const X = altazToVec(v.dec, 275 + v.gap / 2), M: Vec3 = [0, 0, sind(v.dec)], F = altazToVec(0, 275 + v.gap / 2); return merge(D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.8 }, { p: ringAt(TOP, v.dec), c: 'x', w: 2 }, { p: [O, TOP], c: 'ha', w: 1.2, in: true }] }), flat([O, M, X], 'x', 0.18), seg(M, X, 'x', '\\cos\\delta', O), seg(O, X, 'ink', '1'), seg(O, F, 'ink', undefined, undefined, 1.2), v.dec > 8 && fanAngle(O, F, X, 0.34, 'ha', '\\delta'), v.dec > 8 && D({ lines: [square(M, TOP, scale(add(X, scale(M, -1)), 1))] }), D({ names: [at(M, 'M', X), at(X, 'X', O, 'x')] })); } },
      { say: 'The arc is the same part of its own circle as Δα is of the equator. But the circle is smaller by the factor cos δ, so the arc is shorter by the same factor.', tex: `s=\\Delta${al}\\,\\cos ${de}`, draw: (v) => { const t = (d: number) => sweep(-v.gap / 2, v.gap / 2, (x) => altazToVec(d, 275 + x)); return D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.2 }, { p: ringAt(TOP, v.dec), c: 'x', w: 1.2 }, { p: t(0), c: 'cel', w: 4 }, { p: t(v.dec), c: 'x', w: 4 }, { p: arc(TOP, altazToVec(0, 275 + v.gap / 2)), w: 1.2 }, { p: arc(TOP, altazToVec(0, 275 - v.gap / 2)), w: 1.2 }], names: [{ at: mid(t(0)), tex: '\\Delta\\alpha', c: 'cel', from: TOP, rank: 0 }, { at: mid(t(v.dec)), tex: 's', c: 'x', from: TOP, rank: 0 }] }); } },
    ],
    check: (v) => { const p = sweep(0, v.gap, (x) => altazToVec(v.dec, x), 0.02); let s = 0; for (let i = 1; i < p.length; i++) s += separation(p[i - 1], p[i]); return [{ name: 's, in degrees of a great circle', left: s, right: v.gap * cosd(v.dec) }]; },
    note: 'This is not the distance between two stars. The shortest way is a great circle, and it is a little shorter: use the cosine rule.',
  },

  /* ================= any spherical triangle ================= */
  {
    id: 'cosine', part: 'triangle', name: 'Cosine rule', tex: [RULE.cosine], see: ['circles', 5],
    use: 'You know two sides and the angle between them, or all three sides.', from: 'Two flat triangles that share one side.',
    vars: SIDES, view: OPEN, reach: 1.1, centre: [0, 0, 0.42],
    proof: [
      { say: 'The ball has radius 1 and its centre is O. The sides a, b, c are the angles at O between the three radii. A is the angle on the ball between the sides b and c.', draw: (v) => { const t = hang(v); return merge(abc(t), spokes(t.A, t.B, t.C), fanAngle(O, t.B, t.C, 0.3, 'x', 'a'), corner(t.A, t.B, t.C, 12, 'ink', 'A', 1.7)); } },
      { say: 'At A, draw the two straight lines that touch the ball along the sides. They meet the radii OB and OC, made longer, at D and E. The angle between them is A, and both are square to OA.', tex: lines(`AD&=\\tan ${c}& OD&=\\tfrac{1}{\\cos ${c}}`, `AE&=\\tan ${b}& OE&=\\tfrac{1}{\\cos ${b}}`), draw: (v) => { const t = hang(v), E = scale(t.C, 1 / cosd(v.b)), F = scale(t.B, 1 / cosd(v.c)); return merge(abc(t, true, false), tent(t, F, E), seg(t.A, F, 'ha', '\\tan c', O), seg(t.A, E, 'hor', '\\tan b', O), D({ lines: [square(t.A, scale(t.A, -1), add(F, scale(t.A, -1))), square(t.A, scale(t.A, -1), add(E, scale(t.A, -1)))] })); } },
      { say: 'D and E are corners of two flat triangles: ADE with the angle A, and ODE with the angle a. Use the flat cosine rule for DE in each.', tex: lines(`DE^2&=\\tan^2 ${c}+\\tan^2 ${b}-2\\tan ${b}\\tan ${c}\\cos A`, `DE^2&=\\tfrac{1}{\\cos^2 ${c}}+\\tfrac{1}{\\cos^2 ${b}}-\\tfrac{2\\cos ${a}}{\\cos ${b}\\cos ${c}}`), draw: (v) => { const t = hang(v), E = scale(t.C, 1 / cosd(v.b)), F = scale(t.B, 1 / cosd(v.c)); return merge(tent(t, F, E), flat([t.A, F, E], 'ecl', 0.24), flat([O, F, E], 'x', 0.14), seg(F, E, 'x', undefined, undefined, 3), fanAngle(O, t.B, t.C, 0.3, 'x', 'a'), fanAngle(t.A, add(F, scale(t.A, -1)), add(E, scale(t.A, -1)), 0.24, 'ink', 'A')); } },
      { say: 'Both are the same DE, so subtract one from the other. For any angle, 1/cos² − tan² = 1, so most of it goes away.', tex: `0=2-\\frac{2\\cos ${a}}{\\cos ${b}\\cos ${c}}+2\\tan ${b}\\tan ${c}\\cos A`, draw: (v) => { const t = hang(v), E = scale(t.C, 1 / cosd(v.b)), F = scale(t.B, 1 / cosd(v.c)); return merge(tent(t, F, E), seg(F, E, 'x', 'DE', O, 3.4)); } },
      { say: 'Multiply by cos b cos c and divide by 2. That is the rule. You can use it for any side: put the side you want on the left, and its opposite angle on the right.', tex: RULE.cosine, draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.A, t.B, t.C, 12, 'ink', 'A', 1.7)); } },
    ],
    check: (v) => { const p = parts(hang(v)); return [{ name: 'cos a', left: cosd(p.a), right: cosd(v.b) * cosd(v.c) + sind(v.b) * sind(v.c) * cosd(v.A) }]; },
    note: 'This drawing needs b and c below 90°. The rule itself is true for all sides, as the change of axes shows.',
  },
  {
    id: 'sine', part: 'triangle', name: 'Sine rule', tex: [`\\frac{\\sin A}{\\sin ${a}}=\\frac{\\sin B}{\\sin ${b}}=\\frac{\\sin C}{\\sin ${c}}`],
    use: 'You know a side and its opposite angle, and one more part.', from: 'One height of the solid, worked out in two ways.',
    vars: [V('b', b, 'Side b', 30, 75, 58, 'hor'), V('c', c, 'Side c', 50, 88, 76, 'ha'), V('A', 'A', 'Angle A', 35, 80, 58)], view: { az: 262, alt: 24 }, reach: 1.18,
    proof: [
      { say: 'Lay the triangle so that O, A and B are on a flat table. C is above it. Drop a straight line from C down to the table. Its foot is F.', draw: (v) => { const t = stand(v), F: Vec3 = [t.C[0], t.C[1], 0]; return merge(table(t), abc(t), seg(t.C, F, 'ink', undefined, undefined, 2.6), D({ names: [at(F, 'F', t.C)], points: [{ at: F, size: 3 }] })); } },
      { say: 'From C, go square to the radius OA. You reach it at G. In the flat triangle OCG the angle at O is b, so CG = sin b.', tex: `CG=\\sin ${b}`, draw: (v) => { const t = stand(v), G = scale(t.A, cosd(v.b)), F: Vec3 = [t.C[0], t.C[1], 0]; return merge(table(t), abc(t), flat([O, t.C, G], 'hor', 0.16), seg(O, t.C, 'ink', '1', G, 1.4), seg(t.C, G, 'hor', '\\sin b', F), fanAngle(O, t.A, t.C, 0.3, 'hor', 'b'), D({ lines: [square(G, scale(t.A, -1), add(t.C, scale(G, -1)))], names: [at(G, 'G', F)] })); } },
      { say: 'The angle at G between the table and GC is the angle between the planes OAB and OAC. That is exactly the angle A of the triangle.', tex: `CF=CG\\,\\sin A=\\sin ${b}\\sin A`, draw: (v) => { const t = stand(v), G = scale(t.A, cosd(v.b)), F: Vec3 = [t.C[0], t.C[1], 0]; return merge(table(t), abc(t, true, false), flat([G, t.C, F], 'x', 0.24), seg(t.C, G, 'hor', '\\sin b', F), seg(G, F, 'ink', undefined, undefined, 1.6), seg(t.C, F, 'ink', undefined, undefined, 2.8), fanAngle(G, add(F, scale(G, -1)), add(t.C, scale(G, -1)), 0.17, 'x', 'A'), D({ lines: [square(F, TOP, add(G, scale(F, -1)))], names: [at(F, 'F', t.C), at(G, 'G', F)] })); } },
      { say: 'Do the same on the other side, with the radius OB and its foot K. The height CF is the same line.', tex: `CF=\\sin ${a}\\sin B`, draw: (v) => { const t = stand(v), p = parts(t), G = scale(t.A, cosd(v.b)), K = scale(t.B, cosd(p.a)), F: Vec3 = [t.C[0], t.C[1], 0]; return merge(table(t), abc(t, true, false), flat([G, t.C, F], 'hor', 0.16), flat([K, t.C, F], 'x', 0.24), seg(t.C, G, 'hor', '\\sin b', F), seg(t.C, K, 'x', '\\sin a', F), seg(G, F, 'ink', undefined, undefined, 1.2), seg(K, F, 'ink', undefined, undefined, 1.2), seg(t.C, F, 'ink', undefined, undefined, 2.8), D({ names: [at(F, 'F', t.C), at(G, 'G', F), at(K, 'K', F)] })); } },
      { say: 'So the two are equal. Divide by sin a sin b. Start from another corner and you get the third part.', tex: lines(`\\sin ${b}\\sin A&=\\sin ${a}\\sin B`, `\\frac{\\sin A}{\\sin ${a}}&=\\frac{\\sin B}{\\sin ${b}}`), draw: (v) => { const t = stand(v); return merge(abc(t), corner(t.A, t.B, t.C, 13, 'ink', 'A', 1.6), corner(t.B, t.A, t.C, 13, 'ink', 'B', 1.6), corner(t.C, t.A, t.B, 13, 'ink', 'C', 1.6)); } },
    ],
    check: (v) => { const p = parts(stand(v)); return [{ name: 'sin A / sin a, and sin B / sin b', left: sind(p.A) / sind(p.a), right: sind(p.B) / sind(p.b) }, { name: 'sin A / sin a, and sin C / sin c', left: sind(p.A) / sind(p.a), right: sind(p.C) / sind(p.c) }]; },
    note: 'sin x and sin (180° − x) are equal, so this rule alone cannot tell you which of the two angles is right. Look at the drawing.',
  },
  {
    id: 'four', part: 'triangle', name: 'Four-part formula', tex: [`\\cos ${c}\\cos A=\\sin ${c}\\cot ${b}-\\sin A\\cot B`], needs: ['cosine', 'sine'],
    use: 'Four parts that are next to each other, two sides and two angles. You know three of them.', from: 'The cosine rule twice, then the sine rule.',
    vars: SIDES, view: FACE,
    proof: [
      { say: 'Go around the triangle and name four parts in a row: angle B, side c, angle A, side b. The two in the middle, c and A, are the inner ones.', tex: `\\cos(\\text{inner side})\\cos(\\text{inner angle})=\\dots`, draw: (v) => { const t = hang(v); return merge(row(t), corner(t.A, t.B, t.C, 10, 'ink', 'A', 1.55), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
      { say: 'The cosine rule for b has the angle B in it, and the side a, which we do not want.', tex: `\\cos ${b}=\\cos ${a}\\cos ${c}+\\sin ${a}\\sin ${c}\\cos B`, draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
      { say: 'Remove cos a with the cosine rule for a, and sin a with the sine rule.', tex: lines(`\\cos ${a}&=\\cos ${b}\\cos ${c}+\\sin ${b}\\sin ${c}\\cos A`, `\\sin ${a}&=\\frac{\\sin ${b}\\sin A}{\\sin B}`), draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.A, t.B, t.C, 10, 'ink', 'A', 1.55), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
      { say: 'Put them in. On the left, cos b − cos b cos² c is cos b sin² c.', tex: lines(`\\cos ${b}\\sin^2 ${c}={}&\\sin ${b}\\sin ${c}\\cos ${c}\\cos A`, `&+\\sin ${b}\\sin ${c}\\sin A\\cot B`), draw: (v) => row(hang(v)) },
      { say: 'Divide by sin b sin c and move one term. The side a is gone.', tex: `\\cos ${c}\\cos A=\\sin ${c}\\cot ${b}-\\sin A\\cot B`, draw: (v) => { const t = hang(v); return merge(row(t), corner(t.A, t.B, t.C, 10, 'ink', 'A', 1.55), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
    ],
    check: (v) => { const p = parts(hang(v)); return [{ name: 'Left and right side', left: cosd(p.c) * cosd(p.A), right: sind(p.c) / tand(p.b) - sind(p.A) / tand(p.B) }]; },
    note: 'In words: cos (inner side) cos (inner angle) = sin (inner side) cot (other side) − sin (inner angle) cot (other angle).',
  },
  {
    id: 'axes', part: 'triangle', name: 'Turning the axes', short: '', tex: [lines(`\\cos\\psi'\\cos\\theta'&=\\cos\\psi\\cos\\theta`, `\\sin\\psi'\\cos\\theta'&=\\sin\\psi\\cos\\theta\\cos\\chi+\\sin\\theta\\sin\\chi`, `\\sin\\theta'&=-\\sin\\psi\\cos\\theta\\sin\\chi+\\sin\\theta\\cos\\chi`)], see: ['systems', 6],
    use: 'To go from any system in the sky to any other. All three equations together also give the right quadrant.', from: 'x, y and z of one point, before and after a turn.',
    vars: [V('psi', '\\psi', 'Longitude', 20, 80, 50), V('theta', '\\theta', 'Latitude', 15, 65, 42), V('chi', '\\chi', 'Turn', 10, 50, 28, 'x')], view: { az: 275, alt: 20 }, reach: 1.42,
    proof: [
      { say: 'A point X on a ball of radius 1 has a longitude ψ and a latitude θ. Go down from X to the flat plane, then along the two axes. That gives x, y and z.', tex: lines('x&=\\cos\\psi\\cos\\theta', 'y&=\\sin\\psi\\cos\\theta', 'z&=\\sin\\theta'), draw: (v) => { const X = polarPoint(v.psi, v.theta), F = polarPoint(v.psi, 0), G = scale(F, cosd(v.theta)), x = scale(E1, dot(X, E1)); return merge(oldAxes(), theStar(X), fanAngle(O, E1, F, 0.3, 'cel', '\\psi'), fanAngle(O, F, X, 0.42, 'ha', '\\theta', 1.25), seg(O, X, 'ink', undefined, undefined, 1.3), seg(O, F, 'ink', undefined, undefined, 1), seg(O, x, 'ink', 'x', G, 3), seg(x, G, 'ha', 'y', O, 3), seg(G, X, 'ha', 'z', O, 3)); } },
      { say: 'Keep the x-axis and turn the other two axes around it by the angle χ. The point X does not move. It only gets a new ψ′ and θ′.', draw: (v) => { const X = newAngles(v).X; return merge(oldAxes(), newAxes(v.chi), theStar(X), fanAngle(O, E2, turned(v.chi).y, 0.5, 'x', '\\chi', 1.25), fanAngle(O, TOP, turned(v.chi).z, 0.5, 'x', '\\chi', 1.25)); } },
      { say: 'Look straight along the x-axis. Now it is a flat picture. x stays the same, and y and z mix.', tex: lines("x'&=x", "y'&=y\\cos\\chi+z\\sin\\chi", "z'&=-y\\sin\\chi+z\\cos\\chi"), view: { az: 245, alt: 0 }, draw: (v) => { const n = newAngles(v), t = turned(v.chi), X = add(n.X, scale(E1, -n.x)), y = scale(E2, dot(X, E2)), z = scale(TOP, X[2]), y1 = scale(t.y, n.y), z1 = scale(t.z, n.z); return merge(axis(E2, 'y', 'ha'), axis(TOP, 'z', 'ha'), axis(t.y, "y'", 'ecl'), axis(t.z, "z'", 'ecl'), theStar(X), fanAngle(O, E2, t.y, 0.3, 'x', '\\chi'), seg(X, y, 'ha', undefined, undefined, 1.2), seg(X, z, 'ha', undefined, undefined, 1.2), seg(X, y1, 'ecl', undefined, undefined, 1.6), seg(X, z1, 'ecl', undefined, undefined, 1.6), seg(O, y1, 'ecl', undefined, undefined, 3.4), seg(O, z1, 'ecl', undefined, undefined, 3.4)); } },
      { say: 'The new x′, y′, z′ are made from ψ′ and θ′ in the same way. Write everything with angles and you have the three equations.', tex: lines(`\\cos\\psi'\\cos\\theta'&=\\cos\\psi\\cos\\theta`, `\\sin\\psi'\\cos\\theta'&=\\sin\\psi\\cos\\theta\\cos\\chi+\\sin\\theta\\sin\\chi`, `\\sin\\theta'&=-\\sin\\psi\\cos\\theta\\sin\\chi+\\sin\\theta\\cos\\chi`), draw: (v) => { const n = newAngles(v), z = turned(v.chi).z, F = unit(add(n.X, scale(z, -n.z))); return merge(oldAxes(), newAxes(v.chi), theStar(n.X), fanAngle(O, E1, F, 0.3, 'ecl', "\\psi'"), fanAngle(O, F, n.X, 0.44, 'ecl', "\\theta'", 1.25), seg(O, n.X, 'ink', undefined, undefined, 1.3)); } },
      { say: 'Now join the two poles and X. It is a spherical triangle with A at z, B at z′ and C at X. The side between the poles is χ. Read off the other parts.', tex: lines(`\\psi&=A-${R90}&\\theta&=${R90}-${b}`, `\\psi'&=${R90}-B&\\theta'&=${R90}-${a}`, `\\chi&=${c}`), view: { az: 270, alt: 64 }, draw: (v) => { const t = axTri(v); return merge(D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.2 }, { p: ringAt(t.B), c: 'ecl', w: 1.2 }] }), abc(t), corner(t.A, t.B, t.C, 11, 'ink', 'A', 1.8), corner(t.B, t.A, t.C, 11, 'ink', 'B', 1.8)); } },
      { say: 'Put these in, one equation at a time. They are the sine rule, the five-part rule and the cosine rule. So one turn of the axes proves all three, for sides and angles of any size.', tex: lines(`\\sin B\\sin ${a}&=\\sin A\\sin ${b}`, `\\cos B\\sin ${a}&=\\cos ${b}\\sin ${c}-\\sin ${b}\\cos ${c}\\cos A`, `\\cos ${a}&=\\cos ${b}\\cos ${c}+\\sin ${b}\\sin ${c}\\cos A`), view: { az: 270, alt: 64 }, draw: (v) => { const t = axTri(v); return merge(abc(t), corner(t.A, t.B, t.C, 11, 'ink', 'A', 1.8), corner(t.B, t.A, t.C, 11, 'ink', 'B', 1.8)); } },
    ],
    check: (v) => { const n = newAngles(v), p = parts(axTri(v)), t = 90 - p.a, s = 90 - p.B; return [
      { name: 'First equation', left: cosd(s) * cosd(t), right: cosd(v.psi) * cosd(v.theta) }, { name: 'Second equation', left: sind(s) * cosd(t), right: sind(v.psi) * cosd(v.theta) * cosd(v.chi) + sind(v.theta) * sind(v.chi) }, { name: 'Third equation', left: sind(n.theta), right: -sind(v.psi) * cosd(v.theta) * sind(v.chi) + sind(v.theta) * cosd(v.chi) }]; },
  },
  {
    id: 'five', part: 'triangle', name: 'Five-part rule', tex: [`\\sin ${a}\\cos B=\\cos ${b}\\sin ${c}-\\sin ${b}\\cos ${c}\\cos A`], needs: ['cosine', 'axes'],
    use: 'Together with the sine rule it gives both the sine and the cosine of an angle, so there is no doubt about the quadrant.', from: 'The second equation of the turned axes, or the cosine rule used twice.',
    vars: SIDES, view: FACE,
    proof: [
      { say: 'Write the cosine rule for b, and put the rule for a into it.', tex: lines(`\\cos ${b}&=\\cos ${a}\\cos ${c}+\\sin ${a}\\sin ${c}\\cos B`, `\\cos ${a}&=\\cos ${b}\\cos ${c}+\\sin ${b}\\sin ${c}\\cos A`), draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.A, t.B, t.C, 10, 'ink', 'A', 1.55), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
      { say: 'Collect the terms with cos b. They make cos b sin² c.', tex: `\\cos ${b}\\sin^2 ${c}=\\sin ${b}\\sin ${c}\\cos ${c}\\cos A+\\sin ${a}\\sin ${c}\\cos B`, draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.A, t.B, t.C, 10, 'ink', 'A', 1.55), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
      { say: 'Divide by sin c. If you now divide by the sine rule, sin a sin B = sin b sin A, you get the four-part formula again.', tex: `\\sin ${a}\\cos B=\\cos ${b}\\sin ${c}-\\sin ${b}\\cos ${c}\\cos A`, draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.B, t.A, t.C, 10, 'ink', 'B', 1.55)); } },
    ],
    check: (v) => { const p = parts(hang(v)); return [{ name: 'Left and right side', left: sind(p.a) * cosd(p.B), right: cosd(p.b) * sind(p.c) - sind(p.b) * cosd(p.c) * cosd(p.A) }]; },
  },
  {
    id: 'angles', part: 'triangle', name: 'Cosine rule for angles', tex: [`\\cos A=-\\cos B\\cos C+\\sin B\\sin C\\cos ${a}`], needs: ['cosine'],
    use: 'You know two angles and the side between them, or all three angles.', from: 'The cosine rule in the triangle made by the three poles.',
    vars: SIDES.map((x) => (x.id === 'A' ? { ...x, min: 45, max: 110 } : { ...x, max: 75, at: x.at + 12 })), view: { az: 280, alt: 30 },
    proof: [
      { say: 'Each side lies on a great circle, and each great circle has a pole. A′ is the pole of the side a, on the same side as A. It is 90° from B and from C.', draw: (v) => { const t = hang(v), p = polesOf(t); return merge(abc(t), D({ points: [{ at: p.A, c: 'ecl', size: 4.4 }], names: [at(p.A, "A'", undefined, 'ecl')], lines: [{ p: arc(p.A, t.B), c: 'ecl', w: 1.4 }, { p: arc(p.A, t.C), c: 'ecl', w: 1.4 }] })); } },
      { say: 'The three poles make a second triangle. The distance between two poles is the angle between their circles, here seen from outside: 180° minus the angle inside the triangle.', tex: lines("a'&=180^\\circ-A", "b'&=180^\\circ-B", "c'&=180^\\circ-C"), draw: (v) => { const t = hang(v), p = polesOf(t); return merge(abc(t), poleTriangle(p)); } },
      { say: 'It works both ways: A is the pole of the side a′. So the angle at A′ is 180° − a. Write the cosine rule for the second triangle.', tex: `\\cos a'=\\cos b'\\cos c'+\\sin b'\\sin c'\\cos A'`, draw: (v) => merge(poleTriangle(polesOf(hang(v))), abc(hang(v), true, false)) },
      { say: 'Put in the angles. The cosines change sign and the sines do not. Then multiply by −1.', tex: `\\cos A=-\\cos B\\cos C+\\sin B\\sin C\\cos ${a}`, draw: (v) => { const t = hang(v); return merge(abc(t), corner(t.A, t.B, t.C, 12, 'ink', 'A', 1.7), corner(t.B, t.A, t.C, 12, 'ink', 'B', 1.7), corner(t.C, t.A, t.B, 12, 'ink', 'C', 1.7)); } },
    ],
    check: (v) => { const t = hang(v), p = parts(t), w = polesOf(t); return [{ name: 'cos A', left: cosd(p.A), right: -cosd(p.B) * cosd(p.C) + sind(p.B) * sind(p.C) * cosd(p.a) }, { name: 'Side a′ and 180° − A', left: separation(w.B, w.C), right: 180 - p.A }]; },
  },
  {
    id: 'right', part: 'triangle', name: 'A triangle with a right angle', tex: [lines(`\\cos ${c}&=\\cos ${a}\\cos ${b}`, `\\sin ${a}&=\\sin A\\sin ${c}`, `\\tan ${a}&=\\tan A\\sin ${b}`, `\\tan ${b}&=\\cos A\\tan ${c}`)], needs: ['cosine', 'sine', 'four'], see: ['ecliptic', 3],
    use: 'One angle is 90°. This happens often: a star and its foot on the horizon, the equator or the ecliptic.', from: 'cos 90° = 0 and sin 90° = 1, so every rule gets short.',
    vars: [V('a', a, 'Side a', 15, 65, 35, 'x'), V('b', b, 'Side b', 25, 75, 58, 'hor')], view: { az: 285, alt: 24 },
    proof: [
      { say: 'Let the angle C be 90°. The side c, opposite to it, is the longest one, if the others are below 90°. In the cosine rule for c the last term is zero.', tex: `\\cos ${c}=\\cos ${a}\\cos ${b}+0`, draw: (v) => merge(ringed(), abc(rightTri(v)), rightMark(v)) },
      { say: 'In the sine rule, sin C is 1.', tex: lines(`\\frac{\\sin A}{\\sin ${a}}&=\\frac{1}{\\sin ${c}}`, `\\sin ${a}&=\\sin A\\sin ${c}`), draw: (v) => { const t = rightTri(v); return merge(ringed(), abc(t), rightMark(v), corner(t.A, t.B, t.C, 13, 'ink', 'A', 1.6)); } },
      { say: 'Take the four parts A, b, C, a. The inner angle is C, so its cosine is 0 and its sine is 1.', tex: lines(`0&=\\sin ${b}\\cot ${a}-\\cot A`, `\\tan ${a}&=\\tan A\\sin ${b}`), draw: (v) => { const t = rightTri(v); return merge(ringed(), triangle([t.A, t.B, t.C], ['ink', 'x', 'hor'], ['', 'a', 'b']), rightMark(v), corner(t.A, t.B, t.C, 13, 'ink', 'A', 1.6)); } },
      { say: 'The cosine rule for a gives cos A. Put in cos a = cos c / cos b from the first line and make it simple.', tex: lines(`\\cos A&=\\frac{\\cos ${a}-\\cos ${b}\\cos ${c}}{\\sin ${b}\\sin ${c}}=\\frac{\\cos ${c}\\,(1-\\cos^2 ${b})}{\\cos ${b}\\sin ${b}\\sin ${c}}`, `&=\\frac{\\tan ${b}}{\\tan ${c}}`), draw: (v) => { const t = rightTri(v); return merge(ringed(), abc(t), rightMark(v), corner(t.A, t.B, t.C, 13, 'ink', 'A', 1.6)); } },
    ],
    check: (v) => { const p = parts(rightTri(v)); return [{ name: 'cos c', left: cosd(p.c), right: cosd(v.a) * cosd(v.b) }, { name: 'sin a', left: sind(v.a), right: sind(p.A) * sind(p.c) }, { name: 'tan a', left: tand(v.a), right: tand(p.A) * sind(v.b) }, { name: 'tan b', left: tand(v.b), right: cosd(p.A) * tand(p.c) }]; },
  },
  {
    id: 'area', part: 'triangle', name: 'Angle sum and area', tex: [lines(`E&=A+B+C-180^\\circ`, `\\text{area}&=\\frac{\\pi E}{180^\\circ}R^2`)], see: ['circles', 5],
    use: 'You want the size of a piece of sky, or you want to check three angles: their sum must be more than 180°.', from: 'Slices of the ball that cover the triangle three times.',
    vars: SIDES.map((x) => (x.id === 'A' ? x : { ...x, max: 80, at: 62 })), view: { az: 280, alt: 34 },
    proof: [
      { say: 'Two great circles through A cut a slice out of the ball, like a piece of an orange, from A to the opposite point. If its angle is A, its part of the whole surface is A/360°.', tex: `\\text{slice}=\\frac{A}{360^\\circ}\\,4\\pi R^2`, draw: (v) => { const t = hang(v); return merge(slice(t.A, t.B, t.C, 'ha'), abc(t, true, false), corner(t.A, t.B, t.C, 12, 'ink', 'A', 1.7)); } },
      { say: 'Do this at all three corners, and take also the opposite slices. Together the six slices cover the whole ball.', draw: (v) => { const t = hang(v); return merge(slice(t.A, t.B, t.C, 'ha'), slice(t.B, t.C, t.A, 'hor'), slice(t.C, t.A, t.B, 'ecl'), abc(t, true, false)); } },
      { say: 'But the triangle is in three slices, so it is counted twice too often. So is the equal triangle on the opposite side. That makes 4 triangles too much.', tex: `2\\cdot\\frac{A+B+C}{360^\\circ}4\\pi R^2=4\\pi R^2+4\\,\\text{area}`, draw: (v) => { const t = hang(v), m = { A: scale(t.A, -1), B: scale(t.B, -1), C: scale(t.C, -1) }; return merge(abc(t, true, false), D({ areas: [{ tri: [m.A, m.B, m.C], c: 'x' }], lines: [side(m.A, m.B, 'ink', 1.6), side(m.B, m.C, 'ink', 1.6), side(m.C, m.A, 'ink', 1.6)] })); } },
      { say: 'Solve for the area. Because an area is never negative, the angles always add up to more than 180°.', tex: `\\text{area}=\\frac{\\pi R^2}{180^\\circ}(A+B+C-180^\\circ)`, draw: (v) => { const t = hang(v); return merge(abc(t, true, false), corner(t.A, t.B, t.C, 12, 'ink', 'A', 1.7), corner(t.B, t.A, t.C, 12, 'ink', 'B', 1.7), corner(t.C, t.A, t.B, 12, 'ink', 'C', 1.7)); } },
    ],
    check: (v) => { const t = hang(v), p = parts(t), n = Math.abs(dot(t.A, cross(t.B, t.C))), d = 1 + dot(t.A, t.B) + dot(t.B, t.C) + dot(t.C, t.A); return [{ name: 'Area for R = 1', left: 2 * Math.atan2(n, d), right: ((p.A + p.B + p.C - 180) * Math.PI) / 180 }]; },
  },

  /* ================= on the sky ================= */
  {
    id: 'altitude', part: 'sky', name: 'Equatorial to horizontal: altitude', tex: [`\\sin ${h}=\\sin ${f}\\sin ${de}+\\cos ${f}\\cos ${de}\\cos ${H}`], needs: ['cosine'], see: ['triangle', 3],
    use: 'You know the star and the time, and want to know how high it is.', from: 'The cosine rule for the side ZX.',
    vars: [PHI(), DEC(), HA()], view: SKY,
    proof: [
      { say: 'P, Z and X make a spherical triangle. Each side is 90° minus something you know, because P, Z are the poles of the circles from which δ and h are measured.', tex: lines(`PZ&=${R90}-${f}`, `PX&=${R90}-${de}`, `ZX&=${R90}-${h}`), draw: (v) => pzx(v) },
      { say: 'The angle at P, between the meridian and the hour circle of X, is the hour angle H. That is its definition.', tex: `\\cos ZX=\\cos PZ\\cos PX+\\sin PZ\\sin PX\\cos ${H}`, draw: (v) => merge(pzx(v), angP(v)) },
      { say: 'The cosine of 90° − x is sin x, and its sine is cos x. Change every part.', tex: `\\sin ${h}=\\sin ${f}\\sin ${de}+\\cos ${f}\\cos ${de}\\cos ${H}`, draw: (v) => { const p = equToHor(v.H, v.dec, v.phi); return merge(pzx(v), angP(v), D({ lines: [{ p: sweep(0, p.h, (x) => altazToVec(x, p.A)), c: 'hor', w: 3 }], names: [{ at: altazToVec(p.h / 2, p.A), tex: 'h', c: 'hor', rank: 2 }] })); } },
    ],
    check: (v) => [{ name: 'sin h', left: hadecToVec(v.H, v.dec, v.phi)[2], right: sind(v.phi) * sind(v.dec) + cosd(v.phi) * cosd(v.dec) * cosd(v.H) }],
    note: `The way back is the same rule at Z: sin δ = sin ϕ sin h + cos ϕ cos h cos A.`,
  },
  {
    id: 'azimuth', part: 'sky', name: 'Equatorial to horizontal: azimuth', tex: [`\\tan ${Az}=\\frac{-\\sin ${H}}{\\cos ${f}\\tan ${de}-\\sin ${f}\\cos ${H}}`, `\\cos ${Az}=\\frac{\\sin ${de}-\\sin ${f}\\sin ${h}}{\\cos ${f}\\cos ${h}}`], needs: ['four', 'cosine'], see: ['triangle', 2],
    use: 'You want the direction. Use the first line if you do not have h yet, and the second if you do.', from: 'The four-part formula, or the cosine rule at Z.',
    vars: [PHI(), DEC(), HA(20, 150)], view: SKY,
    proof: [
      { say: 'A runs from N through E, all the way round to X. In the west it is more than 180°. The angle inside the triangle at Z is then what is missing to 360°.', tex: `\\angle Z=360^\\circ-${Az}`, draw: (v) => { const A = equToHor(v.H, v.dec, v.phi).A, p = sweep(0, A, (x) => altazToVec(0, x)); return merge(pzx(v, false), angZ(v), D({ lines: [{ p, c: 'hor', w: 4, arrow: true }], names: [{ at: mid(p), tex: 'A', c: 'hor', rank: 0 }] })); } },
      { say: 'Four parts in a row: side PX, angle P, side PZ, angle Z. The altitude is not one of them, so we do not need it.', tex: `\\cos PZ\\cos ${H}=\\sin PZ\\cot PX-\\sin ${H}\\cot Z`, draw: (v) => merge(pzx(v), angP(v), angZ(v)) },
      { say: 'Change to ϕ and δ, solve for cot Z, and use tan Z = −tan A.', tex: lines(`\\sin ${f}\\cos ${H}&=\\cos ${f}\\tan ${de}-\\sin ${H}\\cot Z`, `\\tan ${Az}&=\\frac{-\\sin ${H}}{\\cos ${f}\\tan ${de}-\\sin ${f}\\cos ${H}}`), draw: (v) => merge(pzx(v), angP(v), angZ(v)) },
      { say: 'If you know h, the cosine rule for the side PX gives cos Z, which is the same as cos A.', tex: `\\sin ${de}=\\sin ${f}\\sin ${h}+\\cos ${f}\\cos ${h}\\cos ${Az}`, draw: (v) => merge(pzx(v), angZ(v)) },
    ],
    check: (v) => { const p = equToHor(v.H, v.dec, v.phi); return [{ name: 'cot A', left: cosd(p.A) / sind(p.A), right: (cosd(v.phi) * tand(v.dec) - sind(v.phi) * cosd(v.H)) / -sind(v.H) }, { name: 'cos A', left: cosd(p.A), right: (sind(v.dec) - sind(v.phi) * sind(p.h)) / (cosd(v.phi) * cosd(p.h)) }]; },
    note: 'Both tan and cos leave two answers. The hour angle decides: if H is between 0° and 180°, X is in the west and A is more than 180°.',
  },
  {
    id: 'parallactic', part: 'sky', name: 'Angle at the star', tex: [`\\tan ${q}=\\frac{\\sin ${H}}{\\tan ${f}\\cos ${de}-\\sin ${de}\\cos ${H}}`, `\\sin ${q}=\\frac{\\cos ${f}\\sin ${H}}{\\cos ${h}}`], needs: ['four', 'sine'], see: ['triangle', 2],
    use: 'You want to know how a picture of the sky is turned against your horizon.', from: 'The four-part formula and the sine rule at X.',
    vars: [PHI(), DEC(), HA(20, 150)], view: SKY,
    proof: [
      { say: 'At X, one side goes to the pole and one goes to the zenith. The angle between them is q, the parallactic angle.', draw: (v) => merge(pzx(v), angX(v)) },
      { say: 'Four parts in a row: angle X, side PX, angle P, side PZ. The inner ones are PX and P.', tex: lines(`\\cos PX\\cos ${H}&=\\sin PX\\cot PZ-\\sin ${H}\\cot ${q}`, `\\sin ${de}\\cos ${H}&=\\cos ${de}\\tan ${f}-\\sin ${H}\\cot ${q}`), draw: (v) => merge(pzx(v), angP(v), angX(v)) },
      { say: 'Or, if you know h, use the sine rule with the sides PZ and ZX.', tex: `\\frac{\\sin ${q}}{\\sin PZ}=\\frac{\\sin ${H}}{\\sin ZX}`, draw: (v) => merge(pzx(v), angP(v), angX(v)) },
    ],
    check: (v) => { const X = hadecToVec(v.H, v.dec, v.phi), g = angleAt(X, poleOf(v.phi), TOP); return [{ name: 'cot q', left: cosd(g) / sind(g), right: (tand(v.phi) * cosd(v.dec) - sind(v.dec) * cosd(v.H)) / sind(v.H) }, { name: 'sin q', left: sind(Math.abs(parallactic(v.H, v.dec, v.phi) ?? 0)), right: (cosd(v.phi) * sind(v.H)) / cosd(equToHor(v.H, v.dec, v.phi).h) }]; },
  },
  {
    id: 'rise', part: 'sky', name: 'Rising, setting and the length of the day', tex: [`\\cos ${H}_0=-\\tan ${f}\\tan ${de}`, `\\cos ${Az}_0=\\frac{\\sin ${de}}{\\cos ${f}}`, `\\text{time up}=\\frac{2${H}_0}{15^\\circ/\\text{h}}`], needs: ['altitude', 'azimuth'], see: ['turning', 4],
    use: 'You want to know when and where a star, or the Sun, comes up and goes down.', from: 'Put h = 0 in the altitude formula.',
    vars: [PHI(5, 60, 40), DEC(-24, 28, 20)], view: { az: 288, alt: 22 },
    proof: [
      { say: 'On the horizon h = 0°, so the side ZX is 90°.', tex: `0=\\sin ${f}\\sin ${de}+\\cos ${f}\\cos ${de}\\cos ${H}_0`, draw: (v) => setting(v, 1) },
      { say: 'Divide by cos ϕ cos δ. X sets at H₀ and rises at −H₀, the same distance on both sides of the meridian.', tex: `\\cos ${H}_0=-\\tan ${f}\\tan ${de}`, draw: (v) => setting(v, 2) },
      { say: 'The sky turns by 15° in one hour, and X is up from −H₀ to H₀.', tex: `\\text{time up}=\\frac{2${H}_0}{15^\\circ/\\text{h}}`, view: { az: 275, alt: 44 }, draw: (v) => setting(v, 3) },
      { say: 'For the place on the horizon, put h = 0° in the formula for cos A.', tex: `\\cos ${Az}_0=\\frac{\\sin ${de}-0}{\\cos ${f}\\cdot 1}`, draw: (v) => setting(v, 4) },
    ],
    check: (v) => { const H0 = setAngle(v), p = equToHor(H0, v.dec, v.phi); return [{ name: 'sin h at H₀', left: sind(p.h), right: 0 }, { name: 'cos A₀', left: cosd(p.A), right: sind(v.dec) / cosd(v.phi) }]; },
    note: 'If cos H₀ comes out above 1 or below −1, X never rises or never sets. For a star this is sidereal time, 4 minutes a day faster than a clock. Air bends the light, so a real sunset is a few minutes later.',
  },
  {
    id: 'twilight', part: 'sky', short: `\\cos ${H}_2=\\frac{\\cos 108^\\circ-\\sin ${f}\\sin ${de}}{\\cos ${f}\\cos ${de}}`, name: 'Length of twilight', tex: [`\\cos ${H}_1=-\\tan ${f}\\tan ${de}`, `\\cos ${H}_2=\\frac{\\cos 108^\\circ-\\sin ${f}\\sin ${de}}{\\cos ${f}\\cos ${de}}`, `\\Delta t=\\frac{${H}_2-${H}_1}{15^\\circ/\\text{h}}`], needs: ['cosine', 'rise'], see: ['twilight', 3],
    use: 'You want the time from sunset until the sky is dark, or from first light until sunrise.', from: 'Two triangles with the same corners P and Z.',
    vars: [PHI(0, 45, 30), V('lon', la, 'Sun, longitude', 0, 359, 30, 'ecl')], view: { az: 286, alt: 12 },
    proof: [
      { say: 'At sunset the Sun is at S₁, on the horizon. The side ZS₁ is 90°.', tex: `\\cos ${H}_1=-\\tan ${f}\\tan ${de}`, draw: (v) => dusk(v, 1) },
      { say: 'When it is dark the Sun is at S₂, 18° below the horizon. The side ZS₂ is 90° + 18° = 108°. For civil or nautical twilight use 96° or 102°.', tex: `\\cos 108^\\circ=\\sin ${f}\\sin ${de}+\\cos ${f}\\cos ${de}\\cos ${H}_2`, draw: (v) => dusk(v, 2) },
      { say: 'Between them the Sun turned around P by H₂ − H₁. The way from S₁ to S₂ is part of a small circle, so do not use PS₁S₂ as a triangle.', tex: `\\Delta t=\\frac{${H}_2-${H}_1}{15^\\circ/\\text{h}}`, draw: (v) => dusk(v, 3) },
    ],
    check: (v) => { const d = 90 - acosd(sind(OBLIQUITY) * sind(v.lon)), H2 = acosd((cosd(108) - sind(v.phi) * sind(d)) / (cosd(v.phi) * cosd(d))); return [{ name: 'Zenith distance at H₂, in degrees', left: separation(TOP, hadecToVec(H2, d, v.phi)), right: 108 }, { name: 'Length, in minutes', left: (sinksTo(-18, d, v.phi) - sinksTo(0, d, v.phi)) * 4, right: (H2 - acosd(-Math.tan((v.phi * Math.PI) / 180) * Math.tan((d * Math.PI) / 180))) * 4 }]; },
    note: 'In summer, far from the equator, cos H₂ can be below −1. Then the Sun never gets 18° below the horizon and it is twilight all night.',
  },
  {
    id: 'ecliptic', part: 'sky', short: '', name: 'Equatorial to ecliptic', tex: [lines(`\\cos ${la}\\cos ${be}&=\\cos ${al}\\cos ${de}`, `\\sin ${la}\\cos ${be}&=\\sin ${al}\\cos ${de}\\cos ${ep}+\\sin ${de}\\sin ${ep}`, `\\sin ${be}&=\\sin ${de}\\cos ${ep}-\\cos ${de}\\sin ${ep}\\sin ${al}`)], needs: ['axes', 'cosine'], see: ['ecliptic', 2],
    use: 'You have α and δ from a star list and want λ and β, or the other way round with −ε.', from: `Turn the axes around ${AR} by ε, or solve the triangle of the two poles.`,
    vars: [V('ra', al, 'Right ascension', 0, 359, 60, 'cel'), DEC(-60, 70, 45)], view: { az: 60, alt: 26 },
    proof: [
      { say: `Both systems start at ${AR}, so this direction is the x-axis of both. One turn by ε takes the equator to the ecliptic. That is just what we did with ψ, θ and χ.`, tex: lines(`\\psi&=${al}&\\theta&=${de}`, `\\psi'&=${la}&\\theta'&=${be}`, `\\chi&=${ep}`), draw: () => equatorEcliptic(0, { ra: 0, dec: 0, sunLon: 0 }) },
      { say: 'Put them into the three equations of the turned axes. Together they also tell you the quadrant of λ.', tex: lines(`\\cos ${la}\\cos ${be}&=\\cos ${al}\\cos ${de}`, `\\sin ${la}\\cos ${be}&=\\sin ${al}\\cos ${de}\\cos ${ep}+\\sin ${de}\\sin ${ep}`, `\\sin ${be}&=\\sin ${de}\\cos ${ep}-\\cos ${de}\\sin ${ep}\\sin ${al}`), draw: (v) => equatorEcliptic(1, { ra: v.ra, dec: v.dec, sunLon: 0 }, false) },
      { say: 'You can also use the triangle NEP, NCP, X. The hour circle of α = 270° runs from the NCP through the NEP. So the angle at the NCP is 90° + α, or 270° − α on the other side. Both have the cosine −sin α.', tex: lines(`\\cos(${R90}-${be})={}&\\cos ${ep}\\cos(${R90}-${de})`, `&+\\sin ${ep}\\sin(${R90}-${de})\\cos(${R90}+${al})`), view: { az: 85, alt: 52 }, draw: (v) => equatorEcliptic(2, { ra: v.ra, dec: v.dec, sunLon: 0 }, false) },
      { say: 'The way back is the same with −ε, or the cosine rule at the NEP.', tex: `\\sin ${de}=\\sin ${be}\\cos ${ep}+\\cos ${be}\\sin ${ep}\\sin ${la}`, view: { az: 85, alt: 52 }, draw: (v) => equatorEcliptic(2, { ra: v.ra, dec: v.dec, sunLon: 0 }, false) },
    ],
    check: (v) => { const X = star(v.ra, v.dec), { lon, lat } = equToEcl(v.ra, v.dec), Y = ecliptic(lon, lat); return [{ name: 'sin β', left: dot(X, ecliptic(0, 90)), right: sind(v.dec) * cosd(OBLIQUITY) - cosd(v.dec) * sind(OBLIQUITY) * sind(v.ra) }, { name: 'sin δ, on the way back', left: Y[2], right: sind(lat) * cosd(OBLIQUITY) + cosd(lat) * sind(OBLIQUITY) * sind(lon) }, { name: 'cos λ cos β', left: X[0], right: cosd(lon) * cosd(lat) }]; },
  },
  {
    id: 'sun', part: 'sky', name: 'The Sun on the ecliptic', tex: [`\\sin ${de}=\\sin ${ep}\\sin ${la}`, `\\tan ${al}=\\cos ${ep}\\tan ${la}`, `\\cos ${la}=\\cos ${al}\\cos ${de}`], needs: ['sine', 'cosine', 'right'], see: ['ecliptic', 3],
    use: `You know the date and want the declination of the Sun. λ grows by about 1° a day and is 0° at ${AR}, about 20 March.`, from: 'β = 0°, so there is a right angle.',
    vars: [V('lon', la, 'Sun, longitude', 12, 80, 52, 'ecl')], view: { az: 62, alt: 20 },
    proof: [
      { say: `The Sun S is always on the ecliptic. Go straight down from S to the equator. The triangle ${AR}, foot, S has a right angle at the foot. Its sides are α, δ and λ, and the angle at ${AR} is ε.`, draw: (v) => sunTri(v) },
      { say: 'Sine rule: δ is opposite ε, and λ is opposite the right angle.', tex: lines(`\\frac{\\sin ${de}}{\\sin ${ep}}&=\\frac{\\sin ${la}}{\\sin ${R90}}`, `\\sin ${de}&=\\sin ${ep}\\sin ${la}`), draw: (v) => sunTri(v) },
      { say: 'Cosine rule twice: once for the side λ, once for the side δ.', tex: lines(`\\cos ${la}&=\\cos ${de}\\cos ${al}`, `\\cos ${de}&=\\cos ${la}\\cos ${al}+\\sin ${la}\\sin ${al}\\cos ${ep}`), draw: (v) => sunTri(v) },
      { say: 'Put cos δ from the second line into the first.', tex: `\\cos ${la}=\\cos ${la}\\cos^2 ${al}+\\sin ${la}\\sin ${al}\\cos ${al}\\cos ${ep}`, draw: (v) => sunTri(v) },
      { say: 'Divide by cos λ and use 1 − cos² α = sin² α. Then divide by sin α cos α.', tex: lines(`\\sin^2 ${al}&=\\tan ${la}\\sin ${al}\\cos ${al}\\cos ${ep}`, `\\tan ${al}&=\\cos ${ep}\\tan ${la}`), draw: (v) => sunTri(v) },
    ],
    check: (v) => { const S = ecliptic(v.lon, 0), ra = (Math.atan2(S[1], S[0]) * 180) / Math.PI, d = 90 - acosd(S[2]); return [{ name: 'sin δ', left: S[2], right: sind(OBLIQUITY) * sind(v.lon) }, { name: 'tan α', left: tand(ra), right: cosd(OBLIQUITY) * tand(v.lon) }, { name: 'cos λ', left: cosd(v.lon), right: cosd(ra) * cosd(d) }]; },
    note: `δ is 0° at ${AR} (20 March), +23.4° at λ = 90° (21 June), 0° at ${LI} (23 September) and −23.4° at λ = 270° (21 or 22 December). α and λ are always in the same quadrant.`,
  },
  {
    id: 'galactic', part: 'sky', name: 'Equatorial to galactic', tex: [`\\sin ${k('cel', 'b')}=\\sin ${de}\\sin ${de}_G+\\cos ${de}\\cos ${de}_G\\cos(${al}-${al}_G)`], needs: ['cosine'], see: ['systems', 5],
    use: 'You want to know how far a star is from the plane of the Milky Way.', from: 'The cosine rule for the side from the galactic pole to the star.',
    vars: [V('ra', al, 'Right ascension', 0, 359, 100, 'cel'), DEC(-60, 80, 60)], view: { az: 230, alt: 30 },
    proof: [
      { say: 'The north galactic pole G is a fixed place on the sky: α = 192.9° and δ = 27.1°. The galactic latitude b is measured from the plane, so the side from G to X is 90° − b.', draw: (v) => gal(v, false) },
      { say: 'The other two sides meet at the NCP. The angle there is the difference of the right ascensions. Now use the cosine rule.', tex: `\\sin ${k('cel', 'b')}=\\sin ${de}\\sin ${de}_G+\\cos ${de}\\cos ${de}_G\\cos(${al}-${al}_G)`, draw: (v) => gal(v, true) },
    ],
    check: (v) => { const g = equToGal(v.ra, v.dec); return [{ name: 'sin b', left: dot(star(v.ra, v.dec), star(GALAXY.ra, GALAXY.dec)), right: sind(v.dec) * sind(GALAXY.dec) + cosd(v.dec) * cosd(GALAXY.dec) * cosd(v.ra - GALAXY.ra) }, { name: 'b, in degrees', left: g.b, right: 90 - separation(star(v.ra, v.dec), star(GALAXY.ra, GALAXY.dec)) }]; },
  },
  {
    id: 'separation', part: 'sky', name: 'Angle between two stars', tex: [`\\cos\\theta=\\sin ${de}_1\\sin ${de}_2+\\cos ${de}_1\\cos ${de}_2\\cos(${al}_1-${al}_2)`], needs: ['cosine'],
    use: 'You know the places of two stars and want the distance between them on the sky.', from: 'The cosine rule, with the pole as the third corner.',
    vars: [V('d1', `${de}_1`, 'First δ', -40, 70, 20, 'ha'), V('d2', `${de}_2`, 'Second δ', -40, 70, 45, 'ha'), V('gap', `${al}_1-${al}_2`, 'Difference in α', 15, 130, 65, 'cel')], view: { az: 275, alt: 26 },
    proof: [
      { say: 'Join both stars to the NCP. The two sides are 90° minus the declinations, and the angle at the pole is the difference of the right ascensions.', draw: (v) => pairOf(v) },
      { say: 'Use the cosine rule for the third side, and change the cosines of 90° − δ to sines.', tex: `\\cos\\theta=\\sin ${de}_1\\sin ${de}_2+\\cos ${de}_1\\cos ${de}_2\\cos(${al}_1-${al}_2)`, draw: (v) => pairOf(v) },
    ],
    check: (v) => [{ name: 'cos θ', left: dot(altazToVec(v.d1, 0), altazToVec(v.d2, v.gap)), right: sind(v.d1) * sind(v.d2) + cosd(v.d1) * cosd(v.d2) * cosd(v.gap) }],
    note: 'It is true in every system: use h and A, or β and λ, in the same way. For very close stars a flat triangle with Δα cos δ and Δδ is easier.',
  },
  {
    id: 'other', part: 'sky', name: 'Your own system', tex: [`\\sin ${k('ecl', "h'")}=\\sin ${h}\\cos ${k('ecl', 'i')}+\\cos ${h}\\sin ${k('ecl', 'i')}\\cos(${Az}-${k('ecl', 'T')})`], needs: ['cosine', 'axes'], see: ['mount', 2],
    use: 'A telescope or a wall leans by i towards the azimuth T. You want what its own dials show.', from: 'The cosine rule in the triangle of the two zeniths and the star.',
    vars: [V('i', k('ecl', 'i'), 'Tilt', 10, 60, 30, 'ecl'), V('T', k('ecl', 'T'), 'Towards', 180, 260, 215, 'ecl'), V('h', h, 'Altitude', 10, 60, 30, 'hor'), V('A', Az, 'Azimuth', 270, 345, 300, 'hor')], view: { az: 275, alt: 24 },
    proof: [
      { say: 'Any system is a pole and a zero. The leaning telescope has its own zenith Z′, at the distance i from Z, in the direction T.', draw: (v) => lean(v, false) },
      { say: 'Z, Z′ and X make a triangle. Two sides are known, and the angle at Z between them is A − T.', tex: `\\cos Z'X=\\cos ${k('ecl', 'i')}\\cos ZX+\\sin ${k('ecl', 'i')}\\sin ZX\\cos(${Az}-${k('ecl', 'T')})`, draw: (v) => lean(v, true) },
      { say: 'ZX is 90° − h and Z′X is 90° − h′. So you can make and solve a new system as soon as you know where its zenith is.', tex: `\\sin ${k('ecl', "h'")}=\\sin ${h}\\cos ${k('ecl', 'i')}+\\cos ${h}\\sin ${k('ecl', 'i')}\\cos(${Az}-${k('ecl', 'T')})`, draw: (v) => lean(v, true) },
    ],
    check: (v) => { const X = altazToVec(v.h, v.A), d = read(X, baseOf({ tilt: v.i, toward: v.T, twist: 0 })); return [{ name: 'sin h′', left: sind(d.h), right: sind(v.h) * cosd(v.i) + cosd(v.h) * sind(v.i) * cosd(v.A - v.T) }]; },
  },
];
export const formulaOf = (id: string | null) => FORMULAS.find((x) => x.id === id) ?? null;
export const startValues = (x: Formula): Values => Object.fromEntries(x.vars.map((v) => [v.id, v.at]));

/* ---------- drawings that several steps share ---------- */
/** The hour angle of X, measured in the drawing: from the meridian to the west, while the sky is turned by LST. */
function clockAngles(v: Values) { const M = star(v.lst, 0), X = star(v.ra, 0); return { H: (Math.atan2(cross(X, M)[2], dot(X, M)) * 180) / Math.PI }; }
/** The equator from above the pole. The meridian points to the reader; angles to the west run clockwise. */
function clock(v: Values, n: number): Drawing {
  const e = (t: number, r = 1): Vec3 => scale(altazToVec(0, 270 + 30 + t), r), t = clockAngles(v), eq = e(v.lst), X = e(t.H), l = sweep(0, v.lst, (x) => e(x, 1.2)), hh = sweep(0, t.H, (x) => e(x, 1)), r = sweep(v.lst, t.H, (x) => e(x, 1.08));
  return D({
    areas: [{ edge: ringAt(TOP), from: O, c: 'ha', o: 0.08 }],
    lines: [{ p: ringAt(TOP), c: 'ha', w: 1.6 }, { p: arc(TOP, e(0)), w: 2.6 }, { p: arc(TOP, eq), c: 'ecl', w: 1.2 }, { p: l, c: 'cel', w: n === 1 ? 3.6 : 2, in: true, arrow: true }, ...(n > 1 ? [{ p: arc(TOP, X), c: 'x' as Hue, w: 1.6 }, { p: r, c: 'cel' as Hue, w: 3.6, in: true, arrow: true }] : []), ...(n > 2 ? [{ p: hh, c: 'ha' as Hue, w: 4, in: true, arrow: true }] : [])],
    points: [{ at: TOP, c: 'ha', size: 4 }, { at: eq, c: 'ecl', size: 5, kind: 'diamond' }, ...(n > 1 ? [{ at: X, c: 'x' as Hue, size: 5 }] : [])],
    names: [{ at: TOP, text: 'NCP', c: 'ha', rank: 0 }, { at: mid(arc(TOP, e(0))), text: 'meridian', rank: 1 }, { at: eq, text: AR, c: 'ecl', strong: true, rank: 0, from: O }, { at: mid(l), tex: '\\mathrm{LST}', c: 'cel', from: O, rank: 1 }, ...(n > 1 ? [{ at: X, tex: 'X', c: 'x' as Hue, strong: true, rank: 0, from: TOP }, { at: mid(r), tex: '\\alpha', c: 'cel' as Hue, rank: 1 }] : []), ...(n > 2 ? [{ at: scale(mid(hh), 0.86), tex: 'H', c: 'ha' as Hue, rank: 1, centre: true }] : [])],
  });
}
/** The two touching lines of the cosine rule, and the long radii. */
function tent(t: P3, F: Vec3, E: Vec3): Drawing {
  return merge(D({ lines: [{ p: [O, F], w: 1.3, in: true }, { p: [O, E], w: 1.3, in: true }, { p: [O, t.A], w: 1.3, in: true }, { p: [t.A, F], c: 'ha', w: 2.2, in: true }, { p: [t.A, E], c: 'hor', w: 2.2, in: true }], points: [{ at: F, size: 3.6 }, { at: E, size: 3.6 }, { at: O, size: 3 }], names: [at(F, 'D', O), at(E, 'E', O), at(t.A, 'A', O), { at: O, tex: 'O', rank: 1, from: t.A }] }));
}
function table(t: P3): Drawing {
  return merge(flat([O, ...arc(t.A, t.B)], 'ha', 0.12), D({ lines: [{ p: [O, t.A], w: 1.3, in: true }, { p: [O, t.B], w: 1.3, in: true }, { p: ringAt(TOP), w: 0.9, o: 0.5 }], points: [{ at: O, size: 3 }], names: [{ at: O, tex: 'O', rank: 1, from: centreOf(t.A, t.B) }] }));
}
/** Side c, side b strong; side a, which drops out, only thin. */
function row(t: P3): Drawing {
  const from = centreOf(t.A, t.B, t.C);
  return merge(D({ areas: [{ tri: [t.A, t.B, t.C], c: 'x', o: 0.1 }], lines: [side(t.B, t.C, 'x', 1.2), side(t.A, t.B, 'ha', 4), side(t.A, t.C, 'hor', 4)], names: [at(t.A, 'A', from), at(t.B, 'B', from), at(t.C, 'C', from), { at: mid(arc(t.A, t.B)), tex: 'c', c: 'ha', from, rank: 1 }, { at: mid(arc(t.A, t.C)), tex: 'b', c: 'hor', from, rank: 1 }] }));
}
function axTri(v: Values): P3 { return { A: TOP, B: turned(v.chi).z, C: polarPoint(v.psi, v.theta) }; }
function polesOf(t: P3): P3 { const p = (x: Vec3, y: Vec3, near: Vec3) => { const n = unit(cross(x, y)); return dot(n, near) < 0 ? scale(n, -1) : n; }; return { A: p(t.B, t.C, t.A), B: p(t.C, t.A, t.B), C: p(t.A, t.B, t.C) }; }
function poleTriangle(p: P3): Drawing {
  const from = centreOf(p.A, p.B, p.C);
  return D({ lines: [side(p.A, p.B, 'ecl', 2.4), side(p.B, p.C, 'ecl', 2.4), side(p.C, p.A, 'ecl', 2.4)], points: [p.A, p.B, p.C].map((x) => ({ at: x, c: 'ecl' as Hue, size: 4.4 })), names: [at(p.A, "A'", from, 'ecl'), at(p.B, "B'", from, 'ecl'), at(p.C, "C'", from, 'ecl')] });
}
function rightTri(v: Values): P3 { const A = altazToVec(0, 285 + v.b / 2); return { A, C: altazToVec(0, 285 - v.b / 2), B: altazToVec(v.a, 285 - v.b / 2) }; }
const ringed = (): Drawing => D({ lines: [{ p: ringAt(TOP), w: 1, o: 0.6 }] });
/** The little square on the ball, at C. */
function rightMark(v: Values): Drawing { const z = 285 - v.b / 2, r = 5; return D({ lines: [{ p: [...sweep(0, r, (x) => altazToVec(x, z + r)), ...sweep(r, 0, (x) => altazToVec(r, z + x))], w: 1.4 }] }); }
/** The whole slice between two half circles from v to the opposite point. */
function slice(v: Vec3, p: Vec3, r: Vec3, c2: Hue): Drawing {
  const far = scale(v, -1), out = (x: Vec3) => unit(add(x, scale(v, -dot(x, v)))), P1 = out(p), Q1 = out(r);
  return D({ areas: [{ tri: [v, P1, Q1], c: c2, o: 0.2 }, { tri: [far, P1, Q1], c: c2, o: 0.2 }], lines: [{ p: ringAt(unit(cross(v, p))), c: c2, w: 1.4 }, { p: ringAt(unit(cross(v, r))), c: c2, w: 1.4 }] });
}
const setAngle = (v: Values) => acosd(-tand(v.phi) * tand(v.dec));
function setting(v: Values, n: number): Drawing {
  const H0 = setAngle(v), X = hadecToVec(H0, v.dec, v.phi), Y = hadecToVec(-H0, v.dec, v.phi), P = poleOf(v.phi), A0 = equToHor(H0, v.dec, v.phi).A, path = (x: number, y: number) => sweep(x, y, (t) => hadecToVec(t, v.dec, v.phi));
  const names = (n === 3 ? undefined : ['90^\\circ-\\phi', '90^\\circ', '90^\\circ-\\delta']) as [string, string, string] | undefined;
  return merge(ground(), polar(v.phi), n !== 3 && triangle([P, TOP, X], ['ink', 'hor', 'ha'], names), D({ lines: [{ p: path(0, 360), c: 'x', w: 1.2, dash: true }, { p: path(-H0, H0), c: 'x', w: n === 3 ? 4 : 1.8 }], points: [{ at: X, c: 'x', size: 6 }, { at: Y, c: 'x', size: 4 }], names: [{ at: X, text: 'sets', c: 'x', rank: 0 }, { at: Y, text: 'rises', c: 'x', rank: 2 }] }),
    n < 3 && corner(P, TOP, X, 11, 'ha', 'H_0'), n === 3 && merge(D({ lines: [side(P, X, 'ha', 2.2), side(P, Y, 'ha', 2.2)] }), corner(P, TOP, X, 14, 'ha', 'H_0', 1.7), corner(P, TOP, Y, 14, 'ha', 'H_0', 1.7)),
    n === 4 && D({ lines: [{ p: sweep(0, 360 - A0, (x) => altazToVec(0, -x)), c: 'hor', w: 4 }], names: [{ at: altazToVec(0, (360 + A0) / 2), tex: '360^\\circ-A_0', c: 'hor', rank: 1 }] }));
}
const dusk = (v: Values, n: number) => merge(ground(), equator(v.phi, 1), polar(v.phi), D({ lines: [{ p: ringAt(poleOf(v.phi), 90 - acosd(sind(OBLIQUITY) * sind(v.lon))), c: 'x', w: 1.2, dash: true }] }), twilight(n, { phi: v.phi, sunLon: v.lon, dip: 18 }, false));
const sunTri = (v: Values) => equatorEcliptic(3, { ra: 0, dec: 0, sunLon: v.lon }, false);
function gal(v: Values, ang: boolean): Drawing {
  const G = star(GALAXY.ra, GALAXY.dec), X = star(v.ra, v.dec);
  return merge(D({ areas: [{ edge: ringAt(G), from: O, c: 'cel', o: 0.1 }], lines: [{ p: ringAt(TOP), c: 'ha', w: 1.8 }, { p: ringAt(G), c: 'cel', w: 1.8 }], points: [{ at: TOP, c: 'ha', size: 4.4 }, { at: G, c: 'cel', size: 4.4 }], names: [{ at: TOP, text: 'NCP', c: 'ha', strong: true, rank: 0 }, at(G, 'G', undefined, 'cel')] }),
    triangle([TOP, G, X], ['ink', 'cel', 'ha'], ['90^\\circ-\\delta_G', '90^\\circ-b', '90^\\circ-\\delta']), theStar(X), ang && corner(TOP, G, X, 11, 'cel', '\\alpha-\\alpha_G'));
}
function pairOf(v: Values): Drawing {
  const X = altazToVec(v.d1, 275 + v.gap / 2), Y = altazToVec(v.d2, 275 - v.gap / 2);
  return merge(D({ lines: [{ p: ringAt(TOP), c: 'ha', w: 1.8 }], points: [{ at: TOP, c: 'ha', size: 4.4 }], names: [{ at: TOP, text: 'NCP', c: 'ha', strong: true, rank: 0 }] }), triangle([TOP, X, Y], ['ha', 'x', 'ha'], ['90^\\circ-\\delta_1', '\\theta', '90^\\circ-\\delta_2']), theStar(X, 'X_1'), theStar(Y, 'X_2'), corner(TOP, X, Y, 11, 'cel', '\\alpha_1-\\alpha_2'));
}
function lean(v: Values, tri: boolean): Drawing {
  const Q = altazToVec(90 - v.i, v.T), X = altazToVec(v.h, v.A);
  return merge(ground(), D({ areas: [{ edge: ringAt(Q), from: O, c: 'ecl', o: 0.12 }], lines: [{ p: ringAt(Q), c: 'ecl', w: 1.8 }, ...(tri ? [] : [side(TOP, Q, 'ink', 3.4)])], points: [{ at: Q, c: 'ecl', size: 4.4 }], names: [at(Q, "Z'", undefined, 'ecl'), ...(tri ? [] : [{ at: mid(arc(TOP, Q)), tex: 'i', c: 'ecl' as Hue, rank: 1 }])] }), theStar(X),
    tri && triangle([TOP, Q, X], ['ink', 'ecl', 'hor'], ['i', "90^\\circ-h'", '90^\\circ-h']), tri && corner(TOP, Q, X, 11, 'hor', 'A-T'));
}
