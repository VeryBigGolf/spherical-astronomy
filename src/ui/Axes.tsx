/** The panels of the lesson on turned axes: the three lengths, the two pieces, and the three equations with other names in them. */
import { useEffect, useRef } from 'react';
import { deg, num } from '../astro/format';
import { cosd, equToEcl, hourAngle, sind } from '../astro/sphere';
import { reducedMotion } from '../scene/theme';
import { act, useStore } from '../store';
import { measure, STEP, turnOf } from '../turn';
import { Tex } from './bits';

const k = (c: string, s: string) => `\\htmlClass{k-${c}}{${s}}`;
const psi = k('cel', '\\psi'), theta = k('ha', '\\theta'), chi = k('x', '\\chi'), psi1 = k('ecl', "\\psi'"), theta1 = k('ecl', "\\theta'"), y = k('ha', 'y'), z = k('cel', 'z'), x1 = k('ecl', "x'"), y1 = k('ecl', "y'"), z1 = k('ecl', "z'");
const al = k('cel', '\\alpha'), de = k('ha', '\\delta'), ep = k('x', '\\varepsilon'), la = k('ecl', '\\lambda'), be = k('ecl', '\\beta'), A = k('hor', 'A'), h = k('hor', 'h'), H = k('ha', 'H'), f = '\\phi';
/** The three equations for any names. The second is long, so it takes two lines. */
const three = (p: string, t: string, c: string, p1: string, t1: string): [string[], string[], string[]] => [
  [`\\cos ${p1}\\cos ${t1}`, `\\cos ${p}\\cos ${t}`], [`\\sin ${p1}\\cos ${t1}`, `\\sin ${p}\\cos ${t}\\cos ${c}`, `+\\sin ${t}\\sin ${c}`], [`\\sin ${t1}`, `\\sin ${t}\\cos ${c}`, `-\\sin ${p}\\cos ${t}\\sin ${c}`],
];
const write = ([left, ...right]: string[]) => `\\begin{aligned}${left}={}&${right.join('\\\\&')}\\end{aligned}`;
const useTurn = () => { const s = useStore(), t = turnOf(s.step, s); return { t, m: measure(t) }; };
const n = (x: number) => num(x, 3);

export function Legs() {
  const { m } = useTurn();
  return <>
    <p className="fact">The shadow of X on the flat circle has the length <Tex t={`\\cos ${theta}`} />. It is then split into x and y.</p>
    <table className="reads sums"><tbody>
      <tr><th scope="row"><Tex t={`x=\\cos ${psi}\\cos ${theta}`} /></th><td>{n(m.x)}</td></tr><tr><th scope="row"><Tex t={`${y}=\\sin ${psi}\\cos ${theta}`} /></th><td>{n(m.y)}</td></tr><tr><th scope="row"><Tex t={`${z}=\\sin ${theta}`} /></th><td>{n(m.z)}</td></tr>
    </tbody></table>
  </>;
}

/** Turns the frame from its first place to the angle on the slider, so that the turn is seen as one movement. */
export function Swing() {
  const { m } = useTurn(), run = useRef(0), stop = () => cancelAnimationFrame(run.current);
  useEffect(() => stop, []);
  const go = () => {
    stop(); const to = useStore.getState().turn.chi < 5 ? 28 : Math.round(useStore.getState().turn.chi);
    if (reducedMotion()) { act.axes({ chi: to }); return; }
    const t0 = performance.now(), frame = (t: number) => { const q = Math.min(1, Math.max(0, (t - t0) / 1800)), e = q * q * (3 - 2 * q); act.axes({ chi: q === 1 ? to : to * e }); if (q < 1) run.current = requestAnimationFrame(frame); };
    run.current = requestAnimationFrame(frame);
  };
  return <>
    <button className="btn w-full" onClick={go}>Turn the axes from the start</button>
    <table className="reads sums"><thead><tr><td /><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>
      {([['x', "x'", m.x, m.x], ['y', "y'", m.y, m.y1], ['z', "z'", m.z, m.z1]] as const).map(([a, b, u, v]) => <tr key={a}><th scope="row"><Tex t={`${a},\\; ${k('ecl', b)}`} /></th><td>{n(u)}</td><td className="k-ecl">{n(v)}</td></tr>)}
    </tbody></table>
  </>;
}

export function Pieces() {
  const { t, m } = useTurn(), c = cosd(t.chi), s = sind(t.chi), up = useStore((q) => q.step) === STEP.y;
  return <div className="sum">
    <Tex block t={up ? `${y1}=${y}\\cos ${chi}+${z}\\sin ${chi}` : `${z1}=${z}\\cos ${chi}-${y}\\sin ${chi}`} />
    <p>{up ? <><span className="k-ha">{n(m.y * c)}</span> + <span className="k-cel">{n(m.z * s)}</span> = <b className="k-ecl">{n(m.y1)}</b></> : <><span className="k-cel">{n(m.z * c)}</span> − <span className="k-ha">{n(m.y * s)}</span> = <b className="k-ecl">{n(m.z1)}</b></>}</p>
  </div>;
}

/** Each line of the turn, and below it the same line written with angles. */
export function Three() {
  const { m } = useTurn(), eq = three(psi, theta, chi, psi1, theta1), short = [`${x1}=x`, `${y1}=${y}\\cos ${chi}+${z}\\sin ${chi}`, `${z1}=${z}\\cos ${chi}-${y}\\sin ${chi}`];
  return <>
    <Pairs from={short} to={eq.map(write)} />
    <p className="fact">Now <span className="k-ecl">ψ′ = <b>{deg(m.psi1, 1)}</b></span> and <span className="k-ecl">θ′ = <b>{deg(m.theta1, 1)}</b></span>.</p>
  </>;
}
const Pairs = ({ from, to }: { from: string[]; to: string[] }) => <ol className="become">{to.map((t, i) => <li key={t}><Tex block t={from[i]} /><Tex block t={t} /></li>)}</ol>;

/** Who is who: the general names and the names of a real pair. */
export function Who() {
  const s = useStore(), hor = s.step === STEP.horizon;
  const rows: [string, string, string][] = hor
    ? [['Shared axis', 'x', '\\text{W}'], ['First pole', 'z', '\\text{Z}'], ['Second pole', "z'", '\\text{NCP}'], ['Turn', chi, `90^\\circ-${f}`], ['First angles', `${psi},\\ ${theta}`, `270^\\circ-${A},\\ ${h}`], ['New angles', `${psi1},\\ ${theta1}`, `90^\\circ-${H},\\ ${de}`]]
    : [['Shared axis', 'x', '♈\uFE0E'], ['First pole', 'z', '\\text{NCP}'], ['Second pole', "z'", '\\text{NEP}'], ['Turn', chi, `${ep}=23.4^\\circ`], ['First angles', `${psi},\\ ${theta}`, `${al},\\ ${de}`], ['New angles', `${psi1},\\ ${theta1}`, `${la},\\ ${be}`]];
  return <table className="sys who"><thead><tr><td /><th scope="col">General</th><th scope="col">Here</th></tr></thead><tbody>{rows.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td><Tex t={b} /></td><td>{c.startsWith('♈') ? <span className="k-ecl">{c}</span> : <Tex t={c} />}</td></tr>)}</tbody></table>;
}

export function Renamed() {
  const s = useStore();
  if (s.step === STEP.horizontal) {
    const m = measure(turnOf(s.step, s)), Ha = hourAngle(s.lst, s.ra);
    return <>
      <div className="become"><Tex block t={write([`\\sin ${H}\\cos ${de}`, `-\\sin ${A}\\cos ${h}`])} /><Tex block t={write([`\\cos ${H}\\cos ${de}`, `\\sin ${h}\\cos ${f}`, `-\\cos ${A}\\cos ${h}\\sin ${f}`])} /><Tex block t={write([`\\sin ${de}`, `\\sin ${h}\\sin ${f}`, `+\\cos ${A}\\cos ${h}\\cos ${f}`])} /></div>
      <p className="fact">From <span className="k-hor">h</span> and <span className="k-hor">A</span> you get <span className="k-ha">H = <b>{deg(Ha, 1)}</b></span> and <span className="k-ha">δ = <b>{deg(m.theta1, 1)}</b></span>. For the way back, turn by the same angle the other way.</p>
    </>;
  }
  const e = equToEcl(s.ra, s.dec), c = cosd(e.lon) * cosd(e.lat), q = sind(e.lon) * cosd(e.lat);
  return <>
    <Pairs from={three(psi, theta, chi, psi1, theta1).map(write)} to={three(al, de, ep, la, be).map(write)} />
    <p className="fact">Here the three sides are {n(c)}, {n(q)} and {n(sind(e.lat))}. The last one gives <span className="k-ecl">β = <b>{deg(e.lat, 1)}</b></span>. The signs of the first two give the quadrant, so <span className="k-ecl">λ = <b>{deg(e.lon, 1)}</b></span>.</p>
  </>;
}

/** The parts of the triangle of the two poles, read off from the axes. */
export function Parts() {
  const { t, m } = useTurn(), a = k('x', 'a'), b = k('hor', 'b'), c = k('ha', 'c');
  const rows: [string, string, number][] = [['A', `90^\\circ+${psi}`, 90 + t.psi], ['B', `90^\\circ-${psi1}`, 90 - m.psi1], [a, `90^\\circ-${theta1}`, 90 - m.theta1], [b, `90^\\circ-${theta}`, 90 - t.theta], [c, chi, t.chi]];
  return <table className="sys who"><thead><tr><th scope="col">Triangle</th><th scope="col">Axes</th><th scope="col">Now</th></tr></thead><tbody>{rows.map(([x, y, v]) => <tr key={x}><th scope="row"><Tex t={x} /></th><td><Tex t={y} /></td><td>{deg(v, 1)}</td></tr>)}</tbody></table>;
}
