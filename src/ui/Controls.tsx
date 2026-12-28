import { Fragment, useMemo } from 'react';
import { dayOfSunLongitude, norm180 } from '../astro/sphere';
import { NAMED } from '../astro/stars';
import { deg, hms } from '../astro/format';
import { act, PRESETS, useComputed, useStore } from '../store';
import { AngleField, Check, Scale, Seg, Tex, type Mark, type Zone } from './bits';
import { Quiz } from './Quiz';
import { buildFigure, type FigInput, FIGURES, infoOf } from '../astro/figures';
import { bowFor, height, onPage } from '../astro/page';
import type { Vec3 } from '../astro/sphere';
import { page, usePage } from '../scene/fold';

const J2000 = Date.UTC(2000, 0, 1, 12);
const day0 = (Date.UTC(new Date().getFullYear(), 0, 1) - J2000) / 864e5;
export const sunDate = (lon: number) => new Date(J2000 + dayOfSunLongitude(lon, day0) * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

const LAT: Mark[] = [{ at: -90, label: '−90°', long: true }, { at: -66.56 }, { at: -45, label: '−45°' }, { at: -23.44 }, { at: 0, label: '0°', long: true }, { at: 23.44 }, { at: 45, label: '45°' }, { at: 66.56 }, { at: 90, label: '90°', long: true }];
const DEC: Mark[] = [-90, -45, 0, 45, 90].map((at) => ({ at, label: deg(at, 0), long: at % 90 === 0 }));
const hourMarks = (h: boolean): Mark[] => [-180, -90, 0, 90, 180].map((at) => ({ at, label: h ? `${((at / 15 + 24) % 24)}h` : `${(at + 360) % 360}°`, long: at % 180 === 0 }));
const fullMarks = (h: boolean): Mark[] => [0, 90, 180, 270, 360].map((at) => ({ at, label: h ? `${at / 15}h` : `${at}°`, long: at % 180 === 0 }));
const SUN: Mark[] = [{ at: 0, label: '♈\uFE0E 0°', long: true }, { at: 90, label: '90°' }, { at: 180, label: '♎\uFE0E 180°', long: true }, { at: 270, label: '270°' }, { at: 360, label: '360°', long: true }];

export function Controls() {
  const s = useStore(), c = useComputed();
  const quizOn = s.mode === 'quiz', figures = s.mode === 'figures';
  return (
    <aside className="panel w-[288px] border-r border-line px-4 pb-5 pt-3" aria-label="Controls">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-lg leading-tight">PZX sphere</h1>
          <p className="text-muted">Spherical astronomy for IOAA</p>
        </div>
        <button className="btn quiet -mr-2 max-[899px]:hidden" onClick={() => act.panel('controls')} title="Hide controls (C)">Hide</button>
      </header>
      <div className="mt-3"><Seg label="Mode" value={s.mode} options={[{ id: 'explore', label: 'Explore' }, { id: 'figures', label: 'Figures' }, { id: 'quiz', label: 'Quiz' }]} onChange={(m) => { act.mode(m); if (m === 'figures') page.go(1); }} /></div>
      {quizOn ? <Quiz /> : figures ? <Figures /> : <Inputs />}
      {!figures && <>
      <div className="mt-4"><Check on={s.triangle} onChange={() => act.set({ triangle: !s.triangle })} swatch="var(--f-x)" note="T"><b className="font-semibold">Focus on triangle PZX</b></Check></div>
      {!quizOn && <Cases />}
      <Layers />
      <details className="fold mt-2 border-t border-line pt-1" open>
        <summary>Conventions</summary>
        <div className="grid gap-3 pb-1 pt-1">
          <div className="grid gap-1"><span>Azimuth counted from</span><Seg label="Azimuth counted from" value={s.az} options={[{ id: 'N', label: 'N through E' }, { id: 'S', label: 'S through W' }]} onChange={(az) => act.set({ az })} /></div>
          <div className="grid gap-1"><span>Corner P of the triangle</span><Seg label="Corner P of the triangle" value={s.pole} options={[{ id: 'NCP', label: 'North pole' }, { id: 'SCP', label: 'South pole' }]} onChange={(pole) => act.set({ pole })} /></div>
          <div className="grid gap-1"><span>Hour angle, α and LST in</span><Seg label="Hour angle, right ascension and sidereal time in" value={s.hours ? 'h' : 'd'} options={[{ id: 'h', label: 'Hours' }, { id: 'd', label: 'Degrees' }]} onChange={(v) => act.set({ hours: v === 'h' })} /></div>
          {s.phi < 0 && s.pole === 'NCP' && <p className="text-muted">South of the equator the north pole is below the horizon. The formulas still hold; switch P to the south pole for a triangle in the visible sky.</p>}
          {s.phi > 0 && s.pole === 'SCP' && <p className="text-muted">The south pole is below this horizon, so sides PZ and PX run underneath.</p>}
        </div>
      </details>
      </>}
      <p className="mt-3 border-t border-line pt-3 text-muted max-[899px]:hidden">Keys: P folds the sphere onto paper, Space plays time, R resets the camera, 1 to 5 change the view, M opens the maths, C hides this panel.</p>
      <p className="mt-2 text-muted">Star positions: Hipparcos, J2000, via d3-celestial.</p>
      <span className="sr-only" aria-live="polite">{c.day.status.replace('-', ' ')}</span>
    </aside>
  );
}

/** A figure in small, drawn by the same projection as the large one. */
function Thumb({ input }: { input: FigInput }) {
  const d = useMemo(() => {
    const p = { side: 1, bow: bowFor(input.phi) }, at = (v: Vec3) => { const [x, y] = onPage(v, p); return `${(50 + 40 * x).toFixed(1)} ${(48 - 40 * y).toFixed(1)}`; };
    const f = buildFigure(input), draw = (pts: Vec3[]) => { let pen = false; return pts.map((v) => { if (height(v, 1) < -0.004) { pen = false; return ''; } const c = (pen ? 'L' : 'M') + at(v); pen = true; return c; }).join(''); };
    return { lines: f.curves.filter((c) => !c.out).map((c) => ({ d: draw(c.pts), dash: c.dash, bold: c.weight === 'bold' })), dots: f.dots.filter((x) => x.kind !== 'dot').map((x) => at(x.at).split(' ')) };
  }, [input]);
  return (
    <svg viewBox="0 0 100 96" aria-hidden="true"><circle cx="50" cy="48" r="40" className="rim" />
      {d.lines.map((l, i) => <path key={i} d={l.d} strokeDasharray={l.dash ? '3.4 2.6' : undefined} strokeWidth={l.bold ? 1.7 : 1} />)}
      {d.dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" className="dot" />)}
    </svg>
  );
}

const DIPS: { id: '6' | '12' | '18'; label: string }[] = [{ id: '6', label: 'Civil 6°' }, { id: '12', label: 'Nautical 12°' }, { id: '18', label: 'Astron. 18°' }];
function Figures() {
  const fig = useStore((s) => s.fig), names = useStore((s) => s.layers.labels), info = infoOf(fig.id);
  const marks = (at: number[]): Mark[] => at.map((x, i) => ({ at: x, label: deg(x, 0), long: i === 0 || i === at.length - 1 }));
  const phiMarks = [...marks(info.ticks), ...[23.44, 66.56].filter((x) => x > info.phi[0] + 3 && x < info.phi[1] - 3 && info.ticks.every((t) => Math.abs(t - x) > 2)).map((at) => ({ at }))];
  return (
    <div className="mt-4 grid gap-4">
      <div className="figs" role="group" aria-label="Textbook figures">
        {FIGURES.map((f) => <button key={f.id} type="button" aria-pressed={f.id === fig.id} onClick={() => { act.figure(f.id); if (usePage.getState().t < 0.5) page.go(1); }}><Thumb input={f.start} /><span>{f.title}</span></button>)}
      </div>
      <p className="text-muted">{info.about} After figure {info.ref} of the textbook.</p>
      <div>
        <Head sym="\varphi" name="Latitude"><AngleField id="fphi" label="Latitude in degrees north" value={fig.phi} show={deg(fig.phi, 2)} unit="deg" step={1} onCommit={(x) => (x < info.phi[0] || x > info.phi[1] ? `This figure is drawn for ${info.phi[0]}° to ${info.phi[1]}° N.` : act.fig({ phi: x }))} /></Head>
        <Scale label="Latitude" value={fig.phi} min={info.phi[0]} max={info.phi[1]} step={0.5} minor={info.phi[1] - info.phi[0] > 45 ? 5 : (info.phi[1] - info.phi[0]) / (info.phi[1] === 88 ? 19 : 12)} marks={phiMarks} needle="var(--text)" onChange={(phi) => act.fig({ phi })} text={deg(fig.phi, 1)} />
      </div>
      {info.dec && <div>
        <Head sym="\htmlClass{k-ha}{\delta}" name={fig.id === 'twilight' ? 'Sun’s declination' : 'Star’s declination'}><AngleField id="fdec" label="Declination in degrees" value={fig.dec} show={deg(fig.dec, 2)} unit="deg" step={1} onCommit={(x) => (x < info.dec![0] || x > info.dec![1] ? `Here δ lies between ${deg(info.dec![0], 1)} and ${deg(info.dec![1], 1)}.` : act.fig({ dec: x }))} /></Head>
        <Scale label="Declination" value={fig.dec} min={info.dec[0]} max={info.dec[1]} step={0.2} minor={fig.id === 'twilight' ? 5.85 : 5} marks={marks(info.decTicks!)} needle="var(--f-ha)" onChange={(dec) => act.fig({ dec })} text={deg(fig.dec, 1)} />
      </div>}
      {fig.id === 'twilight' && <div className="grid gap-1"><span>Twilight ends when the Sun is this far down</span><Seg label="Depression of the Sun" value={String(fig.dip) as '6'} options={DIPS} onChange={(x) => act.fig({ dip: Number(x) })} /></div>}
      <Check on={names} onChange={() => act.layer('labels')}>Names and values</Check>
    </div>
  );
}

function Head({ sym, name, children }: { sym: string; name: string; children: React.ReactNode }) {
  return <div className="mb-1 flex items-center justify-between gap-2"><span><Tex t={sym} /> <span className="ml-1">{name}</span></span>{children}</div>;
}

function Inputs() {
  const s = useStore(), c = useComputed();
  const unit = s.hours ? 'hour' as const : 'deg' as const, st = s.hours ? 0.25 : 1;
  const time = (x: number) => (s.hours ? hms(x) : deg(x, 2));
  const lim = 90 - Math.abs(s.phi), south = s.phi < 0;
  const zones: Zone[] = south
    ? [{ from: -90, to: -lim, kind: 'solid' }, { from: lim, to: 90, kind: 'hatch' }]
    : [{ from: lim, to: 90, kind: 'solid' }, { from: -90, to: -lim, kind: 'hatch' }];
  const H0 = c.day.H0, up: Zone[] = H0 === null ? (c.day.status === 'circumpolar' ? [{ from: -180, to: 180, kind: 'solid' }] : []) : [{ from: -H0, to: H0, kind: 'solid' }];
  const range = (x: number, name: string) => (Math.abs(x) > 90 ? `${name} lies between −90° and 90°.` : null);
  const sun = s.object === 'sun';
  return (
    <div className="mt-4 grid gap-4">
      <div>
        <Head sym="\varphi" name="Latitude"><AngleField id="phi" label="Latitude in degrees" value={s.phi} show={deg(s.phi, 2)} unit="deg" step={1} onCommit={(x) => range(x, 'Latitude') ?? act.phi(x)} /></Head>
        <Scale label="Latitude" value={s.phi} min={-90} max={90} step={0.5} minor={15} marks={LAT} needle="var(--text)" onChange={act.phi} text={deg(s.phi, 1)} />
      </div>
      <div>
        <label className="mb-1 block" htmlFor="object">Object X</label>
        <select id="object" className="field" value={s.object === 'star' ? String(s.starId) : s.object} onChange={(e) => (e.target.value === 'sun' ? act.sun(s.sunLon) : e.target.value === 'free' ? act.free() : act.star(Number(e.target.value)))}>
          <option value="free">Any point: set α and δ</option>
          <option value="sun">The Sun, on the ecliptic</option>
          <optgroup label="Stars">{NAMED.map((n) => <option key={n.id} value={n.id}>{n.name} ({n.bayer})</option>)}</optgroup>
        </select>
      </div>
      {sun && <div>
        <Head sym="\htmlClass{k-ecl}{\lambda}" name={'Sun, ' + sunDate(s.sunLon)}><AngleField id="lon" label="Ecliptic longitude of the Sun in degrees" value={s.sunLon} show={deg(s.sunLon, 2)} unit="deg" step={1} onCommit={(x) => act.sun(x)} /></Head>
        <Scale label="Ecliptic longitude of the Sun" value={s.sunLon} min={0} max={360} step={0.5} minor={30} marks={SUN} needle="var(--f-ecl)" onChange={(x) => act.sun(x === 360 ? 359.99 : x)} text={`${deg(s.sunLon, 1)}, ${sunDate(s.sunLon)}`} />
      </div>}
      <div>
        <Head sym="\htmlClass{k-ha}{\delta}" name="Declination"><AngleField id="dec" label="Declination in degrees" value={s.dec} show={deg(s.dec, 2)} unit="deg" step={1} onCommit={(x) => range(x, 'Declination') ?? act.dec(x)} /></Head>
        <Scale label="Declination" value={s.dec} min={-90} max={90} step={0.5} minor={15} marks={DEC} zones={zones} needle="var(--f-ha)" onChange={act.dec} text={deg(s.dec, 1)} />
        <p className="mt-1 text-muted">{Math.abs(s.phi) < 0.005 ? 'At the equator no star is circumpolar.' : <>Circumpolar {south ? 'below' : 'above'} {deg(south ? -lim : lim, 1)}, never rises {south ? 'above' : 'below'} {deg(south ? lim : -lim, 1)}.</>}</p>
      </div>
      <div className="grid gap-2">
        <Seg label="Set the position by" value={s.drive} options={[{ id: 'H', label: 'Set H' }, { id: 'LST', label: 'Set α and LST' }]} onChange={(drive) => act.set({ drive, ...(drive === 'LST' ? { layers: { ...s.layers, celestial: true } } : {}) })} />
        {s.drive === 'H'
          ? <div>
            <Head sym="\htmlClass{k-ha}{H}" name="Hour angle"><AngleField id="H" label="Hour angle" value={c.H} show={time(c.H)} unit={unit} step={s.hours ? 15 * st : st} onCommit={act.H} /></Head>
            <Scale label="Hour angle, east to west" value={norm180(c.H)} min={-180} max={180} step={0.5} minor={15} marks={[...hourMarks(s.hours), ...(H0 === null ? [] : [{ at: -H0, diamond: true }, { at: H0, diamond: true }])]} zones={up} needle="var(--f-ha)" onChange={act.H} text={time(c.H)} />
            <p className="mt-1 flex justify-between text-muted"><span>East</span><span>Meridian</span><span>West</span></p>
          </div>
          : <Fragment>
            <div>
              <Head sym="\htmlClass{k-cel}{\alpha}" name="Right ascension"><AngleField id="ra" label="Right ascension" value={s.ra} show={time(s.ra)} unit={unit} step={s.hours ? 15 * st : st} onCommit={act.ra} /></Head>
              <Scale label="Right ascension" value={s.ra} min={0} max={360} step={0.5} minor={15} marks={fullMarks(s.hours)} needle="var(--f-cel)" onChange={act.ra} text={time(s.ra)} />
            </div>
            <div>
              <Head sym="\htmlClass{k-cel}{\mathrm{LST}}" name="Sidereal"><AngleField id="lst" label="Local sidereal time" value={s.lst} show={time(s.lst)} unit={unit} step={s.hours ? 15 * st : st} onCommit={act.lst} /></Head>
              <Scale label="Local sidereal time" value={s.lst} min={0} max={360} step={0.5} minor={15} marks={fullMarks(s.hours)} needle="var(--f-cel)" onChange={act.lst} text={time(s.lst)} />
            </div>
            <p><Tex t="\htmlClass{k-ha}{H} = \htmlClass{k-cel}{\mathrm{LST}} - \htmlClass{k-cel}{\alpha}" /> = <span className="k-ha">{time(c.H)}</span></p>
          </Fragment>}
      </div>
    </div>
  );
}

function Cases() {
  const preset = useStore((s) => s.preset);
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  return (
    <details className="fold mt-3 border-t border-line pt-1" open>
      <summary>Edge cases</summary>
      {groups.map((g) => (
        <div key={g} className="pb-2">
          <h2 className="font-normal text-muted">{g}</h2>
          {PRESETS.filter((p) => p.group === g).map((p) => <button key={p.id} className="case" aria-pressed={preset === p.id} onClick={() => act.preset(p.id)}>{p.label}</button>)}
        </div>
      ))}
    </details>
  );
}

function Layers() {
  const L = useStore((s) => s.layers);
  return (
    <details className="fold mt-2 border-t border-line pt-1" open>
      <summary>Layers</summary>
      <Check on={L.horizontal} onChange={() => act.layer('horizontal')} swatch="var(--f-hor)" note={<Tex t="\htmlClass{k-hor}{h,\,A,\,z}" />}>Horizontal</Check>
      <Check on={L.hourAngle} onChange={() => act.layer('hourAngle')} swatch="var(--f-ha)" note={<Tex t="\htmlClass{k-ha}{H,\,\delta}" />}>Hour angle</Check>
      <Check on={L.celestial} onChange={() => act.layer('celestial')} swatch="var(--f-cel)" note={<Tex t="\htmlClass{k-cel}{\alpha,\,\mathrm{LST}}" />}>Right ascension</Check>
      <Check on={L.ecliptic} onChange={() => act.layer('ecliptic')} swatch="var(--f-ecl)" note={<Tex t="\htmlClass{k-ecl}{\lambda,\,\beta}" />}>Ecliptic</Check>
      <Check on={L.trail} onChange={() => act.layer('trail')} swatch="var(--f-x)">Path of X over a day</Check>
      <Check on={L.labels} onChange={() => act.layer('labels')}>Names and values</Check>
      <Check on={L.stars} onChange={() => act.layer('stars')}>Stars to magnitude 4.3</Check>
      <Check on={L.gridHor} onChange={() => act.layer('gridHor')} swatch="var(--f-hor)">Horizontal grid</Check>
      <Check on={L.gridEqu} onChange={() => act.layer('gridEqu')} swatch="var(--f-ha)">Equatorial grid</Check>
    </details>
  );
}
