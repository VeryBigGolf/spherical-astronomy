/** The drawings of the lessons that are not simply "the sky over you": circles on a ball, equator and ecliptic, twilight, the Galaxy. */
import { arc, sweep } from './scene/curves';
import { across, blank, centreOf, corner, type Drawing, fanAngle, merge, mid, O, ringAt, side, square, TOP, triangle } from './astro/drawing';
import { deg } from './astro/format';
import { acosd, add, altazToVec, cosd, eclToEqu, equatorialBasis, equToEcl, equToGal, galToEqu, hadecToVec, hourAngle, hourAngleAt, norm180, OBLIQUITY, scale, sind, separation, type Vec3 } from './astro/sphere';
import type { State } from './store';
import type { TopicId } from './topics';
import { turning } from './turn';

/** These lessons have no horizon: only a ball, with the pole of the drawing on top. */
export const bare = (s: Pick<State, 'mode' | 'topic'>) => s.mode === 'learn' && (s.topic === 'circles' || s.topic === 'ecliptic' || s.topic === 'axes');
/** Equatorial axes: x to ♈, y to 6h, z to the north celestial pole. */
export const star = (ra: number, dec: number): Vec3 => [cosd(dec) * cosd(ra), cosd(dec) * sind(ra), sind(dec)];
export const ecliptic = (lon: number, lat: number): Vec3 => { const e = eclToEqu(lon, lat); return star(e.ra, e.dec); };
export const NEP = ecliptic(0, 90), ARIES: Vec3 = [1, 0, 0];
const val = (x: number, dp = 1) => `= ${deg(x, dp)}`;

/* ---------- circles on a ball ---------- */
const K = altazToVec(58, 330), LAT = 50;
/** Two places on the same parallel, `gap` degrees of longitude apart, facing the reader. */
export const twoPlaces = (gap: number) => { const a = altazToVec(LAT, 278 - gap / 2), b = altazToVec(LAT, 278 + gap / 2); return { a, b, great: separation(a, b), small: gap * cosd(LAT) }; };
export const BALL: [Vec3, Vec3, Vec3] = [altazToVec(74, 300), altazToVec(8, 238), altazToVec(18, 318)];
export function circles(step: number, { cut, gap, open }: State['ball']): Drawing {
  const d = blank();
  if (step === 0 || step === 1) {
    const q = step ? cut : 0, small = q > 0.5, c = small ? 'x' : 'ha', centre = scale(K, sind(q)), rim = ringAt(K, q), e = across(K)[0], edge = add(centre, scale(e, cosd(q)));
    d.areas.push({ edge: rim, from: centre, c, o: 0.14 }); d.lines.push({ p: rim, c, w: 3 }, { p: [centre, edge], c, w: 1.8, in: true });
    d.points.push({ at: O, size: 3.4 }); d.names.push({ at: O, tex: 'O', rank: 1, from: K }, { at: scale(add(centre, edge), 0.5), text: small ? 'smaller radius' : 'radius of the ball', c, rank: 2 });
    if (step) { d.lines.push({ p: ringAt(K), c: 'ha', w: small ? 1.6 : 0.1 }); if (small) d.lines.push({ p: [O, centre], w: 1.4, in: true }); }
    d.names.push({ at: [60, 120, 200, 300].map((t) => rim[Math.round((t / 360) * (rim.length - 1))]), text: small ? 'Small circle' : 'Great circle', c, strong: true, rank: 1 });
    return d;
  }
  if (step === 2) {
    const { a, b } = twoPlaces(gap), m = altazToVec(LAT, 278);
    d.lines.push({ p: ringAt(TOP, LAT), c: 'x', w: 1.2 }, { p: ringAt(TOP), c: 'ink', w: 1, o: 0.6 }, { p: sweep(-gap / 2, gap / 2, (t) => altazToVec(LAT, 278 + t)), c: 'x', w: 3.4 }, side(a, b, 'ha', 3.8));
    d.points.push({ at: a, size: 5 }, { at: b, size: 5 });
    d.names.push({ at: a, tex: 'A', strong: true, rank: 0, from: m }, { at: b, tex: 'B', strong: true, rank: 0, from: m }, { at: mid(arc(a, b)), text: 'great circle', c: 'ha', from: O, rank: 1 }, { at: m, text: 'small circle', c: 'x', from: TOP, rank: 2 });
    return d;
  }
  if (step === 3) {
    const rim = ringAt(K), p = rim[Math.round(rim.length * 0.36)], q = rim[Math.round(rim.length * 0.62)];
    d.areas.push({ edge: rim, from: O, c: 'ha', o: 0.12 }); d.lines.push({ p: rim, c: 'ha', w: 2.8 }, { p: [scale(K, -1), K], c: 'ha', w: 1.4, in: true }, side(K, p, 'ink', 2.4), side(K, q, 'ink', 2.4), { p: [O, rim[Math.round(rim.length * 0.5)]], w: 1.4, in: true }, square(O, K, rim[Math.round(rim.length * 0.5)], 0.1));
    d.points.push({ at: K, c: 'ha', size: 5 }, { at: scale(K, -1), c: 'ha', size: 5 });
    d.names.push({ at: K, text: 'Pole', c: 'ha', strong: true, rank: 0 }, { at: scale(K, -1), text: 'Other pole', c: 'ha', rank: 1 }, { at: mid(arc(K, p)), text: '90°', rank: 2 }, { at: mid(arc(K, q)), text: '90°', rank: 2 });
    return d;
  }
  if (step === 4) {
    const k2 = add(scale(TOP, cosd(open)), scale(altazToVec(0, 0), sind(open))), x = altazToVec(0, 270), a = altazToVec(0, 180), b = add(scale(a, cosd(open)), scale(TOP, sind(open)));
    d.areas.push({ edge: ringAt(TOP), from: O, c: 'ha', o: 0.1 }, { edge: ringAt(k2), from: O, c: 'ecl', o: 0.12 });
    d.lines.push({ p: ringAt(TOP), c: 'ha', w: 2.6 }, { p: ringAt(k2), c: 'ecl', w: 2.6 }, { p: [O, TOP], c: 'ha', w: 1.4, in: true }, { p: [O, k2], c: 'ecl', w: 1.4, in: true }, side(TOP, k2, 'x', 3.4));
    d.points.push({ at: TOP, c: 'ha', size: 5 }, { at: k2, c: 'ecl', size: 5 });
    d.names.push({ at: TOP, text: 'pole of blue', c: 'ha', rank: 0 }, { at: k2, text: 'pole of ochre', c: 'ecl', rank: 0 }, { at: mid(arc(TOP, k2)), text: deg(open, 0), c: 'x', from: O, strong: true, rank: 0 });
    return merge(d, corner(x, a, b, 18, 'x', undefined), { ...blank(), names: [{ at: add(scale(x, 0.9), scale(centreOf(a, b), 0.42)), text: deg(open, 0), c: 'x', strong: true, centre: true, rank: 0 }] });
  }
  const [A, B, C] = BALL, full = [[A, B], [B, C], [C, A]].map(([p, q]) => ringAt(unitCross(p, q)));
  d.lines.push(...full.map((p) => ({ p, w: 1, o: 0.5 }))); d.points.push(...BALL.map((at) => ({ at, size: 4 })));
  const from = centreOf(A, B, C); d.names.push(...(['A', 'B', 'C'] as const).map((tex, i) => ({ at: BALL[i], tex, strong: true, rank: 0, from })));
  return merge(triangle(BALL, ['ink', 'ink', 'ink'], ['c', 'a', 'b']), corner(A, B, C, 11, 'x'), corner(B, A, C, 11, 'x'), corner(C, A, B, 11, 'x'), d);
}
const unitCross = (a: Vec3, b: Vec3): Vec3 => { const c: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = Math.hypot(...c); return scale(c, 1 / n); };
/** The interior angle at v of the triangle v, a, b. */
export const angleAt = (v: Vec3, a: Vec3, b: Vec3) => { const x = unitCross(v, a), y = unitCross(v, b); return acosd(x[0] * y[0] + x[1] * y[1] + x[2] * y[2]); };

/* ---------- equator and ecliptic ---------- */
export const poleArc = (a: Vec3, b: Vec3) => arc(a, b);
export function equatorEcliptic(step: number, s: Pick<State, 'ra' | 'dec' | 'sunLon'>, values = true): Drawing {
  const d = blank(), v = (x: number) => (values ? val(x) : undefined), P = TOP, lib = scale(ARIES, -1);
  d.areas.push({ edge: ringAt(P), from: O, c: 'ha', o: 0.09 }, { edge: ringAt(NEP), from: O, c: 'ecl', o: 0.1 });
  d.lines.push({ p: ringAt(P), c: 'ha', w: 2.2 }, { p: ringAt(NEP), c: 'ecl', w: 2.2 }, { p: [scale(P, -1), P], c: 'ha', w: 1.2, in: true }, { p: [O, NEP], c: 'ecl', w: 1.2, in: true, dash: true });
  d.points.push({ at: P, c: 'ha', size: 4.6 }, { at: NEP, c: 'ecl', size: 4.6 }, { at: ARIES, c: 'ecl', size: 5, kind: 'diamond' }, { at: lib, c: 'ecl', size: 4, kind: 'diamond' });
  d.names.push({ at: P, text: 'NCP', c: 'ha', strong: true, rank: 0 }, { at: NEP, text: 'NEP', c: 'ecl', strong: true, rank: 0 }, { at: ARIES, text: '♈\uFE0E', c: 'ecl', strong: true, rank: 0, from: P }, { at: lib, text: '♎\uFE0E', c: 'ecl', rank: 3 });
  d.names.push({ at: [150, 40, 320, 300].map((a) => star(a, 0)), text: 'Celestial equator', c: 'ha', rank: 7 }, { at: [115, 60, 300, 330].map((l) => ecliptic(l, 0)), text: 'Ecliptic', c: 'ecl', rank: 7 });
  if (step === 0) return merge(d, corner(ARIES, star(80, 0), ecliptic(80, 0), 26, 'x', '\\varepsilon', 1.25), fanAngle(O, P, NEP, 0.42, 'x', '\\varepsilon', 1.2));
  if (step < 3) {
    const X = star(s.ra, s.dec), { lon, lat } = equToEcl(s.ra, s.dec), footA = star(s.ra, 0), footL = ecliptic(lon, 0);
    d.points.push({ at: X, c: 'x', size: 6.5 }, { at: X, c: 'x', size: 11, kind: 'ring' }); d.names.push({ at: X, tex: 'X', c: 'x', strong: true, rank: 0 });
    if (step === 1) {
      const ra = sweep(0, s.ra, (a) => star(a, 0)), l = sweep(0, lon, (a) => ecliptic(a, 0)), de = sweep(0, s.dec, (a) => star(s.ra, a)), be = sweep(0, lat, (a) => ecliptic(lon, a));
      d.lines.push({ p: arc(P, footA), c: 'ha', w: 1.1 }, { p: arc(NEP, footL), c: 'ecl', w: 1.1 }, { p: ra, c: 'cel', w: 4.2, arrow: true }, { p: de, c: 'ha', w: 4 }, { p: l, c: 'ecl', w: 4.2, arrow: true }, { p: be, c: 'ecl', w: 4 });
      const pick = (p: Vec3[]) => [0.5, 0.35, 0.65].map((k) => p[Math.round((p.length - 1) * k)]);
      d.names.push({ at: pick(ra), tex: '\\alpha', text: v(s.ra), c: 'cel', rank: 2 }, { at: pick(de), tex: '\\delta', text: v(s.dec), c: 'ha', rank: 2 }, { at: pick(l), tex: '\\lambda', text: v(lon), c: 'ecl', rank: 2 }, { at: pick(be), tex: '\\beta', text: v(lat), c: 'ecl', rank: 2 });
      return d;
    }
    const west = norm180(s.ra - 90) < 0, at = (t: string, x: string) => (west ? t : x);
    return merge(d, triangle([NEP, P, X], ['ink', 'ha', 'ecl'], ['\\varepsilon', '90^\\circ-\\delta', '90^\\circ-\\beta'], values ? [val(OBLIQUITY), val(90 - s.dec), val(90 - lat)] : undefined),
      corner(P, NEP, X, 9, 'ha', at('90^\\circ+\\alpha', '270^\\circ-\\alpha')), corner(NEP, P, X, 9, 'ecl', at('90^\\circ-\\lambda', '\\lambda-90^\\circ')));
  }
  const S = ecliptic(s.sunLon, 0), e = eclToEqu(s.sunLon, 0), F = star(e.ra, 0), near = s.sunLon <= 180 ? ARIES : lib;
  d.points.push({ at: S, c: 'x', size: 8 }, { at: S, c: 'x', size: 13, kind: 'ring' }); d.names.push({ at: S, text: 'Sun', c: 'x', strong: true, rank: 0 });
  if (Math.abs(e.dec) < 1.5) return d;
  const tri = triangle([near, F, S], ['cel', 'ha', 'ecl'], s.sunLon <= 90 ? ['\\alpha', '\\delta', '\\lambda'] : undefined);
  return merge(d, tri, corner(near, F, S, 12, 'x', '\\varepsilon', 1.7), corner(F, near, S, 4, 'ink'));
}

/* ---------- twilight ---------- */
export const BANDS = [{ dip: 6, name: 'Civil' }, { dip: 12, name: 'Nautical' }, { dip: 18, name: 'Astronomical' }] as const;
export const sunDec = (s: Pick<State, 'sunLon'>) => eclToEqu(s.sunLon, 0).dec;
export function twilightOf(s: Pick<State, 'phi' | 'sunLon' | 'dip'>) {
  const dec = sunDec(s), H1 = hourAngleAt(0, dec, s.phi), H2 = hourAngleAt(-s.dip, dec, s.phi);
  return { dec, H1, H2, dt: H1 !== null && H2 !== null ? (H2 - H1) / 15 : null };
}
export function twilight(step: number, s: Pick<State, 'phi' | 'sunLon' | 'dip'>, values = true): Drawing {
  const { dec, H1, H2 } = twilightOf(s), d = blank(), P = equatorialBasis(s.phi).P, v = (x: number) => (values ? val(x) : undefined);
  const level = (dip: number) => sweep(0, 360, (A) => altazToVec(-dip, A)), south = s.phi < 0, pole = south ? scale(P, -1) : P, sg = south ? '+' : '-';
  if (step === 0) { for (const b of BANDS) { d.lines.push({ p: level(b.dip), c: 'hor', w: 1.4 }); d.names.push({ at: [250, 290, 230, 310].map((A) => altazToVec(-b.dip, A)), text: `−${b.dip}°`, c: 'hor', rank: 5 }); } return d; }
  if (step >= 2) { d.lines.push({ p: level(s.dip), c: 'hor', w: 1.3 }); d.names.push({ at: [240, 300, 220].map((A) => altazToVec(-s.dip, A)), text: `−${s.dip}°`, c: 'hor', rank: 5 }); }
  const S = (H: number) => hadecToVec(H, dec, s.phi), sun = (H: number, tex: string, on: boolean) => { d.points.push({ at: S(H), c: 'x', size: on ? 6.5 : 5 }); if (on) d.points.push({ at: S(H), c: 'x', size: 11, kind: 'ring' }); d.names.push({ at: S(H), tex, c: 'x', strong: true, rank: 0 }); };
  if (H1 !== null && step !== 2) sun(H1, 'S_1', true); else if (H1 !== null) sun(H1, 'S_1', false);
  if (H2 !== null && step >= 2) sun(H2, 'S_2', true);
  const tri = (H: number, z: number, n: string): Drawing => merge(triangle([pole, TOP, S(H)], ['ink', 'hor', 'ha'], [`90^\\circ${sg}\\phi`, `${z}^\\circ`, `90^\\circ${sg}\\delta`]), corner(pole, TOP, S(H), 11, 'ha', n, 1.9));
  if (step === 1 && H1 !== null) return merge(d, tri(H1, 90, 'H_1'));
  if (step === 2 && H2 !== null) return merge(d, tri(H2, 90 + s.dip, 'H_2'));
  if (step === 3 && H1 !== null && H2 !== null) {
    d.lines.push(side(pole, S(H1), 'ha', 2.4), side(pole, S(H2), 'ha', 2.4), { p: sweep(H1, H2, (H) => S(H), 1), c: 'x', w: 4.4, arrow: true });
    d.names.push({ at: S((H1 + H2) / 2), text: 'small circle', c: 'x', from: TOP, rank: 2 });
    return merge(d, corner(pole, S(H1), S(H2), 22, 'x', 'H_2-H_1', 1.25, v(H2 - H1)));
  }
  return d;
}

/* ---------- the Galaxy over your sky ---------- */
export function galaxy(s: Pick<State, 'phi' | 'lst' | 'ra' | 'dec'>, values = true): Drawing {
  const at = (l: number, b: number) => { const e = galToEqu(l, b); return hadecToVec(hourAngle(s.lst, e.ra), e.dec, s.phi); };
  const { l, b } = equToGal(s.ra, s.dec), d = blank(), pole = at(0, 90), ring = sweep(0, 360, (x) => at(x, 0)), lon = sweep(0, l, (x) => at(x, 0)), lat = sweep(0, b, (x) => at(l, x));
  d.areas.push({ edge: ring, from: O, c: 'cel', o: 0.1 });
  d.lines.push({ p: ring, c: 'cel', w: 2.2 }, { p: arc(pole, at(l, 0)), c: 'cel', w: 1.1 }, { p: lat, c: 'cel', w: 4 }, { p: lon, c: 'cel', w: 4, arrow: true });
  d.points.push({ at: pole, c: 'cel', size: 4.6 }, { at: at(0, 0), c: 'cel', size: 5, kind: 'diamond' });
  d.names.push({ at: pole, text: 'NGP', c: 'cel', strong: true, rank: 1 }, { at: at(0, 0), text: 'Galactic centre', c: 'cel', rank: 1 }, { at: [0.5, 0.3, 0.7].map((k) => lat[Math.round((lat.length - 1) * k)]), tex: 'b', text: values ? val(b) : undefined, c: 'cel', rank: 2 }, { at: [0.5, 0.3, 0.7].map((k) => lon[Math.round((lon.length - 1) * k)]), tex: 'l', text: values ? val(l) : undefined, c: 'cel', rank: 2 }, { at: [60, 100, 140, 200, 240, 300].map((x) => at(x, 0)), text: 'Plane of the Galaxy', c: 'cel', rank: 7 });
  return d;
}

/** What a lesson draws by itself, over the sky or instead of it. */
export function drawingOf(s: State): Drawing | null {
  if (s.mode !== 'learn') return null;
  const v = s.layers.labels, by: Partial<Record<TopicId, () => Drawing | null>> = {
    circles: () => circles(s.step, s.ball), axes: () => turning(s.step, s, v), ecliptic: () => equatorEcliptic(s.step, s, v), twilight: () => twilight(s.step, s, v), systems: () => (s.step === 5 ? galaxy(s, v) : null),
  };
  return by[s.topic]?.() ?? null;
}
