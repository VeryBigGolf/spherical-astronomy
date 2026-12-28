import { type AzConvention, cosd, diurnal, type DiurnalStatus, eclToEqu, equToHor, hourAngleAt, norm180, norm360, toConvention } from './sphere';
import type { FormulaId } from '../formulas';

export type QuizKind = 'altitude' | 'azimuth' | 'upper' | 'lower' | 'status' | 'setting' | 'hourangle' | 'sun' | 'twilight';
export const KINDS: { id: QuizKind; label: string }[] = [
  { id: 'hourangle', label: 'Sidereal time and hour angle' },
  { id: 'sun', label: 'Declination of the Sun' },
  { id: 'altitude', label: 'Altitude' },
  { id: 'azimuth', label: 'Azimuth' },
  { id: 'upper', label: 'Upper culmination' },
  { id: 'lower', label: 'Lower culmination' },
  { id: 'setting', label: 'Setting hour angle' },
  { id: 'status', label: 'Circumpolar or not' },
  { id: 'twilight', label: 'Length of twilight' },
];
export interface Question { kind: QuizKind; phi: number; dec: number; H: number; ra: number; /** Longitude of the Sun, when the question is about the Sun. */ lon?: number }

/** What an answer must look like. The page states it before the question is answered, and `mark` uses the same numbers. */
export interface Form { unit: 'deg' | 'hour' | 'min'; /** Digits after the point; none for whole numbers. */ dp: number; ask: string; example: string; /** Correct within this much, and a good estimate within this much. */ exact: number; near: number; rule: string }
const DEG2: Form = { unit: 'deg', dp: 2, ask: 'Degrees, with 2 digits after the point', example: '41.53', exact: 0.05, near: 5, rule: 'Correct within 0.05°. Within 5° is a good estimate.' };
const WHOLE: Form = { unit: 'deg', dp: 0, ask: 'Degrees, a whole number', example: '42', exact: 0.5, near: 5, rule: 'The answer is a whole number. Within 5° is a good estimate.' };
export const FORM: Record<QuizKind, Form | null> = {
  altitude: DEG2, azimuth: DEG2, setting: DEG2, sun: DEG2, upper: WHOLE, lower: WHOLE, status: null,
  hourangle: { unit: 'hour', dp: 0, ask: 'Hours and minutes', example: '6h 20m', exact: 0.25, near: 5, rule: 'The answer is exact, in whole minutes, between 0h and 24h.' },
  twilight: { unit: 'min', dp: 0, ask: 'Minutes, a whole number', example: '95', exact: 1, near: 10, rule: 'Correct within 1 minute. Within 10 minutes is a good estimate.' },
};
/** How to start, and the formulas that the solution stands on. */
export const START: Record<QuizKind, { how: string; formulas: FormulaId[] }> = {
  altitude: { how: 'You know two sides of the triangle PZX, 90° − ϕ and 90° − δ, and the angle H between them. You want the third side, 90° − h.', formulas: ['altitude', 'cosine'] },
  azimuth: { how: 'You want the angle at Z. You know PZ, the angle H, and PX: these are four parts in a row. Then decide from H if X is in the east or in the west.', formulas: ['azimuth', 'four'] },
  upper: { how: 'X is on your meridian, so there is no triangle. Draw the meridian from the side. Mark Z, and the equator at ϕ from it. Then go δ from the equator.', formulas: ['culmination'] },
  lower: { how: 'X is on your meridian, below the pole. Draw the meridian from the side. The pole is ϕ above the horizon, and X is 90° − δ away from it.', formulas: ['culmination'] },
  setting: { how: 'When X sets, h = 0°. So the side ZX is 90°, and the cosine rule gets very short.', formulas: ['rise', 'altitude'] },
  status: { how: 'Find the highest and the lowest altitude of X. Is the lowest one above the horizon? Is the highest one below it?', formulas: ['limits', 'culmination'] },
  hourangle: { how: 'Draw the celestial equator from above the pole. LST is the hour angle of ♈︎. From there go back by α to the east, and you are at X.', formulas: ['lst'] },
  sun: { how: 'The Sun is on the ecliptic. Together with ♈︎ and its foot on the equator it makes a triangle with a right angle. You know λ and ε.', formulas: ['sun', 'right'] },
  twilight: { how: 'Solve the triangle PZS twice: once with ZS = 90° at sunset, and once with ZS = 108° when it is dark. The difference of the two hour angles is the time.', formulas: ['twilight', 'cosine'] },
};
/** What must stay hidden while the question is open, beside altitude and azimuth. */
export const secret = (kind: QuizKind | null) => ({ H: kind === 'hourangle' || kind === 'twilight', dec: kind === 'sun' });
export type Verdict = 'exact' | 'close' | 'wrong';

/** Small seeded generator, so that a question can be reproduced in a test. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random configuration in which the asked quantity exists and is well conditioned. */
export function makeQuestion(kind: QuizKind, rand: () => number): Question {
  const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  if (kind === 'hourangle') { const lst = int(0, 143) * 2.5, ra = int(0, 143) * 2.5; return Math.abs(norm180(lst - ra)) < 10 ? makeQuestion(kind, rand) : { kind, phi: int(20, 55), dec: int(-10, 40), H: norm360(lst - ra), ra }; }
  if (kind === 'sun') { const lon = int(1, 71) * 5; if (lon % 180 === 0) return makeQuestion(kind, rand); const e = eclToEqu(lon, 0); return { kind, phi: int(20, 55), dec: e.dec, ra: e.ra, H: 45, lon }; }
  if (kind === 'twilight') { const phi = int(0, 45) * (rand() < 0.35 ? -1 : 1), dec = int(-23, 23); return hourAngleAt(-18, dec, phi) === null ? makeQuestion(kind, rand) : { kind, phi, dec, ra: int(0, 23) * 15, H: hourAngleAt(0, dec, phi)! }; }
  const target: DiurnalStatus = (['rises-sets', 'circumpolar', 'never-rises'] as const)[int(0, 2)];
  for (;;) {
    const phi = int(12, 68) * (rand() < 0.35 ? -1 : 1);
    const dec = int(-75, 80);
    const H = int(1, 23) * 15;
    const d = diurnal(phi, dec);
    const h = equToHor(H, dec, phi).h;
    if (Math.abs(phi - dec) < 4 || Math.abs(Math.abs(phi + dec) - 90) < 3 || Math.abs(Math.abs(phi - dec) - 90) < 3) continue;
    if (kind === 'status' && d.status !== target) continue;
    if (kind === 'setting' && d.status !== 'rises-sets') continue;
    if (kind === 'altitude' && (h < 5 || H === 180)) continue;
    if (kind === 'azimuth' && (h < 5 || cosd(h) < 0.25 || H === 180)) continue;
    if (kind === 'upper' && d.status === 'never-rises') continue;
    if (kind === 'lower' && d.status !== 'circumpolar') continue;
    return { kind, phi, dec, H, ra: int(0, 23) * 15 };
  }
}

/** Minutes from sunset until the Sun is 18° below the horizon. */
export const twilightMinutes = (q: Question) => (hourAngleAt(-18, q.dec, q.phi)! - hourAngleAt(0, q.dec, q.phi)!) * 4;

export function answerOf(q: Question, conv: AzConvention): number | DiurnalStatus {
  const d = diurnal(q.phi, q.dec), v = equToHor(q.H, q.dec, q.phi);
  switch (q.kind) {
    case 'altitude': return v.h;
    case 'azimuth': return toConvention(v.A, conv);
    case 'upper': return d.upper.h;
    case 'lower': return d.lower.h;
    case 'setting': return d.H0!;
    case 'status': return d.status;
    case 'hourangle': return q.H;
    case 'sun': return q.dec;
    case 'twilight': return twilightMinutes(q);
  }
}

/** How close it is, by the rule in FORM. `slip` names a recognisable mistake. */
export function mark(q: Question, given: number | DiurnalStatus, conv: AzConvention): { verdict: Verdict; error: number | null; slip: string | null } {
  const truth = answerOf(q, conv);
  if (typeof truth === 'string' || typeof given === 'string')
    return { verdict: truth === given ? 'exact' : 'wrong', error: null, slip: null };
  const form = FORM[q.kind]!, round = q.kind === 'azimuth' || q.kind === 'hourangle', diff = round ? Math.abs(norm180(given - truth)) : Math.abs(given - truth);
  const verdict: Verdict = diff <= form.exact + 1e-9 ? 'exact' : diff <= form.near && q.kind !== 'hourangle' ? 'close' : 'wrong';
  let slip: string | null = null;
  if (verdict === 'wrong') {
    const near = (x: number) => (round ? Math.abs(norm180(given - x)) : Math.abs(given - x)) <= 1;
    if (q.kind === 'azimuth') {
      if (near(360 - truth)) slip = 'That is the mirror quadrant. Check the sign of sin H: is X east or west of the meridian?';
      else if (near(truth + 180)) slip = `That azimuth is counted from the ${conv === 'N' ? 'South' : 'North'}. The convention set here starts at ${conv === 'N' ? 'North' : 'South'}.`;
      else if (near(180 - truth)) slip = 'arcsin gives two angles, x and 180° − x. The sine rule alone cannot choose between them.';
    } else if (q.kind === 'hourangle') {
      if (near(-truth)) slip = 'That is α − LST. The hour angle is LST − α, because α is counted the other way.';
      else if (near(truth + 2 * q.ra)) slip = 'You added α. LST is the longer arc: H is what is left when you take α away.';
      else if (near(truth / 15)) slip = 'Check the unit: write hours, for example 6h 20m.';
    } else if (q.kind === 'sun') {
      if (near(-truth)) slip = 'The size is right and the sign is not. From λ = 0° to 180° the Sun is north of the equator, then south.';
    } else if (q.kind === 'twilight') {
      if (near(truth / 4)) slip = 'That is the angle H₂ − H₁ in degrees. One degree is 4 minutes.';
    } else if (q.kind === 'setting') {
      if (near(180 - truth)) slip = 'That is 180° − H₀. The minus sign in cos H₀ = −tan ϕ tan δ was dropped.';
      else if (near(truth / 15)) slip = 'That is H₀ in hours. This answer is in degrees.';
    } else {
      if (near(90 - truth)) slip = 'That is the zenith distance, z = 90° − h.';
      else if (near(-truth)) slip = 'The size is right and the sign is not.';
      else if (q.kind === 'upper' && near(90 - Math.abs(q.phi + q.dec))) slip = 'A sign slipped: use ϕ − δ with both signs kept.';
    }
  }
  return { verdict, error: diff, slip };
}
