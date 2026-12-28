import { type AzConvention, cosd, diurnal, type DiurnalStatus, equToHor, norm180, toConvention } from './sphere';

export type QuizKind = 'altitude' | 'azimuth' | 'upper' | 'lower' | 'status' | 'setting';
export const KINDS: { id: QuizKind; label: string }[] = [
  { id: 'altitude', label: 'Altitude' },
  { id: 'azimuth', label: 'Azimuth' },
  { id: 'upper', label: 'Upper culmination' },
  { id: 'lower', label: 'Lower culmination' },
  { id: 'setting', label: 'Setting hour angle' },
  { id: 'status', label: 'Circumpolar or not' },
];
export interface Question { kind: QuizKind; phi: number; dec: number; H: number; ra: number }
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

export function answerOf(q: Question, conv: AzConvention): number | DiurnalStatus {
  const d = diurnal(q.phi, q.dec), v = equToHor(q.H, q.dec, q.phi);
  switch (q.kind) {
    case 'altitude': return v.h;
    case 'azimuth': return toConvention(v.A, conv);
    case 'upper': return d.upper.h;
    case 'lower': return d.lower.h;
    case 'setting': return d.H0!;
    case 'status': return d.status;
  }
}

/** Within 0.5° counts as computed, within 5° as a good estimate. `slip` names a recognisable mistake. */
export function mark(q: Question, given: number | DiurnalStatus, conv: AzConvention): { verdict: Verdict; error: number | null; slip: string | null } {
  const truth = answerOf(q, conv);
  if (typeof truth === 'string' || typeof given === 'string')
    return { verdict: truth === given ? 'exact' : 'wrong', error: null, slip: null };
  const diff = q.kind === 'azimuth' ? Math.abs(norm180(given - truth)) : Math.abs(given - truth);
  const verdict: Verdict = diff <= 0.5 ? 'exact' : diff <= 5 ? 'close' : 'wrong';
  let slip: string | null = null;
  if (verdict === 'wrong') {
    const near = (x: number) => (q.kind === 'azimuth' ? Math.abs(norm180(given - x)) : Math.abs(given - x)) <= 1;
    if (q.kind === 'azimuth') {
      if (near(360 - truth)) slip = 'That is the mirror quadrant. Check the sign of sin H: is X east or west of the meridian?';
      else if (near(truth + 180)) slip = `That azimuth is counted from the ${conv === 'N' ? 'South' : 'North'}. The convention set here starts at ${conv === 'N' ? 'North' : 'South'}.`;
      else if (near(180 - truth)) slip = 'arcsin gives two angles, x and 180° − x. The sine rule alone cannot choose between them.';
    } else if (q.kind === 'setting') {
      if (near(180 - truth)) slip = 'That is 180° − H₀. The minus sign in cos H₀ = −tan φ tan δ was dropped.';
      else if (near(truth / 15)) slip = 'That is H₀ in hours. This answer is in degrees.';
    } else {
      if (near(90 - truth)) slip = 'That is the zenith distance, z = 90° − h.';
      else if (near(-truth)) slip = 'The size is right and the sign is not.';
      else if (q.kind === 'upper' && near(90 - Math.abs(q.phi + q.dec))) slip = 'A sign slipped: use φ − δ with both signs kept.';
    }
  }
  return { verdict, error: diff, slip };
}
