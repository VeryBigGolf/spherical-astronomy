/** The slide between the solid sphere and the page, and what can be done with the page once it is there. */
import { useState } from 'react';
import { figureSvg, saveText } from '../scene/save';
import { onPaper, page, usePage } from '../scene/fold';
import { isHidden, useStore } from '../store';
import { xIsEast } from '../scene/Rig';
import { Seg } from './bits';

const east = () => xIsEast(useStore.getState());
export const toggleFold = () => { const s = usePage.getState(); page.go((s.goal ?? s.t) > 0.5 ? 0 : 1, east()); };

export function FoldSlide() {
  const t = usePage((s) => s.t), goal = usePage((s) => s.goal), at = goal ?? t;
  return (
    <div className="foldslide" role="group" aria-label="From sphere to paper">
      <button type="button" aria-pressed={at < 0.02} onClick={() => page.go(0, east())}>Sphere</button>
      <span className="track">
        <svg viewBox="0 0 96 32" aria-hidden="true">
          <line x1="8" x2="88" y1="25" y2="25" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <line key={i} x1={8 + i * 10} x2={8 + i * 10} y1={i % 4 ? 22 : 19} y2="25" />)}
          <g transform={`translate(${8 + t * 80} 9)`}><ellipse className="body" rx={7 - 5.6 * t} ry="7" /><ellipse rx={7 - 5.6 * t} ry={2.4 * (1 - t)} /><path d="M0 8.5V16" /></g>
        </svg>
        <input type="range" min={0} max={1} step={0.005} value={t} aria-label="Fold the sphere onto paper" aria-valuetext={t < 0.02 ? 'Sphere' : t > 0.98 ? 'Paper' : `${Math.round(t * 100)}% of the way to paper`} onChange={(e) => page.scrub(Number(e.target.value), east())} />
      </span>
      <button type="button" aria-pressed={at > 0.98} title="P" onClick={() => page.go(1, east())}>Paper</button>
    </div>
  );
}

export function PageTools() {
  const { side, ink } = usePage(), s = useStore(), behind = s.mode !== 'figures' && xIsEast(s) !== (side === -1);
  const [saved, setSaved] = useState(false);
  const save = () => { saveText(figureSvg(), s.mode === 'figures' ? `figure-${s.fig.id}.svg` : 'celestial-sphere.svg', 'image/svg+xml'); setSaved(true); setTimeout(() => setSaved(false), 1600); };
  return (
    <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
      {s.mode !== 'figures' && <button className={`btn ${behind ? 'solid' : 'bg-paper'}`} onClick={() => page.side(side === 1 ? -1 : 1)} title={side === 1 ? 'Show the east half of the sky' : 'Show the west half of the sky'}>{behind ? 'X is behind: turn over' : 'Turn over'}</button>}
      <div className="bg-paper"><Seg label="Ink" value={ink} options={[{ id: 'black', label: 'Black' }, { id: 'colour', label: 'Colour' }]} onChange={page.ink} /></div>
      <button className="btn bg-paper min-w-[92px]" onClick={save} disabled={isHidden(s)}><span aria-live="polite">{saved ? 'Saved' : 'Save SVG'}</span></button>
    </div>
  );
}
export const usePaper = () => usePage(onPaper);
