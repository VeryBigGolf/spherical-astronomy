import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { buildFigure, FIGURES, type FigId, K_REAL, seen, twilightAngles } from './figures';
import { bowFor, frameFor, onPage } from './page';
const WEST = frameFor(270, 0);
import { diurnal, equToHor, hadecToVec, OBLIQUITY, separation, tand, vecToAltaz, type Vec3 } from './sphere';

const make = (id: FigId, phi: number, dec = 0, dip = 18) => buildFigure({ id, phi, dec, dip });
const label = (f: ReturnType<typeof make>, id: string) => f.labels.find((l) => l.id === id)!.at[0];
const alt = (v: Vec3) => vecToAltaz(v).h;

describe('the four figures', () => {
  it('build over their whole range: finite, on the page, and every formula compiles', () => {
    for (const info of FIGURES) for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) for (const dip of [6, 12, 18]) {
      const phi = info.phi[0] + ((info.phi[1] - info.phi[0]) * i) / 6, d = info.dec ?? [0, 0], dec = d[0] + ((d[1] - d[0]) * j) / 6;
      const f = make(info.id, phi, dec, dip), p = { frame: WEST, bow: bowFor(phi, WEST) };
      for (const c of f.curves) {
        const far = Math.max(0, ...c.pts.map((v) => Math.hypot(...onPage(v, p))));
        expect(Number.isFinite(far)).toBe(true); expect(far).toBeLessThan(c.out ? 1.131 : 1.000001);
      }
      for (const t of [...f.facts.flatMap((x) => x.tex ?? []), ...f.labels.flatMap((l) => l.tex ?? []), ...f.sections.flatMap((s) => [s.tex, ...s.steps.map((x) => x.tex)])]) {
        expect(t).not.toMatch(/NaN|Infinity|undefined|null/);
        katex.renderToString(t, { throwOnError: true, trust: true, strict: false });
      }
      expect(f.caption + f.note + f.facts.map((x) => x.value).join()).not.toMatch(/NaN|Invalid|undefined/);
    }
  });
  it('9.8: the dashed path goes through the zenith, 90° - ϕ from the pole', () => {
    const f = make('overhead', 14), dashed = f.curves.find((c) => c.dash)!;
    expect(Math.min(...dashed.pts.map((v) => separation(v, [0, 0, 1])))).toBeLessThan(1e-6);
    expect(separation(label(f, 'P'), [0, 0, 1])).toBeCloseTo(76, 9);
    expect(make('overhead', 30).note).toMatch(/never overhead/);
  });
  it('9.9: the dashed paths touch the horizon at N and S; AB stays up and CD stays down', () => {
    const f = make('midnight', 72), by = (id: string) => f.curves.find((c) => c.ids?.[0] === id && c.pts.length > 100)!.pts.map(alt);
    expect(Math.min(...by('critN'))).toBeCloseTo(0, 9); expect(Math.max(...by('critS'))).toBeCloseTo(0, 9);
    expect(Math.min(...by('north'))).toBeGreaterThan(5); expect(Math.max(...by('south'))).toBeLessThan(-5);
    expect(diurnal(72, OBLIQUITY).status).toBe('circumpolar');
    expect(alt(label(f, 'A'))).toBeCloseTo(72 + OBLIQUITY - 90, 9);
  });
  it('9.9: at 70° N the midnight Sun lasts about 65 days before refraction, and the polar night is shorter', () => {
    const v = (t: string) => Number(make('midnight', 70).facts.find((x) => x.name?.includes(t))!.value.split(' ')[0]);
    expect(v('Midnight')).toBeGreaterThan(60); expect(v('Midnight')).toBeLessThan(68);
    expect(v('Polar')).toBeLessThan(v('Midnight'));
  });
  it('9.11: X is on the horizon and Y is 18° below it, at the hour angles of the cosine formula', () => {
    const { H1, H2 } = twilightAngles(48, 14, 18), f = make('twilight', 48, 14);
    expect(equToHor(H1!, 14, 48).h).toBeCloseTo(0, 9); expect(equToHor(H2!, 14, 48).h).toBeCloseTo(-18, 9);
    expect(alt(label(f, 'X'))).toBeCloseTo(0, 9); expect(alt(label(f, 'Y'))).toBeCloseTo(-18, 9);
    expect(H1).toBeCloseTo(diurnal(48, 14).H0!, 9);
  });
  it('9.11: twilight lasts all night exactly when B passes D', () => {
    expect(twilightAngles(55, 90 - 18 - 55 - 0.01, 18).H2).not.toBeNull();
    expect(twilightAngles(55, 90 - 18 - 55 + 0.01, 18).H2).toBeNull();
    expect(make('twilight', 60, 23.4).facts[3].value).toBe('all night');
  });
  it('10.4: PC = PD, and the two observed transits give back k', () => {
    const phi = 66, dec = 36, f = make('refraction', phi, dec), P = label(f, 'P');
    expect(separation(P, label(f, 'C'))).toBeCloseTo(90 - dec, 9); expect(separation(P, label(f, 'D'))).toBeCloseTo(90 - dec, 9);
    expect(separation(P, hadecToVec(180, dec, phi))).toBeCloseTo(90 - dec, 9);
    const a = seen(phi - dec, K_REAL), b = seen(180 - phi - dec, K_REAL);
    expect((2 * (90 - phi) + a - b) / (tand(b) - tand(a))).toBeCloseTo(K_REAL, 9);
  });
  it('10.4: refraction lifts the star at both transits, more at the lower one', () => {
    const f = make('refraction', 66, 36), up = (a: string, b: string) => alt(label(f, a)) - alt(label(f, b));
    expect(up('A', 'C')).toBeGreaterThan(0.5); expect(up('B', 'D')).toBeGreaterThan(up('A', 'C'));
  });
});
