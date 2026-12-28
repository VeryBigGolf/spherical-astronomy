/**
 * Four figures of the textbook pages, built from the geometry rather than traced: every point is a direction on the
 * sphere for the latitude and declination on the sliders, so a figure stays right when its numbers change.
 * Letters follow the book. In figure 9.x and 10.4, Q is the south celestial pole.
 */
import {
  acosd, altazToVec, asind, cosd, dayOfSunLongitude, equatorialBasis, hadecToVec, OBLIQUITY, scale, sind, tand, type Vec3, vecToAltaz,
} from './sphere';
import type { Section } from './derive';
import { SYM } from './derive';
import { deg, hms } from './format';

export type FigId = 'overhead' | 'midnight' | 'twilight' | 'refraction';
export type FigFrame = 'hor' | 'ha' | 'x';
export interface FigInput { id: FigId; phi: number; dec: number; /** Depression of the Sun that ends twilight. */ dip: number }
export interface FigCurve { ids?: string[]; pts: Vec3[]; frame?: FigFrame; dash?: boolean; weight?: 'fine' | 'main' | 'bold'; heads?: { at: Vec3; from: Vec3 }[]; /** Drawn outside the sphere, like a dimension line. */ out?: boolean }
export interface FigLabel { id: string; at: Vec3[]; tex?: string; text?: string; frame?: FigFrame; /** Side of the anchor to sit on, degrees counter-clockwise from the right. */ toward?: number; /** Two directions that give the slope of the text. */ along?: [Vec3, Vec3]; centre?: boolean }
export interface FigDot { at: Vec3; kind: 'dot' | 'sun' | 'star'; frame?: FigFrame }
export interface Fact { /** A symbol, or plain words. */ tex?: string; name?: string; value: string; ids: string[]; frame?: FigFrame }
export interface Figure { curves: FigCurve[]; labels: FigLabel[]; dots: FigDot[]; caption: string; note: string; facts: Fact[]; sections: Section[] }
export interface FigInfo { id: FigId; ref: string; title: string; about: string; phi: [number, number]; dec?: [number, number]; /** Numbers engraved on the sliders. */ ticks: number[]; decTicks?: number[]; start: FigInput }

/** Refraction in figure 10.4 is drawn with this constant, in degrees; the real one is about 58 seconds of arc. */
export const K_DRAWN = 3;
export const K_REAL = 58.2 / 3600;
const EPS = OBLIQUITY;

export const FIGURES: FigInfo[] = [
  { id: 'overhead', ref: '9.8', title: 'The Sun overhead', about: 'At which latitudes can the Sun stand in the zenith?', phi: [0, 40], ticks: [0, 20, 40], start: { id: 'overhead', phi: 14, dec: 0, dip: 18 } },
  { id: 'midnight', ref: '9.9', title: 'Midnight Sun and polar night', about: 'When does the Sun stay up, or stay down, for a whole day?', phi: [50, 88], ticks: [50, 60, 70, 80, 88], start: { id: 'midnight', phi: 72, dec: 0, dip: 18 } },
  { id: 'twilight', ref: '9.11', title: 'The length of twilight', about: 'How long after sunset does the sky become dark?', phi: [0, 75], dec: [-23.4, 23.4], ticks: [0, 25, 50, 75], decTicks: [-23.4, 0, 23.4], start: { id: 'twilight', phi: 48, dec: 14, dip: 18 } },
  { id: 'refraction', ref: '10.4', title: 'Measuring refraction', about: 'What do the two transits of a circumpolar star reveal?', phi: [50, 80], dec: [20, 80], ticks: [50, 60, 70, 80], decTicks: [20, 40, 60, 80], start: { id: 'refraction', phi: 66, dec: 36, dip: 18 } },
];
export const infoOf = (id: FigId) => FIGURES.find((f) => f.id === id)!;

/* ---------- small geometry ---------- */
const sweep = (from: number, to: number, f: (x: number) => Vec3, res = 2.5): Vec3[] => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / res));
  return Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n));
};
/** Distance of the dimension lines from the centre: letters fit between them and the rim. Set by buildFigure. */
let DIM = 1.13;
/** A direction in the meridian plane, by its angle from the south point up through Z. */
const mer = (a: number, r = 1): Vec3 => [0, -r * cosd(a), r * sind(a)];
/** That angle for a direction on the meridian. */
const merAngle = (v: Vec3) => (Math.atan2(v[2], -v[1]) * 180) / Math.PI;
const head = (f: (x: number) => Vec3, at: number, step: number) => ({ at: f(at), from: f(at - step) });
const almucantar = (h: number) => sweep(0, 360, (A) => altazToVec(h, A));
const path = (dec: number, phi: number) => sweep(0, 360, (H) => hadecToVec(H, dec, phi));
/** Outside the rim, with an arrowhead at each end asked for. */
function dimension(a: number, b: number, ends: 'both' | 'end', r = DIM): Pick<FigCurve, 'pts' | 'heads' | 'out'> {
  const f = (x: number) => mer(x, r), s = Math.sign(b - a) || 1;
  return { pts: sweep(a, b, f), out: true, heads: Math.abs(b - a) < 2 ? [] : [head(f, b, s), ...(ends === 'both' ? [head(f, a, -s)] : [])] };
}
/** Mean dates, from the year in hand. */
const J2000 = Date.UTC(2000, 0, 1, 12);
const day0 = () => (Date.UTC(new Date().getFullYear(), 0, 1) - J2000) / 864e5;
const dayOf = (lon: number) => dayOfSunLongitude(lon, day0());
const date = (d: number) => new Date(J2000 + d * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Letters, horizon, equator: common to all four. */
function frameOf(phi: number, names: { eq: number[]; hor: number[]; eqSide: number }): { curves: FigCurve[]; labels: FigLabel[]; dots: FigDot[] } {
  const { P } = equatorialBasis(phi);
  return {
    curves: [
      { pts: almucantar(0), frame: 'hor', ids: ['horizon'] },
      { pts: path(0, phi), frame: 'ha', ids: ['equator'] },
    ],
    labels: [
      { id: 'Z', at: [[0, 0, 1]], tex: 'Z', toward: 90 }, { id: 'P', at: [P], tex: 'P', frame: 'ha', toward: 180 - phi }, { id: 'Q', at: [scale(P, -1)], tex: 'Q', frame: 'ha', toward: -phi },
      { id: 'N', at: [[0, 1, 0]], tex: 'N', frame: 'hor', toward: 180 }, { id: 'S', at: [[0, -1, 0]], tex: 'S', frame: 'hor', toward: 0 }, { id: 'W', at: [[-1, 0, 0]], tex: 'W', frame: 'hor', toward: -60 },
      { id: 'nEq', at: names.eq.map((H) => hadecToVec(H, 0, phi)), text: 'Equator', frame: 'ha', toward: names.eqSide },
      { id: 'nHor', at: names.hor.map((A) => altazToVec(0, A)), text: 'Horizon', frame: 'hor', toward: -90 },
    ],
    dots: [{ at: [0, 0, 1], kind: 'dot' }, { at: P, kind: 'dot', frame: 'ha' }, { at: scale(P, -1), kind: 'dot', frame: 'ha' }],
  };
}
const line = (...l: string[]) => `\\begin{aligned}${l.join('\\\\')}\\end{aligned}`;
const dt = (x: number, dp = 1) => `${x.toFixed(dp).replace(/^-(?=0\.?0*$)/, '')}^\\circ`;
const nt = (x: number) => x.toFixed(4).replace(/^-(?=0\.0*$)/, '');
const arg = (x: number, dp = 1) => (x < 0 ? `(${dt(x, dp)})` : dt(x, dp));

/* ---------- 9.8 ---------- */
function overhead({ phi }: FigInput): Figure {
  const f = frameOf(phi, { eq: [38, 30, 48], hor: [215, 222, 232], eqSide: 0 }), H = 52, sun = hadecToVec(H, phi, phi), foot = hadecToVec(H, 0, phi);
  const can = phi <= EPS, lon = can ? asind(sind(phi) / sind(EPS)) : null, on = (d: number) => (x: number) => hadecToVec(x, d, phi);
  const pc = (d: number) => hadecToVec(H, d, phi);
  f.curves.push(
    { pts: path(EPS, phi), frame: 'x', ids: ['limit'], heads: [head(on(EPS), 34, 4)] },
    { pts: path(phi, phi), frame: 'x', dash: true, ids: ['path'], heads: [head(on(phi), 22, 4)] },
    { pts: sweep(90, phi, pc), frame: 'ha', ids: ['PX'] },
    { pts: sweep(0, phi, pc), frame: 'ha', weight: 'bold', ids: ['dec'], heads: phi > 3 ? [head(pc, phi - 1, 2)] : [] },
    { ...dimension(180 - phi, 90, 'both'), ids: ['PZ'] },
  );
  f.curves[1].heads = [head(on(0), 34, 4)];
  f.labels.push(
    { id: 'dPZ', at: [mer((270 - phi) / 2, DIM)], tex: '90^\\circ-\\varphi', centre: true, along: [mer((270 - phi) / 2 + 4), mer((270 - phi) / 2 - 4)] },
    { id: 'dPX', at: [pc(62), pc(55), pc(70)], tex: '90^\\circ-\\delta', frame: 'ha', toward: 95 },
    { id: 'limit', at: [100, 112, 90, 124].map(on(EPS)), tex: '\\delta=23^\\circ 26^\\prime\\,\\mathrm{N}', frame: 'x', toward: 170 },
  );
  if (phi > 4) f.labels.push({ id: 'dec', at: [pc(phi / 2)], tex: '\\delta', frame: 'ha', toward: -75 });
  f.dots.push({ at: sun, kind: 'sun', frame: 'x' }, { at: foot, kind: 'dot', frame: 'ha' });
  const lat = `${phi.toFixed(1)}° N`;
  const when = lon === null ? '' : Math.abs(90 - lon) < 0.6 ? `about ${date(dayOf(90))}` : `about ${date(dayOf(lon))} and ${date(dayOf(180 - lon))}`;
  return {
    ...f,
    caption: `The Sun passes through the zenith when its declination equals the latitude, here ${lat}.`,
    note: can ? `The dashed path runs through Z. It lies between the equator and the Sun’s most northerly path, so the Sun does reach it: ${when}.` : `The dashed path would need δ = ${phi.toFixed(1)}°. The Sun never goes north of 23° 26′, so at this latitude it is never overhead.`,
    facts: [
      { tex: `PZ = 90^\\circ-\\varphi`, value: deg(90 - phi, 1), ids: ['PZ'] }, { tex: `${SYM.dec}=\\varphi`, value: deg(phi, 1), ids: ['dec', 'path'], frame: 'ha' },
      { tex: `${SYM.dec}_{\\max}`, value: deg(EPS, 2), ids: ['limit'], frame: 'x' }, ...(lon === null ? [] : [{ tex: SYM.lon, value: `${deg(lon, 1)}, ${deg(180 - lon, 1)}`, ids: ['path'], frame: 'x' as const }]),
    ],
    sections: [
      { id: 'why', title: 'Why the declination must equal the latitude', arcs: ['PZ', 'dec', 'path'], tex: `${SYM.dec} = ${SYM.phi}`, steps: [
        { say: 'On the meridian the Sun is 90° − δ from the pole. The zenith is 90° − φ from the pole.', tex: line(`P\\text{ to Sun} &= 90^\\circ-${SYM.dec}`, `PZ &= 90^\\circ-${SYM.phi}=${dt(90 - phi)}`) },
        { say: 'The Sun is at Z when the two are equal.', tex: `90^\\circ-${SYM.dec}=90^\\circ-${SYM.phi}\\ \\Rightarrow\\ ${SYM.dec}=${SYM.phi}=${dt(phi)}` },
      ], note: 'So the Sun can be overhead only between the tropics, where |φ| is not more than 23° 26′.' },
      { id: 'when', title: 'On which days', arcs: ['limit', 'path'], tex: `\\sin ${SYM.lon}=\\frac{\\sin ${SYM.phi}}{\\sin ${SYM.eps}}`, steps: lon === null
        ? [{ say: 'The ratio is greater than 1, so no day of the year works.', tex: `\\frac{\\sin ${dt(phi)}}{\\sin ${dt(EPS, 2)}}=${nt(sind(phi) / sind(EPS))}>1` }]
        : [{ say: 'The Sun is on the ecliptic, so sin δ = sin ε sin λ. Put δ = φ.', tex: `\\sin ${SYM.lon}=\\frac{\\sin ${dt(phi)}}{\\sin ${dt(EPS, 2)}}=${nt(sind(phi) / sind(EPS))}` }, { say: `Two longitudes fit: ${when}.`, tex: `${SYM.lon}=${dt(lon)}\\ \\text{ or }\\ ${dt(180 - lon)}` }] },
    ],
  };
}

/* ---------- 9.9 ---------- */
function midnight({ phi }: FigInput): Figure {
  const dc = 90 - phi, f = frameOf(phi, { eq: [42, 50, 35], hor: [215, 225, 205], eqSide: 100 }), on = (d: number) => (x: number) => hadecToVec(x, d, phi);
  const H = 118, at = (d: number) => hadecToVec(H, d, phi), six = (x: number) => hadecToVec(90, x, phi), M = 90 - phi, real = dc <= EPS;
  const [A, L, h, C] = [EPS, 0, -dc, -EPS].map((d) => hadecToVec(180, d, phi)), [B, Mv, D] = [EPS, 0, -EPS].map((d) => hadecToVec(0, d, phi));
  const small = DIM > 1.15;
  f.curves[1].heads = [];
  f.curves.push(
    { pts: path(EPS, phi), frame: 'x', ids: ['north'], heads: [head(on(EPS), 62, 4)] }, { pts: path(-EPS, phi), frame: 'x', ids: ['south'], heads: [head(on(-EPS), 62, 4)] },
    { pts: path(dc, phi), frame: 'x', dash: true, ids: ['critN'], heads: [head(on(dc), 76, 4)] }, { pts: path(-dc, phi), frame: 'x', dash: true, ids: ['critS'], heads: [head(on(-dc), 76, 4)] },
    { pts: sweep(90, -90, six), frame: 'ha', weight: 'fine', ids: ['six'] },
    { pts: sweep(0, dc, at), frame: 'ha', weight: 'bold', ids: ['critN', 'dc'], heads: dc > 3 ? [head(at, dc, 2)] : [] }, { pts: sweep(0, -dc, at), frame: 'ha', weight: 'bold', ids: ['critS', 'dc'], heads: dc > 3 ? [head(at, -dc, -2)] : [] },
    { ...dimension(M, M + EPS, 'end'), ids: ['north'] }, { ...dimension(M, M - EPS, 'end'), ids: ['south'] }, { ...dimension(180 - phi, 90, 'both'), ids: ['PZ'] },
  );
  const rim = (id: string, v: Vec3): FigLabel => ({ id, at: [v], tex: id, frame: 'x', toward: (Math.atan2(v[2], -v[1]) * 180) / Math.PI });
  f.labels = f.labels.map((l) => (l.id === 'nHor' ? { ...l, toward: -80 } : l));
  f.labels.push(
    rim('A', A), rim('B', B), rim('C', C), rim('D', D), { ...rim('L', L), frame: 'ha' }, { ...rim('M', Mv), frame: 'ha' }, rim('H', h),
    { id: 'dPZ', at: [mer((270 - phi) / 2, DIM)], tex: '90^\\circ-\\varphi', toward: 100 },
    { id: 'decN', at: [mer(M + EPS / 2 + 3, DIM)], tex: small ? '\\delta\\,\\mathrm{N}' : '\\delta=23^\\circ 26^\\prime\\,\\mathrm{N}', frame: 'x', toward: 20 }, { id: 'decS', at: [mer(M - EPS / 2 - 3, DIM)], tex: small ? '\\delta\\,\\mathrm{S}' : '\\delta=23^\\circ 26^\\prime\\,\\mathrm{S}', frame: 'x', toward: -10 },
  );
  if (dc > 5) f.labels.push({ id: 'critN', at: [at(dc * 0.55)], tex: '\\delta_c\\,\\mathrm{N}', frame: 'ha', toward: 0 }, { id: 'critS', at: [at(-dc * 0.55)], tex: '\\delta_c\\,\\mathrm{S}', frame: 'ha', toward: 180 });
  f.dots.push({ at: [-1, 0, 0], kind: 'dot', frame: 'hor' });
  const lon = real ? asind(sind(dc) / sind(EPS)) : null, r = lon === null ? null : { on: dayOf(lon), off: dayOf(180 - lon), non: dayOf(180 + lon), noff: dayOf(360 - lon) };
  const span = (a: number, b: number) => Math.round((((b - a) % 365.2422) + 365.2422) % 365.2422);
  return {
    ...f,
    caption: `The daily paths of the Sun at latitude ${phi.toFixed(1)}° N, between its declination limits AB and CD.`,
    note: r ? `Path AB stays above the horizon and CD stays below it. The dashed paths just touch the horizon, at N and at S.` : `Here δc is more than 23° 26′, out of the Sun’s reach: it rises and sets on every day of the year.`,
    facts: [
      { tex: `${SYM.dec}_c = 90^\\circ-\\varphi`, value: deg(dc, 1), ids: ['critN', 'critS', 'dc'], frame: 'ha' }, { tex: `${SYM.dec}_{\\max}`, value: deg(EPS, 2), ids: ['north', 'south'], frame: 'x' },
      ...(r ? [{ name: 'Midnight Sun', value: `${span(r.on, r.off)} days`, ids: ['north', 'critN'], frame: 'x' as const }, { name: 'Polar night', value: `${span(r.non, r.noff)} days`, ids: ['south', 'critS'], frame: 'x' as const }] : [{ name: 'Midnight Sun', value: 'never', ids: ['north'], frame: 'x' as const }]),
    ],
    sections: [
      { id: 'crit', title: 'The critical declination', arcs: ['critN', 'critS', 'dc'], tex: `${SYM.dec}_c = 90^\\circ-${SYM.phi}`, steps: [
        { say: 'At lower transit the Sun is 90° − δ below the pole on the meridian, and the pole is φ above N.', tex: `${SYM.h}_{\\text{lower}} = ${SYM.phi}-(90^\\circ-${SYM.dec})` },
        { say: 'It just fails to set when that is zero.', tex: `${SYM.dec}_c = 90^\\circ-${dt(phi)} = ${dt(dc)}` },
        { say: 'By symmetry it just fails to rise at the same declination south.', tex: `-${SYM.dec}_c = ${dt(-dc)}` },
      ], note: 'The angle between equator and horizon at W is also 90° − φ. The Sun reaches δc only when φ is more than 66° 34′.' },
      { id: 'days', title: 'How long it lasts', arcs: ['north', 'south'], tex: `\\sin ${SYM.lon}=\\frac{\\sin ${SYM.dec}_c}{\\sin ${SYM.eps}}`, steps: r && lon !== null
        ? [{ tex: `\\sin ${SYM.lon}=\\frac{\\sin ${dt(dc)}}{\\sin ${dt(EPS, 2)}}=${nt(sind(dc) / sind(EPS))}\\ \\Rightarrow\\ ${SYM.lon}=${dt(lon)},\\ ${dt(180 - lon)}` }, { say: `The midnight Sun lasts from about ${date(r.on)} to ${date(r.off)}. The polar night lasts from about ${date(r.non)} to ${date(r.noff)}.`, tex: `${span(r.on, r.off)}\\ \\text{days and}\\ ${span(r.non, r.noff)}\\ \\text{days}` }]
        : [{ say: 'The ratio is greater than 1, so there is no such day.', tex: `\\frac{\\sin ${dt(dc)}}{\\sin ${dt(EPS, 2)}}=${nt(sind(dc) / sind(EPS))}>1` }],
      note: 'The two differ because the Earth moves fastest in early January. Refraction and the size of the disc are left out; they lengthen the midnight Sun and shorten the polar night by a few days.' },
    ],
  };
}

/* ---------- 9.11 ---------- */
export function twilightAngles(phi: number, dec: number, dip: number) {
  const c = (h: number) => (sind(h) - sind(phi) * sind(dec)) / (cosd(phi) * cosd(dec));
  const c1 = c(0), c2 = c(-dip);
  return { c1, c2, H1: Math.abs(c1) <= 1 ? acosd(c1) : null, H2: Math.abs(c2) <= 1 ? acosd(c2) : null };
}
function twilight({ phi, dec, dip }: FigInput): Figure {
  const { c1, c2, H1, H2 } = twilightAngles(phi, dec, dip), f = frameOf(phi, { eq: [40, 32, 48], hor: [212, 220, 205], eqSide: 130 }), M = 90 - phi, sunPath = (x: number) => hadecToVec(x, dec, phi);
  f.curves.push(
    { pts: almucantar(-dip), frame: 'hor', ids: ['dip'] }, { pts: path(dec, phi), frame: 'x', ids: ['path'], heads: [head(sunPath, 24, 4)] },
    { pts: sweep(180 - phi, -phi, (a) => mer(a)), weight: 'bold', ids: ['meridian'] },
    { ...dimension(180 - phi, 90, 'both'), ids: ['PZ'] }, { ...dimension(0, -dip, 'end'), frame: 'hor', ids: ['dip'] },
  );
  if (Math.abs(dec) > 3) f.curves.push({ ...dimension(M, M + dec, 'end'), frame: 'x', ids: ['dec'] });
  const equ = (x: number) => hadecToVec(x, 0, phi);
  f.curves[1].heads = [head(equ, 64, 4), head(equ, 72, -4)];
  const A = hadecToVec(0, dec, phi), B = hadecToVec(180, dec, phi);
  f.labels.push(
    { id: 'A', at: [A], tex: 'A', frame: 'x', toward: merAngle(A) }, { id: 'B', at: [B], tex: 'B', frame: 'x', toward: merAngle(B) },
    { id: 'C', at: [altazToVec(-dip, 180)], tex: 'C', frame: 'hor', toward: -dip }, { id: 'D', at: [altazToVec(-dip, 0)], tex: 'D', frame: 'hor', toward: 180 + dip },
    { id: 'dPZ', at: [mer((270 - phi) / 2, DIM)], tex: '90^\\circ-\\varphi', centre: true, along: [mer((270 - phi) / 2 + 4), mer((270 - phi) / 2 - 4)] },
    { id: 'dip', at: [mer(-dip / 2, DIM)], tex: `${dip}^\\circ`, frame: 'hor', toward: -dip / 2 },
    { id: 'HA', at: [equ(58)], tex: '\\mathrm{HA}', frame: 'ha', toward: -45 }, { id: 'RA', at: [equ(76)], tex: '\\mathrm{RA}', frame: 'ha', toward: -45 },
  );
  if (Math.abs(dec) > 3) f.labels.push({ id: 'dec', at: [mer(M + dec / 2, DIM)], tex: '\\delta_\\odot', frame: 'x', toward: M + dec / 2 });
  const side = (H: number, h: number, name: 'X' | 'Y', n: 1 | 2) => {
    const v = sunPath(H), { A: az } = vecToAltaz(v), hc = (x: number) => hadecToVec(H, x, phi), r = n === 1 ? 11 : 18, ang = (t: number) => hadecToVec(t, 90 - r * (1 + 0.5 * sind(Math.min(90, t))), phi), vert = (x: number) => altazToVec(x, az);
    f.curves.push(
      { pts: sweep(90, h, vert), frame: 'hor', ids: ['Z' + name] }, { pts: sweep(90, dec, hc), frame: 'ha', ids: ['P' + name] }, { pts: sweep(dec, 0, hc), frame: 'ha', weight: 'fine' },
      { pts: sweep(0, H, ang), frame: 'ha', weight: 'fine', ids: ['H' + n], heads: [head(ang, H, 9)] },
    );
    f.dots.push({ at: v, kind: 'star', frame: 'x' });
    f.labels.push(
      { id: name, at: [v], tex: name, frame: 'x', toward: -75 }, { id: 'H' + n, at: [ang(H * 0.72), ang(H * 0.55), ang(H * 0.85)], tex: `H_${n}`, frame: 'ha', toward: -60 },
      { id: 'Z' + name, at: [vert(h + (90 - h) * 0.55), vert(h + (90 - h) * 0.42)], tex: dt(90 - h, 0), frame: 'hor', toward: n === 1 ? 0 : 180 },
      { id: 'P' + name, at: [hc(dec + (90 - dec) * 0.38), hc(dec + (90 - dec) * 0.5)], tex: '90^\\circ-\\delta_\\odot', frame: 'ha', toward: n === 1 ? 20 : 200 },
    );
  };
  if (H1 !== null) side(H1, 0, 'X', 1);
  if (H2 !== null) side(H2, -dip, 'Y', 2);
  const len = H1 !== null && H2 !== null ? H2 - H1 : null, low = -(90 - Math.abs(phi + dec));
  const name = dip === 6 ? 'Civil' : dip === 12 ? 'Nautical' : 'Astronomical';
  const state = len !== null ? `The Sun sets at X and is ${dip}° below the horizon at Y. ${name} twilight is the time between them.`
    : H1 === null ? (c1 < -1 ? 'The Sun does not set on this day, so there is no twilight.' : H2 === null ? `The Sun stays more than ${dip}° below the horizon all day.` : `The Sun does not rise, but it does come within ${dip}° of the horizon around noon.`)
      : `At midnight the Sun is only ${Math.abs(low).toFixed(1)}° below the horizon, so evening twilight runs into morning twilight.`;
  const hm = (x: number) => { const m = Math.round((x / 15) * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
  const st: (h: number, n: 1 | 2, c: number, H: number | null) => Section = (h, n, cc, H) => ({
    id: 'H' + n, title: n === 1 ? 'Triangle PZX: the Sun on the horizon' : `Triangle PZY: the Sun ${dip}° below it`, arcs: n === 1 ? ['PX', 'ZX', 'PZ', 'H1'] : ['PY', 'ZY', 'PZ', 'H2'],
    tex: n === 1 ? `\\cos ${SYM.H}_1=-\\tan ${SYM.phi}\\tan ${SYM.dec}_\\odot` : `\\cos ${SYM.H}_2=\\frac{\\cos ${90 + dip}^\\circ-\\sin ${SYM.phi}\\sin ${SYM.dec}_\\odot}{\\cos ${SYM.phi}\\cos ${SYM.dec}_\\odot}`,
    steps: [
      { say: 'Cosine formula for the side opposite P.', tex: line(`\\cos ${90 - h}^\\circ ={}& \\cos(90^\\circ-${SYM.phi})\\cos(90^\\circ-${SYM.dec}_\\odot)`, `&+\\sin(90^\\circ-${SYM.phi})\\sin(90^\\circ-${SYM.dec}_\\odot)\\cos ${SYM.H}_${n}`) },
      { say: 'Put the numbers in.', tex: n === 1 ? `\\cos ${SYM.H}_1=-\\tan ${dt(phi)}\\tan ${arg(dec)}=${nt(cc)}` : `\\cos ${SYM.H}_2=\\frac{${nt(sind(h))}-\\sin ${dt(phi)}\\sin ${arg(dec)}}{\\cos ${dt(phi)}\\cos ${arg(dec)}}=${nt(cc)}` },
      H === null ? { say: cc < -1 ? 'Less than −1: the Sun never gets that low.' : 'Greater than 1: the Sun never gets that high.', tex: `|\\cos ${SYM.H}_${n}|>1` } : { tex: `${SYM.H}_${n}=${dt(H, 2)}=${hms(H, false).replace(/(\d+)h (\d+)m/, '$1^{\\mathrm h}$2^{\\mathrm m}')}` },
    ],
  });
  return {
    ...f,
    caption: `${name} twilight at latitude ${phi.toFixed(1)}° N when the Sun’s declination is ${deg(dec, 1)}.`, note: state,
    facts: [
      { tex: `${SYM.H}_1`, value: H1 === null ? 'none' : deg(H1, 1), ids: ['H1', 'PX', 'ZX'], frame: 'ha' }, { tex: `${SYM.H}_2`, value: H2 === null ? 'none' : deg(H2, 1), ids: ['H2', 'PY', 'ZY'], frame: 'ha' },
      { tex: `${SYM.H}_2-${SYM.H}_1`, value: len === null ? 'none' : deg(len, 1), ids: ['H1', 'H2'], frame: 'ha' }, { name: 'Twilight', value: len !== null ? hm(len) : H1 !== null ? 'all night' : 'none', ids: ['path'], frame: 'x' },
    ],
    sections: [st(0, 1, c1, H1), st(-dip, 2, c2, H2), {
      id: 'len', title: 'The length of twilight', arcs: ['H1', 'H2', 'path'], tex: `t=\\frac{${SYM.H}_2-${SYM.H}_1}{15^\\circ}\\ \\text{h}`,
      steps: len === null ? [{ say: state, tex: H1 === null ? `\\cos ${SYM.H}_1=${nt(c1)}` : `|${SYM.phi}+${SYM.dec}_\\odot|-90^\\circ=${dt(low)}` }] : [{ say: 'The Sun’s hour angle grows by 15° an hour.', tex: `t=\\frac{${dt(H2!, 2)}-${dt(H1!, 2)}}{15^\\circ}=${(len / 15).toFixed(2)}\\ \\text{h}=${hm(len).replace(/ /g, '\\ ').replace(/([a-z]+)/g, '\\text{$1}')}` }],
      note: `When B meets D the two twilights join. That happens for δ = ${90 - dip}° − φ, here ${deg(90 - dip - phi, 1)}. Geometric horizon: no refraction, and the centre of the disc.`,
    }],
  };
}

/* ---------- 10.4 ---------- */
/** Zenith distance as seen, for a true one: z' + k tan z' = z. Bisection on a rising function. */
export function seen(z: number, k: number): number {
  let lo = 0, hi = Math.min(z, 89);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (m + k * tand(m) < z) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
function refraction({ phi, dec }: FigInput): Figure {
  const f = frameOf(phi, { eq: [150, 140, 128, 160], hor: [215, 225, 205], eqSide: -60 }), k = K_DRAWN;
  const lift = (H: number): Vec3 => { const v = vecToAltaz(hadecToVec(H, dec, phi)); return altazToVec(90 - seen(90 - v.h, k), v.A); };
  const zC = Math.abs(phi - dec), zD = 180 - phi - dec, set = zD > 86, south = dec < phi, zA = seen(zC, k), zB = set ? null : seen(zD, k);
  const upA = south ? 90 - zA : 90 + zA, cAng = south ? 90 - zC : 90 + zC, bAng = zB === null ? 0 : 90 + zB, dAng = 90 + zD;
  const true_ = (H: number) => hadecToVec(H, dec, phi);
  f.curves.push(
    { pts: set ? sweep(0, 180, true_) : path(dec, phi), frame: 'x', dash: true, ids: ['true'], heads: [] },
    { pts: set ? [] : sweep(0, 360, lift), frame: 'x', ids: ['seen'], heads: set ? [] : [head(lift, 72, 4)] },
    { ...dimension(180 - phi, 90, 'both'), ids: ['PZ'] },
  );
  if (!set) f.curves.push({ pts: sweep(dAng, bAng, (a) => mer(a)), weight: 'bold', frame: 'hor', ids: ['DB'] }, { pts: sweep(cAng, upA, (a) => mer(a)), weight: 'bold', frame: 'hor', ids: ['CA'] });
  const rim = (id: string, a: number): FigLabel => ({ id, at: [mer(a)], tex: id, frame: 'x', toward: a });
  f.labels.push(
    { id: 'dPZ', at: [mer((270 - phi) / 2, DIM)], tex: '90^\\circ-\\varphi', toward: (270 - phi) / 2 },
    rim('C', cAng), rim('D', dAng),
    ...(set ? [] : [rim('A', upA), rim('B', bAng), { id: 'obs', at: [lift(60)], text: 'Observed path of star', frame: 'x' as const, toward: 110 }]),
  );
  f.dots.push(...(set ? [] : [{ at: mer(upA), kind: 'star' as const, frame: 'x' as const }, { at: mer(bAng), kind: 'star' as const, frame: 'x' as const }]), { at: mer(cAng), kind: 'dot', frame: 'x' }, { at: mer(dAng), kind: 'dot', frame: 'x' });
  const sec = (z: number) => `${(K_REAL * 3600 * tand(z)).toFixed(1)}″`;
  const rA = seen(zC, K_REAL), rB = set ? 0 : seen(zD, K_REAL);
  return {
    ...f,
    caption: `A circumpolar star at latitude ${phi.toFixed(1)}° N: its true path is CD, and AB is the path seen.`,
    note: set ? 'This star comes too close to the horizon at lower transit for the tangent law. Raise δ or φ.' : `Refraction lifts the star toward Z, and more so when it is low. It is drawn about ${Math.round(k / K_REAL / 10) * 10} times too large, or it could not be seen here.${south ? '' : ' Upper transit is north of the zenith, so the two paths cross.'}`,
    facts: set ? [{ tex: 'PC = PD = 90^\\circ-\\delta', value: deg(90 - dec, 1), ids: ['true'], frame: 'x' }] : [
      { tex: 'PC = PD = 90^\\circ-\\delta', value: deg(90 - dec, 1), ids: ['true'], frame: 'x' }, { tex: '\\zeta_A', value: deg(rA, 2), ids: ['CA'], frame: 'hor' }, { tex: '\\zeta_B', value: deg(rB, 2), ids: ['DB'], frame: 'hor' },
      { tex: 'CA', value: sec(rA), ids: ['CA'], frame: 'hor' }, { tex: 'DB', value: sec(rB), ids: ['DB'], frame: 'hor' },
    ],
    sections: set ? [] : [
      { id: 'law', title: 'What refraction does at each transit', arcs: ['CA', 'DB'], tex: line(`CA &= k\\tan\\zeta_A`, `DB &= k\\tan\\zeta_B`), steps: [
        { say: 'ζ is the zenith distance as seen. With the real k, about 58.2″:', tex: line(`CA &= 58.2^{\\prime\\prime}\\tan ${dt(rA, 2)} = ${(K_REAL * 3600 * tand(rA)).toFixed(1)}^{\\prime\\prime}`, `DB &= 58.2^{\\prime\\prime}\\tan ${dt(rB, 2)} = ${(K_REAL * 3600 * tand(rB)).toFixed(1)}^{\\prime\\prime}`) },
      ], note: 'The tangent law holds well for zenith distances up to about 75°.' },
      { id: 'solve', title: 'Finding k from the two transits', arcs: ['PZ', 'true', 'CA', 'DB'], tex: `PC = PD`, steps: [
        { say: `C is ${south ? 'beyond the zenith from' : 'on the same side of the zenith as'} the pole, and D is below the pole.`, tex: line(`PC &= (90^\\circ-${SYM.phi}) ${south ? '+' : '-'} (\\zeta_A + k\\tan\\zeta_A)`, `PD &= (\\zeta_B + k\\tan\\zeta_B) - (90^\\circ-${SYM.phi})`) },
        { say: 'Set them equal.', tex: `k(\\tan\\zeta_B ${south ? '-' : '+'} \\tan\\zeta_A) = 2(90^\\circ-${SYM.phi}) ${south ? '+' : '-'} \\zeta_A - \\zeta_B` },
      ], note: 'If φ is not known well enough, a second circumpolar star gives a second equation, and the pair gives both φ and k.' },
    ],
  };
}

/** A small drawing needs its dimension lines further out, because its letters do not shrink with it. */
export function buildFigure(i: FigInput, reach = 1.13): Figure {
  DIM = reach;
  switch (i.id) { case 'overhead': return overhead(i); case 'midnight': return midnight(i); case 'twilight': return twilight(i); case 'refraction': return refraction(i); }
}
