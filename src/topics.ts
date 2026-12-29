/**
 * What the app teaches, in small steps, and what each step lets you see. The drawing never decides by itself: showOf() is
 * the only place that says which lines, letters and numbers are on.
 */
import type { FormulaId } from './formulas';
import type { State } from './store';

export type TopicId = 'circles' | 'earth' | 'horizon' | 'turning' | 'time' | 'sun' | 'systems' | 'triangle' | 'axes' | 'ecliptic' | 'twilight' | 'mount';
export type Knob = 'phi' | 'h' | 'A' | 'dec' | 'H' | 'lst' | 'sun' | 'tilt' | 'toward' | 'twist' | 'ra' | 'cut' | 'gap' | 'open' | 'psi' | 'theta' | 'chi';
export type Extra = 'play' | 'day' | 'alone' | 'readings' | 'hints' | 'equal' | 'equatorial' | 'cut' | 'gap' | 'sum' | 'lst' | 'card' | 'table' | 'eclTriangle' | 'sunTriangle' | 'dip' | 'depth' | 'twilight' | 'legs' | 'swing' | 'pieces' | 'three' | 'who' | 'renamed' | 'parts';

export interface Show {
  /** Horizon with N E S W, and the observer. */ ground: boolean;
  /** Only the ball: no sky, no horizon. */ bare: boolean;
  zenith: boolean; meridian: boolean; prime: boolean; plumb: boolean; poles: boolean; equator: boolean; stars: boolean; gridHor: boolean; gridEqu: boolean;
  object: boolean; h: boolean; A: boolean; dec: boolean; H: boolean; /** Right ascension, and sidereal time. */ ra: boolean; lst: boolean; /** The ecliptic, and the ecliptic coordinates of X. */ ecl: boolean; eclXY: boolean;
  trail: boolean; /** Upper, lower, rising and setting points. */ day: boolean;
  tri: 0 | 1 | 2 | 3; /** The rest of the drawing steps back behind the triangle. */ dim: boolean;
  /** One line drawn boldly, because the step is about it. */ mark: 'meridian' | null;
  values: boolean; /** Names of the great circles. */ names: boolean;
  mount: 0 | 1 | 2 | 3 | 4; earth: 0 | 1 | 2 | 3 | 4 | 5;
}
const NOTHING: Show = {
  ground: true, bare: false, zenith: true, meridian: false, prime: false, plumb: false, poles: false, equator: false, stars: false, gridHor: false, gridEqu: false, object: false, h: false, A: false, dec: false, H: false, ra: false, lst: false, ecl: false, eclXY: false,
  trail: false, day: false, tri: 0, dim: false, mark: null, values: true, names: true, mount: 0, earth: 0,
};

export interface Step { title: string; say: string; knobs: Knob[]; extra?: Extra[]; show: Partial<Show>; /** Put on arrival at this step. */ set?: Partial<Pick<State, 'phi' | 'sunLon' | 'dec'> & { H: number }>; /** Formulas that follow from this step. Each is shown with a link to its proof. */ formulas?: FormulaId[] }
/** meaning: what the lines are. use: triangles that solve problems. */
export interface Topic { id: TopicId; part: 'meaning' | 'use'; name: string; about: string; maths: boolean; steps: Step[] }

export const TOPICS: Topic[] = [
  {
    id: 'circles', part: 'meaning', name: 'Circles on a ball', about: 'Great and small circles, and why the difference matters', maths: false,
    steps: [
      { title: 'A great circle', say: 'Cut a ball through its centre. The edge of the cut is a great circle. No circle on the ball is larger. The horizon, the celestial equator, your meridian and the ecliptic are all great circles.', knobs: [], show: { bare: true } },
      { title: 'A small circle', say: 'Move the cut away from the centre. The edge is now a small circle, and its radius is smaller. The path of a star during one day is a small circle, unless the star is on the celestial equator.', knobs: ['cut'], extra: ['cut'], show: { bare: true }, formulas: ['small'] },
      { title: 'The shortest way', say: 'Between two points on a ball, the shortest way runs along a great circle. So a distance between two stars, or a side of a triangle, always means an arc of a great circle.', knobs: ['gap'], extra: ['gap'], show: { bare: true } },
      { title: 'Every great circle has two poles', say: 'They are 90° from every point of the circle. The horizon has the zenith and the nadir. The celestial equator has the NCP and the SCP. The ecliptic has its own two poles.', knobs: [], show: { bare: true } },
      { title: 'The angle between two circles', say: 'Two great circles always cross at two opposite points. The angle where they cross is the same as the distance between their poles.', knobs: ['open'], show: { bare: true } },
      { title: 'A spherical triangle', say: 'Three arcs of great circles make a spherical triangle. Its sides are angles too, seen from the centre. The sine and cosine rules are true only for such a triangle. If one side is a small circle, they do not work.', knobs: [], extra: ['sum'], show: { bare: true }, formulas: ['cosine', 'sine', 'area'] },
    ],
  },
  {
    id: 'earth', part: 'meaning', name: 'From space', about: 'Why the pole stands as high as your latitude', maths: false,
    steps: [
      { title: 'The Earth turns', say: 'The Earth spins around its axis. Follow the axis out to the sky and you reach the north celestial pole, the NCP.', knobs: [], show: { earth: 1 } },
      { title: 'You are somewhere on it', say: 'Your latitude ϕ is the angle between the equator and you, measured at the centre of the Earth. Move the slider and walk.', knobs: ['phi'], show: { earth: 2 } },
      { title: 'Your ground is flat', say: 'Your horizon touches the Earth at your feet. N points along the ground to the north. Z, the zenith, is straight up.', knobs: ['phi'], show: { earth: 3 } },
      { title: 'Now look for the pole', say: 'The NCP is so far away that you see it in the same direction as the axis. The two blue lines are parallel.', knobs: ['phi'], show: { earth: 4 } },
      { title: 'The two angles are equal', say: 'Your zenith is square to your ground, and the axis is square to the equator. So the angle at your feet is the angle at the centre, turned by 90°.', knobs: ['phi'], extra: ['equal'], show: { earth: 5 }, formulas: ['pole'] },
    ],
  },
  {
    id: 'horizon', part: 'meaning', name: 'Where you stand', about: 'Altitude and azimuth, the horizontal system', maths: false,
    steps: [
      { title: 'Your own sky', say: 'From the ground the sky looks like a dome, with you in the middle. The edge of the dome is your horizon. Z is straight above you.', knobs: [], show: {} },
      { title: 'How high?', say: 'Draw the great circle from Z through X straight down to the horizon. It is called a vertical circle. The altitude h is the part of it between the horizon and X: 0° on the horizon, 90° at Z.', knobs: ['h'], show: { object: true, h: true } },
      { title: 'Which way?', say: 'The azimuth A runs along the horizon, from N through E, to the foot of the vertical circle. Some books start at S, so always say where you start.', knobs: ['h', 'A'], show: { object: true, h: true, A: true } },
      { title: 'Try it', say: 'Drag X anywhere on the sky and watch h and A change. With these two numbers you can point at any star.', knobs: ['h', 'A'], show: { object: true, h: true, A: true, stars: true } },
    ],
  },
  {
    id: 'turning', part: 'meaning', name: 'The sky turns', about: 'The pole, declination, hour angle, rising and setting', maths: true,
    steps: [
      { title: 'Find the pole', say: 'The NCP stands ϕ above N. The whole sky seems to turn around it.', knobs: ['phi'], show: { poles: true, meridian: true }, formulas: ['pole'] },
      { title: 'Your meridian', say: 'Start at the NCP, go up through Z and down to the SCP. This great circle is the meridian of the observer. It is yours: it stays still while the sky turns. A star is highest when it crosses it.', knobs: ['phi'], show: { poles: true, meridian: true, mark: 'meridian' } },
      { title: 'The celestial equator', say: 'It is the great circle 90° from both celestial poles. The great circle from the NCP through X is the hour circle of X. The declination δ is the part of it between the equator and X: plus to the north, minus to the south.', knobs: ['phi', 'dec'], show: { poles: true, equator: true, object: true, dec: true } },
      { title: 'One day', say: 'A star goes once around the pole in a day and keeps its δ. So its path is a small circle, parallel to the equator. Press Play.', knobs: ['dec'], extra: ['play'], show: { poles: true, equator: true, object: true, trail: true } },
      { title: 'Rising and setting', say: 'Where the path crosses the horizon, X rises and sets. Raise δ until the path no longer touches the horizon.', knobs: ['phi', 'dec'], extra: ['play', 'day'], show: { poles: true, object: true, trail: true, day: true }, formulas: ['rise', 'culmination', 'limits'] },
      { title: 'Hour angle', say: 'The hour angle H is the angle at the pole from your meridian to the hour circle of X, counted to the west. It says how long ago X crossed the meridian: 15° is one hour.', knobs: ['H'], extra: ['play'], show: { poles: true, equator: true, meridian: true, object: true, trail: true, H: true, mark: 'meridian' } },
    ],
  },
  {
    id: 'time', part: 'meaning', name: 'Star time', about: 'The vernal equinox, right ascension and sidereal time', maths: false,
    steps: [
      { title: 'The vernal equinox', say: 'The celestial equator and the ecliptic are great circles, so they cross at two opposite points. ♈︎ is the one where the Sun crosses from south to north, about 20 March. It is a fixed place among the stars.', knobs: [], show: { poles: true, equator: true, ecl: true } },
      { title: 'Right ascension', say: 'Every map needs a zero, and the sky has ♈︎. The right ascension α runs from ♈︎ along the equator to the east, up to the hour circle of X. ♈︎ and X turn together, so α does not change during the night.', knobs: ['lst'], extra: ['play'], show: { poles: true, equator: true, object: true, ra: true, dec: true, values: true } },
      { title: 'Sidereal time is an hour angle', say: 'The local sidereal time LST is the hour angle of ♈︎. That is its definition: how far ♈︎ has moved west of your meridian.', knobs: ['lst'], extra: ['play'], show: { poles: true, equator: true, meridian: true, lst: true, mark: 'meridian' } },
      { title: 'Now look at three arcs', say: 'Along the equator, going west: from the meridian to X is H, and from X on to ♈︎ is α. The whole way, from the meridian to ♈︎, is LST. So you do not need to remember a formula. Draw the arcs and add them.', knobs: ['H'], extra: ['play', 'lst'], show: { poles: true, equator: true, meridian: true, object: true, H: true, ra: true, lst: true, mark: 'meridian' }, formulas: ['lst'] },
    ],
  },
  {
    id: 'sun', part: 'meaning', name: 'The Sun’s year', about: 'The ecliptic, seasons and the length of the day', maths: true,
    steps: [
      { title: 'The road of the Sun', say: 'We go around the Sun, so the Sun seems to go around us, once a year. Its road is a great circle, the ecliptic. It is tilted by ε = 23.4° to the celestial equator. This angle is the obliquity.', knobs: ['sun'], show: { poles: true, equator: true, object: true, ecl: true, eclXY: true } },
      { title: 'So its declination changes', say: 'δ is +23.4° in June and −23.4° in December. At the two equinoxes it is 0°.', knobs: ['sun'], show: { poles: true, equator: true, object: true, ecl: true, eclXY: true, dec: true }, formulas: ['sun'] },
      { title: 'And so does the day', say: 'The red path is the Sun’s way across the sky on this date. The longer the part above the horizon, the longer the day.', knobs: ['sun', 'phi'], extra: ['play', 'day'], show: { equator: true, object: true, trail: true, day: true }, formulas: ['rise'] },
      { title: 'The midnight Sun', say: 'North of 66.6° there are days when the whole path stays above the horizon. Then the Sun does not set.', knobs: ['sun', 'phi'], extra: ['play', 'day'], set: { phi: 72, sunLon: 90 }, show: { equator: true, object: true, trail: true, day: true }, formulas: ['limits'] },
    ],
  },
  {
    id: 'systems', part: 'meaning', name: 'All the systems', about: 'Horizontal, equatorial, ecliptic and galactic, side by side', maths: false,
    steps: [
      { title: 'What makes a system', say: 'Choose a great circle, one of its poles, and a point on the circle as the zero. Then two angles fix any star: one along the circle, one away from it. Every system in the sky is made like this.', knobs: [], show: { object: true, h: true, A: true, values: false } },
      { title: 'Horizontal', say: 'It is made from you: your horizon, your zenith and N. It is good for pointing a telescope. Both numbers change all the time.', knobs: ['lst'], extra: ['card', 'play'], show: { object: true, h: true, A: true } },
      { title: 'Equatorial, with hour angle', say: 'It uses the celestial equator and starts at your meridian. As the sky turns δ stays the same and only H grows, evenly.', knobs: ['lst'], extra: ['card', 'play'], show: { poles: true, equator: true, meridian: true, object: true, dec: true, H: true, mark: 'meridian' } },
      { title: 'Equatorial, with right ascension', say: 'It is the same circle, but the zero is ♈︎, which turns with the stars. Now both numbers stay the same, so star lists use this one.', knobs: ['lst'], extra: ['card', 'play'], show: { poles: true, equator: true, object: true, dec: true, ra: true } },
      { title: 'Ecliptic', say: 'It uses the road of the Sun and starts at ♈︎ too. It is good for the Sun, the Moon and the planets, which stay close to it. The Sun always has β = 0°.', knobs: ['lst'], extra: ['card', 'play'], show: { object: true, ecl: true, eclXY: true } },
      { title: 'Galactic', say: 'It uses the plane of the Milky Way and starts at the direction to its centre. It is good for asking where a star is in the Galaxy.', knobs: ['lst'], extra: ['card', 'play'], show: { object: true } },
      { title: 'Side by side', say: 'One star, five pairs of numbers. To go from one system to another, turn the axes, or solve the triangle between the two poles and the star.', knobs: [], extra: ['table'], show: { object: true, h: true, A: true, poles: true, equator: true, ecl: true, values: false }, formulas: ['axes', 'altitude', 'ecliptic'] },
    ],
  },
  {
    id: 'triangle', part: 'use', name: 'The triangle PZX', about: 'How one system turns into the other', maths: true,
    steps: [
      { title: 'Three points', say: 'P is the pole, Z is straight above you, X is the star. Everything else follows from these three.', knobs: [], show: { object: true, poles: true, tri: 1 } },
      { title: 'Join them', say: 'Each side is 90° minus something you know: the latitude ϕ, the declination δ, the altitude h.', knobs: ['phi', 'dec', 'H'], show: { object: true, tri: 2, dim: true } },
      { title: 'The angles', say: 'The angle at P is the hour angle H. The angle at Z gives the azimuth. The angle at X is called q.', knobs: ['phi', 'dec', 'H'], show: { object: true, tri: 3, dim: true } },
      { title: 'Take it out and solve it', say: 'Two sides and the angle between them give the third side. This is the cosine rule.', knobs: ['phi', 'dec', 'H'], extra: ['alone'], show: { object: true, tri: 3, dim: true }, formulas: ['altitude', 'azimuth'] },
    ],
  },
  {
    id: 'ecliptic', part: 'use', name: 'Equator and ecliptic', about: 'The triangle of the two poles, and the special case of the Sun', maths: false,
    steps: [
      { title: 'Two circles, two poles', say: 'Here the NCP is up. The ecliptic is tilted by the obliquity ε = 23.4°, so its pole, the NEP, is ε away from the NCP. The circles cross at ♈︎ and ♎︎.', knobs: [], show: { bare: true } },
      { title: 'One star, two addresses', say: 'α and δ belong to the equator, λ and β to the ecliptic. Both α and λ start at ♈︎ and grow to the east.', knobs: ['ra', 'dec'], show: { bare: true } },
      { title: 'The triangle NEP, NCP, X', say: 'Every side is 90° minus a coordinate, or ε. The angles at the two poles come from α and λ. Look at where α = 270° and λ = 90° are: on the line through both poles.', knobs: ['ra', 'dec'], extra: ['eclTriangle'], show: { bare: true }, formulas: ['ecliptic'] },
      { title: 'The Sun is easier', say: 'The Sun is always on the ecliptic, so β = 0°. ♈︎, the Sun and its foot on the equator make a triangle with a right angle. If you know λ, you find δ and α.', knobs: ['sun'], extra: ['sunTriangle'], show: { bare: true }, formulas: ['sun', 'right'] },
    ],
  },
  {
    id: 'twilight', part: 'use', name: 'Twilight', about: 'How long the sky stays bright after sunset', maths: false,
    steps: [
      { title: 'The Sun is gone, the sky is bright', say: 'After sunset the air high above you is still in sunlight. The sky gets dark in three stages, when the Sun is 6°, 12° and 18° below the horizon.', knobs: ['H'], extra: ['depth'], show: { object: true, trail: true, h: true } },
      { title: 'The Sun sets', say: 'S₁ is the Sun on the horizon, so the side ZS₁ is 90°. The other two sides you know. The cosine rule gives the hour angle H₁.', knobs: ['phi', 'sun'], extra: ['twilight'], show: { poles: true, trail: true, tri: 1 }, formulas: ['rise'] },
      { title: 'Twilight ends', say: 'S₂ is the Sun below the horizon. Astronomical twilight ends at 18°, so the side ZS₂ is 90° + 18° = 108°. The same rule gives H₂.', knobs: ['phi', 'sun'], extra: ['dip', 'twilight'], show: { poles: true, trail: true, tri: 1 }, formulas: ['twilight'] },
      { title: 'How long did it take?', say: 'The Sun turned around the pole from H₁ to H₂, and 15° is one hour. Do not use the triangle PS₁S₂: its side from S₁ to S₂ is part of a small circle, so the sine and cosine rules do not work there.', knobs: ['phi', 'sun'], extra: ['dip', 'twilight'], show: { poles: true, trail: true, tri: 1 }, formulas: ['twilight', 'small'] },
    ],
  },
  {
    id: 'axes', part: 'use', name: 'Turning the axes', about: 'A harder trick: one turn gives the formulas between any two systems', maths: false,
    steps: [
      { title: 'One star, three lengths', say: 'Put three axes through the centre. x and y lie in the flat circle, and z points to its pole. Go along x, then along y, then straight up, and you are at the star X. The longitude ψ and the latitude θ tell you how far each time.', knobs: ['psi', 'theta'], extra: ['legs'], show: { bare: true } },
      { title: 'Turn the axes', say: 'Hold the x-axis and turn the other two around it by the angle χ. The star does not move and its x stays the same. Only y and z get new values.', knobs: ['chi'], extra: ['swing'], show: { bare: true } },
      { title: 'The new y, seen along x', say: 'Now the x-axis points at your eye, and the turn is a flat drawing. The steps y and z are the long sides of two right triangles, both with the angle χ. Along y′ their short sides lie one after the other, so add them.', knobs: ['chi'], extra: ['pieces'], show: { bare: true } },
      { title: 'The new z', say: 'The same two triangles each have one more side, along z′. The step z takes you up, but the step y takes you down a little. So take it away.', knobs: ['chi'], extra: ['pieces'], show: { bare: true } },
      { title: 'Now write angles', say: 'x′, y′ and z′ come from the new angles ψ′ and θ′ in the same way as before. Put the angles in on both sides. These three equations work for any two systems that share an axis.', knobs: ['chi'], extra: ['three'], show: { bare: true }, formulas: ['axes'] },
      { title: 'Equator and ecliptic', say: 'These two circles cross at ♈︎, and both systems count from there. So ♈︎ is the x-axis, and the turn is the obliquity ε. The drawing is the same as before. Only the names are new.', knobs: ['ra', 'dec'], extra: ['who'], show: { bare: true } },
      { title: 'New names, new formulas', say: 'Put the new names into the three equations. Now you have the formulas from equatorial to ecliptic, and you did not have to remember them.', knobs: ['ra', 'dec'], extra: ['renamed'], show: { bare: true }, formulas: ['ecliptic'] },
      { title: 'Horizon and equator', say: 'These two circles cross at W and E, so take W as the x-axis. The poles Z and NCP are 90° − ϕ apart. A is counted from N and H from your meridian, so here the two longitudes are 270° − A and 90° − H.', knobs: ['phi', 'H', 'dec'], extra: ['who'], set: { phi: 40, dec: 20, H: 45 }, show: { bare: true } },
      { title: 'The same three equations', say: 'Put these names in. cos (270° − A) is −sin A, and sin (90° − H) is cos H. The rest is as before, and you have the formulas between your own sky and the equator.', knobs: ['phi', 'H', 'dec'], extra: ['renamed'], show: { bare: true }, formulas: ['altitude', 'azimuth'] },
      { title: 'The same turn is a triangle', say: 'Join the two poles and X. Every side and angle of this triangle is something you know. With them the three equations become the sine rule, the five-part rule and the cosine rule. So you can turn the axes or solve the triangle.', knobs: ['chi'], extra: ['parts'], show: { bare: true }, formulas: ['cosine', 'sine', 'five'] },
    ],
  },
  {
    id: 'mount', part: 'use', name: 'A tilted telescope', about: 'Your own system: any zenith, any zero, found from hints', maths: true,
    steps: [
      { title: 'A telescope on a slope', say: 'The base leans, so its own zenith Z′ is not your Z, and its own horizon leans too. Choose how far it leans and to which side.', knobs: ['tilt', 'toward'], show: { mount: 1 } },
      { title: 'One star, two readings', say: 'Your sky gives X one altitude and azimuth. The dials of the leaning telescope give other numbers for the same star.', knobs: ['tilt', 'toward', 'twist'], extra: ['readings'], show: { mount: 2, object: true, h: true, A: true } },
      { title: 'The triangle between them', say: 'Z, Z′ and X make a triangle, just as P, Z and X do. The side Z Z′ is the tilt, so the cosine rule works again.', knobs: ['tilt', 'toward', 'h', 'A'], extra: ['readings'], show: { mount: 3, object: true }, formulas: ['other', 'axes'] },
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
    ground: true, bare: false, mark: null, zenith: true, meridian: true, prime: L.horizontal, plumb: true, poles: true, equator: true, stars: L.stars, gridHor: L.gridHor, gridEqu: L.gridEqu,
    object: true, h: L.horizontal && !blind, A: L.horizontal && !blind, dec: L.hourAngle, H: L.hourAngle, ra: L.celestial, lst: L.celestial, ecl: L.ecliptic, eclXY: L.ecliptic, trail: L.trail && !blind, day: L.trail && !blind,
    tri: tri ? 3 : 0, dim: tri, values: L.labels, names: L.labels, mount: L.mount ? 2 : 0, earth: 0,
  };
}
