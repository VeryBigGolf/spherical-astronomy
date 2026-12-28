/** All formulas in the order of the argument, and one page for each with its proof beside a drawing that follows the steps. */
import { useEffect, useMemo, useState } from 'react';
import { deg, num } from '../astro/format';
import { type Formula, formulaOf, FORMULAS, PARTS, startValues } from '../formulas';
import { useStore } from '../store';
import { topicOf } from '../topics';
import { Scale, Tex } from './bits';
import { Figure, useReading } from './Figure';
import { LookSwitch } from './Fold';
import { Back, Chevron } from './Learn';

export function Formulas() {
  const id = useStore((s) => s.formula), f = formulaOf(id);
  useEffect(() => { scrollTo(0, 0); }, [id]);
  return f ? <Proof key={f.id} f={f} /> : <List />;
}

function List() {
  return (
    <main className="sheet-page">
      <nav className="flex items-center justify-between"><Back /><LookSwitch /></nav>
      <h1>Every formula, and why it is true</h1>
      <p className="lead">Read the list from top to bottom: each proof uses only what comes before it. Open one to see it drawn, step by step.</p>
      {PARTS.map((p) => (
        <section key={p.id} aria-labelledby={'part-' + p.id}>
          <h2 id={'part-' + p.id}>{p.name}</h2><p className="about">{p.about}</p>
          <ul className="ledger">{FORMULAS.filter((f) => f.part === p.id).map((f) => (
            <li key={f.id}><a href={`#formulas/${f.id}`}><span><b>{f.name}</b><span className="about">{f.from}</span></span><span className="grid gap-1">{f.tex.map((t) => <Tex key={t} block t={'\\displaystyle ' + t} />)}</span></a></li>
          ))}</ul>
        </section>
      ))}
    </main>
  );
}

const fmt = (x: number, name: string) => (/degrees/.test(name) ? deg(x, 2) : num(x, 4));
function Proof({ f }: { f: Formula }) {
  const [v, setV] = useState(() => startValues(f)), { on, setOn, list } = useReading(f.proof.length, f.id), step = f.proof[on], d = useMemo(() => step.draw(v), [step, v]);
  const i = FORMULAS.indexOf(f), next = FORMULAS[i + 1], checks = f.check(v), view = step.view ?? f.view ?? { az: 285, alt: 24 };
  return (
    <main className="proof">
      <nav className="flex items-center justify-between"><a className="back" href="#formulas"><Chevron />All formulas</a><LookSwitch /></nav>
      <div className="split">
        <div className="text">
          <h1>{f.name}</h1>
          <div className="result">{f.tex.map((t) => <Tex key={t} block t={'\\displaystyle ' + t} />)}</div>
          <p className="say">{f.use}</p>
          {f.needs && <p className="about">This proof uses {f.needs.map((n, j) => <span key={n}>{j ? (j === f.needs!.length - 1 ? ' and ' : ', ') : ''}<a className="inline-link" href={`#formulas/${n}`}>{formulaOf(n)!.name}</a></span>)}.</p>}
          <h2>Where it comes from</h2>
          <ol className="walk" ref={(el) => { list.current = el; }}>
            {f.proof.map((p, j) => (
              <li key={j} data-item className={j === on ? 'on' : ''} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(j); }}>
                <button type="button" onClick={() => setOn(j)} onFocus={() => setOn(j)} aria-pressed={j === on} aria-label={`Show step ${j + 1} in the drawing`}>{j + 1}</button>
                <div><p>{p.say}</p>{p.tex && <Tex block t={p.tex} />}</div>
              </li>
            ))}
          </ol>
          {f.note && <p className="fact">{f.note}</p>}
          <div className="ends">
            {f.see && <a className="btn" href={`#${f.see[0]}/${f.see[1] + 1}`}>See it on the sphere: {topicOf(f.see[0]).name}</a>}
            {next && <a className="btn solid" href={`#formulas/${next.id}`}>Next: {next.name}</a>}
          </div>
        </div>
        <div className="side">
          <Figure d={d} view={view} reach={f.reach} centre={f.centre} label={`${f.name}, step ${on + 1}`} of={on} />
          <div className="try">
            <p className="about">Change the numbers. The two sides stay equal.</p>
            {f.vars.map((x) => (
              <div key={x.id}>
                <div className="flex justify-between gap-2"><span><Tex t={x.sym} /> <span className="ml-1">{x.name}</span></span><span className="font-semibold">{deg(v[x.id], 0)}</span></div>
                <Scale label={`${x.name}, in degrees`} value={v[x.id]} min={x.min} max={x.max} step={1} minor={x.max - x.min > 180 ? 30 : x.max - x.min > 60 ? 15 : 5} marks={[{ at: x.min, label: deg(x.min, 0), long: true }, { at: x.max, label: deg(x.max, 0), long: true }]} needle={x.c && x.c !== 'ink' ? `var(--f-${x.c})` : 'var(--text)'} onChange={(y) => setV((o) => ({ ...o, [x.id]: y }))} text={deg(v[x.id], 0)} />
              </div>
            ))}
            <table className="same"><thead><tr><td /><th scope="col">Measured</th><th scope="col">By formula</th></tr></thead><tbody>{checks.map((c) => <tr key={c.name}><th scope="row">{c.name}</th><td>{fmt(c.left, c.name)}</td><td>{fmt(c.right, c.name)}</td></tr>)}</tbody></table>
          </div>
        </div>
      </div>
    </main>
  );
}
