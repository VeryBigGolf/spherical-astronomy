/** Decides what is written on the sphere. Kept apart from drawing so that quiz mode can hide answers in one place. */
import { add, altazToVec, equatorialBasis, hadecToVec, scale, sweepPick, toConvention, type Vec3 } from './geo';
import { NAMED } from '../astro/stars';
import { deg, hms } from '../astro/format';
import type { Computed, State } from '../store';
import type { Label } from './Labels';
import type { Shapes } from './Scene';
import type { Show } from '../topics';

export function buildLabels(s: State, L: Show, c: Computed, g: Shapes, hidden: boolean, blind: boolean, hover: number | null, compact = false, paper = false, flat = false): Label[] {
  const out: Label[] = [], { phi, dec } = s, { P } = equatorialBasis(phi);
  const values = L.values, tri = L.tri > 0;
  const hour = (x: number) => (s.hours ? hms(x, false) : deg(x, 1));
  const plain = s.mode === 'learn', A = plain ? 'A' : `A_{\\rm ${s.az}}`, ask = hidden ? s.quiz!.q.kind : null;
  const val = (x: string) => (hidden ? '' : '= ' + x);
  const push = (l: Label) => out.push(l);
  const north = s.pole === 'NCP';

  /* fixed points */
  push({ id: 'Z', at: [[0, 0, 1]], tex: 'Z', rank: 0, strong: true });
  if (!paper && L.plumb && !L.mount) push({ id: 'Zn', at: [[0, 0, -1]], tex: "Z'", rank: 6 });
  (['N', 'E', 'S', 'W'] as const).forEach((d, i) => push({ id: d, at: [altazToVec(0, i * 90)], ...(paper ? { tex: d } : { text: d }), frame: 'hor', rank: 1, strong: true, front: true }));
  if (!L.poles && !tri) { /* no pole yet */ } else if (paper) {
    /* the letters of the textbooks: P for the pole in use, Q for the other one */
    push({ id: 'ncp', at: [P], tex: north ? 'P' : 'Q', frame: 'ha', rank: 1, strong: true });
    if (L.poles || !north) push({ id: 'scp', at: [scale(P, -1)], tex: north ? 'Q' : 'P', frame: 'ha', rank: 1, strong: true });
  } else {
  push({ id: 'ncp', at: [P], tex: tri && north ? 'P' : undefined, text: 'NCP', frame: 'ha', rank: 1, strong: phi >= 0 });
  if (L.poles || !north) push({ id: 'scp', at: [scale(P, -1)], tex: tri && !north ? 'P' : undefined, text: 'SCP', frame: 'ha', rank: 2, strong: phi < 0 });
  }

  /* the object */
  const name = s.object === 'sun' ? 'Sun' : s.object === 'star' ? NAMED.find((n) => n.id === s.starId)?.name : '';
  if (L.object) push({ id: 'X', at: [g.X], tex: 'X', text: name || undefined, frame: 'x', rank: 0, strong: true });
  if (hover !== null && hover !== s.starId) {
    const n = NAMED.find((x) => x.id === hover)!;
    push({ id: 'hover', at: [hadecToVec(s.lst - n.ra, n.dec, phi)], text: `${n.name} ${n.bayer}`, rank: 1 });
  }

  if (L.tri > 1) {
    if (values) {
      const sg = north ? '-' : '+', mid = add(add(g.pole, [0, 0, 1]), g.X), centre = scale(mid, 1 / (Math.hypot(...mid) || 1));
      push({ id: 'PZ', at: sweepPick(g.PZ), from: centre, tex: `90^\\circ${sg}\\phi`, text: '= ' + deg(c.tri.PZ, 1), rank: 3 });
      push({ id: 'PX', at: sweepPick(g.PX), from: centre, tex: `90^\\circ${sg}\\delta`, text: '= ' + deg(c.tri.PX, 1), frame: 'ha', rank: 3 });
      push({ id: 'ZX', at: sweepPick(g.ZX), from: centre, tex: '90^\\circ-h', text: ask === 'altitude' ? '= ?' : val(deg(c.tri.ZX, 1)), frame: 'hor', rank: 3 });
      const east = c.H > 180;
      /* close to a pole the marks at P and Z are too small to name on the page; both values are in the strip below */
      const room = L.tri > 2 && (!flat || (c.tri.PZ > 18 && c.tri.PZ < 162));
      if (g.angP && room) push({ id: 'angP', at: flat && g.pageP ? [g.pageP.mid(1.35), g.pageP.mid(2)] : [g.angP.mid(2.3)], tight: paper, from: g.pole, tex: east ? '360^\\circ-H' : 'H', text: '= ' + deg(c.tri.P, 1), frame: 'ha', rank: 4, centre: true });
      if (g.angZ && c.tri.Z !== null && room) push({ id: 'angZ', at: flat && g.pageZ ? [g.pageZ.mid(1.4), g.pageZ.mid(1.9)] : [g.angZ.mid(2.3)], tight: paper, from: [0, 0, 1], tex: '\\angle Z', text: ask === 'azimuth' ? '= ?' : val(deg(c.tri.Z, 1)), frame: 'hor', rank: 4, centre: true });
      if (L.tri > 2 && g.angX && c.tri.X !== null) push({ id: 'angX', at: paper ? [g.angX.mid(1.7), g.angX.mid(2.3)] : [g.angX.mid(2.3)], tight: paper, from: g.X, tex: 'q', text: val(deg(c.tri.X, 1)), frame: 'x', rank: 4, centre: true });
    }
  } else if (values) {
    if (L.h) {
      if (Math.abs(c.h) > 1 && c.azDefined && !blind) push({ id: 'h', at: sweepPick(g.alt), tex: 'h', text: ask === 'upper' || ask === 'lower' || ask === 'altitude' ? '= ?' : val(deg(c.h, 1)), frame: 'hor', rank: 3 });
      if (L.A && c.azDefined && !hidden) push({ id: 'A', at: sweepPick(g.az), tex: A, text: '= ' + deg(c.A, 1), frame: 'hor', rank: 3 });
    }
    if (L.poles && s.mode === 'learn' && s.topic === 'turning' && s.step === 0) push({ id: 'phi', at: sweepPick(g.lift), tex: '\\phi', text: '= ' + deg(Math.abs(phi), 1), rank: 2 });
    if (L.dec || L.H) {
      if (L.dec && Math.abs(dec) > 1) push({ id: 'dec', at: sweepPick(g.dec), tex: '\\delta', text: ask === 'sun' ? '= ?' : '= ' + deg(dec, 1), frame: 'ha', rank: 3 });
      if (L.H && c.H > 1 && c.H < 359) push({ id: 'H', at: sweepPick(g.H), tex: 'H', text: ask === 'hourangle' || ask === 'twilight' ? '= ?' : '= ' + hour(c.H), frame: 'ha', rank: 3 });
    }
  }
  if (values && L.ra && (!hidden || ask === 'hourangle')) push({ id: 'ra', at: sweepPick(g.ra), tex: '\\alpha', text: '= ' + hour(s.ra), frame: 'cel', rank: 4, dim: tri });
  if (values && L.lst && (!hidden || ask === 'hourangle')) push({ id: 'lst', at: sweepPick(g.lst), tex: '\\mathrm{LST}', text: '= ' + hour(s.lst), frame: 'cel', rank: 4, dim: tri });
  if (L.ecl || L.ra || L.lst) push({ id: 'aries', at: [scale(g.aries, L.lst ? 1.09 : 1)], text: '♈\uFE0E', frame: 'ecl', rank: 2, strong: true });
  if (L.ecl) {
    push({ id: 'libra', at: [scale(g.aries, -1)], text: '♎\uFE0E', frame: 'ecl', rank: 2, strong: true });
    if (values && L.eclXY && (!hidden || ask === 'sun')) {
      push({ id: 'lon', at: sweepPick(g.lon), tex: '\\lambda', text: '= ' + deg(c.ecl.lon, 1), frame: 'ecl', rank: 4, dim: tri });
      if (Math.abs(c.ecl.lat) > 1) push({ id: 'lat', at: sweepPick(g.lat), tex: '\\beta', text: '= ' + deg(c.ecl.lat, 1), frame: 'ecl', rank: 4, dim: tri });
    }
  }

  /* the day of the object */
  if (L.day && !hidden) {
    const d = c.day, az = (x: number | null) => (x === null ? '' : ` ${deg(toConvention(x, s.az), 1)}`);
    if (d.status === 'rises-sets') {
      push({ id: 'rise', at: [g.rise!], front: true, text: 'Rises', tex: undefined, frame: 'x', rank: 5, dim: tri });
      push({ id: 'set', at: [g.set!], front: true, text: 'Sets', frame: 'x', rank: 5, dim: tri });
      if (values && !tri) { out[out.length - 2].text = 'Rises, A' + az(d.riseAz); out[out.length - 1].text = 'Sets, A' + az(d.setAz); }
    }
    if (Math.abs(d.upper.h - d.lower.h) > 1) {
      push({ id: 'upper', at: [g.upper], front: true, text: (plain ? 'Highest' : 'Upper') + (values && !tri ? ` ${deg(d.upper.h, 1)}` : ''), frame: 'x', rank: 5, dim: tri, optional: tri });
      push({ id: 'lower', at: [g.lower], front: true, text: (plain ? 'Lowest' : 'Lower') + (values && !tri ? ` ${deg(d.lower.h, 1)}` : ''), frame: 'x', rank: 6, dim: tri, optional: tri });
    }
  }

  /* names of the great circles */
  const near = (f: (x: number) => Vec3, xs: number[]) => xs.map(f);
  const M = (x: number): Vec3 => [0, -Math.sin((x * Math.PI) / 180), Math.cos((x * Math.PI) / 180)];
  if (values && L.names) {
    if (L.equator) push({ id: 'nEq', at: near((h) => hadecToVec(h, 0, phi), [20, 45, 70, 110, 250, 290, 315, 340, 140, 220]), text: paper ? 'Equator' : 'Celestial equator', frame: 'ha', rank: 8, optional: true, front: true, dim: tri });
    if (!paper && L.meridian) push({ id: 'nMer', at: near(M, [-140, -115, 25, 45, 65, 115, 140]), text: 'Meridian', rank: L.mark === 'meridian' ? 2 : 8, optional: L.mark !== 'meridian', strong: L.mark === 'meridian', front: true, dim: tri });
    push({ id: 'nHor', at: near((a) => altazToVec(0, a), [200, 225, 250, 290, 315, 340, 20, 45, 70, 110, 135, 160]), text: 'Horizon', frame: 'hor', rank: 7, optional: true, front: true, dim: tri });
    if (L.prime && !tri && !paper) push({ id: 'nPV', at: near((a) => add(scale([-1, 0, 0], Math.cos((a * Math.PI) / 180)), scale([0, 0, 1], Math.sin((a * Math.PI) / 180))), [25, 45, 65, 115, 135, 155]), text: 'Prime vertical', frame: 'hor', rank: 9, optional: true, front: true });
    if (L.ecl) push({ id: 'nEc', at: g.eclNames, text: 'Ecliptic', frame: 'ecl', rank: 8, optional: true, front: true, dim: tri });
  }
  /* a small screen keeps the symbols; the values are in the strip and the table */
  if (compact) return out.filter((l) => !/^n[A-Z]/.test(l.id)).map((l) => (/^(PZ|PX|ZX|ang.)$/.test(l.id) || (paper && l.id === 'X') ? { ...l, text: undefined } : l));
  return out;
}
