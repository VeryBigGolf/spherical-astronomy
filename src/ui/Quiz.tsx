import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { deg, hms, parseAngle } from '../astro/format';
import { derive, SYM } from '../astro/derive';
import { answerOf, KINDS, type QuizKind } from '../astro/quiz';
import { type DiurnalStatus } from '../astro/sphere';
import { quiz, useStore } from '../store';
import { Tex } from './bits';

const STATUS: { id: DiurnalStatus; label: string }[] = [{ id: 'rises-sets', label: 'Rises and sets' }, { id: 'circumpolar', label: 'Circumpolar' }, { id: 'never-rises', label: 'Never rises' }];
const SECTION: Record<QuizKind, string> = { altitude: 'altitude', azimuth: 'azimuth', upper: 'culmination', lower: 'culmination', status: 'culmination', setting: 'rise' };

/** Which steps of that derivation answer the question. */
const STEPS: Record<QuizKind, number[]> = { altitude: [2, 3], azimuth: [1, 2, 3], upper: [0], lower: [2], status: [0, 2, 3], setting: [1, 2] };

export function Quiz() {
  const s = useStore(), z = s.quiz!, { q } = z;
  const [text, setText] = useState(''), [pick, setPick] = useState<DiurnalStatus | null>(null), [error, setError] = useState('');
  const box = useRef<HTMLInputElement>(null), next = useRef<HTMLButtonElement>(null);
  useEffect(() => { setText(''); setPick(null); setError(''); box.current?.focus({ preventScroll: true }); }, [q]);
  useEffect(() => { if (z.phase === 'done') next.current?.focus({ preventScroll: true }); }, [z.phase]);
  const needsH = q.kind === 'altitude' || q.kind === 'azimuth';
  const truth = answerOf(q, s.az);
  const section = useMemo(() => derive({ phi: s.phi, dec: s.dec, ra: s.ra, lst: s.lst, az: s.az, pole: s.pole, sun: false }).find((x) => x.id === SECTION[q.kind])!, [s.phi, s.dec, s.ra, s.lst, s.az, s.pole, q.kind]);
  const ask: Record<QuizKind, React.ReactNode> = {
    altitude: <>What is the altitude <Tex t={SYM.h} /> of X?</>,
    azimuth: <>What is the azimuth <Tex t={SYM.A(s.az)} /> of X, counted from {s.az === 'N' ? 'North through East' : 'South through West'}?</>,
    upper: <>How high is X at upper culmination?</>,
    lower: <>How high is X at lower culmination?</>,
    setting: <>At what hour angle <Tex t={SYM.H0} /> does X set?</>,
    status: <>Seen from this latitude, what does X do?</>,
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.kind === 'status') { if (pick) quiz.submit(pick); else setError('Choose one of the three.'); return; }
    const v = parseAngle(text);
    if (v === null) { setError(text.trim() ? 'Write degrees as 41.5 or 41 30.' : 'Write your estimate in degrees first.'); box.current?.focus(); } else quiz.submit(v);
  };
  const done = z.phase === 'done';
  const shown = typeof truth === 'number' ? deg(truth, 2) : STATUS.find((x) => x.id === truth)!.label;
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
        <dt><Tex t="\varphi" /></dt><dd>{deg(q.phi, 0)}</dd>
        <dt><Tex t={SYM.dec} /></dt><dd className="k-ha">{deg(q.dec, 0)}</dd>
        {needsH && <><dt><Tex t={SYM.H} /></dt><dd className="k-ha">{deg(q.H, 0)} = {hms(q.H, false)}</dd></>}
      </dl>
      <form onSubmit={submit} noValidate>
        {q.kind === 'status'
          ? <div role="radiogroup" aria-label="Your answer" className="grid gap-2">
            {STATUS.map((o) => <button key={o.id} type="button" role="radio" aria-checked={(done ? z.given : pick) === o.id} disabled={done} className={`btn justify-start ${(done ? z.given : pick) === o.id ? 'solid' : ''}`} onClick={() => { setPick(o.id); setError(''); }}>{o.label}</button>)}
          </div>
          : <label className="grid gap-1">Your estimate, in degrees
            <input ref={box} className="field text-base" value={text} onChange={(e) => { setText(e.target.value); setError(''); }} readOnly={done} aria-invalid={!!error} aria-describedby="quiz-error" autoComplete="off" />
          </label>}
        <p id="quiz-error" role="alert" className="min-h-5 pt-1" style={{ color: 'var(--bad)' }}>{error}</p>
        {!done && <div className="flex flex-wrap gap-2">
          <button className="btn solid" type="submit">Check</button>
          <button className="btn" type="button" onClick={quiz.hint} disabled={z.hint}>Formula</button>
          <button className="btn quiet" type="button" onClick={() => quiz.submit(null)}>Give up</button>
        </div>}
      </form>
      {!done && z.hint && <div className="mt-3"><Tex block t={section.tex} /></div>}
      <div aria-live="polite">
        {done && <div className="border-t border-line pt-3">
          <p className="text-lg font-semibold leading-tight">{z.verdict === 'exact' ? 'Correct' : z.verdict === 'close' ? `Close, ${z.error!.toFixed(1)}° off` : z.verdict === 'shown' ? 'The answer' : z.error === null ? 'Not this one' : `Off by ${z.error.toFixed(1)}°`}</p>
          <p className="mt-1 text-base">{shown}{q.kind === 'setting' && typeof truth === 'number' && <span className="text-muted"> = {hms(truth, false)}</span>}</p>
          {z.slip && <p className="mt-2">{z.slip}</p>}
          <div className="mt-3 grid gap-1 [&_.katex]:text-[0.93em]"><Tex block t={section.tex} />{STEPS[q.kind].map((i) => section.steps[i]).filter(Boolean).map((x, i) => <Tex key={i} block t={x.tex} />)}</div>
          <button ref={next} className="btn solid mt-3 w-full" onClick={() => quiz.next()}>Next question</button>
        </div>}
      </div>
      {total > 0 && <p className="mt-3 text-muted">{total} answered: {t.exact} within 0.5°, {t.close} within 5°, {t.wrong} missed.</p>}
    </section>
  );
}
