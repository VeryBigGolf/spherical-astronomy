import { describe, expect, it } from 'vitest';
import { baseOf, dialAltitude, dialAzimuth, point, postureOf, read, solve } from './mount';
import { altazToVec, cross, dot, hadecToVec, norm180, separation } from './sphere';

const POSTURES = [{ tilt: 0, toward: 0, twist: 0 }, { tilt: 20, toward: 135, twist: 0 }, { tilt: 35, toward: 250, twist: 70 }, { tilt: 5, toward: 10, twist: 300 }, { tilt: 88, toward: 330, twist: 181 }];
const STARS = [[41, 260], [10, 20], [65, 135], [-12, 200], [80, 310]];

describe('a telescope on a tilted base', () => {
  it('is a rigid right-handed frame that leans by the tilt toward the given azimuth', () => {
    for (const p of POSTURES) {
      const b = baseOf(p);
      expect(dot(cross(b.E, b.N), b.Z)).toBeCloseTo(1, 12);
      expect(separation(b.Z, [0, 0, 1])).toBeCloseTo(p.tilt, 9);
      if (p.tilt) expect(separation(b.Z, altazToVec(90 - p.tilt, p.toward))).toBeLessThan(1e-7);
    }
  });
  it('agrees with the sky when the base is level, and shifts only the azimuth when it is twisted', () => {
    expect(read(altazToVec(41, 260), baseOf(POSTURES[0]))).toEqual({ h: expect.closeTo(41, 9), A: expect.closeTo(260, 9) });
    expect(read(altazToVec(41, 260), baseOf({ tilt: 0, toward: 0, twist: 30 }))).toEqual({ h: expect.closeTo(41, 9), A: expect.closeTo(230, 9) });
  });
  it('reads a star due downhill higher by exactly the tilt', () => {
    const r = read(altazToVec(30, 135), baseOf({ tilt: 20, toward: 135, twist: 0 }));
    expect(r.h).toBeCloseTo(50, 9); expect(r.A).toBeCloseTo(135, 9);
  });
  it('gives the same numbers by vectors and by the triangle Z Z′ X', () => {
    for (const p of POSTURES) for (const [h, A] of STARS) {
      const r = read(altazToVec(h, A), baseOf(p)), t = dialAzimuth(h, A, p);
      expect(dialAltitude(h, A, p)).toBeCloseTo(r.h, 6);
      expect(Math.abs(norm180(t.A - r.A))).toBeLessThan(1e-6);
    }
  });
  it('goes from dial to sky and back', () => {
    for (const p of POSTURES) for (const [h, A] of STARS) expect(separation(point(read(altazToVec(h, A), baseOf(p)), baseOf(p)), altazToVec(h, A))).toBeLessThan(1e-7);
  });
  it('finds the posture again from two stars', () => {
    for (const p of POSTURES) for (const [i, j] of [[0, 1], [1, 2], [3, 4]]) {
      const b = baseOf(p), hint = (k: number) => ({ sky: { h: STARS[k][0], A: STARS[k][1] }, dial: read(altazToVec(STARS[k][0], STARS[k][1]), b) });
      const s = solve(hint(i), hint(j))!;
      expect(s.posture.tilt).toBeCloseTo(p.tilt, 6);
      if (p.tilt) { expect(Math.abs(norm180(s.posture.toward - p.toward))).toBeLessThan(1e-5); expect(Math.abs(norm180(s.posture.twist - p.twist))).toBeLessThan(1e-5); }
      expect(s.apart[0]).toBeCloseTo(s.apart[1], 8);
      expect(postureOf(s.base).tilt).toBeCloseTo(p.tilt, 6);
    }
  });
  it('refuses two stars in one place, and shows when the readings do not fit', () => {
    const a = { sky: { h: 30, A: 40 }, dial: { h: 20, A: 10 } };
    expect(solve(a, a)).toBeNull();
    const bad = solve(a, { sky: { h: 60, A: 200 }, dial: { h: 25, A: 60 } })!;
    expect(Math.abs(bad.apart[0] - bad.apart[1])).toBeGreaterThan(5);
  });
});

describe('an equatorial mount', () => {
  it('is a base leaned onto the pole: the dials then show declination and hour angle', () => {
    for (const phi of [15, 40, 66]) for (const [dec, H] of [[20, 40], [-10, 300], [70, 185]]) {
      const r = read(hadecToVec(H, dec, phi), baseOf({ tilt: 90 - phi, toward: 0, twist: 180 }));
      expect(r.h).toBeCloseTo(dec, 9); expect(Math.abs(norm180(r.A - H))).toBeLessThan(1e-9);
      const s = read(hadecToVec(H, -dec, -phi), baseOf({ tilt: 90 - phi, toward: 180, twist: 0 }));
      expect(s.h).toBeCloseTo(dec, 9); expect(Math.abs(norm180(s.A + H))).toBeLessThan(1e-9);
    }
  });
});
