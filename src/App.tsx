import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { deg, duration, hms } from './astro/format';
import { SYM } from './astro/derive';
import { buildFigure, infoOf } from './astro/figures';
import { hourAngle } from './astro/sphere';
import { NAMED } from './astro/stars';
import { page, usePage } from './scene/fold';
import { fromSpace } from './scene/Rig';
import Scene from './scene/Scene';
import { act, isHidden, PRESETS, secretOf, useComputed, useStore } from './store';
import { showOf, topicOf } from './topics';
import { Tex } from './ui/bits';
import { Controls } from './ui/Controls';
import { FoldSwitch, LookSwitch, toggleFold, usePaper, ViewMenu, VIEWS } from './ui/Fold';
import { Home } from './ui/Home';
import { Meanings, WordNote } from './ui/Meanings';
import { Formulas } from './ui/Formulas';
import { Learn, PlayIcon } from './ui/Learn';
import { MathDrawer } from './ui/MathDrawer';
const SPEEDS = [{ v: 3.75, l: '15 min/s' }, { v: 15, l: '1 h/s' }, { v: 45, l: '3 h/s' }];

export default function App() {
  const mode = useStore((s) => s.mode), figures = mode === 'figures', page_ = mode === 'home' || mode === 'meanings' || mode === 'formulas';
  /* the book's figures open as paper; everything else opens as a sphere */
  const topic = useStore((s) => s.topic);
  useEffect(() => { scrollTo(0, 0); }, [mode, topic]);
  useEffect(() => { if (page_) page.set(0); else if (figures) page.go(1); else if (usePage.getState().t > 0) page.go(0); }, [figures, page_]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, s = useStore.getState();
      if (e.metaKey || e.ctrlKey || e.altKey || s.mode === 'home' || s.mode === 'meanings' || s.mode === 'formulas') return;
      if (t.closest('input:not([type=range]):not([type=checkbox]), select, textarea')) return;
      if (e.key === ' ') { if (t.closest('button, summary, a, input[type=checkbox]')) return; e.preventDefault(); act.play(); return; }
      const k = e.key.toLowerCase();
      if (k === 'r') { page.go(0); act.view('overview'); }
      else if (k === 'p') toggleFold();
      else if (k === 't' && s.mode !== 'learn') act.set({ triangle: !s.triangle });
      else if (k === 'm' && !(s.mode === 'learn' && !topicOf(s.topic).maths)) act.panel('math');
      else if (k === 'c' && s.mode !== 'learn') act.panel('controls');
      else if (/^[1-5]$/.test(k)) act.view(VIEWS[Number(k) - 1].id);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return mode === 'home' ? <Home /> : mode === 'meanings' ? <Meanings /> : mode === 'formulas' ? <Formulas /> : <Shell />;
}

function Shell() {
  const { controls, math, mode, topic } = useStore(), narrow = useNarrow(), learn = mode === 'learn';
  const maths = learn ? math && topicOf(topic).maths : math || narrow;
  return (
    <div className="shell">
      {learn ? <Learn /> : controls || narrow ? <Controls /> : <div />}
      <main className="stage">
        <div className="relative min-h-0">
          <div className="absolute inset-0 max-[899px]:inset-y-12"><Scene /></div>
          <Topbar />
          <Note />
          <WordNote />
        </div>
        {!learn && <Strip />}
      </main>
      {maths ? <MathDrawer /> : <div />}
    </div>
  );
}

function Topbar() {
  const { controls, mode } = useStore();
  return (
    <div className="topbar">
      <div className="flex flex-wrap gap-2">
        {!controls && mode !== 'learn' && <button className="btn pointer-events-auto bg-ground max-[899px]:hidden" onClick={() => act.panel('controls')}>Controls</button>}
        <FoldSwitch />
      </div>
      <div className="flex gap-2"><ViewMenu /><LookSwitch /></div>
    </div>
  );
}

/** Below 900px the panels stack under the sphere, so they are always present. */
function useNarrow() {
  const q = matchMedia('(max-width: 899px)');
  return useSyncExternalStore((f) => { q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, () => q.matches);
}

const EIGHT = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Where the reader stands, in words. */
const standing = (az: number, alt: number) => (alt > 80 ? 'from above' : alt < -80 ? 'from below' : `from the ${EIGHT[Math.round(az / 45) % 8]}${Math.abs(alt) > 3 ? `, ${Math.abs(alt)}° ${alt > 0 ? 'up' : 'down'}` : ''}`);

/** Printed under the drawing, as in a book. Only what was given is stated, so it is safe in the quiz. */
function Caption() {
  const s = useStore(), az = usePage((x) => x.az), alt = usePage((x) => x.alt), t = usePage((x) => (x.away ? 0 : x.t)), show = showOf(s);
  const f = useMemo(() => (s.mode === 'figures' ? buildFigure(s.fig) : null), [s.mode, s.fig]);
  const name = s.object === 'sun' ? 'the Sun' : s.object === 'star' ? NAMED.find((n) => n.id === s.starId)?.name : null, space = fromSpace(s), veil = secretOf(s);
  const lat = Math.abs(s.phi) < 0.05 ? 'the equator' : Math.abs(s.phi) > 89.95 ? `the ${s.phi < 0 ? 'South' : 'North'} Pole` : `latitude ${deg(Math.abs(s.phi), 1)} ${s.phi < 0 ? 'S' : 'N'}`;
  const flat = Math.abs(alt) <= 1 && (Math.abs(az - 90) <= 1 || Math.abs(az - 270) <= 1);
  return (
    <figcaption className="caption" style={{ opacity: Math.max(0, (t - 0.75) * 4) }} data-caption>
      <b>{f ? `After figure ${infoOf(s.fig.id).ref}.` : 'Figure.'}</b> {f ? f.caption : space ? `The Earth and a person at ${lat}.` : show.bare ? `${topicOf(s.topic).name}: ${topicOf(s.topic).steps[s.step].title.toLowerCase()}.` : <>The sky at {lat}, seen {standing(az, alt)}.{show.object && <> X{name ? ` is ${name}` : ''}{veil.dec && veil.H ? '' : ','} {!veil.dec && <> δ = {deg(s.dec, 1)}</>}{!veil.H && <>{veil.dec ? '' : ','} H = {hms(hourAngle(s.lst, s.ra), false)}</>}.</>}</>}
      <span className="max-[899px]:hidden">{f && flat ? f.note : flat && !space ? 'The rim is the meridian and is true to scale. Drag to look from another corner.' : 'Drag to look from another corner. It stays flat.'}</span>
    </figcaption>
  );
}

function Note() {
  const paper = usePaper(), mode = useStore((s) => s.mode), moved = useStore((s) => s.moved);
  if (paper) return <Caption />;
  if (mode === 'learn') return moved ? null : <p className="hint">Drag to look around. Scroll to come closer.</p>;
  return mode === 'figures' ? <FigureNote /> : <PresetNote />;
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
  const s = useStore(), c = useComputed(), hidden = isHidden(s), veil = secretOf(s);
  const time = (x: number) => (s.hours ? hms(x, false) : deg(x, 1)), q = (x: string) => (hidden ? '?' : x);
  const d = c.day;
  const status = hidden ? 'Results stay hidden until you check.'
    : d.status === 'rises-sets' ? `Rises and sets, up for ${duration(d.hoursUp)}`
      : d.status === 'circumpolar' ? (d.grazes ? 'Circumpolar limit: touches the horizon' : `Circumpolar, never below ${deg(d.lower.h, 1)}`)
        : d.grazes ? 'Never-rises limit: touches the horizon' : `Never rises, highest at ${deg(d.upper.h, 1)}`;
  const cells: [string, string, string, string[]][] = [
    [SYM.h, q(deg(c.h, 1)), 'k-hor', ['h']], [SYM.A(s.az), q(c.azDefined ? deg(c.A, 1) : 'none'), 'k-hor', ['A']], [SYM.z, q(deg(c.z, 1)), 'k-hor', ['ZX']],
    [SYM.H, veil.H ? '?' : time(c.H), 'k-ha', ['H']], [SYM.q, q(c.tri.X === null ? 'none' : deg(c.tri.X, 1)), 'k-x', ['angX']],
    ...(s.layers.celestial ? [[SYM.ra, time(s.ra), 'k-cel', ['ra']] as [string, string, string, string[]]] : []), [SYM.lst, time(s.lst), 'k-cel', ['lst']],
  ];
  return (
    <div className="strip grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 border-t border-line bg-panel px-3 py-2">
      <div className="flex gap-2">
        <button className="btn solid min-w-[84px]" onClick={act.play} disabled={hidden} title="Space" aria-label={s.playing ? 'Pause sidereal time' : 'Play sidereal time'}>
          <PlayIcon on={s.playing} />{s.playing ? 'Pause' : 'Play'}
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
