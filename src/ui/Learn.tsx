/** One topic, one idea at a time. Only the sliders that this idea needs are here. */
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { deg, duration, hms, num } from '../astro/format';
import { read } from '../astro/mount';
import { onPage } from '../astro/page';
import { add, cosd, cross, eclToEqu, equToGal, hadecToVec, scale, sind, type Vec3, unit } from '../astro/sphere';
import { SYM } from '../astro/derive';
import { arc } from '../scene/curves';
import { act, mountOf, skyOf, useComputed, useStore } from '../store';
import { angleAt, BALL, BANDS, twilightOf, twoPlaces } from '../lessons';
import { type Extra, topicOf, TOPICS } from '../topics';
import { AngleField, Proofs, Seg, Tex } from './bits';
import { Legs, Parts, Pieces, Renamed, Swing, Three, Who } from './Axes';
import { Knob } from './Knob';

export const Chevron = () => <svg width="7" height="12" viewBox="0 0 7 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 1L1 6l5 5" /></svg>;
export const Back = () => <a className="back" href="#"><Chevron />All topics</a>;

export function Learn() {
  const { topic, step, math } = useStore(), t = topicOf(topic), s = t.steps[step], last = step === t.steps.length - 1, next = TOPICS[TOPICS.indexOf(t) + 1];
  const top = useRef<HTMLHeadingElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } top.current?.focus({ preventScroll: true }); }, [topic, step]);
  return (
    <aside className="panel learn" aria-label={t.name}>
      <nav className="flex items-center justify-between"><Back /><span className="text-muted">{t.name}</span></nav>
      <div className="steps" role="group" aria-label="Steps">{t.steps.map((x, i) => <button key={x.title} type="button" aria-current={i === step ? 'step' : undefined} aria-label={`Step ${i + 1}: ${x.title}`} title={x.title} className={i <= step ? 'on' : ''} onClick={() => act.learn(topic, i)} />)}</div>
      <h1 ref={top} tabIndex={-1}>{s.title}</h1>
      <p className="say">{s.say}</p>
      {s.knobs.length > 0 && <div className="grid gap-4">{s.knobs.map((k) => <Knob key={k} id={k} zones={topic === 'turning' && step >= 3} />)}</div>}
      {s.extra?.map((x) => <Fragment key={x}>{EXTRA[x]()}</Fragment>)}
      {s.formulas && <div className="follow"><h2>{s.formulas.length > 1 ? 'Formulas that follow' : 'The formula that follows'}</h2><Proofs of={s.formulas} /></div>}
      <div className="move">
        <button className="btn" onClick={() => act.learn(topic, step - 1)} disabled={step === 0}>Back</button>
        {last ? next ? <button className="btn solid" onClick={() => act.learn(next.id)}>Next topic: {next.name}</button> : <a className="btn solid" href="#quiz">Try the quiz</a> : <button className="btn solid" onClick={() => act.learn(topic, step + 1)}>Next: {t.steps[step + 1].title}</button>}
      </div>
      <div className="aside">
        {t.maths && <button className="link" aria-pressed={math} onClick={() => act.panel('math')}>{math ? 'Hide the maths' : 'Show the maths'}</button>}
        {topic !== 'earth' && topic !== 'circles' && topic !== 'ecliptic' && topic !== 'axes' && <a className="link" href="#all">See every line</a>}
      </div>
    </aside>
  );
}

function Play() {
  const playing = useStore((s) => s.playing);
  return <button className="btn w-full" onClick={act.play}><PlayIcon on={playing} />{playing ? 'Pause' : 'Play one day'}</button>;
}
export const PlayIcon = ({ on }: { on: boolean }) => <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" aria-hidden="true">{on ? <path d="M0 0h3.5v12H0zM6.5 0H10v12H6.5z" /> : <path d="M0 0l10 6-10 6z" />}</svg>;

function Day() {
  const d = useComputed().day, sun = useStore((s) => s.object === 'sun'), x = sun ? 'The Sun' : 'X';
  return <p className="fact">{d.status === 'rises-sets' ? <>{x} rises and sets. It is up for <b>{duration(d.hoursUp)}</b>.</> : d.status === 'circumpolar' ? <>{x} <b>never sets</b> here.{sun ? '' : ' It is circumpolar.'}</> : <>{x} <b>never rises</b> here.</>}</p>;
}
function Equal() {
  const phi = useStore((s) => s.phi);
  return <p className="fact">The {phi < 0 ? 'SCP' : 'NCP'} is <b>{deg(Math.abs(phi), 1)}</b> above {phi < 0 ? 'S' : 'N'}, the same as <Tex t={phi < 0 ? '|\\phi|' : '\\phi'} />. Measure the height of the pole and you know your latitude.</p>;
}
function Readings() {
  const s = useStore(), sky = skyOf(s), dial = read(hadecToVec(s.lst - s.ra, s.dec, s.phi), mountOf(s).base);
  return (
    <table className="reads"><thead><tr><td /><th scope="col">Altitude</th><th scope="col">Azimuth</th></tr></thead><tbody>
      <tr className="k-hor"><th scope="row">Your sky</th><td>{deg(sky.h, 1)}</td><td>{deg(sky.A, 1)}</td></tr>
      <tr className="k-ecl"><th scope="row">Its dials</th><td>{deg(dial.h, 1)}</td><td>{deg(dial.A, 1)}</td></tr>
    </tbody></table>
  );
}
function Equatorial() {
  const s = useStore(), p = mountOf(s).posture;
  return <p className="fact">At <Tex t={`\\phi = ${deg(s.phi, 1).replace('°', '^\\circ')}`} /> the base leans by <b>{deg(p.tilt, 1)}</b>. Its altitude dial now shows {s.phi < 0 ? <Tex t="-\delta" /> : <Tex t="\delta" />} and its azimuth dial {s.phi < 0 ? <>runs with <Tex t="-H" /></> : <>shows <Tex t="H" /></>}.</p>;
}

function Hints() {
  const { hints, phi } = useStore(), { found } = mountOf(useStore());
  const gap = found ? Math.abs(found.apart[0] - found.apart[1]) : 0;
  const cell = (i: 0 | 1, part: 'sky' | 'dial', k: 'h' | 'A') => <AngleField id={`${part}${i}${k}`} label={`Star ${i + 1}, ${part === 'sky' ? 'in the sky' : 'on the dials'}, ${k === 'h' ? 'altitude' : 'azimuth'}`} value={hints[i][part][k]} show={deg(hints[i][part][k], 1)} unit="deg" step={1} width={84} onCommit={(x) => (k === 'h' && Math.abs(x) > 90 ? 'Altitude lies between −90° and 90°.' : act.hint(i, part, { [k]: k === 'A' ? ((x % 360) + 360) % 360 : x }))} />;
  return (
    <>
      <table className="reads fill"><thead><tr><td /><th scope="col">Altitude</th><th scope="col">Azimuth</th></tr></thead><tbody>
        {([0, 1] as const).map((i) => <Fragment key={i}>
          <tr className="k-hor"><th scope="row">Star {i + 1}, sky</th><td>{cell(i, 'sky', 'h')}</td><td>{cell(i, 'sky', 'A')}</td></tr>
          <tr className="k-ecl gap"><th scope="row">on the dials</th><td>{cell(i, 'dial', 'h')}</td><td>{cell(i, 'dial', 'A')}</td></tr>
        </Fragment>)}
      </tbody></table>
      <button className="link" onClick={() => act.hint(0, 'sky', { h: Math.abs(phi), A: phi < 0 ? 180 : 0 })}>Star 1 is the pole star</button>
      {found
        ? <p className="fact" aria-live="polite">It leans by <b>{deg(found.posture.tilt, 1)}</b> towards azimuth <b>{deg(found.posture.toward, 1)}</b>, and its dial is turned by <b>{deg(found.posture.twist, 1)}</b>.{gap > 1 && <span className="warn"> But the stars are {deg(found.apart[0], 1)} apart in the sky and {deg(found.apart[1], 1)} on the dials. Check the numbers.</span>}</p>
        : <p className="fact warn" aria-live="polite">These two stars are at the same place or exactly opposite. Choose another star.</p>}
    </>
  );
}

/** The triangle by itself, seen straight on, as it is drawn beside the dome when a problem is solved by hand. */
function Alone() {
  const s = useStore(), c = useComputed(), t = c.tri;
  const d = useMemo(() => {
    const X = hadecToVec(c.H, s.dec, s.phi), Z: Vec3 = [0, 0, 1], P = hadecToVec(0, 90, s.phi), mid = add(add(X, Z), P);
    if (Math.hypot(...mid) < 0.05 || Math.min(t.PZ, t.PX, t.ZX, 180 - t.ZX) < 2 || t.degenerate !== 'none') return null;
    const n = unit(mid), r = unit(cross(Z, n)), up = Math.hypot(...cross(Z, n)) < 0.02 ? unit(P) : cross(n, r), u = unit(add(up, scale(n, -(up[0] * n[0] + up[1] * n[1] + up[2] * n[2])))), frame = { n, u, r: cross(u, n) }, q = { frame, bow: [0, 0] as [number, number] };
    const sides = [arc(P, Z), arc(Z, X), arc(X, P)].map((a) => a.map((v) => onPage(v, q))), all = sides.flat();
    const x0 = Math.min(...all.map((a) => a[0])), x1 = Math.max(...all.map((a) => a[0])), y0 = Math.min(...all.map((a) => a[1])), y1 = Math.max(...all.map((a) => a[1])), k = Math.min(168 / (x1 - x0), 128 / (y1 - y0));
    const at = ([x, y]: readonly [number, number]): [number, number] => [150 + (x - (x0 + x1) / 2) * k, 92 - (y - (y0 + y1) / 2) * k];
    const pts = sides.map((a) => a.map(at)), corner = [pts[0][0], pts[1][0], pts[2][0]], cx = (corner[0][0] + corner[1][0] + corner[2][0]) / 3, cy = (corner[0][1] + corner[1][1] + corner[2][1]) / 3;
    const off = ([x, y]: [number, number], g: number): [number, number] => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + ((x - cx) / l) * g, y + ((y - cy) / l) * g]; };
    return { pts, corner: corner.map((p) => off(p, 15)), mids: pts.map((a) => { const [x, y] = off(a[a.length >> 1], 16), l = x - cx; return { x, y, end: l > 14 ? 'start' : l < -14 ? 'end' : 'middle' }; }), dots: corner };
  }, [c.H, s.dec, s.phi, t]);
  const line = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''), bar = (x: number) => deg(x, 1), a = sind(s.phi) * sind(s.dec), b = cosd(s.phi) * cosd(s.dec) * cosd(c.H), f = (x: number) => x.toFixed(4).replace('-', '−');
  return (
    <>
      {d ? <svg viewBox="0 0 300 184" className="alone" role="img" aria-label={`Triangle PZX alone: PZ ${bar(t.PZ)}, PX ${bar(t.PX)}, ZX ${bar(t.ZX)}`}>
        <path d={line(d.pts.flat()) + 'z'} fill="var(--f-x)" opacity="0.13" />
        {d.pts.map((p, i) => <path key={i} d={line(p)} fill="none" strokeWidth="2.6" strokeLinecap="round" stroke={['var(--text)', 'var(--f-hor)', 'var(--f-ha)'][i]} />)}
        {d.corner.map(([x, y], i) => <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="corner" fill={['var(--f-ha)', 'var(--text)', 'var(--f-x)'][i]}>{'PZX'[i]}</text>)}
        {d.mids.map((m, i) => <text key={i} x={m.x} y={m.y} textAnchor={m.end as 'start'} dominantBaseline="central" fill={['var(--text)', 'var(--f-hor)', 'var(--f-ha)'][i]}>{[bar(t.PZ), bar(t.ZX), bar(t.PX)][i]}</text>)}
      </svg> : <p className="fact">X is on the meridian or at a corner, so the triangle is closed up. Move the hour angle a little.</p>}
      <div className="grid gap-1"><Tex block t={`\\sin ${SYM.h} = \\sin ${SYM.phi}\\sin ${SYM.dec}+\\cos ${SYM.phi}\\cos ${SYM.dec}\\cos ${SYM.H}`} />
        <p className="tabular-nums">= {f(a)} {b < 0 ? '−' : '+'} {f(Math.abs(b))} = {f(a + b)}, so <span className="k-hor font-semibold">h = {deg(c.h, 2)}</span></p></div>
      <button className="link" onClick={() => act.set({ phi: 15, dec: 38.8, ra: 279.25, lst: 319.25, object: 'free', starId: null })}>Try it with Vega from 15° N, at LST 21h 17m</button>
    </>
  );
}

/* ---------- circles ---------- */
function Cut() { const cut = useStore((s) => s.ball.cut); return <p className="fact">{cut < 0.5 ? <>The cut goes through the centre. This is a <b>great circle</b>.</> : <>Its radius is <b>{num(cosd(cut), 2)}</b> of the radius of the ball, which is cos {deg(cut, 0)}.</>}</p>; }
function Gap() {
  const gap = useStore((s) => s.ball.gap), p = twoPlaces(gap);
  return <table className="reads"><tbody><tr className="k-x"><th scope="row">Along the small circle</th><td>{deg(p.small, 1)}</td></tr><tr className="k-ha"><th scope="row">Along the great circle</th><td>{deg(p.great, 1)}</td></tr></tbody></table>;
}
function Sum() {
  const [A, B, C] = BALL, a = angleAt(A, B, C), b = angleAt(B, A, C), c = angleAt(C, A, B);
  return <p className="fact">Here A + B + C = {deg(a, 0)} + {deg(b, 0)} + {deg(c, 0)} = <b>{deg(a + b + c, 0)}</b>. On flat paper it is always 180°. On a ball it is always more.</p>;
}

/* ---------- star time and the systems ---------- */
function StarTime() {
  const s = useStore(), { H } = useComputed();
  return <p className="fact"><span className="k-ha">H = {hms(H, false)}</span> and <span className="k-cel">α = {hms(s.ra, false)}</span>. Together they are <b className="k-cel">LST = {hms(s.lst, false)}</b>{H + s.ra >= 360 ? ', after you take away 24h.' : '.'}</p>;
}
interface System { name: string; circle: string; pole: string; zero: string; way: string; turns: string; k: string; ka?: string; a: [string, number, string]; b: [string, number, string] }
function useSystems(): System[] {
  const s = useStore(), c = useComputed(), g = equToGal(s.ra, s.dec);
  return [
    { name: 'Horizontal', circle: 'horizon', pole: 'zenith Z', zero: 'N', way: 'through E', turns: 'Both change with time and place', k: 'hor', a: ['A', c.AN, 'azimuth'], b: ['h', c.h, 'altitude'] },
    { name: 'Hour angle', circle: 'celestial equator', pole: 'NCP', zero: 'your meridian', way: 'to the west', turns: 'H changes with time, δ does not', k: 'ha', a: ['H', c.H, 'hour angle'], b: ['\\delta', s.dec, 'declination'] },
    { name: 'Equatorial', circle: 'celestial equator', pole: 'NCP', zero: '♈︎', way: 'to the east', turns: 'Both stay the same', k: 'ha', ka: 'cel', a: ['\\alpha', s.ra, 'right ascension'], b: ['\\delta', s.dec, 'declination'] },
    { name: 'Ecliptic', circle: 'ecliptic', pole: 'NEP', zero: '♈︎', way: 'to the east', turns: 'Both stay the same', k: 'ecl', a: ['\\lambda', c.ecl.lon, 'ecliptic longitude'], b: ['\\beta', c.ecl.lat, 'ecliptic latitude'] },
    { name: 'Galactic', circle: 'plane of the Galaxy', pole: 'NGP', zero: 'the galactic centre', way: 'to the east', turns: 'Both stay the same', k: 'cel', a: ['l', g.l, 'galactic longitude'], b: ['b', g.b, 'galactic latitude'] },
  ];
}
function Card() {
  const x = useSystems()[useStore((s) => s.step) - 1]; if (!x) return null;
  return (
    <dl className="card">
      <dt>Main circle</dt><dd>{x.circle}</dd><dt>Its pole</dt><dd>{x.pole}</dd><dt>Zero</dt><dd>{x.zero}, {x.way}</dd>
      <dt>Along it</dt><dd className={'k-' + (x.ka ?? x.k)}><Tex t={x.a[0]} /> {x.pole === 'NCP' ? hms(x.a[1], false) : deg(x.a[1], 1)}, {x.a[2]}</dd><dt>Away from it</dt><dd className={'k-' + x.k}><Tex t={x.b[0]} /> {deg(x.b[1], 1)}, {x.b[2]}</dd><dt>When time passes</dt><dd>{x.turns}</dd>
    </dl>
  );
}
function Table() {
  return <table className="sys"><thead><tr><th scope="col">System</th><th scope="col">Zero</th><th scope="col">Along</th><th scope="col">Away</th></tr></thead><tbody>{useSystems().map((x) => <tr key={x.name}><th scope="row">{x.name}</th><td>{x.zero === 'your meridian' ? 'meridian' : x.zero === 'the galactic centre' ? 'centre' : x.zero}</td><td className={'k-' + (x.ka ?? x.k)}><Tex t={x.a[0]} /> {deg(x.a[1], 0)}</td><td className={'k-' + x.k}><Tex t={x.b[0]} /> {deg(x.b[1], 0)}</td></tr>)}</tbody></table>;
}

/* ---------- equator and ecliptic, twilight ---------- */
function EclTriangle() { const e = useComputed().ecl; return <p className="fact">Solved, this star has <span className="k-ecl">λ = <b>{deg(e.lon, 1)}</b></span> and <span className="k-ecl">β = <b>{deg(e.lat, 1)}</b></span>.</p>; }
function SunTriangle() { const s = eclToEqu(useStore((x) => x.sunLon), 0); return <p className="fact">On this date <span className="k-ha">δ = <b>{deg(s.dec, 1)}</b></span> and <span className="k-cel">α = <b>{hms(s.ra, false)}</b></span>.</p>; }
const Dip = () => <Seg label="Kind of twilight" value={String(useStore((s) => s.dip))} options={BANDS.map((b) => ({ id: String(b.dip), label: b.name }))} onChange={(x) => act.dip(Number(x) as 6 | 12 | 18)} />;
function Depth() {
  const h = useComputed().h, stage = h > 0 ? 'It is day.' : h > -6 ? 'Civil twilight: you can still read outside.' : h > -12 ? 'Nautical twilight: the horizon at sea can still be seen.' : h > -18 ? 'Astronomical twilight: the faint stars are still missing.' : 'It is night.';
  return <p className="fact" aria-live="polite">The Sun is <b>{deg(Math.abs(h), 1)}</b> {h < 0 ? 'below' : 'above'} the horizon. {stage}</p>;
}
function Dusk() {
  const s = useStore(), t = twilightOf(s), at = s.step;
  if (t.H1 === null) return <p className="fact warn">On this date the Sun does not set or does not rise here. Move closer to the equator.</p>;
  if (at > 1 && t.H2 === null) return <p className="fact warn">Here the Sun never gets {s.dip}° below the horizon on this date. Twilight lasts all night.</p>;
  return <p className="fact">{at === 1 ? <><span className="k-ha">H₁ = <b>{deg(t.H1, 1)}</b></span>, with δ = {deg(t.dec, 1)} for the Sun.</> : at === 2 ? <><span className="k-ha">H₂ = <b>{deg(t.H2!, 1)}</b></span>. At sunset it was H₁ = {deg(t.H1, 1)}.</> : <>H₂ − H₁ = {deg(t.H2! - t.H1, 1)}, so twilight lasts <b>{duration(t.dt!)}</b>.</>}</p>;
}
const EXTRA: Record<Extra, () => React.ReactNode> = { cut: () => <Cut />, gap: () => <Gap />, sum: () => <Sum />, lst: () => <StarTime />, card: () => <Card />, table: () => <Table />, eclTriangle: () => <EclTriangle />, sunTriangle: () => <SunTriangle />, dip: () => <Dip />, depth: () => <Depth />, twilight: () => <Dusk />, play: () => <Play />, day: () => <Day />, equal: () => <Equal />, readings: () => <Readings />, hints: () => <Hints />, equatorial: () => <Equatorial />, alone: () => <Alone />, legs: () => <Legs />, swing: () => <Swing />, pieces: () => <Pieces />, three: () => <Three />, who: () => <Who />, renamed: () => <Renamed />, parts: () => <Parts /> };
