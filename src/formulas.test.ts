import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { deriveTwilight } from './astro/derive';
import type { Drawing } from './astro/drawing';
import { equToEcl, equToGal, galToEqu, hourAngleAt, equToHor, separation } from './astro/sphere';
import { FORMULAS, formulaOf, startValues, type Values } from './formulas';
import { bare, drawingOf, twilightOf } from './lessons';
import { act, useStore } from './store';
import { TOPICS, topicOf } from './topics';
import { measure, pieces, polarPoint, STEP, turnOf } from './turn';
import { wordDrawing } from './ui/Meanings';
import { WORDS } from './words';

const seen = new Set<string>();
const tex = (t: string) => { if (seen.has(t)) return; seen.add(t); expect(t).not.toMatch(/NaN|Infinity|undefined|null/); katex.renderToString(t, { throwOnError: true, trust: true, strict: false }); };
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
  it('turned axes: the two pieces add up, on the drawing and by the formula', () => {
    for (const psi of [10, 50, 80]) for (const theta of [10, 42, 70]) for (const chi of [0, 5, 28, 50]) {
      const t = { psi, theta, chi }, m = measure(t), c = Math.cos((chi * Math.PI) / 180), s = Math.sin((chi * Math.PI) / 180);
      expect(m.y1).toBeCloseTo(m.y * c + m.z * s, 12); expect(m.z1).toBeCloseTo(m.z * c - m.y * s, 12);
      for (const part of ['y', 'z'] as const) sound(pieces(t, part), `pieces ${psi} ${theta} ${chi}`);
      if (chi < 1) continue;
      /* the bold bars of the drawing have the lengths that the text gives them */
      const long = (part: 'y' | 'z') => pieces(t, part).lines.filter((l) => l.w === 5).map((l) => Math.hypot(...l.p[0].map((x, i) => x - l.p[1][i])));
      const y = long('y'), z = long('z'); expect(y[0] + y[1]).toBeCloseTo(m.y1, 9); expect(y[1]).toBeCloseTo(y[2], 9); expect(z[0]).toBeCloseTo(m.z * c, 9); expect(z[1]).toBeCloseTo(m.y * s, 9); expect(z[3]).toBeCloseTo(Math.abs(m.z1), 9);
    }
  });
  it('turned axes: with real names they give the known coordinates', () => {
    act.learn('axes', STEP.ecliptic);
    for (const ra of [0, 50, 130, 200, 300]) for (const dec of [-60, 0, 42]) {
      act.set({ ra, dec }); const st = useStore.getState(), m = measure(turnOf(st.step, st)), e = equToEcl(ra, dec);
      expect(m.theta1).toBeCloseTo(e.lat, 9); expect(Math.cos(((m.psi1 - e.lon) * Math.PI) / 180)).toBeCloseTo(1, 12); sound(drawingOf(st)!, `axes ${ra} ${dec}`);
    }
    act.learn('axes', STEP.horizon);
    for (const phi of [-35, 5, 40, 80]) for (const H of [20, 45, 170, 300]) for (const dec of [-30, 20, 60]) {
      act.phi(phi); act.dec(dec); act.H(H); const st = useStore.getState(), m = measure(turnOf(st.step, st));
      expect(m.theta1).toBeCloseTo(dec, 8); expect(Math.cos(((m.psi1 - (90 - H)) * Math.PI) / 180)).toBeCloseTo(1, 12); sound(drawingOf(st)!, `axes ${phi} ${H} ${dec}`);
    }
    expect(polarPoint(0, 90)[2]).toBeCloseTo(1, 12);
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
