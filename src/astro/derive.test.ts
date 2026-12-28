import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { azimuthFromAngle, derive } from './derive';
import { equToHor, norm180, pzxTriangle, toConvention } from './sphere';

describe('derivations', () => {
  it('turns the interior angle at Z into the displayed azimuth, for every convention, pole and side', () => {
    for (const phi of [-60, -20, 5, 40, 80]) for (const dec of [-55, -10, 20, 70]) for (let H = 5; H < 360; H += 10) {
      const A = equToHor(H, dec, phi).A;
      for (const az of ['N', 'S'] as const) for (const pole of ['NCP', 'SCP'] as const) {
        const t = pzxTriangle(phi, dec, H, pole);
        expect(Math.abs(norm180(azimuthFromAngle(az, pole, t.west, t.Z!) - toConvention(A, az)))).toBeLessThan(1e-6);
      }
    }
  });
  it('compiles in KaTeX everywhere, singular cases included, with no NaN or Infinity', () => {
    for (const phi of [-90, -40, 0, 15, 40, 90]) for (const dec of [-90, -50, 0, 15, 50, 90]) for (const lst of [0, 40, 180, 300])
      for (const az of ['N', 'S'] as const) for (const pole of ['NCP', 'SCP'] as const) for (const sun of [false, true])
        for (const s of derive({ phi, dec, ra: 0, lst, az, pole, sun })) for (const tex of [s.tex, ...s.steps.map((x) => x.tex)]) {
          expect(tex).not.toMatch(/NaN|Infinity|undefined|null/);
          katex.renderToString(tex, { throwOnError: true, trust: true, strict: false });
        }
  }, 60000);
});
