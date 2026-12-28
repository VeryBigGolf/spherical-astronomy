import { describe, expect, it } from 'vitest';
import { bowFor, height, onPage, press, unpress } from './page';
import { altazToVec, equatorialBasis, hadecToVec, separation, type Vec3 } from './sphere';

const PHIS = [-90, -72, -48, -10, 0, 10, 23.44, 48, 66, 72, 90];
const len = (p: readonly number[]) => Math.hypot(...p);
const west: Vec3[] = [];
for (let h = -88; h <= 88; h += 4) for (let A = 181; A < 360; A += 3) west.push(altazToVec(h, A));

describe('the page', () => {
  it('leaves the sphere alone at flat = 0 and puts every point in one plane at flat = 1', () => {
    for (const v of west) {
      const p = { side: 1, bow: bowFor(40) };
      press(v, { ...p, flat: 0 }).forEach((x, i) => expect(x).toBeCloseTo(v[i], 12));
      expect(Math.abs(press(v, { ...p, flat: 1 })[0])).toBeLessThan(1e-12);
    }
  });
  it('keeps the meridian true to scale: P stands φ above N, Z is at the top, S is on the right', () => {
    for (const phi of PHIS) {
      const p = { side: 1, bow: bowFor(phi) }, { P } = equatorialBasis(phi), [x, y] = onPage(P, p);
      expect((Math.atan2(y, -x) * 180) / Math.PI).toBeCloseTo(phi, 9);
      expect(onPage([0, 0, 1], p)).toEqual([expect.closeTo(0, 12), expect.closeTo(1, 12)]);
      expect(onPage([0, -1, 0], p)[0]).toBeCloseTo(1, 12);
    }
  });
  it('mirrors for the east page: north on the right', () => {
    expect(onPage([0, 1, 0], { side: -1, bow: bowFor(40) })[0]).toBeCloseTo(1, 12);
    const w = onPage([-1, 0, 0], { side: 1, bow: bowFor(40) }), e = onPage([1, 0, 0], { side: -1, bow: bowFor(40) });
    expect(e[0]).toBeCloseTo(-w[0], 12); expect(e[1]).toBeCloseTo(w[1], 12);
  });
  it('never lets a point cross the rim, and never folds the paper over itself', () => {
    for (const phi of PHIS) {
      const p = { side: 1, bow: bowFor(phi) };
      const f = (s: number, u: number) => onPage([-Math.sqrt(1 - s * s - u * u), -s, u], p);
      for (const v of west) {
        expect(len(onPage(v, p))).toBeLessThanOrEqual(1 + 1e-12);
        const s = -v[1], u = v[2], d = 1e-6;
        if (Math.hypot(s, u) > 0.998) continue;
        const a = f(s + d, u), b = f(s - d, u), c = f(s, u + d), e = f(s, u - d);
        expect((a[0] - b[0]) * (c[1] - e[1]) - (a[1] - b[1]) * (c[0] - e[0])).toBeGreaterThan(0);
      }
    }
  });
  it('draws horizon, equator and parallels so that they end tangent to the rim', () => {
    for (const phi of [10, 48, 72]) for (const dec of [-23.44, 0, 15, 23.44]) for (const H0 of [0, 180]) {
      const p = { side: 1, bow: bowFor(phi) }, at = (H: number) => onPage(hadecToVec(H, dec, phi), p);
      const a = at(H0), b = at(H0 === 0 ? 0.01 : 179.99), t = [b[0] - a[0], b[1] - a[1]];
      expect(Math.abs((t[0] * a[0] + t[1] * a[1]) / len(t))).toBeLessThan(2e-3);
    }
  });
  it('passes horizon, equator and the six-hour circle through the one west point', () => {
    for (const phi of PHIS) {
      const p = { side: 1, bow: bowFor(phi) }, W = onPage([-1, 0, 0], p);
      expect(len(W)).toBeCloseTo(0.3, 12);
      expect(onPage(hadecToVec(90, 0, phi), p)[0]).toBeCloseTo(W[0], 9);
    }
  });
  it('finds the direction under a point of the page', () => {
    for (const phi of [10, 48, -35]) for (const side of [1, -1] as const) {
      const bow = bowFor(phi);
      for (const v of west) {
        const u: Vec3 = side === 1 ? v : [-v[0], v[1], v[2]], q = press(u, { flat: 1, side, bow });
        const back = unpress(-q[1], q[2], side, bow);
        expect(height(back, side)).toBeGreaterThanOrEqual(0);
        expect(Math.hypot(...press(back, { flat: 1, side, bow }).map((x, i) => x - q[i]))).toBeLessThan(1e-9);
        if (Math.abs(v[0]) > 0.02) expect(separation(back, u)).toBeLessThan(1e-6);
      }
    }
  });
});
