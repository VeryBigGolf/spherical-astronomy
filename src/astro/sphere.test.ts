import { describe, expect, it } from 'vitest';
import * as S from './sphere';
import { deg, hms, parseAngle } from './format';

const TOL = 1e-6;
const angDiff = (a: number, b: number) => Math.abs(S.norm180(a - b));
const range = (a: number, b: number, s: number) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
const PHI = [...range(-90, 90, 7.5), -89.9999, -66.5607, -23.4393, -1e-7, 1e-7, 13.7563, 23.4393, 51.4779, 66.5607, 89.9999];
const DEC = [...range(-90, 90, 7.5), -89.999, -23.4393, 1e-7, 23.4393, 38.7837, 89.2641];
const HA = [...range(0, 352.5, 7.5), 1e-6, 179.999999, 180.000001, 359.999999];
const grid = (f: (phi: number, dec: number, H: number) => void) => { for (const p of PHI) for (const d of DEC) for (const H of HA) f(p, d, H); };

describe('basis', () => {
  it('is right-handed: E x N = Up, and W x Q = P at every latitude', () => {
    expect(S.cross(S.EAST, S.NORTH)).toEqual(S.ZENITH);
    for (const phi of PHI) {
      const { P, Q, W } = S.equatorialBasis(phi);
      expect(S.separation(S.cross(W, Q), P)).toBeLessThan(TOL);
    }
  });
  it('puts the pole at altitude φ, and the star west of the meridian for 0 < H < 180', () => {
    for (const phi of PHI) expect(S.vecToAltaz(S.equatorialBasis(phi).P).h).toBeCloseTo(phi, 9);
    expect(S.equToHor(90, 0, 40).A).toBeCloseTo(270, 9);
    expect(S.equToHor(270, 0, 40).A).toBeCloseTo(90, 9);
  });
});

describe('round trips agree within 1e-6 degrees', () => {
  it('equatorial -> horizontal -> equatorial, every quadrant, both hemispheres, transits included', () => {
    let worst = 0, n = 0;
    grid((phi, dec, H) => {
      const hor = S.equToHor(H, dec, phi);
      const back = S.horToEqu(hor.h, hor.A, phi);
      worst = Math.max(worst, Math.abs(back.dec - dec), S.separation(S.hadecToVec(H, dec, phi), S.hadecToVec(back.H, back.dec, phi)));
      if (S.cosd(dec) > 1e-5) worst = Math.max(worst, angDiff(back.H, H));
      n++;
    });
    expect(n).toBeGreaterThan(50000);
    expect(worst).toBeLessThan(TOL);
  });
  it('horizontal -> equatorial -> horizontal, horizon crossings included', () => {
    let worst = 0;
    for (const phi of PHI) for (const h of [...range(-90, 90, 7.5), 1e-7, -1e-7]) for (const A of range(0, 352.5, 7.5)) {
      const e = S.horToEqu(h, A, phi), b = S.equToHor(e.H, e.dec, phi);
      worst = Math.max(worst, Math.abs(b.h - h), S.separation(S.altazToVec(h, A), S.altazToVec(b.h, b.A)));
      if (S.cosd(h) > 1e-5) worst = Math.max(worst, angDiff(b.A, A));
    }
    expect(worst).toBeLessThan(TOL);
  });
  it('equatorial -> ecliptic -> equatorial', () => {
    let worst = 0;
    for (const ra of range(0, 345, 15)) for (const dec of DEC) {
      const e = S.equToEcl(ra, dec), b = S.eclToEqu(e.lon, e.lat);
      worst = Math.max(worst, Math.abs(b.dec - dec), S.cosd(dec) > 1e-5 ? angDiff(b.ra, ra) : 0);
    }
    expect(worst).toBeLessThan(TOL);
  });
  it('N- and S-origin azimuths invert each other', () => {
    for (const A of range(0, 350, 10)) expect(S.fromConvention(S.toConvention(A, 'S'), 'S')).toBeCloseTo(A, 9);
    expect(S.toConvention(180, 'S')).toBe(0);
    expect(S.toConvention(270, 'S')).toBe(90);
  });
});

describe('textbook formulas agree with the vectors', () => {
  it('cosine rule and four-parts formula', () => {
    let wh = 0, wa = 0, wf = 0;
    grid((phi, dec, H) => {
      const v = S.equToHor(H, dec, phi);
      wh = Math.max(wh, Math.abs(S.altitudeCosine(H, dec, phi) - v.h));
      const f = S.azimuthFourParts(H, dec, phi);
      if (f !== null && S.cosd(v.h) > 1e-4) wf = Math.max(wf, angDiff(f, v.A));
      // acos is ill-conditioned on the meridian (error ~ sqrt(machine epsilon)), so test it off the meridian
      const a = S.azimuthCosine(H, dec, phi);
      if (a !== null && Math.abs(S.sind(H)) > 0.01 && S.cosd(phi) > 0.01 && S.cosd(v.h) > 0.01 && S.cosd(dec) > 0.01) wa = Math.max(wa, angDiff(a, v.A));
    });
    expect(wh).toBeLessThan(2e-6);
    expect(wf).toBeLessThan(TOL);
    expect(wa).toBeLessThan(TOL);
  });
  it('PZX sides and angles satisfy cosine and sine rules for both choices of P', () => {
    grid((phi, dec, H) => {
      for (const pole of ['NCP', 'SCP'] as const) {
        const t = S.pzxTriangle(phi, dec, H, pole);
        const { cosd: c, sind: s } = S;
        expect(Math.abs(c(t.ZX) - (c(t.PZ) * c(t.PX) + s(t.PZ) * s(t.PX) * c(t.P)))).toBeLessThan(1e-9);
        if (t.Z !== null && t.X !== null) {
          expect(Math.abs(s(t.ZX) * s(t.Z) - s(t.PX) * s(t.P))).toBeLessThan(1e-7);
          expect(Math.abs(s(t.ZX) * s(t.X) - s(t.PZ) * s(t.P))).toBeLessThan(1e-7);
          expect(Math.abs(c(t.PX) - (c(t.ZX) * c(t.PZ) + s(t.ZX) * s(t.PZ) * c(t.Z)))).toBeLessThan(1e-7);
          expect(Math.abs(c(t.PZ) - (c(t.ZX) * c(t.PX) + s(t.ZX) * s(t.PX) * c(t.X)))).toBeLessThan(1e-7);
        }
      }
    });
  });
});

describe('diurnal motion', () => {
  it('rises and sets exactly on the horizon at H0 and the predicted azimuth', () => {
    for (const phi of PHI) for (const dec of DEC) {
      const d = S.diurnal(phi, dec);
      expect(S.equToHor(0, dec, phi).h).toBeCloseTo(d.upper.h, 6);
      expect(S.equToHor(180, dec, phi).h).toBeCloseTo(d.lower.h, 6);
      if (d.status !== 'rises-sets') continue;
      if (Math.abs(d.cosH0!) > 0.99999999) continue;
      const set = S.equToHor(d.H0!, dec, phi), rise = S.equToHor(-d.H0!, dec, phi);
      expect(Math.abs(set.h)).toBeLessThan(TOL);
      expect(Math.abs(rise.h)).toBeLessThan(TOL);
      if (S.cosd(phi) > 1e-3) { expect(angDiff(set.A, d.setAz!)).toBeLessThan(TOL); expect(angDiff(rise.A, d.riseAz!)).toBeLessThan(TOL); }
    }
  });
  it('classifies the boundary cases', () => {
    expect(S.diurnal(40, 50)).toMatchObject({ status: 'circumpolar', grazes: true });
    expect(S.diurnal(40, -50)).toMatchObject({ status: 'never-rises', grazes: true });
    expect(S.diurnal(-40, -50)).toMatchObject({ status: 'circumpolar', grazes: true });
    expect(S.diurnal(-40, 50)).toMatchObject({ status: 'never-rises', grazes: true });
    expect(S.diurnal(40, 49.99).status).toBe('rises-sets');
    expect(S.diurnal(90, 10)).toMatchObject({ status: 'circumpolar', grazes: false, cosH0: null });
    expect(S.diurnal(-90, 10).status).toBe('never-rises');
    expect(S.diurnal(90, 0)).toMatchObject({ status: 'circumpolar', grazes: true });
    expect(S.diurnal(0, 60).hoursUp).toBeCloseTo(12, 12);
  });
  it('culminates on the correct side of the zenith', () => {
    expect(S.diurnal(40, 20).upper).toEqual({ h: 70, A: 180 });
    expect(S.diurnal(40, 60).upper).toEqual({ h: 70, A: 0 });
    expect(S.diurnal(-34, -60).upper).toEqual({ h: 64, A: 180 });
    expect(S.diurnal(15, 15).upper).toEqual({ h: 90, A: null });
  });
  it('prime vertical and greatest elongation', () => {
    const pv = S.primeVerticalCrossing(40, 20)!;
    const v = S.equToHor(pv.H, 20, 40);
    expect(v.A).toBeCloseTo(270, 8); expect(v.h).toBeCloseTo(pv.h, 8);
    expect(S.primeVerticalCrossing(20, 40)).toBeNull();
    const el = S.greatestElongation(30, 60)!;
    expect(S.parallactic(el.H, 60, 30)).toBeCloseTo(90, 8);
  });
});

describe('singularities never leak NaN', () => {
  it('at both poles, zenith, meridian and celestial poles', () => {
    for (const phi of [-90, 0, 90]) for (const dec of [-90, 0, 90, phi]) for (const H of [0, 90, 180, 270]) {
      const vals = [S.equToHor(H, dec, phi).h, S.equToHor(H, dec, phi).A, ...Object.values(S.pzxTriangle(phi, dec, H)), S.altitudeCosine(H, dec, phi), S.parallactic(H, dec, phi), S.azimuthFourParts(H, dec, phi), S.azimuthCosine(H, dec, phi)];
      for (const x of vals) if (typeof x === 'number') expect(Number.isFinite(x)).toBe(true);
    }
    expect(S.pzxTriangle(15, 15, 0).degenerate).toBe('star-at-zenith');
    expect(S.pzxTriangle(90, 15, 40).degenerate).toBe('pole-at-zenith');
    expect(S.pzxTriangle(40, 15, 0).degenerate).toBe('meridian');
    expect(S.asind(1.0000000002)).toBe(90);
  });
});

describe('independent check values', () => {
  it('Meeus, Astronomical Algorithms, example 13.b: Venus from Washington', () => {
    // H = 64.352133, dec = -6.719892, phi = 38.921389 -> A(south) = 68.0337, h = 15.1249
    const v = S.equToHor(64.352133, -6.719892, 38.92138889);
    expect(S.toConvention(v.A, 'S')).toBeCloseTo(68.0337, 3);
    expect(v.h).toBeCloseTo(15.1249, 3);
  });
  it('Meeus example 13.a: Pollux to ecliptic', () => {
    const e = S.equToEcl(116.328942, 28.026183, 23.4392911);
    expect(e.lon).toBeCloseTo(113.21563, 4);
    expect(e.lat).toBeCloseTo(6.68417, 4);
  });
  it('Sun: June solstice 2026 is on 21 June', () => {
    const day0 = (Date.UTC(2026, 0, 1) - Date.UTC(2000, 0, 1, 12)) / 864e5;
    const t = new Date(Date.UTC(2000, 0, 1, 12) + S.dayOfSunLongitude(90, day0) * 864e5);
    expect(t.toISOString().slice(0, 10)).toBe('2026-06-21');
  });
});

describe('reading and writing angles', () => {
  it('parses what students type', () => {
    expect(parseAngle('-16 42 58')).toBeCloseTo(-16.716111, 6);
    expect(parseAngle('−0 30')).toBeCloseTo(-0.5, 9);
    expect(parseAngle('6h45m09s')).toBeCloseTo(101.2875, 6);
    expect(parseAngle('6h 45m 9s')).toBeCloseTo(101.2875, 6);
    expect(parseAngle('6:45', 'hour')).toBeCloseTo(101.25, 9);
    expect(parseAngle('6.75', 'hour')).toBeCloseTo(101.25, 9);
    expect(parseAngle("38°55'17\"")).toBeCloseTo(38.921389, 5);
    expect(parseAngle('33 51 S')).toBeCloseTo(-33.85, 9);
    for (const bad of ['', 'abc', '12 75', '1 2 3 4', '1.2.3', '-']) expect(parseAngle(bad)).toBeNull();
  });
  it('writes without -0 and carries the 60th second', () => {
    expect(deg(-0.001, 2)).toBe('0.00°');
    expect(hms(359.9999)).toBe('00h 00m 00s');
    expect(hms(101.2875)).toBe('06h 45m 09s');
  });
});
