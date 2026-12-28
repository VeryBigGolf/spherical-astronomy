import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { deg, duration, hms } from './astro/format';
import { SYM } from './astro/derive';
import { hourAngle } from './astro/sphere';
import Scene from './scene/Scene';
import { act, isHidden, PRESETS, type ViewId, useComputed, useStore } from './store';
import { Tex } from './ui/bits';
import { Controls } from './ui/Controls';
import { MathDrawer } from './ui/MathDrawer';
import { FoldSlide, PageTools, toggleFold, usePaper } from './ui/Fold';
import { buildFigure, infoOf } from './astro/figures';
import { NAMED } from './astro/stars';
import { page, usePage } from './scene/fold';

const VIEWS: { id: ViewId; label: string; hint: string }[] = [
  { id: 'overview', label: 'Overview', hint: 'From outside, on the side of X' },
  { id: 'observer', label: 'Observer', hint: 'From the centre, as the sky is seen' },
  { id: 'meridian', label: 'Meridian', hint: 'From due west, side on' },
  { id: 'pole', label: 'Pole', hint: 'From above the raised celestial pole' },
  { id: 'top', label: 'Top', hint: 'From above the zenith, north up' },
];
const SPEEDS = [{ v: 3.75, l: '15 min/s' }, { v: 15, l: '1 h/s' }, { v: 45, l: '3 h/s' }];

export default function App() {
  const { controls, math } = useStore(), narrow = useNarrow();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest('input:not([type=range]):not([type=checkbox]), select, textarea')) return;
      if (e.key === ' ') { if (t.closest('button, summary, input[type=checkbox]')) return; e.preventDefault(); act.play(); return; }
      const k = e.key.toLowerCase(), s = useStore.getState();
      if (k === 'r') { page.go(0); act.view('overview'); }
      else if (k === 'p') toggleFold();
      else if (k === 't') act.set({ triangle: !s.triangle });
      else if (k === 'm') act.panel('math');
      else if (k === 'c') act.panel('controls');
      else if (/^[1-5]$/.test(k)) { page.go(0); act.view(VIEWS[Number(k) - 1].id); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return (
    <div className="shell">
      {controls || narrow ? <Controls /> : <div />}
      <main className="stage">
        <div className="relative min-h-0">
          <div className="absolute inset-0 max-[899px]:inset-y-14"><Scene /></div>
          <Topbar />
          <Note />
        </div>
        <Strip />
      </main>
      {math || narrow ? <MathDrawer /> : <div />}
    </div>
  );
}

/** On the left, sphere or paper. On the right, what fits the state: camera views, or tools for the page. */
function Topbar() {
  const { controls } = useStore(), paper = usePaper();
  return (
    <div className="topbar">
      <div className="flex flex-wrap gap-2">
        {!controls && <button className="btn pointer-events-auto bg-ground max-[899px]:hidden" onClick={() => act.panel('controls')}>Controls</button>}
        <FoldSlide />
      </div>
      {paper ? <PageTools /> : <Views />}
    </div>
  );
}

/** Below 900px the panels stack under the sphere, so they are always present. */
function useNarrow() {
  const q = matchMedia('(max-width: 899px)');
  return useSyncExternalStore((f) => { q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, () => q.matches);
}

function Views() {
  const view = useStore((s) => (s.moved ? null : s.view.id));
  return (
    <div className="seg pointer-events-auto bg-ground" role="group" aria-label="Camera">
      {VIEWS.map((v) => <button key={v.id} aria-pressed={view === v.id} title={v.hint} onClick={() => { page.go(0); act.view(v.id); }}>{v.label}</button>)}
    </div>
  );
}

/** Printed under the drawing, as in a book. Only what was given is stated, so it is safe in the quiz. */
function Caption() {
  const s = useStore(), side = usePage((x) => x.side), t = usePage((x) => (x.away ? 0 : x.t));
  const f = useMemo(() => (s.mode === 'figures' ? buildFigure(s.fig) : null), [s.mode, s.fig]);
  const name = s.object === 'sun' ? 'the Sun' : s.object === 'star' ? NAMED.find((n) => n.id === s.starId)?.name : null;
  const lat = Math.abs(s.phi) < 0.05 ? 'the equator' : Math.abs(s.phi) > 89.95 ? `the ${s.phi < 0 ? 'South' : 'North'} Pole` : `latitude ${deg(Math.abs(s.phi), 1)} ${s.phi < 0 ? 'S' : 'N'}`;
  return (
    <figcaption className="caption" style={{ opacity: Math.max(0, (t - 0.75) * 4) }} data-caption>
      <b>{f ? `After figure ${infoOf(s.fig.id).ref}.` : 'Figure.'}</b> {f ? f.caption : <>The sky at {lat}, seen from the {side === 1 ? 'west' : 'east'}. X{name ? ` is ${name}` : ''}, δ = {deg(s.dec, 1)}, H = {hms(hourAngle(s.lst, s.ra), false)}.</>}
      <span className="max-[899px]:hidden">{f ? f.note : 'The rim is the meridian and is true to scale. Arcs inside it are foreshortened.'}</span>
    </figcaption>
  );
}

function Note() {
  const paper = usePaper(), figure = useStore((s) => s.mode === 'figures');
  if (paper) return <Caption />;
  return figure ? <FigureNote /> : <PresetNote />;
}
function FigureNote() {
  const fig = useStore((s) => s.fig), f = useMemo(() => buildFigure(fig), [fig]);
  return <section className="absolute bottom-3 left-4 max-w-[270px] max-[899px]:hidden"><h2 className="text-base leading-snug">{infoOf(fig.id).title}</h2><p className="mt-1">{f.note}</p></section>;
}
function PresetNote() {
  const preset = useStore((s) => s.preset), view = useStore((s) => s.view.id), p = PRESETS.find((x) => x.id === preset);
  if (!p) return view === 'observer' ? <p className="pointer-events-none absolute bottom-3 left-3 max-w-60 rounded-sm bg-ground px-2 py-1">Seen from inside, east is on the left when you face south. From outside it is mirrored.</p> : null;
  return (
    <section className="absolute bottom-3 left-4 max-w-[250px] max-[899px]:hidden" aria-live="polite">
      <h2 className="text-base leading-snug">{p.label}</h2>
      <p className="mt-1">{p.note.replace(/ ([=<>+−/]) /g, "\u00a0$1\u00a0").replace(/(cos|sin|tan) /g, "$1\u00a0")}</p>
    </section>
  );
}

/** The results of the open figure. Pointing at one finds it in the drawing. */
function FigureStrip() {
  const fig = useStore((s) => s.fig), math = useStore((s) => s.math), f = useMemo(() => buildFigure(fig), [fig]);
  return (
    <div className="strip grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 border-t border-line bg-panel px-4 py-2">
      <dl className="flex flex-wrap gap-x-7 gap-y-1">
        {f.facts.map((x) => <div key={x.tex ?? x.name} className={`flex items-baseline gap-2 whitespace-nowrap ${x.frame ? 'k-' + x.frame : ''}`} onPointerEnter={() => act.focus(x.ids)} onPointerLeave={() => act.focus([])}><dt>{x.tex ? <Tex t={x.tex} /> : x.name}</dt><dd className="font-semibold">{x.value}</dd></div>)}
      </dl>
      <button className="btn max-[899px]:hidden" aria-pressed={math} onClick={() => act.panel('math')} title="M">{math ? 'Hide maths' : 'Show maths'}</button>
    </div>
  );
}

function Strip() { return useStore((s) => s.mode === 'figures') ? <FigureStrip /> : <SkyStrip />; }
function SkyStrip() {
  const s = useStore(), c = useComputed(), hidden = isHidden(s);
  const time = (x: number) => (s.hours ? hms(x, false) : deg(x, 1)), q = (x: string) => (hidden ? '?' : x);
  const d = c.day;
  const status = hidden ? 'Results stay hidden until you check.'
    : d.status === 'rises-sets' ? `Rises and sets, up for ${duration(d.hoursUp)}`
      : d.status === 'circumpolar' ? (d.grazes ? 'Circumpolar limit: touches the horizon' : `Circumpolar, never below ${deg(d.lower.h, 1)}`)
        : d.grazes ? 'Never-rises limit: touches the horizon' : `Never rises, highest at ${deg(d.upper.h, 1)}`;
  const cells: [string, string, string, string[]][] = [
    [SYM.h, q(deg(c.h, 1)), 'k-hor', ['h']], [SYM.A(s.az), q(c.azDefined ? deg(c.A, 1) : 'none'), 'k-hor', ['A']], [SYM.z, q(deg(c.z, 1)), 'k-hor', ['ZX']],
    [SYM.H, time(c.H), 'k-ha', ['H']], [SYM.q, q(c.tri.X === null ? 'none' : deg(c.tri.X, 1)), 'k-x', ['angX']],
    ...(s.layers.celestial ? [[SYM.ra, time(s.ra), 'k-cel', ['ra']] as [string, string, string, string[]]] : []), [SYM.lst, time(s.lst), 'k-cel', ['lst']],
  ];
  return (
    <div className="strip grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 border-t border-line bg-panel px-3 py-2">
      <div className="flex gap-2">
        <button className="btn solid min-w-[84px]" onClick={act.play} disabled={hidden} title="Space" aria-label={s.playing ? 'Pause sidereal time' : 'Play sidereal time'}>
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" aria-hidden="true">{s.playing ? <path d="M0 0h3.5v12H0zM6.5 0H10v12H6.5z" /> : <path d="M0 0l10 6-10 6z" />}</svg>{s.playing ? 'Pause' : 'Play'}
        </button>
        <select className="field !w-auto" aria-label="Speed of sidereal time" value={s.speed} onChange={(e) => act.set({ speed: Number(e.target.value) })}>{SPEEDS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-0.5 max-[899px]:contents">
      <p className="font-semibold">{status}</p>
      <dl className="flex flex-wrap gap-x-4 max-[899px]:col-span-3 max-[899px]:flex-nowrap max-[899px]:overflow-x-auto max-[899px]:pt-1.5">
        {cells.map(([tex, v, k, arcs]) => (
          <div key={tex} className={`flex items-baseline gap-1 whitespace-nowrap ${k}`} onPointerEnter={() => act.focus(arcs)} onPointerLeave={() => act.focus([])}><dt><Tex t={tex} /></dt><dd className="font-semibold">{v}</dd></div>
        ))}
      </dl>
      </div>
      <button className="btn max-[899px]:hidden" aria-pressed={s.math} onClick={() => act.panel('math')} title="M">{s.math ? 'Hide maths' : 'Show maths'}</button>
    </div>
  );
}
