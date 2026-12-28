/**
 * Spherical astronomy, with no rendering and no DOM.
 *
 * Basis (used by the maths AND by the 3D scene, so nothing is ever re-mapped):
 *   x = East, y = North, z = Up (zenith).   East x North = Up: right-handed.
 *
 * Every public function takes and returns DEGREES.
 *   phi    latitude, + north                       [-90, 90]
 *   dec    declination                             [-90, 90]
 *   H      hour angle, + west of the meridian      [0, 360)
 *   A      azimuth from North, clockwise via East  [0, 360)  (internal convention)
 *   h      altitude                                [-90, 90]
 * The South-origin azimuth exists only at the edges, through toConvention().
 */
export type Vec3 = [number, number, number];
export type AzConvention = 'N' | 'S';
/** Which pole is the P of the PZX triangle. */
export type PoleChoice = 'NCP' | 'SCP';

export const OBLIQUITY = 23.4393;
/** Below this (sine or cosine), a direction is treated as undefined. */
export const SINGULAR = 1e-9;
/** Two altitudes closer than this, in degrees, count as touching. */
const TOUCH = 1e-9;

const D = Math.PI / 180;
export const sind = (x: number) => Math.sin(x * D);
export const cosd = (x: number) => Math.cos(x * D);
export const tand = (x: number) => Math.tan(x * D);
export const clamp = (x: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, x));
export const asind = (x: number) => Math.asin(clamp(x)) / D;
export const acosd = (x: number) => Math.acos(clamp(x)) / D;
export const atan2d = (y: number, x: number) => Math.atan2(y, x) / D;

export function norm360(x: number): number {
  const r = ((x % 360) + 360) % 360;
  return r === 360 || Object.is(r, -0) ? 0 : r;
}
/** (-180, 180] */
export function norm180(x: number): number {
  const r = norm360(x);
  return r > 180 ? r - 360 : r;
}

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export function unit(a: Vec3): Vec3 {
  const n = norm(a);
  return n < 1e-15 ? [0, 0, 0] : scale(a, 1 / n);
}
/** Angle between two directions. atan2 form: exact near 0 and 180, where acos is not. */
export const separation = (a: Vec3, b: Vec3) => atan2d(norm(cross(a, b)), dot(a, b));

/* ---------- frames ---------- */

export const ZENITH: Vec3 = [0, 0, 1];
export const NADIR: Vec3 = [0, 0, -1];
export const NORTH: Vec3 = [0, 1, 0];
export const EAST: Vec3 = [1, 0, 0];
export const WEST: Vec3 = [-1, 0, 0];

/** P = north celestial pole, Q = equator on the meridian (H = 0), W = west point (H = 90). P = W x Q. */
export function equatorialBasis(phi: number): { P: Vec3; Q: Vec3; W: Vec3 } {
  return { P: [0, cosd(phi), sind(phi)], Q: [0, -sind(phi), cosd(phi)], W: [-1, 0, 0] };
}

export function hadecToVec(H: number, dec: number, phi: number): Vec3 {
  const { P, Q, W } = equatorialBasis(phi);
  const c = cosd(dec);
  return add(add(scale(P, sind(dec)), scale(Q, c * cosd(H))), scale(W, c * sind(H)));
}

export function vecToHadec(v: Vec3, phi: number): { H: number; dec: number; hDefined: boolean } {
  const { P, Q, W } = equatorialBasis(phi);
  const p = dot(v, P), q = dot(v, Q), w = dot(v, W);
  const rho = Math.hypot(q, w);
  return { H: norm360(atan2d(w, q)), dec: atan2d(p, rho), hDefined: rho > SINGULAR };
}

export function altazToVec(h: number, A: number): Vec3 {
  const c = cosd(h);
  return [c * sind(A), c * cosd(A), sind(h)];
}

export function vecToAltaz(v: Vec3): { h: number; A: number; azDefined: boolean } {
  const rho = Math.hypot(v[0], v[1]);
  return { h: atan2d(v[2], rho), A: norm360(atan2d(v[0], v[1])), azDefined: rho > SINGULAR };
}

export const equToHor = (H: number, dec: number, phi: number) => vecToAltaz(hadecToVec(H, dec, phi));
export const horToEqu = (h: number, A: number, phi: number) => vecToHadec(altazToVec(h, A), phi);

/** LST = H + alpha */
export const hourAngle = (lst: number, ra: number) => norm360(lst - ra);

export function equToEcl(ra: number, dec: number, eps = OBLIQUITY): { lon: number; lat: number } {
  const x = cosd(dec) * cosd(ra), y = cosd(dec) * sind(ra), z = sind(dec);
  const y2 = y * cosd(eps) + z * sind(eps), z2 = -y * sind(eps) + z * cosd(eps);
  return { lon: norm360(atan2d(y2, x)), lat: atan2d(z2, Math.hypot(x, y2)) };
}
export function eclToEqu(lon: number, lat: number, eps = OBLIQUITY): { ra: number; dec: number } {
  const x = cosd(lat) * cosd(lon), y = cosd(lat) * sind(lon), z = sind(lat);
  const y2 = y * cosd(eps) - z * sind(eps), z2 = y * sind(eps) + z * cosd(eps);
  return { ra: norm360(atan2d(y2, x)), dec: atan2d(z2, Math.hypot(x, y2)) };
}
export function eclToVec(lon: number, lat: number, phi: number, lst: number): Vec3 {
  const { ra, dec } = eclToEqu(lon, lat);
  return hadecToVec(hourAngle(lst, ra), dec, phi);
}

/** North-origin azimuth to the displayed one: N = 0 via E, or S = 0 via W. Its own inverse. */
export const toConvention = (A: number, c: AzConvention) => (c === 'N' ? norm360(A) : norm360(A + 180));
export const fromConvention = toConvention;

/* ---------- the textbook formulas (they must agree with the vectors; see the tests) ---------- */

/** Cosine rule for the side ZX: sin h = sin ϕ sin δ + cos ϕ cos δ cos H */
export const altitudeCosine = (H: number, dec: number, phi: number) =>
  asind(sind(phi) * sind(dec) + cosd(phi) * cosd(dec) * cosd(H));

/** Cosine rule for the angle at Z, then the quadrant from the sign of sin H. null when cos ϕ cos h = 0. */
export function azimuthCosine(H: number, dec: number, phi: number): number | null {
  const h = equToHor(H, dec, phi).h;
  const den = cosd(phi) * cosd(h);
  if (Math.abs(den) < SINGULAR) return null;
  const a = acosd((sind(dec) - sind(phi) * sind(h)) / den);
  return norm360(sind(H) > 0 ? 360 - a : a);
}

/** Four-parts formula, atan2 form: tan A = -sin H / (cos ϕ tan δ - sin ϕ cos H), times cos δ above and below. */
export function azimuthFourParts(H: number, dec: number, phi: number): number | null {
  const y = -sind(H) * cosd(dec);
  const x = cosd(phi) * sind(dec) - sind(phi) * cosd(dec) * cosd(H);
  return Math.hypot(x, y) < SINGULAR ? null : norm360(atan2d(y, x));
}

/** Parallactic angle at X, from the NCP to Z, + when X is west. null at Z, Z' or a celestial pole. */
export function parallactic(H: number, dec: number, phi: number): number | null {
  const y = sind(H) * cosd(phi);
  const x = sind(phi) * cosd(dec) - cosd(phi) * sind(dec) * cosd(H);
  if (Math.hypot(x, y) < SINGULAR || cosd(dec) < SINGULAR) return null;
  return atan2d(y, x);
}

/* ---------- diurnal motion ---------- */

export type DiurnalStatus = 'rises-sets' | 'circumpolar' | 'never-rises';
export interface Diurnal {
  status: DiurnalStatus;
  /** The path only touches the horizon (|ϕ ± δ| = 90° exactly). */
  grazes: boolean;
  /** -tan ϕ tan δ; null at the poles of either frame. */
  cosH0: number | null;
  /** Setting hour angle, 0..180. null when the object does not rise and set. */
  H0: number | null;
  /** North-origin azimuths. */
  riseAz: number | null;
  setAz: number | null;
  hoursUp: number;
  upper: { h: number; A: number | null };
  lower: { h: number; A: number | null };
}

export function diurnal(phi: number, dec: number): Diurnal {
  const hUp = 90 - Math.abs(phi - dec);
  const hLow = Math.abs(phi + dec) - 90;
  const upper = { h: hUp, A: Math.abs(phi - dec) < TOUCH || 180 - Math.abs(phi - dec) < TOUCH ? null : dec > phi ? 0 : 180 };
  const lower = { h: hLow, A: Math.abs(phi + dec) < TOUCH || 180 - Math.abs(phi + dec) < TOUCH ? null : phi + dec > 0 ? 0 : 180 };
  const polar = Math.abs(cosd(phi) * cosd(dec)) < SINGULAR;
  const cosH0 = polar ? null : -tand(phi) * tand(dec);
  const base = { cosH0, upper, lower };
  if (hLow >= -TOUCH)
    return { ...base, status: 'circumpolar', grazes: Math.abs(hLow) < TOUCH, H0: null, riseAz: null, setAz: null, hoursUp: 24 };
  if (hUp <= TOUCH)
    return { ...base, status: 'never-rises', grazes: Math.abs(hUp) < TOUCH, H0: null, riseAz: null, setAz: null, hoursUp: 0 };
  const H0 = acosd(cosH0!);
  const riseAz = acosd(sind(dec) / cosd(phi));
  return { ...base, status: 'rises-sets', grazes: false, H0, riseAz, setAz: norm360(360 - riseAz), hoursUp: (2 * H0) / 15 };
}

/** Where the diurnal path crosses the prime vertical above or below the horizon (west crossing). */
export function primeVerticalCrossing(phi: number, dec: number): { H: number; h: number } | null {
  if (Math.abs(sind(phi)) < SINGULAR || Math.abs(cosd(phi)) < SINGULAR || Math.abs(cosd(dec)) < SINGULAR) return null;
  const cH = tand(dec) / tand(phi);
  if (Math.abs(cH) > 1) return null;
  return { H: acosd(cH), h: asind(sind(dec) / sind(phi)) };
}

/** Greatest elongation: the vertical circle touches the diurnal path, so q = 90°. Needs |δ| > |ϕ|. */
export function greatestElongation(phi: number, dec: number): { H: number } | null {
  if (Math.abs(sind(dec)) < SINGULAR || Math.abs(cosd(phi)) < SINGULAR || Math.abs(cosd(dec)) < SINGULAR) return null;
  const cH = tand(phi) / tand(dec);
  return Math.abs(cH) > 1 ? null : { H: acosd(cH) };
}

/* ---------- PZX triangle ---------- */

export interface Triangle {
  pole: PoleChoice;
  /** Sides in degrees: PZ = 90 ∓ ϕ, PX = 90 ∓ δ, ZX = 90 - h. */
  PZ: number; PX: number; ZX: number;
  /** Interior angles. P = H or 360 - H. Z and X are null when undefined. */
  P: number; Z: number | null; X: number | null;
  west: boolean;
  /** Zero area: X on the meridian, or two vertices together. */
  degenerate: 'none' | 'meridian' | 'pole-at-zenith' | 'star-at-zenith' | 'star-at-pole';
}

export function pzxTriangle(phi: number, dec: number, H: number, pole: PoleChoice = 'NCP'): Triangle {
  const s = pole === 'NCP' ? 1 : -1;
  const Hn = norm360(H);
  const { h, A, azDefined } = equToHor(Hn, dec, phi);
  const q = parallactic(Hn, dec, phi);
  const Zn = !azDefined || cosd(phi) < SINGULAR ? null : A > 180 ? 360 - A : A;
  const Xn = q === null || !azDefined ? null : Math.abs(q);
  const flip = (x: number | null) => (x === null ? null : s > 0 ? x : 180 - x);
  return {
    pole, PZ: 90 - s * phi, PX: 90 - s * dec, ZX: 90 - h,
    P: Hn > 180 ? 360 - Hn : Hn, Z: flip(Zn), X: flip(Xn),
    west: Hn > 0 && Hn < 180,
    degenerate:
      cosd(phi) < SINGULAR ? 'pole-at-zenith'
      : cosd(dec) < SINGULAR ? 'star-at-pole'
      : !azDefined ? 'star-at-zenith'
      : Math.abs(sind(Hn)) < SINGULAR ? 'meridian'
      : 'none',
  };
}

/* ---------- Sun ---------- */

/** Apparent ecliptic longitude of the Sun, low-precision almanac formula (0.01°). d = days from J2000.0. */
export function sunLongitude(d: number): number {
  const g = 357.529 + 0.98560028 * d;
  return norm360(280.459 + 0.98564736 * d + 1.915 * sind(g) + 0.02 * sind(2 * g));
}
/** Day number (from J2000.0) in the 365 days after `from` when the Sun reaches longitude lon. */
export function dayOfSunLongitude(lon: number, from: number): number {
  let d = from + norm360(lon - sunLongitude(from)) / 0.98564736;
  for (let i = 0; i < 6; i++) d += norm180(lon - sunLongitude(d)) / 0.98564736;
  return d;
}

/* ---------- galactic coordinates (IAU 1958 system, J2000) ---------- */
/** The north galactic pole, and the galactic longitude of the north celestial pole. */
export const GALAXY = { ra: 192.85948, dec: 27.12825, ncp: 122.93192 };
export function equToGal(ra: number, dec: number): { l: number; b: number } {
  const { ra: a0, dec: d0, ncp } = GALAXY, x = ra - a0;
  return { b: asind(sind(dec) * sind(d0) + cosd(dec) * cosd(d0) * cosd(x)), l: norm360(ncp - atan2d(cosd(dec) * sind(x), sind(dec) * cosd(d0) - cosd(dec) * sind(d0) * cosd(x))) };
}
export function galToEqu(l: number, b: number): { ra: number; dec: number } {
  const { ra: a0, dec: d0, ncp } = GALAXY, x = ncp - l;
  return { dec: asind(sind(b) * sind(d0) + cosd(b) * cosd(d0) * cosd(x)), ra: norm360(a0 + atan2d(cosd(b) * sind(x), sind(b) * cosd(d0) - cosd(b) * sind(d0) * cosd(x))) };
}
/** Hour angle at which a body of this declination has the altitude h, west of the meridian; null when it never has. */
export function hourAngleAt(h: number, dec: number, phi: number): number | null {
  const c = (sind(h) - sind(phi) * sind(dec)) / (cosd(phi) * cosd(dec));
  return Math.abs(c) > 1 || !Number.isFinite(c) ? null : acosd(c);
}
