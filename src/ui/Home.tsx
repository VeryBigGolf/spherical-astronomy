/** The start page: one question, two ways to look at the sky, then what builds on them. */
import { type ReactNode } from 'react';
import { type TopicId, TOPICS } from '../topics';
import { TopicArt } from './Art';
import { LookSwitch } from './Fold';

const Pick = ({ id, big }: { id: TopicId; big?: boolean }) => {
  const t = TOPICS.find((x) => x.id === id)!;
  return <a href={`#${id}/1`} className={`pick ${big ? 'big' : ''}`}><span className="frame"><TopicArt id={id} /></span><span className="name">{t.name}</span><span className="about">{t.about}</span></a>;
};
const Also = ({ to, name, children }: { to: string; name: string; children: ReactNode }) => <a href={`#${to}`} className="also"><b>{name}</b><span>{children}</span></a>;

export function Home() {
  return (
    <main className="home">
      <header><h1>How do you want to look at the sky?</h1><LookSwitch /></header>
      <p className="lead">New to this? Start with the first one. Each topic begins with a few lines and adds one idea at a time.</p>
      <div className="pair"><Pick id="earth" big /><Pick id="horizon" big /></div>
      <div className="four"><Pick id="turning" /><Pick id="sun" /><Pick id="triangle" /><Pick id="mount" /></div>
      <div className="more">
        <Also to="figures" name="Textbook figures">Four classic drawings you can change</Also>
        <Also to="quiz" name="Quiz">Estimate, check, see the working</Also>
        <Also to="all" name="Everything at once">All lines, all controls, special cases</Also>
      </div>
    </main>
  );
}
