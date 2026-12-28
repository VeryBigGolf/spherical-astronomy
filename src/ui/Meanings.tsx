/** Every line, point and angle with its meaning, beside a drawing in which the chosen one stands out. */
import { useEffect, useMemo } from 'react';
import { arc, eclipticArc, horizonArc, sweep } from '../scene/curves';
import { add, altazToVec, cosd, eclToVec, equatorialBasis, equToEcl, equToHor, hadecToVec, hourAngle, scale, type Vec3 } from '../astro/sphere';
import { blank, corner, type Drawing, fanAngle, type Hue, type Line, merge, O, ringAt, TOP } from '../astro/drawing';
import { formulaOf } from '../formulas';
import { act, useStore } from '../store';
import { GROUPS, type Word, wordOf, WORDS } from '../words';
import { Tex } from './bits';
import { Figure, useReading } from './Figure';
import { LookSwitch } from './Fold';
import { Back } from './Learn';

const PHI = 40, LST = 128, RA = 75, DEC = 32, H = hourAngle(LST, RA), P = equatorialBasis(PHI).P, X = hadecToVec(H, DEC, PHI), AT = equToHor(H, DEC, PHI), ECL = equToEcl(RA, DEC);
const eq = (t: number) => hadecToVec(t, 0, PHI), AR = eq(LST);
/** The same sky every time, drawn thin, and one word drawn boldly on it. */
export function wordDrawing(id: string): Drawing {
  const D = (x: Partial<Drawing>): Drawing => ({ ...blank(), ...x }), dim = (p: Vec3[], c: Hue): Line => ({ p, c, w: 1.1, o: 0.55 });
  const base = D({
    lines: [dim(ringAt(TOP), 'hor'), dim(ringAt(P), 'ha'), dim(sweep(0, 360, (t): Vec3 => [0, Math.sin((t * Math.PI) / 180), Math.cos((t * Math.PI) / 180)]), 'ink')],
    points: [{ at: TOP, size: 3 }, { at: P, c: 'ha', size: 3.4 }, { at: scale(P, -1), c: 'ha', size: 3 }],
    names: [{ at: TOP, tex: 'Z', rank: 1 }, { at: P, text: 'NCP', c: 'ha', rank: 1 }, ...['N', 'E', 'S', 'W'].map((text, i) => ({ at: altazToVec(0, 90 * i), text, c: 'hor' as Hue, rank: 3 }))],
  });
  const bold = (p: Vec3[], c: Hue, tex?: string, text?: string, arrow?: boolean): Drawing => D({ lines: [{ p, c, w: 4.2, arrow }], names: tex || text ? [{ at: [0.5, 0.35, 0.65, 0.2].map((k) => p[Math.round((p.length - 1) * k)]), tex, text, c, strong: true, rank: 0 }] : [] });
  const dot = (at: Vec3, c: Hue, tex?: string, text?: string): Drawing => D({ points: [{ at, c, size: 7 }], names: [{ at, tex, text, c, strong: true, rank: 0 }] });
  const star = D({ points: [{ at: X, c: 'x', size: 5.5 }], names: [{ at: X, tex: 'X', c: 'x', strong: true, rank: 0 }] }), down = D({ lines: [{ p: sweep(90, 0, (h) => altazToVec(h, AT.A)), c: 'hor', w: 1.4 }] }), hour = D({ lines: [{ p: sweep(90, 0, (d) => hadecToVec(H, d, PHI)), c: 'ha', w: 1.4 }] });
  const sun = D({ lines: [{ p: eclipticArc(0, 360, PHI, LST), c: 'ecl', w: 1.6 }] }), aries = D({ points: [{ at: AR, c: 'ecl', size: 5, kind: 'diamond' }], names: [{ at: AR, text: '♈\uFE0E', c: 'ecl', strong: true, rank: 0 }] });
  const mer = sweep(0, 180, (t) => add(scale(P, cosd(t)), scale(eq(0), Math.sin((t * Math.PI) / 180)))), K = altazToVec(35, 250);
  switch (id) {
    case 'great': return merge(D({ areas: [{ edge: ringAt(K), from: O, c: 'ha', o: 0.14 }], lines: [{ p: ringAt(K), c: 'ha', w: 4.2 }, { p: [O, ringAt(K)[0]], c: 'ha', w: 1.6, in: true }], points: [{ at: O, size: 3.4 }], names: [{ at: O, text: 'centre', rank: 1 }] }));
    case 'small': return D({ areas: [{ edge: ringAt(K, 40), from: scale(K, Math.sin((40 * Math.PI) / 180)), c: 'x', o: 0.16 }], lines: [{ p: ringAt(K), c: 'ha', w: 1.2, o: 0.6 }, { p: ringAt(K, 40), c: 'x', w: 4.2 }], points: [{ at: O, size: 3.4 }], names: [{ at: O, text: 'centre', rank: 1 }] });
    case 'horizon': return merge(base, bold(horizonArc(0, 360), 'hor'));
    case 'meridian': return merge(base, D({ lines: [{ p: mer, c: 'ink', w: 4.4 }], names: [{ at: scale(P, -1), text: 'SCP', c: 'ha', rank: 1 }] }));
    case 'vertical': return merge(base, star, bold(sweep(90, 0, (h) => altazToVec(h, AT.A)), 'hor'));
    case 'prime': return merge(base, bold(sweep(0, 180, (t): Vec3 => [Math.cos((t * Math.PI) / 180), 0, Math.sin((t * Math.PI) / 180)]), 'hor'));
    case 'equator': return merge(base, bold(ringAt(P), 'ha'));
    case 'hourcircle': return merge(base, star, bold(sweep(90, -90, (d) => hadecToVec(H, d, PHI)), 'ha'));
    case 'daily': return merge(base, star, bold(sweep(0, 360, (t) => hadecToVec(t, DEC, PHI)), 'x'));
    case 'ecliptic': return merge(base, bold(eclipticArc(0, 360, PHI, LST), 'ecl'), aries);
    case 'zenith': return merge(base, dot(TOP, 'ink'));
    case 'ncp': return merge(base, dot(P, 'ha'), D({ lines: [{ p: [scale(P, -1), P], c: 'ha', w: 1.6, in: true }] }));
    case 'cardinal': return merge(base, D({ points: [0, 90, 180, 270].map((A) => ({ at: altazToVec(0, A), c: 'hor', size: 6 })) }));
    case 'aries': return merge(base, sun, dot(AR, 'ecl', undefined, '♈\uFE0E'));
    case 'libra': return merge(base, sun, dot(scale(AR, -1), 'ecl', undefined, '♎\uFE0E'));
    case 'phi': return merge(base, D({ lines: [{ p: [O, TOP], w: 1.4, in: true }, { p: [O, eq(0)], c: 'ha', w: 1.4, in: true }] }), fanAngle(O, eq(0), TOP, 0.42, 'x', '\\phi'));
    case 'h': return merge(base, star, down, bold(sweep(0, AT.h, (h) => altazToVec(h, AT.A)), 'hor', 'h'));
    case 'A': return merge(base, star, down, bold(horizonArc(0, AT.A), 'hor', 'A', undefined, true));
    case 'dec': return merge(base, star, hour, bold(sweep(0, DEC, (d) => hadecToVec(H, d, PHI)), 'ha', '\\delta'));
    case 'H': return merge(base, star, hour, D({ lines: [{ p: mer, w: 2.2 }] }), bold(sweep(0, H, eq), 'ha', 'H', undefined, true));
    case 'ra': return merge(base, star, hour, aries, bold(sweep(LST, H, eq), 'cel', '\\alpha', undefined, true));
    case 'lst': return merge(base, aries, D({ lines: [{ p: mer, w: 2.2 }] }), bold(sweep(0, LST, eq), 'cel', '\\mathrm{LST}', undefined, true));
    case 'lon': return merge(base, star, aries, sun, D({ lines: [{ p: sweep(90, 0, (b) => eclToVec(ECL.lon, b, PHI, LST)), c: 'ecl', w: 1.2 }] }), bold(eclipticArc(0, ECL.lon, PHI, LST), 'ecl', '\\lambda', undefined, true));
    case 'lat': return merge(base, star, aries, sun, bold(sweep(0, ECL.lat, (b) => eclToVec(ECL.lon, b, PHI, LST)), 'ecl', '\\beta'));
    case 'q': return merge(base, star, D({ lines: [{ p: arc(P, X), c: 'ha', w: 2.2 }, { p: arc(TOP, X), c: 'hor', w: 2.2 }] }), corner(X, P, TOP, 12, 'x', 'q', 1.7));
  }
  return base;
}

const Sym = ({ w }: { w: Word }) => (w.sym ? <span className={`sym ${w.c && w.c !== 'ink' ? 'k-' + w.c : ''}`}>{/^[♈♎]/.test(w.sym) ? w.sym : <Tex t={w.sym} />}</span> : null);
const Links = ({ w }: { w: Word }) => { const apart = useStore((s) => s.mode === 'quiz') ? '_blank' : undefined; return <p className="flex flex-wrap gap-x-4"><a className="link" target={apart} rel="noopener" href={`#${w.topic[0]}/${w.topic[1] + 1}`}>See it in the lesson</a>{w.formulas?.map((f) => <a key={f} className="link" target={apart} rel="noopener" href={`#formulas/${f}`}>{formulaOf(f)!.name}</a>)}</p>; };

export function Meanings() {
  const { on, setOn, list } = useReading(WORDS.length, ''), w = WORDS[on], d = useMemo(() => wordDrawing(w.id), [w.id]);
  useEffect(() => { scrollTo(0, 0); }, []);
  let n = -1;
  return (
    <main className="proof">
      <nav className="flex items-center justify-between"><Back /><LookSwitch /></nav>
      <div className="split">
        <div className="text" ref={(el) => { list.current = el; }}>
          <h1>What every line means</h1>
          <p className="say">If you know what a line is, you do not need to remember its formula. Choose a word to find it in the drawing.</p>
          {GROUPS.map((g) => (
            <section key={g.name}><h2>{g.name}</h2>
              <dl className="words">{g.words.map((x) => { const j = ++n; return (
                <div key={x.id} data-item className={j === on ? 'on' : ''} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(j); }} onClick={() => setOn(j)} onFocus={() => setOn(j)}>
                  <dt>{x.name}<Sym w={x} /></dt><dd><p>{x.what}</p>{x.so && <p className="about">{x.so}</p>}<Links w={x} /></dd>
                </div>); })}</dl>
            </section>
          ))}
        </div>
        <div className="side"><Figure d={d} view={{ az: 290, alt: 20 }} label={w.name} of={w.id} reach={1.14} /><p className="shown"><b>{w.name}</b></p></div>
      </div>
    </main>
  );
}

/** Opens beside the sphere when a name in the drawing is tapped. */
export function WordNote() {
  const w = wordOf(useStore((s) => s.word));
  useEffect(() => { if (!w) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') act.word(null); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [w]);
  if (!w) return null;
  return (
    <section className="wordnote" aria-live="polite">
      <header><h2>{w.name}<Sym w={w} /></h2><button type="button" className="btn quiet" onClick={() => act.word(null)}>Close</button></header>
      <p>{w.what}</p>{w.so && <p className="about">{w.so}</p>}<Links w={w} />
    </section>
  );
}
