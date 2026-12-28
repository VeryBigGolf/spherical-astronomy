import { useMemo } from 'react';
import { create } from 'zustand';
import {
  type AzConvention, cosd, diurnal, eclToEqu, equToEcl, equToHor, greatestElongation, hourAngle, norm360,
  type PoleChoice, primeVerticalCrossing, pzxTriangle, toConvention, asind, OBLIQUITY, sind,
} from './astro/sphere';
import { makeQuestion, mark, rng, type Question, type QuizKind, type Verdict } from './astro/quiz';
import { type DiurnalStatus } from './astro/sphere';
import { NAMED } from './astro/stars';
import { type FigId, type FigInput, infoOf } from './astro/figures';

export type LayerId = 'horizontal' | 'hourAngle' | 'celestial' | 'ecliptic' | 'gridHor' | 'gridEqu' | 'trail' | 'labels' | 'stars';
export type ViewId = 'overview' | 'observer' | 'meridian' | 'pole' | 'top';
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
  /** The camera has been turned by hand since the last snap view. */
  moved: boolean;
  focus: string[];       // arcs being pointed at in the panels
  mode: 'explore' | 'figures' | 'quiz';
  /** The textbook figure and its own latitude and declination, kept apart from the explorer's. */
  fig: FigInput;
  controls: boolean; math: boolean;
  preset: string | null;
  quiz: QuizState | null;
}

const H_OF = (s: Pick<State, 'lst' | 'ra'>) => hourAngle(s.lst, s.ra);
const ALL: Record<LayerId, boolean> = { horizontal: true, hourAngle: true, celestial: false, ecliptic: false, gridHor: false, gridEqu: false, trail: true, labels: true, stars: true };
const FIRST = NAMED.find((s) => s.name === 'Arcturus')!;

export const useStore = create<State>(() => ({
  phi: 40, dec: FIRST.dec, ra: FIRST.ra, lst: norm360(FIRST.ra + 52), sunLon: 60,
  object: 'star', starId: FIRST.id, drive: 'H',
  az: 'N', pole: 'NCP', hours: true,
  layers: ALL, triangle: true, playing: false, speed: 15,
  view: { id: 'overview', n: 0 }, moved: false, focus: [], mode: 'explore', fig: infoOf('twilight').start, controls: true, math: false, preset: null, quiz: null,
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
    return x && s.mode === 'explore' ? { object: 'star', starId: id, ra: x.ra, dec: x.dec, preset: null } : {};
  }),
  free: () => set({ object: 'free', starId: null, preset: null }),
  layer: (id: LayerId) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),
  view: (id: ViewId) => set((s) => ({ view: { id, n: s.view.n + 1 }, moved: false })),
  /** On a narrow window the two panels take turns, so that the sphere keeps its room. */
  panel: (id: 'math' | 'controls') => set((s) => {
    const open = !s[id], other = id === 'math' ? 'controls' : 'math';
    return { [id]: open, ...(open && innerWidth < 1240 ? { [other]: false } : {}) };
  }),
  /** The three modes. Leaving the quiz gives the explorer back as it was. */
  mode: (mode: State['mode']) => {
    if (get().mode === mode) return;
    if (get().mode === 'quiz') quiz.stop();
    if (mode === 'quiz') quiz.start(); else set((s) => ({ mode, playing: false, focus: [], moved: false, view: { id: 'overview', n: s.view.n + 1 } }));
  },
  figure: (id: FigId) => set((s) => ({ mode: 'figures', playing: false, focus: [], ...(s.fig.id === id && s.mode === 'figures' ? {} : { fig: s.fig.id === id ? s.fig : infoOf(id).start }), moved: false, view: { id: 'overview', n: s.view.n + 1 } })),
  fig: (x: Partial<FigInput>) => set((s) => {
    const i = infoOf(s.fig.id), fit = (v: number, r?: [number, number]) => (r ? Math.min(r[1], Math.max(r[0], v)) : v), n = { ...s.fig, ...x };
    return { fig: { ...n, phi: fit(n.phi, i.phi), dec: fit(n.dec, i.dec) } };
  }),
  play: () => set((s) => (s.mode === 'figures' || (s.mode === 'quiz' && s.quiz?.phase === 'ask') ? {} : { playing: !s.playing })),
  focus: (arcs: string[]) => set({ focus: arcs }),
  tick: (dt: number) => set((s) => ({ lst: norm360(s.lst + s.speed * dt), preset: s.preset })),
  preset: (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    const c = p.make();
    const sun = c.sunLon !== undefined ? eclToEqu(c.sunLon, 0) : null;
    const ra = sun ? sun.ra : 90, dec = sun ? sun.dec : c.dec!;
    set((s) => ({
      phi: c.phi, dec, ra, lst: norm360(ra + c.H), sunLon: c.sunLon ?? s.sunLon, object: sun ? 'sun' : 'free', starId: null,
      layers: { ...s.layers, trail: true, horizontal: true, hourAngle: true, ecliptic: !!sun }, triangle: c.triangle ?? false,
      playing: false, preset: id, moved: false, view: { id: c.view ?? 'overview', n: s.view.n + 1 },
    }));
  },
};

/* ---------- edge cases ---------- */
interface PresetConf { phi: number; dec?: number; sunLon?: number; H: number; view?: ViewId; triangle?: boolean }
export interface Preset { id: string; group: string; label: string; note: string; make: () => PresetConf }
const sunLonFor = (dec: number) => asind(sind(dec) / sind(OBLIQUITY));

export const PRESETS: Preset[] = [
  { id: 'equator', group: 'Latitude', label: 'Equator, φ = 0°', note: 'Both poles lie on the horizon, so every path is cut in half: all stars are up for 12 sidereal hours, and tan φ = 0 makes H₀ = 90° for any δ.', make: () => ({ phi: 0, dec: 35, H: 300 }) },
  { id: 'npole', group: 'Latitude', label: 'North Pole, φ = 90°', note: 'P and Z coincide. Altitude equals declination all day, nothing rises or sets, and the angle at Z has no meaning.', make: () => ({ phi: 90, dec: 25, H: 60 }) },
  { id: 'spole', group: 'Latitude', label: 'South Pole, φ = −90°', note: 'The south celestial pole is overhead. h = −δ, and stars circle to the left instead of the right.', make: () => ({ phi: -90, dec: -25, H: 60 }) },
  { id: 'tropics', group: 'The Sun', label: 'Sun overhead at 15° N', note: 'Between the tropics the Sun crosses the zenith twice a year, when δ = φ. At 15° N that is at λ = 40.6° and 139.4°, about 1 May and 12 August. At the zenith, azimuth is undefined.', make: () => ({ phi: 15, sunLon: sunLonFor(15), H: 0 }) },
  { id: 'equinox', group: 'The Sun', label: 'March equinox', note: 'λ = 0°, δ = 0°: the Sun follows the celestial equator, rises due east, sets due west and is up for 12 hours at every latitude except the poles.', make: () => ({ phi: 40, sunLon: 0, H: 315 }) },
  { id: 'june', group: 'The Sun', label: 'June solstice', note: 'λ = 90°, δ = +23.44°. In the north the Sun rises north of east and the day is longest; noon altitude is 90° − φ + 23.44°.', make: () => ({ phi: 40, sunLon: 90, H: 315 }) },
  { id: 'december', group: 'The Sun', label: 'December solstice', note: 'λ = 270°, δ = −23.44°. The arc above the horizon is shortest; north of 66.56° N it vanishes.', make: () => ({ phi: 40, sunLon: 270, H: 330 }) },
  { id: 'pv', group: 'The triangle', label: 'On the prime vertical', note: 'Due west: the angle at Z is 90°, so Napier gives sin h = sin δ / sin φ and cos H = tan δ / tan φ. It needs δ between 0° and φ.', make: () => ({ phi: 40, dec: 20, H: primeVerticalCrossing(40, 20)!.H, triangle: true }) },
  { id: 'elongation', group: 'The triangle', label: 'Greatest elongation, q = 90°', note: 'When δ > φ the star never reaches the prime vertical. Its azimuth swings between two limits, where the right angle is at X: cos H = tan φ / tan δ.', make: () => ({ phi: 40, dec: 65, H: greatestElongation(40, 65)!.H, triangle: true }) },
  { id: 'zenith', group: 'The triangle', label: 'Through the zenith, δ = φ', note: 'Stop at the zenith and side ZX is 0: no angle at Z, no azimuth. Play time and watch the azimuth jump from east to west.', make: () => ({ phi: 40, dec: 40, H: 354, triangle: true }) },
  { id: 'rising', group: 'Horizon', label: 'Rising, h = 0°', note: 'ZX is exactly 90°, a quadrantal triangle. H = −H₀ and cos A = sin δ / cos φ.', make: () => ({ phi: 40, dec: 20, H: -diurnal(40, 20).H0!, triangle: true }) },
  { id: 'setting', group: 'Horizon', label: 'Setting, h = 0°', note: 'The mirror image of rising: H = +H₀, and the azimuth is 360° minus the rising one.', make: () => ({ phi: 40, dec: 20, H: diurnal(40, 20).H0!, triangle: true }) },
  { id: 'circumpolar', group: 'Horizon', label: 'Circumpolar limit, δ = 90° − φ', note: 'The path touches the north point at lower culmination. Raise δ by a hair and the star never sets.', make: () => ({ phi: 40, dec: 50, H: 180, view: 'meridian' }) },
  { id: 'never', group: 'Horizon', label: 'Never-rises limit, δ = φ − 90°', note: 'Only the upper culmination reaches the horizon, at the south point. Lower δ and the star is never seen from here.', make: () => ({ phi: 40, dec: -50, H: 0, view: 'meridian' }) },
];

/* ---------- quiz ---------- */
let random = rng(Date.now());
export const seedQuiz = (n: number) => { random = rng(n); };
let kept: Partial<State> | null = null;
const ANY: QuizKind[] = ['altitude', 'azimuth', 'upper', 'lower', 'setting', 'status'];

export const quiz = {
  start: () => {
    const s = get();
    if (s.mode === 'quiz') return;
    const { phi, dec, ra, lst, sunLon, object, starId, layers, triangle, preset } = s;
    kept = { phi, dec, ra, lst, sunLon, object, starId, layers, triangle, preset };
    set({ mode: 'quiz', playing: false, controls: true, math: false });
    quiz.next(s.quiz?.kind ?? 'any');
  },
  stop: () => { set({ mode: 'explore', playing: false, focus: [], ...(kept ?? {}) }); kept = null; },
  next: (kind?: QuizKind | 'any') => {
    const s = get(), k = kind ?? s.quiz?.kind ?? 'any';
    const q = makeQuestion(k === 'any' ? ANY[Math.floor(random() * ANY.length)] : k, random);
    const needsH = q.kind === 'altitude' || q.kind === 'azimuth';
    set({
      phi: q.phi, dec: q.dec, ra: q.ra, lst: norm360(q.ra + (q.kind === 'upper' ? 0 : q.kind === 'lower' ? 180 : q.H)), object: 'free', starId: null, playing: false, preset: null, focus: [],
      layers: { ...s.layers, horizontal: true, hourAngle: true, celestial: false, ecliptic: false, trail: q.kind !== 'status', labels: true },
      triangle: needsH, moved: false, view: { id: 'overview', n: s.view.n + 1 },
      quiz: { kind: k, q, phase: 'ask', hint: false, given: null, verdict: null, error: null, slip: null, tally: s.quiz?.tally ?? { exact: 0, close: 0, wrong: 0 } },
    });
  },
  hint: () => set((s) => ({ quiz: s.quiz && { ...s.quiz, hint: true } })),
  submit: (given: number | DiurnalStatus | null) => set((s) => {
    if (!s.quiz || s.quiz.phase === 'done') return {};
    const z = s.quiz;
    const layers = { ...s.layers, trail: true };
    const H = z.q.kind === 'setting' ? diurnal(z.q.phi, z.q.dec).H0! : z.q.kind === 'lower' ? 180 : null;
    const lst = H === null ? s.lst : norm360(z.q.ra + H);
    if (given === null) return { layers, lst, quiz: { ...z, phase: 'done', verdict: 'shown' } };
    const r = mark(z.q, given, s.az);
    return { layers, lst, quiz: { ...z, phase: 'done', given, ...r, tally: { ...z.tally, [r.verdict]: z.tally[r.verdict] + 1 } } };
  }),
};

export const QUIZ_ARCS: Record<QuizKind, string[]> = {
  altitude: ['h'], azimuth: ['A', 'angZ'], upper: ['upper'], lower: ['lower'], setting: ['H', 'set'], status: ['trail'],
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
export type Computed = ReturnType<typeof compute>;
export function useComputed(): Computed {
  const { phi, dec, ra, lst, az, pole } = useStore();
  return useMemo(() => compute(phi, dec, ra, lst, az, pole), [phi, dec, ra, lst, az, pole]);
}
/** While a question is open, results stay hidden everywhere: readouts, labels and derivations. */
export const isHidden = (s: State) => s.mode === 'quiz' && s.quiz?.phase === 'ask';

/* ---------- remembered between visits ---------- */
const KEY = 'pzx.v1';
const SAVED = ['fig', 'phi', 'dec', 'ra', 'lst', 'sunLon', 'object', 'starId', 'drive', 'az', 'pole', 'hours', 'layers', 'triangle', 'speed', 'math'] as const;
export function restore() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!v || !['phi', 'dec', 'ra', 'lst', 'sunLon', 'speed'].every((k) => Number.isFinite(v[k]))) return;
    const pick = Object.fromEntries(SAVED.filter((k) => k in v).map((k) => [k, v[k]]));
    if (!v.fig || !['phi', 'dec', 'dip'].every((k) => Number.isFinite(v.fig[k])) || !['overhead', 'midnight', 'twilight', 'refraction'].includes(v.fig.id)) delete pick.fig;
    set({ ...pick, layers: { ...ALL, ...v.layers }, ...(innerWidth < 1240 ? { math: false } : {}) } as Partial<State>);
  } catch { /* storage may be blocked: start from the defaults */ }
}
export function remember() {
  let timer = 0;
  useStore.subscribe((s) => {
    if (s.mode === 'quiz') return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, get()[k]])))); } catch { /* same */ }
    }, 400);
  });
}
