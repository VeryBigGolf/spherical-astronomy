import { describe, expect, it } from 'vitest';
import { answerOf, KINDS, makeQuestion, mark, rng } from './quiz';
import { diurnal, equToHor, toConvention } from './sphere';

describe('quiz', () => {
  it('makes 200 valid questions of each kind, and accepts its own answers', () => {
    const r = rng(7);
    for (const { id } of KINDS) for (let i = 0; i < 200; i++) {
      const q = makeQuestion(id, r);
      for (const c of ['N', 'S'] as const) {
        const a = answerOf(q, c);
        if (typeof a === 'number') expect(Number.isFinite(a)).toBe(true);
        expect(mark(q, a, c).verdict).toBe('exact');
      }
    }
  });
  it('asks about each diurnal status', () => {
    const r = rng(1), seen = new Set<string>();
    for (let i = 0; i < 60; i++) { const q = makeQuestion('status', r); seen.add(diurnal(q.phi, q.dec).status); }
    expect(seen.size).toBe(3);
  });
  it('names the usual slips', () => {
    const q = { kind: 'azimuth' as const, phi: 40, dec: 20, H: 45, ra: 0 };
    const A = equToHor(45, 20, 40).A;
    expect(mark(q, 360 - A, 'N').slip).toMatch(/mirror/);
    expect(mark(q, toConvention(A, 'S'), 'N').slip).toMatch(/South/);
    expect(mark(q, A + 4, 'N').verdict).toBe('close');
    expect(mark({ ...q, H: 60, kind: 'altitude' }, 90 - equToHor(60, 20, 40).h, 'N').slip).toMatch(/zenith distance/);
  });
});
