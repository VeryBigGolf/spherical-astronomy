/** The start page, in the order of learning: what the lines are, how to solve with them, why the formulas are true, practice. */
import { type ReactNode } from 'react';
import { FORMULAS, PARTS } from '../formulas';
import { type TopicId, TOPICS } from '../topics';
import { TopicArt } from './Art';
import { LookSwitch } from './Fold';

const Pick = ({ id, big }: { id: TopicId; big?: boolean }) => {
  const t = TOPICS.find((x) => x.id === id)!;
  return <a href={`#${id}/1`} className={`pick ${big ? 'big' : ''}`}><span className="frame"><TopicArt id={id} /></span><span className="name">{TOPICS.indexOf(t) + 1}. {t.name}</span><span className="about">{t.about}</span></a>;
};
const Also = ({ to, name, children }: { to: string; name: string; children: ReactNode }) => <a href={`#${to}`} className="also"><b>{name}</b><span>{children}</span></a>;
const ids = (part: 'meaning' | 'use') => TOPICS.filter((t) => t.part === part).map((t) => t.id);

export function Home() {
  const [a, b, ...rest] = ids('meaning');
  return (
    <main className="home">
      <header><h1>Know what each line means, and the formulas follow</h1><LookSwitch /></header>
      <p className="lead">New to this? Go from top to bottom. Each topic begins with a few lines and adds one idea at a time.</p>

      <section aria-labelledby="h-know">
        <div className="head"><h2 id="h-know">Get to know the sphere</h2><a className="link" href="#meanings">What every line means, in one list</a></div>
        <div className="pair"><Pick id={a} big /><Pick id={b} big /></div>
        <div className="five">{rest.map((id) => <Pick key={id} id={id} />)}</div>
      </section>

      <section aria-labelledby="h-solve">
        <div className="head"><h2 id="h-solve">Solve with a triangle</h2></div>
        <div className="four">{ids('use').map((id) => <Pick key={id} id={id} />)}</div>
      </section>

      <section aria-labelledby="h-try">
        <div className="head"><h2 id="h-try">Practise</h2></div>
        <div className="more">
          <Also to="quiz" name="Quiz">How to start, how many digits to give, and the full working</Also>
          <Also to="figures" name="Textbook figures">Four classic drawings you can change</Also>
          <Also to="all" name="Everything at once">All lines, all controls, special cases</Also>
        </div>
      </section>

      <section aria-labelledby="h-why">
        <div className="head"><h2 id="h-why">Why the formulas are true</h2><a className="link" href="#formulas">All {FORMULAS.length} formulas and proofs</a></div>
        <div className="why">{PARTS.map((p) => <div key={p.id}><h3>{p.name}</h3><ul>{FORMULAS.filter((f) => f.part === p.id).map((f) => <li key={f.id}><a className="link" href={`#formulas/${f.id}`}>{f.name}</a></li>)}</ul></div>)}</div>
      </section>
    </main>
  );
}
