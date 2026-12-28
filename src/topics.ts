/**
 * What the app teaches, in small steps, and what each step lets you see. The drawing never decides by itself: showOf() is
 * the only place that says which lines, letters and numbers are on.
 */
import type { State } from './store';

export type TopicId = 'earth' | 'horizon' | 'turning' | 'sun' | 'triangle' | 'mount';
export type Knob = 'phi' | 'h' | 'A' | 'dec' | 'H' | 'lst' | 'sun' | 'tilt' | 'toward' | 'twist';
export type Extra = 'play' | 'day' | 'alone' | 'readings' | 'hints' | 'equal' | 'equatorial';

export interface Show {
  /** Horizon with N E S W, and the observer. */ ground: boolean;
  zenith: boolean; meridian: boolean; prime: boolean; plumb: boolean; poles: boolean; equator: boolean; stars: boolean; gridHor: boolean; gridEqu: boolean;
  object: boolean; h: boolean; A: boolean; dec: boolean; H: boolean; cel: boolean; ecl: boolean;
  trail: boolean; /** Upper, lower, rising and setting points. */ day: boolean;
  tri: 0 | 1 | 2 | 3; /** The rest of the drawing steps back behind the triangle. */ dim: boolean;
  values: boolean; /** Names of the great circles. */ names: boolean;
  mount: 0 | 1 | 2 | 3 | 4; earth: 0 | 1 | 2 | 3 | 4 | 5;
}
const NOTHING: Show = {
  ground: true, zenith: true, meridian: false, prime: false, plumb: false, poles: false, equator: false, stars: false, gridHor: false, gridEqu: false, object: false, h: false, A: false, dec: false, H: false, cel: false, ecl: false,
  trail: false, day: false, tri: 0, dim: false, values: true, names: true, mount: 0, earth: 0,
};

export interface Step { title: string; say: string; knobs: Knob[]; extra?: Extra[]; show: Partial<Show>; /** Put on arrival at this step. */ set?: Partial<Pick<State, 'phi' | 'sunLon'>> }
export interface Topic { id: TopicId; name: string; about: string; maths: boolean; steps: Step[] }

export const TOPICS: Topic[] = [
  {
    id: 'earth', name: 'From space', about: 'Why the pole stands as high as your latitude', maths: false,
    steps: [
      { title: 'The Earth turns', say: 'The Earth spins around its axis. Follow the axis out to the sky and you reach the north celestial pole, the NCP.', knobs: [], show: { earth: 1 } },
      { title: 'You are somewhere on it', say: 'Your latitude ϕ is the angle between the equator and you, measured at the centre of the Earth. Move the slider and walk.', knobs: ['phi'], show: { earth: 2 } },
      { title: 'Your ground is flat', say: 'Your horizon touches the Earth at your feet. N points along the ground to the north. Z, the zenith, is straight up.', knobs: ['phi'], show: { earth: 3 } },
      { title: 'Now look for the pole', say: 'The NCP is so far away that you see it in the same direction as the axis. The two blue lines are parallel.', knobs: ['phi'], show: { earth: 4 } },
      { title: 'The two angles are equal', say: 'Your zenith is square to your ground, and the axis is square to the equator. So the angle at your feet is the angle at the centre, turned by 90°.', knobs: ['phi'], extra: ['equal'], show: { earth: 5 } },
    ],
  },
  {
    id: 'horizon', name: 'Where you stand', about: 'Altitude and azimuth, the horizontal system', maths: false,
    steps: [
      { title: 'Your own sky', say: 'From the ground the sky looks like a dome, with you in the middle. The edge of the dome is your horizon. Z is straight above you.', knobs: [], show: {} },
      { title: 'How high?', say: 'The altitude h of a star X is its angle above the horizon. It is 0° on the horizon and 90° at Z.', knobs: ['h'], show: { object: true, h: true } },
      { title: 'Which way?', say: 'The azimuth A runs along the horizon, from N through E, to the point below the star.', knobs: ['h', 'A'], show: { object: true, h: true, A: true } },
      { title: 'Try it', say: 'Drag X anywhere on the sky and watch h and A change. With these two numbers you can point at any star.', knobs: ['h', 'A'], show: { object: true, h: true, A: true, stars: true } },
    ],
  },
  {
    id: 'turning', name: 'The sky turns', about: 'The pole, declination, hour angle, rising and setting', maths: true,
    steps: [
      { title: 'Find the pole', say: 'The NCP stands ϕ above N. The whole sky seems to turn around it.', knobs: ['phi'], show: { poles: true, meridian: true } },
      { title: 'The celestial equator', say: 'It is 90° from the pole. The declination δ says how far a star is from it: plus to the north, minus to the south.', knobs: ['phi', 'dec'], show: { poles: true, equator: true, object: true, dec: true } },
      { title: 'One day', say: 'A star goes once around the pole in a day and keeps its δ. Press Play.', knobs: ['dec'], extra: ['play'], show: { poles: true, equator: true, object: true, trail: true } },
      { title: 'Rising and setting', say: 'Where the path crosses the horizon, X rises and sets. Raise δ until the path no longer touches the horizon.', knobs: ['phi', 'dec'], extra: ['play', 'day'], show: { poles: true, object: true, trail: true, day: true } },
      { title: 'Hour angle', say: 'H says how far X has moved west since it crossed the meridian, the line through N, Z and S. 15° is one hour.', knobs: ['H'], extra: ['play'], show: { poles: true, equator: true, meridian: true, object: true, trail: true, H: true } },
      { title: 'Star maps and sidereal time', say: 'The right ascension α is counted from ♈︎ and stays with the star. The sidereal time LST is the hour angle of ♈︎. So H = LST − α.', knobs: ['lst'], extra: ['play'], show: { poles: true, equator: true, meridian: true, object: true, H: true, cel: true } },
    ],
  },
  {
    id: 'sun', name: 'The Sun’s year', about: 'The ecliptic, seasons and the length of the day', maths: true,
    steps: [
      { title: 'The road of the Sun', say: 'In one year the Sun goes once around the ecliptic. This circle is tilted by 23.4° to the celestial equator.', knobs: ['sun'], show: { poles: true, equator: true, object: true, ecl: true } },
      { title: 'So its declination changes', say: 'δ is +23.4° in June and −23.4° in December. At the two equinoxes it is 0°.', knobs: ['sun'], show: { poles: true, equator: true, object: true, ecl: true, dec: true } },
      { title: 'And so does the day', say: 'The red path is the Sun’s way across the sky on this date. The longer the part above the horizon, the longer the day.', knobs: ['sun', 'phi'], extra: ['play', 'day'], show: { equator: true, object: true, trail: true, day: true } },
      { title: 'The midnight Sun', say: 'North of 66.6° there are days when the whole path stays above the horizon. Then the Sun does not set.', knobs: ['sun', 'phi'], extra: ['play', 'day'], set: { phi: 72, sunLon: 90 }, show: { equator: true, object: true, trail: true, day: true } },
    ],
  },
  {
    id: 'triangle', name: 'The triangle PZX', about: 'How one system turns into the other', maths: true,
    steps: [
      { title: 'Three points', say: 'P is the pole, Z is straight above you, X is the star. Everything else follows from these three.', knobs: [], show: { object: true, poles: true, tri: 1 } },
      { title: 'Join them', say: 'Each side is 90° minus something you know: the latitude ϕ, the declination δ, the altitude h.', knobs: ['phi', 'dec', 'H'], show: { object: true, tri: 2, dim: true } },
      { title: 'The angles', say: 'The angle at P is the hour angle H. The angle at Z gives the azimuth. The angle at X is called q.', knobs: ['phi', 'dec', 'H'], show: { object: true, tri: 3, dim: true } },
      { title: 'Take it out and solve it', say: 'Two sides and the angle between them give the third side. This is the cosine rule.', knobs: ['phi', 'dec', 'H'], extra: ['alone'], show: { object: true, tri: 3, dim: true } },
    ],
  },
  {
    id: 'mount', name: 'A tilted telescope', about: 'Your own system: any zenith, any zero, found from hints', maths: true,
    steps: [
      { title: 'A telescope on a slope', say: 'The base leans, so its own zenith Z′ is not your Z, and its own horizon leans too. Choose how far it leans and to which side.', knobs: ['tilt', 'toward'], show: { mount: 1 } },
      { title: 'One star, two readings', say: 'Your sky gives X one altitude and azimuth. The dials of the leaning telescope give other numbers for the same star.', knobs: ['tilt', 'toward', 'twist'], extra: ['readings'], show: { mount: 2, object: true, h: true, A: true } },
      { title: 'The triangle between them', say: 'Z, Z′ and X make a triangle, just as P, Z and X do. The side Z Z′ is the tilt, so the cosine rule works again.', knobs: ['tilt', 'toward', 'h', 'A'], extra: ['readings'], show: { mount: 3, object: true } },
      { title: 'Find the tilt from two stars', say: 'You do not know how the telescope stands? Point it at two stars you know. Write where they are and what the dials say.', knobs: [], extra: ['hints'], show: { mount: 4 } },
      { title: 'One special tilt', say: 'Lean the base towards the pole by 90° − ϕ. Then Z′ is the pole, and one slow motor can follow every star. This is an equatorial mount.', knobs: ['phi'], extra: ['equatorial', 'play'], show: { mount: 2, object: true, trail: true, poles: true } },
    ],
  },
];
export const topicOf = (id: TopicId) => TOPICS.find((t) => t.id === id)!;

/** What is on the drawing now. */
export function showOf(s: Pick<State, 'mode' | 'topic' | 'step' | 'layers' | 'triangle' | 'quiz'>): Show {
  if (s.mode === 'learn') return { ...NOTHING, ...topicOf(s.topic).steps[s.step].show, ...(s.layers.labels ? {} : { values: false, names: false }) };
  const L = s.layers, blind = s.mode === 'quiz' && s.quiz?.phase === 'ask' && s.quiz.q.kind === 'status', tri = s.triangle && !blind;
  return {
    ground: true, zenith: true, meridian: true, prime: L.horizontal, plumb: true, poles: true, equator: true, stars: L.stars, gridHor: L.gridHor, gridEqu: L.gridEqu,
    object: true, h: L.horizontal && !blind, A: L.horizontal && !blind, dec: L.hourAngle, H: L.hourAngle, cel: L.celestial, ecl: L.ecliptic, trail: L.trail && !blind, day: L.trail && !blind,
    tri: tri ? 3 : 0, dim: tri, values: L.labels, names: L.labels, mount: L.mount ? 2 : 0, earth: 0,
  };
}
