import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { deriveMount } from './astro/mountMath';
import { read, solve } from './astro/mount';
import { altazToVec, equToHor, hadecToVec, hourAngle } from './astro/sphere';
import { act, mountOf, useStore } from './store';
import { showOf, topicOf, TOPICS } from './topics';

const at = (topic: (typeof TOPICS)[number]['id'], step: number) => { act.learn(topic, step); return useStore.getState(); };

describe('topics', () => {
  it('start with few lines and never leave a slider without the thing it moves', () => {
    for (const t of TOPICS) t.steps.forEach((s, i) => {
      const show = showOf(at(t.id, i));
      if (i === 0) expect(s.knobs.length, `${t.name}: first step`).toBeLessThanOrEqual(2);
      if (s.knobs.some((k) => ['h', 'A', 'dec', 'H'].includes(k))) expect(show.object || show.bare, `${t.name} ${i + 1}: X`).toBe(true);
      if (s.knobs.some((k) => ['tilt', 'toward', 'twist'].includes(k))) expect(show.mount, `${t.name} ${i + 1}: telescope`).toBeGreaterThan(0);
      expect(s.say).not.toMatch(/φ|[♈♎☉](?!\uFE0E)/);
    });
  });
  it('the special tilt turns the dials into hour angle and declination, north and south', () => {
    for (const phi of [-70, -33, 12, 40, 80]) for (const dec of [-50, 5, 60]) for (const H of [20, 130, 290]) {
      at('mount', topicOf('mount').steps.length - 1); act.set({ phi });
      const d = read(hadecToVec(H, dec, phi), mountOf(useStore.getState()).base);
      expect(d.h).toBeCloseTo(phi < 0 ? -dec : dec, 6);
      expect(Math.cos(((d.A - (phi < 0 ? -H : H)) * Math.PI) / 180)).toBeCloseTo(1, 9);
    }
  });
  it('Vega from 15° N at LST 21h17m agrees with the solution by hand', () => {
    const p = equToHor(hourAngle(319.25, 279.25), 38.8, 15);
    expect(p.h).toBeCloseTo(47.63, 1); expect(p.A).toBeCloseTo(311.98, 1);
  });
  it('the working of the leaning telescope compiles, singular cases included', () => {
    for (const tilt of [0, 25, 90, 180]) for (const toward of [0, 200]) for (const h of [-90, 0, 41, 90]) for (const A of [0, 200, 260]) {
      const p = { tilt, toward, twist: 30 }; act.mode('explore'); act.set({ mount: p });
      const base = mountOf(useStore.getState()).base, dial = read(altazToVec(h, A), base), dial2 = read(altazToVec(20, 100), base);
      const hints = [{ sky: { h, A }, dial }, { sky: { h: 20, A: 100 }, dial: dial2 }] as [Parameters<typeof solve>[0], Parameters<typeof solve>[1]];
      for (const x of [null, { hints, out: solve(...hints) }]) for (const s of deriveMount(p, { h, A }, dial, x)) for (const tex of [s.tex, ...s.steps.map((q) => q.tex)]) {
        expect(tex).not.toMatch(/NaN|Infinity|undefined|null/);
        katex.renderToString(tex, { throwOnError: true, trust: true, strict: false });
      }
    }
  });
});
