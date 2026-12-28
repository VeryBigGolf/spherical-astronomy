import { describe, expect, it } from 'vitest';
import { bowFor, type Frame, frameFor, height, onPage, press, unpress } from './page';
import { altazToVec, dot, equatorialBasis, hadecToVec, scale, separation, type Vec3 } from './sphere';

const PHIS = [-90, -72, -48, -10, 0, 10, 23.44, 48, 66, 72, 90];
const VIEWS: [number, number][] = [[270, 0], [90, 0], [285, 24], [200, 12], [180, 0], [0, 35], [317, -20], [90, 89.9], [143, 61], [268, 3]];
const len = (p: readonly number[]) => Math.hypot(...p);
const all: Vec3[] = [];
for (let h = -88; h <= 88; h += 8) for (let A = 1; A < 360; A += 7) all.push(altazToVec(h, A));
const page = (phi: number, az: number, alt: number, lean = 0) => { const frame = frameFor(az, alt, phi, lean); return { frame, bow: bowFor(phi, frame) }; };
const near = (f: Frame) => all.filter((v) => height(v, f) > 0.01);

describe('the page, from any direction', () => {
  it('uses a right-handed frame with the zenith up, or the pole up when it leans', () => {
    for (const [az, alt] of VIEWS) for (const lean of [0, 1]) {
      const f = frameFor(az, alt, 35, lean), up: Vec3 = lean ? equatorialBasis(35).P : [0, 0, 1];
      for (const [a, b] of [[f.n, f.r], [f.r, f.u], [f.u, f.n]]) expect(dot(a, b)).toBeCloseTo(0, 12);
      for (const a of [f.n, f.r, f.u]) expect(len(a)).toBeCloseTo(1, 12);
      expect(dot(up, f.r)).toBeCloseTo(0, 12);
      expect(dot(up, f.u)).toBeGreaterThan(0);
    }
  });
  it('leaves the sphere alone at flat = 0 and puts every point in the page at flat = 1', () => {
    for (const [az, alt] of VIEWS) {
      const p = page(40, az, alt);
      for (const v of all) {
        press(v, { ...p, flat: 0 }).forEach((x, i) => expect(x).toBeCloseTo(v[i], 12));
        expect(Math.abs(dot(press(v, { ...p, flat: 1 }), p.frame.n))).toBeLessThan(1e-12);
      }
    }
  });
  it('from the west keeps the meridian true to scale: P stands ϕ above N, Z is at the top, S is on the right', () => {
    for (const phi of PHIS) {
      const p = page(phi, 270, 0), [x, y] = onPage(equatorialBasis(phi).P, p);
      expect((Math.atan2(y, -x) * 180) / Math.PI).toBeCloseTo(phi, 9);
      expect(onPage([0, 0, 1], p)).toEqual([expect.closeTo(0, 12), expect.closeTo(1, 12)]);
      expect(onPage([0, -1, 0], p)[0]).toBeCloseTo(1, 12);
      expect(len(onPage([-1, 0, 0], p))).toBeCloseTo(0.3, 12);
    }
  });
  it('mirrors from the east: north on the right', () => {
    expect(onPage([0, 1, 0], page(40, 90, 0))[0]).toBeCloseTo(1, 12);
    const w = onPage([-1, 0, 0], page(40, 270, 0)), e = onPage([1, 0, 0], page(40, 90, 0));
    expect(e[0]).toBeCloseTo(-w[0], 12); expect(e[1]).toBeCloseTo(w[1], 12);
  });
  it('is the plain view from that corner once horizon and equator are open by themselves', () => {
    const p = page(40, 215, 26); // P·n = -0.21, Z·n = 0.44
    expect(len(p.bow)).toBe(0);
    for (const v of all) expect(onPage(v, p)[0]).toBeCloseTo(dot(v, p.frame.r), 12);
  });
  it('changes without a jump while the reader walks around', () => {
    for (const phi of [0.5, 13.7, 48, 88]) for (const alt of [-12, 0, 10, 45]) for (let az = 0; az < 360; az += 1) {
      const a = page(phi, az, alt).bow, b = page(phi, az + 1, alt).bow, c = page(phi, az, alt + 1).bow;
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.04);
      expect(Math.hypot(a[0] - c[0], a[1] - c[1])).toBeLessThan(0.05);
    }
  });
  it('never lets a point cross the rim, and never folds the paper over itself', () => {
    for (const phi of PHIS) for (const [az, alt] of VIEWS) {
      const p = page(phi, az, alt), { r, u, n } = p.frame;
      const f = (x: number, y: number) => { const w = Math.sqrt(1 - x * x - y * y), v = [0, 1, 2].map((i) => x * r[i] + y * u[i] + w * n[i]) as Vec3; return onPage(v, p); };
      for (const v of near(p.frame)) {
        expect(len(onPage(v, p))).toBeLessThanOrEqual(1 + 1e-12);
        const x = dot(v, r), y = dot(v, u), d = 1e-6;
        if (Math.hypot(x, y) > 0.998) continue;
        const a = f(x + d, y), b = f(x - d, y), c = f(x, y + d), e = f(x, y - d);
        expect((a[0] - b[0]) * (c[1] - e[1]) - (a[1] - b[1]) * (c[0] - e[0])).toBeGreaterThan(0);
      }
    }
  });
  it('draws horizon, equator and parallels so that they end tangent to the rim', () => {
    for (const phi of [10, 48, 72]) for (const dec of [-23.44, 0, 15, 23.44]) for (const H0 of [0, 180]) {
      const p = page(phi, 270, 0), at = (H: number) => onPage(hadecToVec(H, dec, phi), p);
      const a = at(H0), b = at(H0 === 0 ? 0.01 : 179.99), t = [b[0] - a[0], b[1] - a[1]];
      expect(Math.abs((t[0] * a[0] + t[1] * a[1]) / len(t))).toBeLessThan(2e-3);
    }
  });
  it('finds the direction under a point of the page', () => {
    for (const phi of [10, 48, -35]) for (const [az, alt] of VIEWS) for (const lean of [0, 1]) {
      const p = page(phi, az, alt, lean);
      for (const v of near(p.frame)) {
        const back = unpress(...onPage(v, p), p.frame, p.bow);
        expect(separation(back, v)).toBeLessThan(1e-5);
        expect(len(scale(back, 1))).toBeCloseTo(1, 9);
      }
    }
  });
});
