/** What every line, point and angle is. One place for the meanings: the word list, and the note that opens when a name on the sphere is tapped. */
import type { FormulaId } from './formulas';
import type { Hue } from './astro/drawing';
import type { TopicId } from './topics';

export interface Word { id: string; name: string; sym?: string; c?: Hue; what: string; /** What follows from the definition. */ so?: string; topic: [TopicId, number]; formulas?: FormulaId[]; /** Labels in the drawing that stand for it. */ tags?: string[] }
export const GROUPS: { name: string; words: Word[] }[] = [
  { name: 'Circles', words: [
    { id: 'great', name: 'Great circle', what: 'A circle on the ball whose plane goes through the centre of the ball.', so: 'It is the largest possible circle, and the shortest way between two points runs along it. The sides of a spherical triangle must be great circles.', topic: ['circles', 0], formulas: ['cosine'] },
    { id: 'small', name: 'Small circle', c: 'x', what: 'A circle on the ball whose plane does not go through the centre.', so: 'Its radius is smaller than that of the ball. It can never be a side of a triangle in the sine and cosine rules.', topic: ['circles', 1], formulas: ['small'] },
    { id: 'horizon', name: 'Horizon', c: 'hor', what: 'The great circle 90° from your zenith.', so: 'What is above it can be seen.', topic: ['horizon', 0], tags: ['nHor'] },
    { id: 'meridian', name: 'Meridian of the observer', what: 'The great circle from the NCP through your zenith to the SCP.', so: 'It meets the horizon at N and S. It does not move with the sky. A star is highest or lowest when it crosses it, and hour angles start here.', topic: ['turning', 1], formulas: ['culmination'], tags: ['nMer'] },
    { id: 'vertical', name: 'Vertical circle', c: 'hor', what: 'A great circle through the zenith and a star. It meets the horizon at a right angle.', so: 'Altitude is measured along it.', topic: ['horizon', 1] },
    { id: 'prime', name: 'Prime vertical', c: 'hor', what: 'The vertical circle through E and W.', topic: ['horizon', 1], tags: ['nPV'] },
    { id: 'equator', name: 'Celestial equator', c: 'ha', what: 'The great circle 90° from both celestial poles: the plane of the equator of the Earth, carried out to the sky.', so: 'It always meets the horizon at E and W.', topic: ['turning', 2], tags: ['nEq'] },
    { id: 'hourcircle', name: 'Hour circle', c: 'ha', what: 'A great circle through the celestial poles and a star. It meets the equator at a right angle.', so: 'Declination is measured along it.', topic: ['turning', 2] },
    { id: 'daily', name: 'Daily path', c: 'x', what: 'The way of a star during one day. It is parallel to the celestial equator.', so: 'It is a small circle, unless δ = 0°.', topic: ['turning', 3], formulas: ['rise', 'small'], tags: ['rise', 'set', 'upper', 'lower'] },
    { id: 'ecliptic', name: 'Ecliptic', c: 'ecl', what: 'The great circle that the Sun follows during one year: the plane of the orbit of the Earth.', so: 'It makes the angle ε = 23.4° with the celestial equator.', topic: ['sun', 0], formulas: ['sun'], tags: ['nEc'] },
  ] },
  { name: 'Points', words: [
    { id: 'zenith', name: 'Zenith', sym: 'Z', what: 'The point straight above you. The point straight below you is the nadir.', so: 'It is the pole of the horizon.', topic: ['horizon', 0], tags: ['Z', 'Zn'] },
    { id: 'ncp', name: 'North celestial pole, NCP', sym: 'P', c: 'ha', what: 'The point where the axis of the Earth meets the sky in the north. The SCP is opposite.', so: 'It stands as high above N as your latitude.', topic: ['earth', 0], formulas: ['pole'], tags: ['ncp', 'scp'] },
    { id: 'cardinal', name: 'N, E, S, W', c: 'hor', what: 'N and S are where your meridian meets the horizon. E and W are where the celestial equator meets it.', topic: ['turning', 1], tags: ['N', 'E', 'S', 'W'] },
    { id: 'aries', name: 'Vernal equinox', sym: '♈\uFE0E', c: 'ecl', what: 'The point where the Sun crosses the celestial equator from south to north, about 20 March.', so: 'It is the zero for α and λ. Its hour angle is the sidereal time.', topic: ['time', 0], formulas: ['lst'], tags: ['aries'] },
    { id: 'libra', name: 'Autumnal equinox', sym: '♎\uFE0E', c: 'ecl', what: 'The opposite crossing, where the Sun is about 23 September.', topic: ['time', 0], tags: ['libra'] },
  ] },
  { name: 'Angles', words: [
    { id: 'phi', name: 'Latitude', sym: '\\phi', what: 'The angle at the centre of the Earth between the equator and you. North is plus.', so: 'It is also the altitude of the celestial pole.', topic: ['earth', 1], formulas: ['pole'], tags: ['phi', 'PZ'] },
    { id: 'h', name: 'Altitude', sym: 'h', c: 'hor', what: 'The arc of the vertical circle from the horizon up to the star. Many books write a.', so: '90° − h is the zenith distance z, a side of the triangle PZX.', topic: ['horizon', 1], formulas: ['altitude'], tags: ['h', 'ZX'] },
    { id: 'A', name: 'Azimuth', sym: 'A', c: 'hor', what: 'The arc of the horizon from N, through E, to the foot of the vertical circle. Some books start at S.', so: 'It is the direction of the star, and gives the angle at Z.', topic: ['horizon', 2], formulas: ['azimuth'], tags: ['A', 'angZ'] },
    { id: 'dec', name: 'Declination', sym: '\\delta', c: 'ha', what: 'The arc of the hour circle from the celestial equator to the star. North is plus.', so: '90° − δ is the distance to the pole, a side of the triangle PZX.', topic: ['turning', 2], tags: ['dec', 'PX'] },
    { id: 'H', name: 'Hour angle', sym: 'H', c: 'ha', what: 'The angle at the pole from your meridian to the hour circle of the star, counted to the west.', so: 'It is the time since the star crossed your meridian: 15° is one hour.', topic: ['turning', 5], formulas: ['lst'], tags: ['H', 'angP'] },
    { id: 'ra', name: 'Right ascension', sym: '\\alpha', c: 'cel', what: 'The arc of the celestial equator from ♈\uFE0E, counted to the east, to the hour circle of the star.', so: '♈\uFE0E turns with the stars, so α stays the same.', topic: ['time', 1], formulas: ['lst'], tags: ['ra'] },
    { id: 'lst', name: 'Local sidereal time', sym: '\\mathrm{LST}', c: 'cel', what: 'The hour angle of the vernal equinox ♈\uFE0E.', so: 'On the equator, H and α of any star add up to it. A star is on your meridian when LST = α.', topic: ['time', 2], formulas: ['lst'], tags: ['lst'] },
    { id: 'lon', name: 'Ecliptic longitude', sym: '\\lambda', c: 'ecl', what: 'The arc of the ecliptic from ♈\uFE0E, counted to the east.', so: 'For the Sun it grows by about 1° each day.', topic: ['sun', 0], formulas: ['ecliptic'], tags: ['lon'] },
    { id: 'lat', name: 'Ecliptic latitude', sym: '\\beta', c: 'ecl', what: 'The arc from the ecliptic to the star, at a right angle to it.', so: 'For the Sun it is always 0°.', topic: ['ecliptic', 1], formulas: ['ecliptic'], tags: ['lat'] },
    { id: 'q', name: 'Parallactic angle', sym: 'q', c: 'x', what: 'The angle at the star between the way to the pole and the way to the zenith.', topic: ['triangle', 2], formulas: ['parallactic'], tags: ['angX'] },
  ] },
];
export const WORDS = GROUPS.flatMap((g) => g.words);
export const wordOf = (id: string | null) => WORDS.find((w) => w.id === id) ?? null;
/** The word behind a name in the drawing. */
export const wordAt = (label: string) => WORDS.find((w) => w.tags?.includes(label)) ?? null;
