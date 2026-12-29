import { useMemo } from 'react';
import { create } from 'zustand';
import {
  type AzConvention, cosd, diurnal, eclToEqu, equToEcl, equToHor, hadecToVec, greatestElongation, hourAngle, norm180, norm360,
  type PoleChoice, primeVerticalCrossing, pzxTriangle, toConvention, asind, OBLIQUITY, sind,
} from './astro/sphere';
import { makeQuestion, mark, rng, secret, type Question, type QuizKind, type Verdict } from './astro/quiz';
import { type DiurnalStatus } from './astro/sphere';
import { NAMED } from './astro/stars';
import { type FigId, type FigInput, infoOf } from './astro/figures';
import { baseOf, type Hint, type Posture, read, solve } from './astro/mount';
import { altazToVec, horToEqu, vecToAltaz } from './astro/sphere';
import { type TopicId, topicOf, TOPICS } from './topics';
import type { Turn } from './turn';
import { type FormulaId, formulaOf } from './formulas';

export type LayerId = 'horizontal' | 'hourAngle' | 'celestial' | 'ecliptic' | 'gridHor' | 'gridEqu' | 'trail' | 'labels' | 'stars' | 'mount';
export type ViewId = 'overview' | 'observer' | 'side' | 'pole' | 'top';
export interface QuizState {
  kind: QuizKind | 'any'; q: Question; phase: 'ask' | 'done'; hint: boolean;
  given: number | DiurnalStatus | null; verdict: Verdict | 'shown' | null; error: number | null; slip: string | null;
  tally: { exact: number; close: number; wrong: number };
}
export interface State {
  phi: number; dec: number; ra: number; lst: number; sunLon: number;
  object: 'free' | 'star' | 'sun'; starId: number | null;
  drive: 'H' | 'LST';
  az: AzConvention; pole: PoleChoice; hours: boolean;
  layers: Record<LayerId, boolean>;
  triangle: boolean;
  playing: boolean; speed: number;
  view: { id: ViewId; n: number };
  /** Counts half turns asked for since the last snap view. */
  around: number;
  /** The camera has been turned by hand since the last snap view. */
  moved: boolean;
  focus: string[];       // arcs being pointed at in the panels
  /** home: the start page. learn: one topic, step by step. explore: every line, with all controls. */
  mode: 'home' | 'learn' | 'explore' | 'figures' | 'quiz' | 'meanings' | 'formulas';
  topic: TopicId; step: number;
  /** The open proof; null is the list of formulas. */
  formula: FormulaId | null;
  /** The word whose meaning is open beside the drawing. */
  word: string | null;
  /** Degrees in the lesson on circles: how far the cut is from the centre, how far apart two places are, how far two circles open. */
  ball: { cut: number; gap: number; open: number };
  /** The lesson on turned axes: longitude and latitude of the star, and the turn. */
  turn: Turn;
  /** How far the Sun is below the horizon when twilight ends: 6, 12 or 18. */
  dip: 6 | 12 | 18;
  look: 'light' | 'dark';
  /** The leaning telescope, and the two sightings from which its lean can be found. */
  mount: Posture; hints: [Hint, Hint];
  /** The textbook figure and its own latitude and declination, kept apart from the explorer's. */
  fig: FigInput;
  controls: boolean; math: boolean;
  preset: string | null;
  quiz: QuizState | null;
}

const H_OF = (s: Pick<State, 'lst' | 'ra'>) => hourAngle(s.lst, s.ra);
const ALL: Record<LayerId, boolean> = { horizontal: true, hourAngle: true, celestial: false, ecliptic: false, gridHor: false, gridEqu: false, trail: true, labels: true, stars: true, mount: false };
const FIRST = NAMED.find((s) => s.name === 'Arcturus')!;

const TURN: Turn = { psi: 50, theta: 42, chi: 28 };
const MOUNT: Posture = { tilt: 25, toward: 200, twist: 0 };
/** An example with a hidden lean of 18° towards 145°, and a dial turned by 30°. Whole tenths, as read by eye. */
const HINTS = ([{ h: 40, A: 0 }, { h: 55, A: 250 }] as const).map((sky): Hint => { const d = read(altazToVec(sky.h, sky.A), baseOf({ tilt: 18, toward: 145, twist: 30 })); return { sky: { ...sky }, dial: { h: Math.round(d.h * 10) / 10, A: Math.round(d.A * 10) / 10 } }; }) as [Hint, Hint];

export const useStore = create<State>(() => ({
  phi: 40, dec: FIRST.dec, ra: FIRST.ra, lst: norm360(FIRST.ra + 52), sunLon: 60,
  object: 'star', starId: FIRST.id, drive: 'H',
  az: 'N', pole: 'NCP', hours: true,
  layers: ALL, triangle: true, playing: false, speed: 15,
  view: { id: 'overview', n: 0 }, moved: false, around: 0, focus: [], mode: 'home', topic: 'horizon', step: 0, formula: null, word: null, ball: { cut: 35, gap: 100, open: 35 }, turn: TURN, dip: 18, look: 'light', mount: MOUNT, hints: HINTS, fig: infoOf('twilight').start, controls: true, math: false, preset: null, quiz: null,
}));
const { setState: set, getState: get } = useStore;

const lat = (x: number) => Math.min(90, Math.max(-90, x));
const freed = (s: State) => (s.object === 'free' ? {} : { object: 'free' as const, starId: null });

export const act = {
  set,
  phi: (x: number) => set({ phi: lat(x), preset: null }),
  dec: (x: number) => set((s) => ({ dec: lat(x), preset: null, ...freed(s) })),
  /** Changing H turns the sky: LST moves, α stays. */
  H: (x: number) => set((s) => ({ lst: norm360(x + s.ra), preset: null })),
  ra: (x: number) => set((s) => ({ ra: norm360(x), preset: null, ...freed(s) })),
  lst: (x: number) => set({ lst: norm360(x), preset: null }),
  /** Another day at the same solar time: H is kept. */
  sun: (lon: number) => set((s) => {
    const e = eclToEqu(lon, 0);
    return { object: 'sun', starId: null, sunLon: norm360(lon), ra: e.ra, dec: e.dec, lst: norm360(e.ra + H_OF(s)), preset: null };
  }),
  star: (id: number) => set((s) => {
    const x = NAMED.find((n) => n.id === id);
    return x && (s.mode === 'explore' || s.mode === 'learn') ? { object: 'star', starId: id, ra: x.ra, dec: x.dec, preset: null } : {};
  }),
  ball: (x: Partial<State['ball']>) => set((s) => ({ ball: { ...s.ball, ...x } })),
  axes: (x: Partial<Turn>) => set((s) => ({ turn: { ...s.turn, ...x } })),
  dip: (dip: State['dip']) => set({ dip }),
  word: (word: string | null) => set({ word }),
  formula: (id: FormulaId | null) => { if (get().mode === 'quiz') quiz.stop(); set({ mode: 'formulas', formula: id, playing: false, focus: [], word: null }); },
  free: () => set({ object: 'free', starId: null, preset: null }),
  layer: (id: LayerId) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),
  view: (id: ViewId) => set((s) => ({ view: { id, n: s.view.n + 1 }, moved: false, around: 0 })),
  /** Looks from the opposite side. The camera picks this up. */
  turn: () => set((s) => ({ around: s.around + 1, moved: true })),
  /** On a narrow window the two panels take turns, so that the sphere keeps its room. */
  panel: (id: 'math' | 'controls') => set((s) => {
    const open = !s[id], other = id === 'math' ? 'controls' : 'math';
    return { [id]: open, ...(open && innerWidth < 1240 ? { [other]: false } : {}) };
  }),
  /** Puts X at an altitude and azimuth, by hand. */
  altaz: (h: number, A: number) => set((s) => { const g = horToEqu(Math.max(-90, Math.min(90, h)), A, s.phi); return { dec: g.dec, lst: norm360(g.H + s.ra), preset: null, ...freed(s) }; }),
  mount: (x: Partial<Posture>) => set((s) => { const m = { ...s.mount, ...x }; return { mount: { tilt: Math.min(180, Math.max(0, m.tilt)), toward: norm360(m.toward), twist: norm360(m.twist) } }; }),
  hint: (i: 0 | 1, part: 'sky' | 'dial', x: Partial<{ h: number; A: number }>) => set((s) => ({ hints: s.hints.map((q, j) => (j === i ? { ...q, [part]: { ...q[part], ...x } } : q)) as State['hints'] })),
  look: (look: State['look']) => {
    set({ look });
    /* kept at once and by itself: the quiz saves nothing else */
    try { localStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(KEY) ?? '{}'), look })); } catch { /* storage may be blocked */ }
  },
  /** The start page and the other places. Leaving the quiz gives everything back as it was. */
  mode: (mode: State['mode']) => {
    if (get().mode === mode) { if (mode === 'formulas') set({ formula: null }); return; }
    if (get().mode === 'quiz') quiz.stop();
    if (mode === 'quiz') quiz.start(); else set((s) => ({ mode, formula: null, word: null, playing: false, focus: [], math: false, controls: true, moved: false, view: { id: mode === 'figures' ? 'side' : 'overview', n: s.view.n + 1 } }));
  },
  learn: (topic: TopicId, step = 0) => {
    if (get().mode === 'quiz') quiz.stop();
    const fresh = get().mode !== 'learn' || get().topic !== topic;
    set((s) => ({ mode: 'learn', topic, step: Math.max(0, Math.min(topicOf(topic).steps.length - 1, step)), playing: false, focus: [], preset: null, word: null, ...(fresh ? { math: false, moved: false, ...startOf(topic, s) } : {}) }));
    if (topic === 'ecliptic' && get().step < 3 && get().object === 'sun') set(startOf('ecliptic', get()));
    const put = topicOf(topic).steps[get().step].set;
    if (put) { if (put.phi !== undefined) set({ phi: put.phi }); if (put.sunLon !== undefined) act.sun(put.sunLon); if (put.dec !== undefined) act.dec(put.dec); if (put.H !== undefined) act.H(put.H); }
    if (fresh) set((s) => ({ view: { id: 'overview', n: s.view.n + 1 } }));
  },
  figure: (id: FigId) => set((s) => ({ mode: 'figures', playing: false, focus: [], ...(s.fig.id === id && s.mode === 'figures' ? {} : { fig: s.fig.id === id ? s.fig : infoOf(id).start }), moved: false, view: { id: 'side', n: s.view.n + 1 } })),
  fig: (x: Partial<FigInput>) => set((s) => {
    const i = infoOf(s.fig.id), fit = (v: number, r?: [number, number]) => (r ? Math.min(r[1], Math.max(r[0], v)) : v), n = { ...s.fig, ...x };
    return { fig: { ...n, phi: fit(n.phi, i.phi), dec: fit(n.dec, i.dec) } };
  }),
  play: () => set((s) => (s.mode === 'figures' || s.mode === 'home' || s.mode === 'meanings' || s.mode === 'formulas' || (s.mode === 'quiz' && s.quiz?.phase === 'ask') ? {} : { playing: !s.playing })),
  focus: (arcs: string[]) => set({ focus: arcs }),
  tick: (dt: number) => set((s) => ({ lst: norm360(s.lst + s.speed * dt), preset: s.preset })),
  preset: (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    const c = p.make();
    const sun = c.sunLon !== undefined ? eclToEqu(c.sunLon, 0) : null;
    const ra = sun ? sun.ra : 90, dec = sun ? sun.dec : c.dec!;
    set((s) => ({
      phi: c.phi, dec, ra, lst: norm360(ra + c.H), sunLon: c.sunLon ?? s.sunLon, object: sun ? 'sun' : 'free', starId: null,
      layers: { ...s.layers, trail: true, horizontal: true, hourAngle: true, ecliptic: !!sun, mount: false }, triangle: c.triangle ?? false,
      playing: false, preset: id, moved: false, view: { id: c.view ?? 'overview', n: s.view.n + 1 },
    }));
  },
};

/** A topic opens on a sky in which its lines are easy to see: a middle latitude, and X well above the horizon. */
function startOf(topic: TopicId, s: State): Partial<State> {
  const phi = Math.abs(s.phi) < 20 || Math.abs(s.phi) > 60 ? 40 : s.phi;
  if (topic === 'sun') { const e = eclToEqu(s.sunLon, 0); return { phi, object: 'sun', starId: null, ra: e.ra, dec: e.dec, lst: norm360(e.ra + 45) }; }
  if (topic === 'earth' || topic === 'circles') return { phi };
  /* the same place as in the general drawing, so that only the names change */
  if (topic === 'axes') return { phi: Math.abs(phi), object: 'free', starId: null, ra: TURN.psi, dec: TURN.theta, lst: TURN.psi + 45, turn: TURN };
  if (topic === 'ecliptic') return { object: 'free', starId: null, ra: 65, dec: 45 };
  if (topic === 'twilight') { const lat = Math.abs(phi) > 50 ? 40 : phi, e = eclToEqu(s.sunLon, 0); return { phi: lat, object: 'sun', starId: null, ra: e.ra, dec: e.dec, lst: norm360(e.ra + (diurnal(lat, e.dec).H0 ?? 90) + 8), dip: 18 }; }
  if (topic === 'time' || topic === 'systems') { const x = NAMED.find((n) => n.name === (topic === 'time' ? 'Aldebaran' : 'Pollux'))!; return { phi: Math.abs(phi), object: 'star', starId: x.id, ra: x.ra, dec: x.dec, lst: norm360(x.ra + 50) }; }
  const good = s.object !== 'sun' && equToHor(H_OF(s), s.dec, phi).h > 15 && Math.abs(norm180(H_OF(s))) > 20 && Math.abs(s.dec) > 8 && s.dec < 60;
  return good ? { phi } : { phi, object: 'star', starId: FIRST.id, ra: FIRST.ra, dec: phi < 0 ? -FIRST.dec : FIRST.dec, lst: norm360(FIRST.ra + 52), ...(phi < 0 ? { object: 'free' as const, starId: null } : {}) };
}

/* ---------- edge cases ---------- */
interface PresetConf { phi: number; dec?: number; sunLon?: number; H: number; view?: ViewId; triangle?: boolean }
export interface Preset { id: string; group: string; label: string; note: string; make: () => PresetConf }
const sunLonFor = (dec: number) => asind(sind(dec) / sind(OBLIQUITY));

export const PRESETS: Preset[] = [
  { id: 'equator', group: 'Latitude', label: 'Equator, ϕ = 0°', note: 'Both poles lie on the horizon, so every path is cut in half: all stars are up for 12 sidereal hours, and tan ϕ = 0 makes H₀ = 90° for any δ.', make: () => ({ phi: 0, dec: 35, H: 300 }) },
  { id: 'npole', group: 'Latitude', label: 'North Pole, ϕ = 90°', note: 'P and Z coincide. Altitude equals declination all day, nothing rises or sets, and the angle at Z has no meaning.', make: () => ({ phi: 90, dec: 25, H: 60 }) },
  { id: 'spole', group: 'Latitude', label: 'South Pole, ϕ = −90°', note: 'The south celestial pole is overhead. h = −δ, and stars circle to the left instead of the right.', make: () => ({ phi: -90, dec: -25, H: 60 }) },
  { id: 'tropics', group: 'The Sun', label: 'Sun overhead at 15° N', note: 'Between the tropics the Sun crosses the zenith twice a year, when δ = ϕ. At 15° N that is at λ = 40.6° and 139.4°, about 1 May and 12 August. At the zenith, azimuth is undefined.', make: () => ({ phi: 15, sunLon: sunLonFor(15), H: 0 }) },
  { id: 'equinox', group: 'The Sun', label: 'March equinox', note: 'λ = 0°, δ = 0°: the Sun follows the celestial equator, rises due east, sets due west and is up for 12 hours at every latitude except the poles.', make: () => ({ phi: 40, sunLon: 0, H: 315 }) },
  { id: 'june', group: 'The Sun', label: 'June solstice', note: 'λ = 90°, δ = +23.44°. In the north the Sun rises north of east and the day is longest; noon altitude is 90° − ϕ + 23.44°.', make: () => ({ phi: 40, sunLon: 90, H: 315 }) },
  { id: 'december', group: 'The Sun', label: 'December solstice', note: 'λ = 270°, δ = −23.44°. The arc above the horizon is shortest; north of 66.56° N it vanishes.', make: () => ({ phi: 40, sunLon: 270, H: 330 }) },
  { id: 'vega', group: 'The triangle', label: 'Vega seen from 15° N, LST 21h 17m', note: 'A worked problem: α = 18h 37m and δ = 38° 48′. So H = 2h 40m, and the cosine rule gives h = 47° 38′ and A = 311° 59′ from the north.', make: () => ({ phi: 15, dec: 38.8, H: 40, triangle: true }) },
  { id: 'pv', group: 'The triangle', label: 'On the prime vertical', note: 'Due west: the angle at Z is 90°, so Napier gives sin h = sin δ / sin ϕ and cos H = tan δ / tan ϕ. It needs δ between 0° and ϕ.', make: () => ({ phi: 40, dec: 20, H: primeVerticalCrossing(40, 20)!.H, triangle: true }) },
  { id: 'elongation', group: 'The triangle', label: 'Greatest elongation, q = 90°', note: 'When δ > ϕ the star never reaches the prime vertical. Its azimuth swings between two limits, where the right angle is at X: cos H = tan ϕ / tan δ.', make: () => ({ phi: 40, dec: 65, H: greatestElongation(40, 65)!.H, triangle: true }) },
  { id: 'zenith', group: 'The triangle', label: 'Through the zenith, δ = ϕ', note: 'Stop at the zenith and side ZX is 0: no angle at Z, no azimuth. Play time and watch the azimuth jump from east to west.', make: () => ({ phi: 40, dec: 40, H: 354, triangle: true }) },
  { id: 'rising', group: 'Horizon', label: 'Rising, h = 0°', note: 'ZX is exactly 90°, a quadrantal triangle. H = −H₀ and cos A = sin δ / cos ϕ.', make: () => ({ phi: 40, dec: 20, H: -diurnal(40, 20).H0!, triangle: true }) },
  { id: 'setting', group: 'Horizon', label: 'Setting, h = 0°', note: 'The mirror image of rising: H = +H₀, and the azimuth is 360° minus the rising one.', make: () => ({ phi: 40, dec: 20, H: diurnal(40, 20).H0!, triangle: true }) },
  { id: 'circumpolar', group: 'Horizon', label: 'Circumpolar limit, δ = 90° − ϕ', note: 'The path touches the north point at lower culmination. Raise δ by a hair and the star never sets.', make: () => ({ phi: 40, dec: 50, H: 180, view: 'side' }) },
  { id: 'never', group: 'Horizon', label: 'Never-rises limit, δ = ϕ − 90°', note: 'Only the upper culmination reaches the horizon, at the south point. Lower δ and the star is never seen from here.', make: () => ({ phi: 40, dec: -50, H: 0, view: 'side' }) },
];

/* ---------- quiz ---------- */
let random = rng(Date.now());
export const seedQuiz = (n: number) => { random = rng(n); };
let kept: Partial<State> | null = null;
const ANY: QuizKind[] = ['hourangle', 'sun', 'twilight', 'altitude', 'azimuth', 'upper', 'lower', 'setting', 'status'];

export const quiz = {
  start: () => {
    const s = get();
    if (s.mode === 'quiz') return;
    const { phi, dec, ra, lst, sunLon, object, starId, layers, triangle, preset } = s;
    kept = { phi, dec, ra, lst, sunLon, object, starId, layers, triangle, preset };
    set({ mode: 'quiz', playing: false, controls: true, math: false });
    quiz.next(s.quiz?.kind ?? 'any');
  },
  stop: () => { set({ mode: 'home', playing: false, focus: [], ...(kept ?? {}) }); kept = null; },
  next: (kind?: QuizKind | 'any') => {
    const s = get(), k = kind ?? s.quiz?.kind ?? 'any';
    const q = makeQuestion(k === 'any' ? ANY[Math.floor(random() * ANY.length)] : k, random);
    const needsH = q.kind === 'altitude' || q.kind === 'azimuth', sun = q.kind === 'sun' || q.kind === 'twilight';
    set({
      phi: q.phi, dec: q.dec, ra: q.ra, lst: norm360(q.ra + (q.kind === 'upper' ? 0 : q.kind === 'lower' ? 180 : q.H)), object: sun ? 'sun' : 'free', starId: null, playing: false, preset: null, focus: [], word: null, ...(q.lon === undefined ? {} : { sunLon: q.lon }),
      layers: { ...s.layers, horizontal: q.kind !== 'hourangle' && q.kind !== 'sun', hourAngle: q.kind !== 'sun', celestial: q.kind === 'hourangle', ecliptic: q.kind === 'sun', trail: q.kind !== 'status' && q.kind !== 'hourangle' && q.kind !== 'sun', labels: true, mount: false },
      triangle: needsH, moved: false, view: { id: 'overview', n: s.view.n + 1 },
      quiz: { kind: k, q, phase: 'ask', hint: false, given: null, verdict: null, error: null, slip: null, tally: s.quiz?.tally ?? { exact: 0, close: 0, wrong: 0 } },
    });
  },
  hint: () => set((s) => ({ quiz: s.quiz && { ...s.quiz, hint: true } })),
  submit: (given: number | DiurnalStatus | null) => set((s) => {
    if (!s.quiz || s.quiz.phase === 'done') return {};
    const z = s.quiz;
    const layers = { ...s.layers, trail: z.q.kind !== 'hourangle' && z.q.kind !== 'sun', hourAngle: true };
    const H = z.q.kind === 'setting' ? diurnal(z.q.phi, z.q.dec).H0! : z.q.kind === 'lower' ? 180 : null;
    const lst = H === null ? s.lst : norm360(z.q.ra + H);
    if (given === null) return { layers, lst, quiz: { ...z, phase: 'done', verdict: 'shown' } };
    const r = mark(z.q, given, s.az);
    return { layers, lst, quiz: { ...z, phase: 'done', given, ...r, tally: { ...z.tally, [r.verdict]: z.tally[r.verdict] + 1 } } };
  }),
};

export const QUIZ_ARCS: Record<QuizKind, string[]> = {
  altitude: ['h'], azimuth: ['A', 'angZ'], upper: ['upper'], lower: ['lower'], setting: ['H', 'set'], status: ['trail'], hourangle: ['H'], sun: ['dec'], twilight: ['trail'],
};
/** The arcs that pulse: whatever a panel points at, or the answer just revealed. */
export const emphasis = (s: State): string[] =>
  s.focus.length ? s.focus : s.mode === 'quiz' && s.quiz?.phase === 'done' ? QUIZ_ARCS[s.quiz.q.kind] : NONE;
const NONE: string[] = [];

/* ---------- everything computed from the inputs, in one place ---------- */
export function compute(phi: number, dec: number, ra: number, lst: number, az: AzConvention, pole: PoleChoice) {
  const H = hourAngle(lst, ra);
  const hor = equToHor(H, dec, phi);
  const atPole = cosd(phi) < 1e-9;
  return {
    H, h: hor.h, AN: hor.A, A: toConvention(hor.A, az), azDefined: hor.azDefined, atPole, z: 90 - hor.h,
    tri: pzxTriangle(phi, dec, H, pole), day: diurnal(phi, dec), ecl: equToEcl(ra, dec),
  };
}
/** The topics always count from the north and use the north pole; the choices in the full view are left alone. */
export const conventions = (s: Pick<State, 'mode' | 'az' | 'pole'>): { az: AzConvention; pole: PoleChoice } => (s.mode === 'learn' ? { az: 'N', pole: 'NCP' } : { az: s.az, pole: s.pole });
export type Computed = ReturnType<typeof compute>;
/** The base of the leaning telescope as it stands in the drawing: set by hand, found from the two sightings, or on the pole. */
export function mountOf(s: Pick<State, 'mode' | 'topic' | 'step' | 'mount' | 'hints' | 'phi'>) {
  const extra = s.mode === 'learn' && s.topic === 'mount' ? topicOf('mount').steps[s.step].extra ?? [] : [], byHints = extra.includes('hints');
  /* leaned onto the raised pole, with the zero of the dial where the hour angle is zero */
  const onPole: Posture | null = extra.includes('equatorial') ? { tilt: 90 - Math.abs(s.phi), toward: s.phi < 0 ? 180 : 0, twist: s.phi < 0 ? 0 : 180 } : null;
  const found = byHints ? solve(...s.hints) : null, posture = found?.posture ?? onPole ?? s.mount;
  return { onPole: (onPole ? (s.phi < 0 ? -1 : 1) : 0) as -1 | 0 | 1, byHints, found, posture, base: found ? found.base : baseOf(posture) };
}
export const skyOf = (s: Pick<State, 'phi' | 'dec' | 'ra' | 'lst'>) => vecToAltaz(hadecToVec(H_OF(s), s.dec, s.phi));
export function useComputed(): Computed {
  const s = useStore(), { phi, dec, ra, lst } = s, { az, pole } = conventions(s);
  return useMemo(() => compute(phi, dec, ra, lst, az, pole), [phi, dec, ra, lst, az, pole]);
}
/** While a question is open, results stay hidden everywhere: readouts, labels and derivations. */
export const secretOf = (s: State) => secret(s.mode === 'quiz' && s.quiz?.phase === 'ask' ? s.quiz.q.kind : null);
export const isHidden = (s: State) => s.mode === 'quiz' && s.quiz?.phase === 'ask';

/* ---------- remembered between visits ---------- */
const KEY = 'sphere.v2';
const SAVED = ['fig', 'phi', 'dec', 'ra', 'lst', 'sunLon', 'object', 'starId', 'drive', 'az', 'pole', 'hours', 'layers', 'triangle', 'speed', 'look', 'mount'] as const;
export function restore() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v?.look === 'dark') set({ look: 'dark' });
    if (!v || !['phi', 'dec', 'ra', 'lst', 'sunLon', 'speed'].every((k) => Number.isFinite(v[k]))) return;
    const pick = Object.fromEntries(SAVED.filter((k) => k in v).map((k) => [k, v[k]]));
    if (!v.fig || !['phi', 'dec', 'dip'].every((k) => Number.isFinite(v.fig[k])) || !['overhead', 'midnight', 'twilight', 'refraction'].includes(v.fig.id)) delete pick.fig;
    if (!v.mount || !['tilt', 'toward', 'twist'].every((k) => Number.isFinite(v.mount[k]))) delete pick.mount;
    if (v.look !== 'dark') delete pick.look;
    set({ ...pick, layers: { ...ALL, ...v.layers }, } as Partial<State>);
  } catch { /* storage may be blocked: start from the defaults */ }
}
/** The address says where you are, so that Back, reload and a shared link work: #triangle/3, #formulas/cosine, #meanings, #figures, #quiz, #all. */
const PLACES = { '': 'home', all: 'explore', figures: 'figures', quiz: 'quiz', meanings: 'meanings', formulas: 'formulas' } as const;
const placeOf = (s: State) => (s.mode === 'learn' ? `${s.topic}/${s.step + 1}` : s.mode === 'home' ? '' : s.mode === 'explore' ? 'all' : s.mode === 'formulas' && s.formula ? `formulas/${s.formula}` : s.mode);
export function followAddress() {
  const read = () => {
    const [name, step] = location.hash.slice(1).split('/');
    if (location.hash.slice(1) === placeOf(get())) return;
    const t = TOPICS.find((x) => x.id === name);
    if (t) act.learn(t.id, (Number(step) || 1) - 1); else if (name === 'formulas') act.formula(formulaOf(step ?? null)?.id ?? null); else act.mode(PLACES[name as keyof typeof PLACES] ?? 'home');
  };
  read(); addEventListener('hashchange', read);
  useStore.subscribe((s, o) => {
    if (s.mode === o.mode && s.topic === o.topic && s.step === o.step && s.formula === o.formula) return;
    const to = placeOf(s); if (location.hash.slice(1) === to) return;
    const url = to ? '#' + to : location.pathname + location.search;
    /* a new place is a new entry in the history; a step inside a topic is not */
    if (s.mode === 'learn' && o.mode === 'learn' && s.topic === o.topic) history.replaceState(null, '', url); else history.pushState(null, '', url);
  });
}
export function remember() {
  let timer = 0;
  useStore.subscribe((s) => {
    if (document.documentElement.dataset.theme !== s.look) document.documentElement.dataset.theme = s.look;
    if (s.mode === 'quiz') return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, get()[k]])))); } catch { /* same */ }
    }, 400);
  });
}
