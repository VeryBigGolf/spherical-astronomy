import { useEffect, useMemo, useRef, useState } from 'react';
import { deg } from '../astro/format';
import { derive, type Section } from '../astro/derive';
import { buildFigure, infoOf } from '../astro/figures';
import { act, compute, conventions, isHidden, mountOf, secretOf, skyOf, type State, useStore } from '../store';
import { deriveMount } from '../astro/mountMath';
import { read } from '../astro/mount';
import { altazToVec } from '../astro/sphere';
import { Tex } from './bits';
import type { FormulaId } from '../formulas';

/** Where each worked section is proved. */
export const PROOF: Record<string, FormulaId> = { altitude: 'altitude', azimuth: 'azimuth', sine: 'sine', four: 'four', rise: 'rise', culmination: 'culmination', time: 'lst', ecliptic: 'ecliptic', dialh: 'other', dialA: 'axes', hints: 'separation' };

/** Follows the inputs at once, but at most ten times a second while time is running. */
function useCalm() {
  const pick = () => { const s = useStore.getState(), { phi, dec, ra, lst, object } = s, { az, pole } = conventions(s); return { phi, dec, ra, lst, az, pole, sun: object === 'sun' }; };
  const [v, setV] = useState(pick), last = useRef(0), timer = useRef(0);
  useEffect(() => useStore.subscribe(() => {
    const go = () => { last.current = performance.now(); timer.current = 0; setV((o) => { const n = pick(); return JSON.stringify(n) === JSON.stringify(o) ? o : n; }); };
    const wait = 100 - (performance.now() - last.current);
    if (wait <= 0) go(); else if (!timer.current) timer.current = window.setTimeout(go, wait);
  }), []);
  return v;
}
const point = (arcs: string[]) => ({ onPointerEnter: () => act.focus(arcs), onPointerLeave: () => act.focus([]), onFocus: () => act.focus(arcs), onBlur: () => act.focus([]) });

export function MathDrawer() {
  const kind = useStore((s) => (s.mode === 'figures' ? 'figure' : s.mode === 'learn' && s.topic === 'mount' ? 'mount' : 'sky'));
  return kind === 'figure' ? <FigureMath /> : kind === 'mount' ? <MountMath /> : <SkyMath />;
}
const mountSteps = (s: State) => {
  const m = mountOf(s), sky = skyOf(s), dial = read(altazToVec(sky.h, sky.A), m.base);
  return deriveMount(m.posture, sky, dial, m.byHints ? { hints: s.hints, out: m.found } : null);
};
function MountMath() {
  const s = useStore(), list = useMemo(() => mountSteps(s), [s]);
  return <Drawer about="The leaning base is a second system, tied to yours by one triangle."><Steps key={mountOf(s).byHints ? 'h' : 'm'} list={list} hidden={false} open={1} /></Drawer>;
}

function Drawer({ about, children }: { about: string; children: React.ReactNode }) {
  return (
    <aside className="panel w-[396px] border-l border-line px-4 pb-6 pt-3" aria-label="The maths">
      <header className="flex items-start justify-between gap-2">
        <div><h2 className="text-lg leading-tight">The maths</h2><p className="text-muted">{about}</p></div>
        <button className="btn quiet -mr-2 max-[899px]:hidden" onClick={() => act.panel('math')} title="Hide the maths (M)">Hide</button>
      </header>
      {children}
    </aside>
  );
}
function Steps({ list, hidden, open }: { list: Section[]; hidden: boolean; open: number }) {
  return (
    <div className="mt-3">
      {list.map((s, i) => (
        <details key={s.id} className="fold border-t border-line py-1" open={i < open}>
          <summary {...point(s.arcs)}>{s.title}</summary>
          <div className="grid gap-2 pb-2" onPointerEnter={() => act.focus(s.arcs)} onPointerLeave={() => act.focus([])}>
            <Tex block t={s.tex} />
            {hidden ? <p className="text-muted">The worked numbers appear once you check your answer.</p> : <ol className="grid gap-2">
              {s.steps.map((x, j) => <li key={j}>{x.say && <p className="text-muted">{x.say}</p>}<Tex block t={x.tex} /></li>)}
            </ol>}
            {s.note && !hidden && <p>{s.note}</p>}
            {PROOF[s.id] && <a className="link" target={useStore.getState().mode === 'quiz' ? '_blank' : undefined} rel="noopener" href={`#formulas/${s.id === 'ecliptic' && /Sun/.test(s.title) ? 'sun' : PROOF[s.id]}`}>See the proof</a>}
          </div>
        </details>
      ))}
    </div>
  );
}
function FigureMath() {
  const fig = useStore((s) => s.fig), f = useMemo(() => buildFigure(fig), [fig]);
  return (
    <Drawer about="Point at a row to find it in the figure.">
      <div className="mt-3">
        {f.facts.map((x) => <button key={x.tex ?? x.name} type="button" className={`part ${x.frame ? 'k-' + x.frame : ''}`} {...point(x.ids)}><i />{x.tex ? <Tex t={x.tex} /> : <span className="text-ink">{x.name}</span>}<span className="text-base font-semibold">{x.value}</span></button>)}
      </div>
      <p className="mt-2 border-t border-line pt-2">{f.note}</p>
      <Steps key={infoOf(fig.id).id} list={f.sections} hidden={false} open={2} />
    </Drawer>
  );
}

function SkyMath() {
  const v = useCalm(), hidden = useStore(isHidden), veil = secretOf(useStore()), full = useStore(), leaning = full.mode === 'explore' && full.layers.mount;
  const { tri: t, H, A } = compute(v.phi, v.dec, v.ra, v.lst, v.az, v.pole);
  const m = v.pole === 'NCP' ? '-' : '+', q = (x: number | null) => (hidden ? '?' : x === null ? 'none' : deg(x));
  const rows: [string, string, string, string, string][] = [
    ['PZ', 'side PZ', `90^\\circ${m}\\phi`, deg(t.PZ), ''],
    ['PX', 'side PX', `90^\\circ${m}\\delta`, veil.dec ? '?' : deg(t.PX), 'k-ha'],
    ['ZX', 'side ZX', `90^\\circ-h = z`, q(t.ZX), 'k-hor'],
    ['angP', 'angle P', H > 180 ? '360^\\circ-H' : 'H', veil.H ? '?' : deg(t.P), 'k-ha'],
    ['angZ', 'angle Z', azText(v.az, v.pole, t.west), q(t.Z), 'k-hor'],
    ['angX', 'angle X', 'q', q(t.X), 'k-x'],
  ];
  return (
    <Drawer about="Point at a row to find its arc on the sphere.">
      <div className="mt-3">
        {rows.map(([id, name, tex, val, k]) => (
          <button key={id} type="button" className={`part ${k}`} {...point([id])}>
            <i /><span><span className="mr-2 inline-block w-14 text-ink">{name}</span><Tex t={tex} /></span><span className="text-base font-semibold">{val}</span>
          </button>
        ))}
      </div>
      {!hidden && t.degenerate !== 'none' && <p className="mt-2 border-t border-line pt-2">{NOTES[t.degenerate]}</p>}
      <p className="sr-only">Azimuth {hidden ? 'hidden' : deg(A)}</p>
      <Steps list={[...derive(v), ...(leaning ? mountSteps(full) : [])]} hidden={hidden} open={1} />
    </Drawer>
  );
}
/** The interior angle at Z, written in the azimuth that is on display. */
function azText(az: 'N' | 'S', pole: 'NCP' | 'SCP', west: boolean): string {
  const A = `A_{\\mathrm ${az}}`, same = (az === 'N') === (pole === 'NCP'), after = (az === 'N') === west;
  return same ? (after ? `360^\\circ-${A}` : A) : after ? `${A}-180^\\circ` : `180^\\circ-${A}`;
}
const NOTES: Record<string, string> = {
  meridian: 'X is on the meridian. The triangle has closed up into one arc, so its sides simply add or subtract.',
  'pole-at-zenith': 'P and Z coincide, side PZ is 0°, and there is no angle at Z. Altitude equals declination in size.',
  'star-at-zenith': 'X is at the zenith or the nadir. No vertical circle is singled out, so azimuth has no value.',
  'star-at-pole': 'X is at a celestial pole. It does not move, and its hour angle has no value.',
};
