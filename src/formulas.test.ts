import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { deriveTwilight } from './astro/derive';
import type { Drawing } from './astro/drawing';
import { equToEcl, equToGal, galToEqu, hourAngleAt, equToHor, separation } from './astro/sphere';
import { FORMULAS, formulaOf, startValues, type Values } from './formulas';
import { bare, drawingOf, twilightOf } from './lessons';
import { act, useStore } from './store';
import { TOPICS, topicOf } from './topics';
import { wordDrawing } from './ui/Meanings';
import { WORDS } from './words';

const tex = (t: string) => { expect(t).not.toMatch(/NaN|Infinity|undefined|null/); katex.renderToString(t, { throwOnError: true, trust: true, strict: false }); };
const sound = (d: Drawing, where: string) => {
  const all = [...d.lines.flatMap((l) => l.p), ...d.points.map((p) => p.at), ...d.areas.flatMap((a) => a.tri ?? a.edge!), ...d.names.flatMap((n) => (Array.isArray(n.at[0]) ? n.at : [n.at]) as number[][])];
  expect(all.length, where).toBeGreaterThan(0);
  for (const v of all) expect(v.length === 3 && v.every(Number.isFinite), where).toBe(true);
  d.names.forEach((n) => n.tex && tex(n.tex));
};
/** The start, both ends of every slider, and all the corners of up to four of them. */
const cases = (id: string): Values[] => { const f = formulaOf(id)!; let out: Values[] = [{}]; for (const v of f.vars) out = out.flatMap((o) => [v.min, v.at, v.max].map((x) => ({ ...o, [v.id]: x }))); return [startValues(f), ...out]; };
const words = (s: string) => { expect(s).not.toMatch(/φ|[♈♎☉](?!\uFE0E)|—/); };

describe('formulas', () => {
  it('every formula agrees with the geometry, over the whole range of its sliders', () => {
    for (const f of FORMULAS) for (const v of cases(f.id)) for (const c of f.check(v)) expect(Math.abs(c.left - c.right), `${f.id}, ${c.name}, ${JSON.stringify(v)}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(c.left)));
  });
  it('every proof draws and compiles', () => {
    for (const f of FORMULAS) { f.tex.forEach(tex); [f.use, f.from, f.note ?? ''].forEach(words); f.proof.forEach((p, i) => { words(p.say); if (p.tex) tex(p.tex); for (const v of cases(f.id)) sound(p.draw(v), `${f.id} ${i + 1}`); }); }
  });
  it('uses only what was proved before it, in the order that was asked for', () => {
    const at = (id: string) => FORMULAS.findIndex((f) => f.id === id);
    for (const f of FORMULAS) for (const n of f.needs ?? []) expect(at(n), `${f.id} needs ${n}`).toBeLessThan(at(f.id));
    expect(at('cosine')).toBeLessThan(at('four')); expect(at('sine')).toBeLessThan(at('four')); expect(at('four')).toBeLessThan(at('axes'));
    expect(new Set(FORMULAS.map((f) => f.id)).size).toBe(FORMULAS.length);
  });
  it('links lead to a place that exists', () => {
    for (const f of FORMULAS) if (f.see) expect(topicOf(f.see[0]).steps[f.see[1]], f.id).toBeDefined();
    for (const w of WORDS) { expect(topicOf(w.topic[0]).steps[w.topic[1]], w.id).toBeDefined(); w.formulas?.forEach((x) => expect(formulaOf(x), w.id).not.toBeNull()); words(w.what + (w.so ?? '')); sound(wordDrawing(w.id), w.id); expect(wordDrawing(w.id).lines.length + wordDrawing(w.id).points.length).toBeGreaterThan(wordDrawing('nothing').lines.length - 1); }
    for (const t of TOPICS) for (const s of t.steps) s.formulas?.forEach((x) => expect(formulaOf(x), s.title).not.toBeNull());
    const tags = WORDS.flatMap((w) => w.tags ?? []); expect(new Set(tags).size).toBe(tags.length);
  });
});

describe('the new lessons', () => {
  it('draw at every step and every setting', () => {
    for (const t of TOPICS) t.steps.forEach((s, i) => {
      act.learn(t.id, i); const st = useStore.getState();
      if (bare(st)) for (const cut of [0, 35, 85]) for (const gap of [10, 170]) { act.ball({ cut, gap }); sound(drawingOf(useStore.getState())!, `${t.id} ${i + 1}`); }
      if (t.id === 'ecliptic' && i < 3) for (const ra of [0, 89, 91, 180, 269, 300]) for (const dec of [-50, 10, 66]) { act.set({ ra, dec }); sound(drawingOf(useStore.getState())!, `ecliptic ${ra} ${dec}`); }
      if (t.id === 'twilight' || (t.id === 'ecliptic' && i === 3)) for (const lon of [0, 45, 90, 130, 180, 200, 270, 330]) for (const phi of [-50, 0, 40, 60, 85]) { act.sun(lon); act.phi(phi); const d = drawingOf(useStore.getState())!; if (d.lines.length) sound(d, `${t.id} ${lon} ${phi}`); }
      expect(s.title.length).toBeLessThan(40);
    });
  });
  it('twilight: the Sun is where the triangles say', () => {
    for (const phi of [-40, 0, 13.75, 45]) for (const lon of [0, 60, 200, 290]) for (const dip of [6, 12, 18] as const) {
      const t = twilightOf({ phi, sunLon: lon, dip }); if (t.H1 === null || t.H2 === null) continue;
      expect(equToHor(t.H1, t.dec, phi).h).toBeCloseTo(0, 9); expect(equToHor(t.H2, t.dec, phi).h).toBeCloseTo(-dip, 9); expect(t.dt!).toBeGreaterThan(0);
      if (dip === 18) deriveTwilight(phi, t.dec).forEach((s) => tex(s.tex));
    }
    expect(hourAngleAt(-18, 23.44, 60)).toBeNull();
  });
  it('galactic coordinates agree with known places, both ways', () => {
    /* Sgr A* and the north celestial pole; the standard values are l = 359.944, b = -0.046 and l = 122.932, b = 27.128 */
    const c = equToGal(266.4168, -29.0078); expect(((c.l + 180) % 360) - 180).toBeCloseTo(-0.056, 1); expect(c.b).toBeCloseTo(-0.046, 1);
    expect(equToGal(10, 90).b).toBeCloseTo(27.128, 2); expect(equToGal(10, 90).l).toBeCloseTo(122.932, 2);
    for (const [ra, dec] of [[10, 20], [200, -60], [300, 80]]) { const g = equToGal(ra, dec), b = galToEqu(g.l, g.b); expect(b.ra).toBeCloseTo(ra, 8); expect(b.dec).toBeCloseTo(dec, 8); }
    expect(equToEcl(0, 0).lat).toBeCloseTo(0, 12); expect(separation([1, 0, 0], [0, 1, 0])).toBeCloseTo(90, 12);
  });
});
