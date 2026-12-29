/** One quantity to set: its symbol, a box for exact values, and a setting circle laid flat. */
import type { ReactNode } from 'react';
import { deg, hms } from '../astro/format';
import { dayOfSunLongitude, norm180 } from '../astro/sphere';
import { act, skyOf, useComputed, useStore } from '../store';
import type { Knob as Id } from '../topics';
import { AngleField, Scale, Tex, type Mark, type Zone } from './bits';

const J2000 = Date.UTC(2000, 0, 1, 12);
const day0 = (Date.UTC(new Date().getFullYear(), 0, 1) - J2000) / 864e5;
export const sunDate = (lon: number) => new Date(J2000 + dayOfSunLongitude(lon, day0) * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

const LAT: Mark[] = [{ at: -90, label: '−90°', long: true }, { at: -66.56 }, { at: -45, label: '−45°' }, { at: -23.44 }, { at: 0, label: '0°', long: true }, { at: 23.44 }, { at: 45, label: '45°' }, { at: 66.56 }, { at: 90, label: '90°', long: true }];
const HALF: Mark[] = [-90, -45, 0, 45, 90].map((at) => ({ at, label: deg(at, 0), long: at % 90 === 0 }));
const UP: Mark[] = [0, 30, 60, 90].map((at) => ({ at, label: deg(at, 0), long: at % 90 === 0 }));
const hourMarks = (h: boolean): Mark[] => [-180, -90, 0, 90, 180].map((at) => ({ at, label: h ? `${((at / 15 + 24) % 24)}h` : `${(at + 360) % 360}°`, long: at % 180 === 0 }));
const fullMarks = (h: boolean): Mark[] => [0, 90, 180, 270, 360].map((at) => ({ at, label: h ? `${at / 15}h` : `${at}°`, long: at % 180 === 0 }));
const ROUND: Mark[] = ['N', 'E', 'S', 'W', 'N'].map((label, i) => ({ at: i * 90, label, long: i % 2 === 0 }));
const SUN: Mark[] = [{ at: 0, label: '♈\uFE0E 0°', long: true }, { at: 90, label: '90°' }, { at: 180, label: '♎\uFE0E 180°', long: true }, { at: 270, label: '270°' }, { at: 360, label: '360°', long: true }];

export function Head({ sym, name, children }: { sym: string; name: string; children: ReactNode }) {
  return <div className="mb-1 flex items-center justify-between gap-2"><span><Tex t={sym} /> <span className="ml-1">{name}</span></span>{children}</div>;
}

export function Knob({ id, zones: shade = true }: { id: Id; /** Shade the limits of rising and setting. */ zones?: boolean }) {
  const s = useStore(), c = useComputed(), sky = skyOf(s);
  const unit = s.hours ? 'hour' as const : 'deg' as const, st = s.hours ? 3.75 : 1, time = (x: number) => (s.hours ? hms(x) : deg(x, 2));
  const range = (x: number, name: string) => (Math.abs(x) > 90 ? `${name} lies between −90° and 90°.` : null);
  const row = (o: { sym: string; name: string; long: string; value: number; show?: string; unit?: 'deg' | 'hour'; step?: number; at?: number; min: number; max: number; minor: number; marks: Mark[]; zones?: Zone[]; needle: string; put: (x: number) => void; commit?: (x: number) => string | null | void; text?: string }) => (
    <div>
      <Head sym={o.sym} name={o.name}><AngleField id={id} label={o.long} value={o.value} show={o.show ?? deg(o.value, 2)} unit={o.unit ?? 'deg'} step={o.step ?? 1} onCommit={o.commit ?? o.put} /></Head>
      <Scale label={o.long} value={o.at ?? o.value} min={o.min} max={o.max} step={0.5} minor={o.minor} marks={o.marks} zones={shade ? o.zones : []} needle={o.needle} onChange={o.put} text={o.text ?? deg(o.value, 1)} />
    </div>
  );
  const lim = 90 - Math.abs(s.phi), south = s.phi < 0, H0 = c.day.H0;
  switch (id) {
    case 'phi': return row({ sym: '\\phi', name: 'Latitude', long: 'Latitude in degrees', value: s.phi, min: -90, max: 90, minor: 15, marks: LAT, needle: 'var(--text)', put: act.phi, commit: (x) => range(x, 'Latitude') ?? act.phi(x) });
    case 'dec': return row({
      sym: '\\htmlClass{k-ha}{\\delta}', name: 'Declination', long: 'Declination in degrees', value: s.dec, min: -90, max: 90, minor: 15, marks: HALF, needle: 'var(--f-ha)', put: act.dec, commit: (x) => range(x, 'Declination') ?? act.dec(x),
      zones: south ? [{ from: -90, to: -lim, kind: 'solid' }, { from: lim, to: 90, kind: 'hatch' }] : [{ from: lim, to: 90, kind: 'solid' }, { from: -90, to: -lim, kind: 'hatch' }],
    });
    case 'h': return row({ sym: '\\htmlClass{k-hor}{h}', name: 'Altitude', long: 'Altitude in degrees', value: sky.h, min: -90, max: 90, minor: 15, marks: HALF, needle: 'var(--f-hor)', put: (x) => act.altaz(x, sky.A), commit: (x) => range(x, 'Altitude') ?? act.altaz(x, sky.A) });
    case 'A': return row({ sym: '\\htmlClass{k-hor}{A}', name: 'Azimuth', long: 'Azimuth in degrees, from north through east', value: sky.A, min: 0, max: 360, minor: 15, marks: ROUND, needle: 'var(--f-hor)', put: (x) => act.altaz(sky.h, x) });
    case 'H': return row({
      sym: '\\htmlClass{k-ha}{H}', name: 'Hour angle', long: 'Hour angle, east to west', value: c.H, show: time(c.H), unit, step: st, at: norm180(c.H), min: -180, max: 180, minor: 15, needle: 'var(--f-ha)', put: act.H, text: time(c.H),
      marks: [...hourMarks(s.hours), ...(H0 === null || !shade ? [] : [{ at: -H0, diamond: true }, { at: H0, diamond: true }])],
      zones: H0 === null ? (c.day.status === 'circumpolar' ? [{ from: -180, to: 180, kind: 'solid' }] : []) : [{ from: -H0, to: H0, kind: 'solid' }],
    });
    case 'ra': return row({ sym: '\\htmlClass{k-cel}{\\alpha}', name: 'Right ascension', long: 'Right ascension', value: s.ra, show: time(s.ra), unit, step: st, min: 0, max: 360, minor: 15, marks: fullMarks(s.hours), needle: 'var(--f-cel)', put: act.ra, text: time(s.ra) });
    case 'lst': return row({ sym: '\\htmlClass{k-cel}{\\mathrm{LST}}', name: 'Sidereal', long: 'Local sidereal time', value: s.lst, show: time(s.lst), unit, step: st, min: 0, max: 360, minor: 15, marks: fullMarks(s.hours), needle: 'var(--f-cel)', put: act.lst, text: time(s.lst) });
    case 'sun': return row({ sym: '\\htmlClass{k-ecl}{\\lambda}', name: 'Sun, ' + sunDate(s.sunLon), long: 'Ecliptic longitude of the Sun in degrees', value: s.sunLon, min: 0, max: 360, minor: 30, marks: SUN, needle: 'var(--f-ecl)', put: (x) => act.sun(x === 360 ? 359.99 : x), text: `${deg(s.sunLon, 1)}, ${sunDate(s.sunLon)}` });
    case 'cut': return row({ sym: '\\htmlClass{k-x}{d}', name: 'Cut away from the centre', long: 'Angle between the cut and the great circle', value: s.ball.cut, min: 0, max: 85, minor: 5, marks: [0, 30, 60, 85].map((at) => ({ at, label: deg(at, 0), long: at === 0 })), needle: 'var(--f-x)', put: (cut) => act.ball({ cut }), commit: (x) => (x < 0 || x > 85 ? 'Choose between 0° and 85°.' : act.ball({ cut: x })) });
    case 'gap': return row({ sym: '\\Delta', name: 'How far apart', long: 'Difference in longitude of A and B', value: s.ball.gap, min: 10, max: 170, minor: 10, marks: [10, 90, 170].map((at) => ({ at, label: deg(at, 0), long: true })), needle: 'var(--text)', put: (gap) => act.ball({ gap }), commit: (x) => (x < 10 || x > 170 ? 'Choose between 10° and 170°.' : act.ball({ gap: x })) });
    case 'open': return row({ sym: '\\htmlClass{k-x}{\\theta}', name: 'Angle between them', long: 'Angle between the two circles', value: s.ball.open, min: 5, max: 90, minor: 5, marks: [5, 45, 90].map((at) => ({ at, label: deg(at, 0), long: true })), needle: 'var(--f-x)', put: (open) => act.ball({ open }), commit: (x) => (x < 5 || x > 90 ? 'Choose between 5° and 90°.' : act.ball({ open: x })) });
    case 'psi': return row({ sym: '\\htmlClass{k-cel}{\\psi}', name: 'Longitude', long: 'Longitude in the first frame', value: s.turn.psi, min: 10, max: 80, minor: 5, marks: [10, 45, 80].map((at) => ({ at, label: deg(at, 0), long: true })), needle: 'var(--f-cel)', put: (psi) => act.axes({ psi }), commit: (x) => (x < 10 || x > 80 ? 'Choose between 10° and 80°.' : act.axes({ psi: x })) });
    case 'theta': return row({ sym: '\\htmlClass{k-ha}{\\theta}', name: 'Latitude', long: 'Latitude in the first frame', value: s.turn.theta, min: 10, max: 70, minor: 5, marks: [10, 40, 70].map((at) => ({ at, label: deg(at, 0), long: true })), needle: 'var(--f-ha)', put: (theta) => act.axes({ theta }), commit: (x) => (x < 10 || x > 70 ? 'Choose between 10° and 70°.' : act.axes({ theta: x })) });
    case 'chi': return row({ sym: '\\htmlClass{k-x}{\\chi}', name: 'Turn', long: 'Angle of the turn around the x-axis', value: s.turn.chi, min: 0, max: 50, minor: 5, marks: [0, 25, 50].map((at) => ({ at, label: deg(at, 0), long: true })), needle: 'var(--f-x)', put: (chi) => act.axes({ chi }), commit: (x) => (x < 0 || x > 50 ? 'Choose between 0° and 50°.' : act.axes({ chi: x })) });
    case 'tilt': return row({ sym: '\\htmlClass{k-ecl}{i}', name: 'It leans by', long: 'Tilt of the base in degrees', value: s.mount.tilt, min: 0, max: 90, minor: 10, marks: UP, needle: 'var(--f-ecl)', put: (tilt) => act.mount({ tilt }), commit: (x) => (x < 0 || x > 180 ? 'The tilt lies between 0° and 180°.' : act.mount({ tilt: x })) });
    case 'toward': return row({ sym: '\\htmlClass{k-ecl}{T}', name: 'towards', long: 'Azimuth to which the base leans, in degrees', value: s.mount.toward, min: 0, max: 360, minor: 15, marks: ROUND, needle: 'var(--f-ecl)', put: (toward) => act.mount({ toward: toward === 360 ? 359.99 : toward }) });
    case 'twist': return row({ sym: '\\htmlClass{k-ecl}{t}', name: 'Turn of its dial', long: 'Turn of the azimuth dial in degrees', value: s.mount.twist, min: 0, max: 360, minor: 15, marks: fullMarks(false), needle: 'var(--f-ecl)', put: (twist) => act.mount({ twist: twist === 360 ? 359.99 : twist }) });
  }
}
