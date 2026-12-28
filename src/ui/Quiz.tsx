import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { deg, hms, parseAngle } from '../astro/format';
import { derive, deriveTwilight, SYM } from '../astro/derive';
import { answerOf, FORM, KINDS, type QuizKind, START } from '../astro/quiz';
import { norm360 } from '../astro/sphere';
import { type DiurnalStatus } from '../astro/sphere';
import { quiz, useStore } from '../store';
import { Tex, Proofs } from './bits';

const STATUS: { id: DiurnalStatus; label: string }[] = [{ id: 'rises-sets', label: 'Rises and sets' }, { id: 'circumpolar', label: 'Circumpolar' }, { id: 'never-rises', label: 'Never rises' }];
const SECTION: Record<QuizKind, string> = { altitude: 'altitude', azimuth: 'azimuth', upper: 'culmination', lower: 'culmination', status: 'culmination', setting: 'rise', hourangle: 'time', sun: 'ecliptic', twilight: 'rise' };

/** Which steps of that derivation answer the question. */
const STEPS: Record<QuizKind, number[]> = { altitude: [2, 3], azimuth: [1, 2, 3], upper: [0], lower: [2], status: [0, 2, 3], setting: [1, 2], hourangle: [0], sun: [0], twilight: [] };
const minutes = (x: number) => `${x.toFixed(0)} min`;

const HOW = [
  'Draw a circle with the horizon, N and S, and Z on top.',
  'Put the NCP at the height ϕ above N. In the south, put the SCP at |ϕ| above S.',
  'Mark what is given: δ from the equator, H from the meridian to the west.',
  'Is X on the meridian? Then only add arcs. If not, join P, Z and X. The sides are 90° − ϕ, 90° − δ and 90° − h.',
  'Three parts known? Choose the rule that has them and the one you want. Then check the quadrant in your drawing.',
];

export function Quiz() {
  const s = useStore(), z = s.quiz!, { q } = z;
  const [text, setText] = useState(''), [pick, setPick] = useState<DiurnalStatus | null>(null), [error, setError] = useState('');
  const box = useRef<HTMLInputElement>(null), next = useRef<HTMLButtonElement>(null);
  useEffect(() => { setText(''); setPick(null); setError(''); box.current?.focus({ preventScroll: true }); }, [q]);
  useEffect(() => { if (z.phase === 'done') next.current?.focus({ preventScroll: true }); }, [z.phase]);
  const form = FORM[q.kind], begin = START[q.kind];
  const needsH = q.kind === 'altitude' || q.kind === 'azimuth';
  const truth = answerOf(q, s.az);
  const section = useMemo(() => derive({ phi: s.phi, dec: s.dec, ra: s.ra, lst: s.lst, az: s.az, pole: s.pole, sun: q.kind === 'sun' }).find((x) => x.id === SECTION[q.kind])!, [s.phi, s.dec, s.ra, s.lst, s.az, s.pole, q.kind]);
  const ask: Record<QuizKind, React.ReactNode> = {
    altitude: <>What is the altitude <Tex t={SYM.h} /> of X?</>,
    azimuth: <>What is the azimuth <Tex t={SYM.A(s.az)} /> of X, counted from {s.az === 'N' ? 'North through East' : 'South through West'}?</>,
    upper: <>How high is X at upper culmination?</>,
    lower: <>How high is X at lower culmination?</>,
    setting: <>At what hour angle <Tex t={SYM.H0} /> does X set?</>,
    hourangle: <>What is the hour angle <Tex t={SYM.H} /> of X?</>,
    sun: <>What is the declination <Tex t={SYM.dec} /> of the Sun?</>,
    twilight: <>The Sun has just set. How long is it until the end of astronomical twilight, when the Sun is 18° below the horizon?</>,
    status: <>Seen from this latitude, what does X do?</>,
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.kind === 'status') { if (pick) quiz.submit(pick); else setError('Choose one of the three.'); return; }
    const plain = Number(text.trim().replace(',', '.').replace(/\s*min.*$/i, '')), v = !text.trim() ? null : form!.unit === 'min' ? (Number.isFinite(plain) ? plain : null) : form!.unit === 'hour' ? parseAngle(text, 'hour') : parseAngle(text);
    if (v === null) { setError(text.trim() ? `Write it like this: ${form!.example}` : 'Write your answer first.'); box.current?.focus(); } else quiz.submit(v);
  };
  const done = z.phase === 'done';
  const off = (x: number) => (form!.unit === 'min' ? minutes(x) : form!.unit === 'hour' ? hms(x, false) : deg(x, x < 1 ? 2 : 1));
  const shown = typeof truth === 'number' ? (form!.unit === 'min' ? minutes(truth) : form!.unit === 'hour' ? hms(truth, false) : deg(truth, form!.dp)) : STATUS.find((x) => x.id === truth)!.label;
  const t = z.tally, total = t.exact + t.close + t.wrong;
  return (
    <section className="mt-4" aria-label="Question">
      <label className="mb-1 block" htmlFor="kind">Practise</label>
      <select id="kind" className="field" value={z.kind} onChange={(e) => quiz.next(e.target.value as QuizKind | 'any')}>
        <option value="any">A mix of everything</option>
        {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
      </select>
      <h2 className="mt-4 text-base leading-snug">{ask[q.kind]}</h2>
      <dl className="my-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base">
        {q.kind === 'hourangle' ? <><dt><Tex t={SYM.lst} /></dt><dd className="k-cel">{hms(norm360(q.H + q.ra), false)}</dd><dt><Tex t={SYM.ra} /></dt><dd className="k-cel">{hms(q.ra, false)}</dd></>
          : q.kind === 'sun' ? <><dt><Tex t={SYM.lon} /></dt><dd className="k-ecl">{deg(q.lon!, 0)}</dd><dt><Tex t={SYM.eps} /></dt><dd className="k-ecl">23.44°</dd></>
            : <><dt><Tex t="\phi" /></dt><dd>{deg(q.phi, 0)}</dd><dt><Tex t={SYM.dec} /></dt><dd className="k-ha">{deg(q.dec, 0)}{q.kind === 'twilight' ? ' for the Sun' : ''}</dd></>}
        {needsH && <><dt><Tex t={SYM.H} /></dt><dd className="k-ha">{deg(q.H, 0)} = {hms(q.H, false)}</dd></>}
      </dl>
      <form onSubmit={submit} noValidate>
        {q.kind === 'status'
          ? <div role="radiogroup" aria-label="Your answer" className="grid gap-2">
            {STATUS.map((o) => <button key={o.id} type="button" role="radio" aria-checked={(done ? z.given : pick) === o.id} disabled={done} className={`btn justify-start ${(done ? z.given : pick) === o.id ? 'solid' : ''}`} onClick={() => { setPick(o.id); setError(''); }}>{o.label}</button>)}
          </div>
          : <label className="grid gap-1"><span className="font-semibold">{form!.ask}</span>
            <input ref={box} className="field text-base" placeholder={`for example ${form!.example}`} value={text} onChange={(e) => { setText(e.target.value); setError(''); }} readOnly={done} aria-invalid={!!error} aria-describedby="quiz-form quiz-error" autoComplete="off" />
            <span id="quiz-form" className="text-muted">{form!.rule}</span>
          </label>}
        <p id="quiz-error" role="alert" className="min-h-5 pt-1" style={{ color: 'var(--bad)' }}>{error}</p>
        {!done && <div className="flex flex-wrap gap-2">
          <button className="btn solid" type="submit">Check</button>
          <button className="btn" type="button" onClick={quiz.hint} disabled={z.hint}>How do I start?</button>
          <button className="btn quiet" type="button" onClick={() => quiz.submit(null)}>Give up</button>
        </div>}
      </form>
      {!done && z.hint && <div className="mt-3 grid gap-2"><p className="fact">{begin.how}</p><Proofs of={begin.formulas} apart /></div>}
      <div aria-live="polite">
        {done && <div className="border-t border-line pt-3">
          <p className="text-lg font-semibold leading-tight">{z.verdict === 'exact' ? 'Correct' : z.verdict === 'close' ? `A good estimate, ${off(z.error!)} off` : z.verdict === 'shown' ? 'The answer' : z.error === null ? 'Not this one' : `Off by ${off(z.error)}`}</p>
          <p className="mt-1 text-base">{z.verdict !== 'shown' && <span className="text-muted">Answer: </span>}<b className="font-semibold">{shown}</b>{q.kind === 'setting' && typeof truth === 'number' && <span className="text-muted"> = {hms(truth, false)}</span>}</p>
          {z.slip && <p className="mt-2">{z.slip}</p>}
          <div className="mt-3 grid gap-1 [&_.katex]:text-[0.93em]">{q.kind === 'twilight' ? deriveTwilight(q.phi, q.dec).map((x) => <div key={x.tex}><p className="text-muted">{x.say}</p><Tex block t={x.tex} /></div>) : <Tex block t={section.tex} />}{STEPS[q.kind].map((i) => section.steps[i]).filter(Boolean).map((x, i) => <Tex key={i} block t={x.tex} />)}</div>
          <div className="mt-2"><Proofs of={begin.formulas} apart /></div>
          <button ref={next} className="btn solid mt-3 w-full" onClick={() => quiz.next()}>Next question</button>
        </div>}
      </div>
      {total > 0 && <p className="mt-3 text-muted">{total} answered: {t.exact} correct, {t.close} good estimates, {t.wrong} missed.</p>}
      <details className="fold mt-4 border-t border-line pt-1" open={!total}><summary>How to solve any question</summary><ol className="how">{HOW.map((x) => <li key={x}>{x}</li>)}</ol><p className="text-muted">Keep 4 digits on the way, and round only the answer. <a className="inline-link" href="#meanings" target="_blank" rel="noopener">What does each letter mean?</a></p></details>
    </section>
  );
}
