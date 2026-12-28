/** The slide between the solid sphere and the page, the view menu, and the white or dark look. */
import { useEffect, useRef, useState } from 'react';
import { figureSvg, saveText } from '../scene/save';
import { fold, onPaper, page, usePage } from '../scene/fold';
import { act, isHidden, useStore, type ViewId } from '../store';
import { fromSpace } from '../scene/Rig';
import { Seg } from './bits';

/** From inside the sphere there is no corner to look from, so the eye first steps outside. */
const leaveInside = () => { const s = useStore.getState(); if (s.view.id === 'observer') act.view('overview'); };
export const toggleFold = () => { const s = usePage.getState(), to = (s.goal ?? s.t) > 0.5 ? 0 : 1; if (to) leaveInside(); page.go(to); };

export function FoldSlide() {
  const t = usePage((s) => s.t), goal = usePage((s) => s.goal), at = goal ?? t;
  return (
    <div className="foldslide" role="group" aria-label="From sphere to paper">
      <button type="button" aria-pressed={at < 0.02} onClick={() => page.go(0)}>Sphere</button>
      <span className="track">
        <svg viewBox="0 0 96 32" aria-hidden="true">
          <line x1="8" x2="88" y1="25" y2="25" />
          <g transform={`translate(${8 + t * 80} 14)`}><ellipse className="body" rx={8} ry={8 - 6.4 * t} /><ellipse rx={8} ry={2.6 * (1 - t)} /></g>
        </svg>
        <input type="range" min={0} max={1} step={0.005} value={t} aria-label="Fold the sphere onto paper" aria-valuetext={t < 0.02 ? 'Sphere' : t > 0.98 ? 'Paper' : `${Math.round(t * 100)}% of the way to paper`} onChange={(e) => { if (fold.t === 0) leaveInside(); page.scrub(Number(e.target.value)); }} />
      </span>
      <button type="button" aria-pressed={at > 0.98} title="P" onClick={() => { leaveInside(); page.go(1); }}>Paper</button>
    </div>
  );
}

export const VIEWS: { id: ViewId; label: string; hint: string }[] = [
  { id: 'overview', label: 'From a corner', hint: 'The view you start with' },
  { id: 'side', label: 'From the side', hint: 'As textbooks draw it, the meridian as the rim' },
  { id: 'top', label: 'From above', hint: 'Down from the zenith' },
  { id: 'pole', label: 'Along the axis', hint: 'Down from the celestial pole' },
  { id: 'observer', label: 'From inside', hint: 'As you see it from the ground' },
];
const LEVEL = { overview: 'From a little above the equator', side: 'Flat, along the equator', top: 'Down from the pole', pole: '', observer: '' };

export function ViewMenu() {
  const ref = useRef<HTMLDetailsElement>(null), { ink, behind } = usePage(), paper = usePaper(), space = useStore(fromSpace), now = useStore((s) => (s.moved ? null : s.view.id));
  useEffect(() => {
    const shut = (e: Event) => { const d = ref.current; if (d?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !d.contains(e.target as Node))) { d.open = false; if (e instanceof KeyboardEvent) d.querySelector('summary')?.focus(); } };
    addEventListener('pointerdown', shut); addEventListener('keydown', shut);
    return () => { removeEventListener('pointerdown', shut); removeEventListener('keydown', shut); };
  }, []);
  const list = VIEWS.filter((v) => (space ? LEVEL[v.id] : !(paper && v.id === 'observer')));
  return (
    <div className="pointer-events-auto flex gap-2">
      {paper && behind && <button className="btn bg-paper" onClick={act.turn}>X is behind: turn over</button>}
      <details ref={ref} className="menu">
        <summary className="btn">View</summary>
        <div className="sheet">
          {list.map((v) => <button key={v.id} type="button" className="case" aria-pressed={now === v.id} onClick={() => { act.view(v.id); ref.current!.open = false; }}><b>{v.label}</b><span>{space ? LEVEL[v.id] : v.hint}</span></button>)}
          <button type="button" className="case" onClick={act.turn}><b>Turn around</b><span>From the opposite side</span></button>
          {paper && <div className="mt-2 grid gap-1 border-t border-line pt-3"><span>Ink on paper</span><Seg label="Ink" value={ink} options={[{ id: 'black', label: 'Black' }, { id: 'colour', label: 'Colour' }]} onChange={page.ink} /></div>}
        </div>
      </details>
      {paper && <Save />}
    </div>
  );
}
function Save() {
  const s = useStore(), [saved, setSaved] = useState(false);
  const save = () => { saveText(figureSvg(), s.mode === 'figures' ? `figure-${s.fig.id}.svg` : 'celestial-sphere.svg', 'image/svg+xml'); setSaved(true); setTimeout(() => setSaved(false), 1600); };
  return <button className="btn bg-paper min-w-[92px]" onClick={save} disabled={isHidden(s)}><span aria-live="polite">{saved ? 'Saved' : 'Save SVG'}</span></button>;
}
export function LookSwitch() {
  const look = useStore((s) => s.look), to = look === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="btn look pointer-events-auto" onClick={() => act.look(to)} aria-label={`Change to the ${to} look`} title={`Change to the ${to} look`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d={look === 'light' ? 'M8 1.5a6.5 6.5 0 0 1 0 13z' : 'M8 1.5a6.5 6.5 0 0 0 0 13z'} fill="currentColor" /></svg>
    </button>
  );
}
export const usePaper = () => usePage(onPaper);
