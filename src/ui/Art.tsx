/** Small drawings of the topics, made with the same geometry and the same page as the large ones. */
import { useMemo } from 'react';
import { baseOf, point } from '../astro/mount';
import { type Drawing, type Hue, merge, O as MID, ringAt, TOP } from '../astro/drawing';
import { equatorEcliptic, NEP, star } from '../lessons';
import { bowFor, frameFor, height, onPage } from '../astro/page';
import { add, altazToVec, eclToVec, equatorialBasis, hadecToVec, scale, type Vec3 } from '../astro/sphere';
import { arc, sweep } from '../scene/curves';
import { EARTH, earthShapes, GROUND } from '../scene/Earth';
import type { TopicId } from '../topics';
import { bothFrames, polarPoint, turned } from '../turn';

type Ink = 'text' | 'f-hor' | 'f-ha' | 'f-x' | 'f-ecl' | 'f-cel' | 'text-subtle';
interface Stroke { p: Vec3[]; c: Ink; w?: number; /** Inside the sphere: never hidden. */ in?: boolean }
interface Art { az: number; alt: number; lean?: number; phi: number; lines: Stroke[]; fills?: { p: Vec3[]; c: Ink; o: number }[]; dots?: { at: Vec3; c: Ink; r?: number }[]; names?: { at: Vec3; t: string; c: Ink; dx?: number; dy?: number }[] }
const HOR = sweep(0, 360, (A) => altazToVec(0, A)), Z: Vec3 = [0, 0, 1], C: Vec3 = [0, 0, 0], N: Vec3 = [0, 1, 0];

const INK = (c?: Hue): Ink => (!c || c === 'ink' ? 'text' : `f-${c}`);
/** A lesson drawing in small: without its names, which would be too many here. */
const small = (d: Drawing, view: { az: number; alt: number }, names: Art['names']): Art => ({
  ...view, phi: 90, names, dots: d.points.filter((p) => p.kind !== 'ring').map((p) => ({ at: p.at, c: INK(p.c), r: Math.min(4, (p.size ?? 4) * 0.8) })),
  lines: d.lines.map((l) => ({ p: l.p, c: INK(l.c), w: (l.w ?? 1.6) * 0.8, in: l.in })), fills: d.areas.map((a) => ({ p: a.tri ? [...arc(a.tri[0], a.tri[1]), ...arc(a.tri[1], a.tri[2]), ...arc(a.tri[2], a.tri[0])] : a.edge!, c: INK(a.c), o: a.o ?? 0.2 })),
});
function artOf(id: TopicId): Art {
  const phi = 40, { P } = equatorialBasis(phi), X = altazToVec(42, 235), eq = sweep(0, 360, (h) => hadecToVec(h, 0, phi)), ground = { p: HOR, c: 'f-hor' as Ink, o: 0.1 };
  switch (id) {
    case 'circles': { const K = altazToVec(62, 330), a: Drawing = { areas: [{ edge: ringAt(K), from: MID, c: 'ha', o: 0.12 }, { edge: ringAt(K, 48), from: MID, c: 'x', o: 0.12 }], lines: [{ p: ringAt(K), c: 'ha', w: 3 }, { p: ringAt(K, 48), c: 'x', w: 3 }, { p: [scale(K, -1), K], w: 1.3, in: true }], points: [{ at: MID, size: 3.4 }, { at: K, size: 3.6 }], names: [] }; return small(a, { az: 285, alt: 20 }, []); }
    case 'time': {
      const m = 25, L = 150, H = 62, e = (t: number, r = 1): Vec3 => scale(altazToVec(0, 270 + m + t), r);
      return small({ areas: [{ edge: ringAt(TOP), from: MID, c: 'ha', o: 0.08 }], lines: [{ p: ringAt(TOP), c: 'ha', w: 1.6 }, { p: arc(TOP, e(0)), w: 2.4 }, { p: arc(TOP, e(H)), c: 'x', w: 1.8 }, { p: arc(TOP, e(L)), c: 'ecl', w: 1.8 }, { p: sweep(0, H, (t) => e(t)), c: 'ha', w: 4.6 }, { p: sweep(H, L, (t) => e(t)), c: 'cel', w: 4.6 }], points: [{ at: TOP, c: 'ha' }, { at: e(H), c: 'x', size: 5 }, { at: e(L), c: 'ecl', size: 5 }], names: [] }, { az: 262, alt: 62 },
        [{ at: e(H / 2), t: 'H', c: 'f-ha', dx: 4, dy: 13 }, { at: e((H + L) / 2), t: 'α', c: 'f-cel', dx: -11 }, { at: e(L), t: '♈︎', c: 'f-ecl', dx: -8, dy: -13 }, { at: e(H), t: 'X', c: 'f-x', dx: -10, dy: 11 }]);
    }
    case 'systems': { const G = hadecToVec(-60, 27, phi); return {
      phi, az: 285, alt: 24, fills: [ground],
      lines: [{ p: HOR, c: 'f-hor', w: 2.2 }, { p: eq, c: 'f-ha', w: 2.2 }, { p: sweep(0, 360, (l) => eclToVec(l, 0, phi, 100)), c: 'f-ecl', w: 2.2 }, { p: ringAt(G), c: 'f-cel', w: 2.2 }],
      dots: [{ at: Z, c: 'f-hor' }, { at: P, c: 'f-ha' }, { at: eclToVec(0, 90, phi, 100), c: 'f-ecl' }, { at: X, c: 'f-x', r: 4.4 }], names: [{ at: X, t: 'X', c: 'f-x', dx: 11, dy: 5 }],
    }; }
    case 'axes': { const t = { psi: 50, theta: 42, chi: 28 }, f = turned(t.chi); return small({ ...bothFrames(t), names: [] }, { az: 228, alt: 22 }, [{ at: scale(TOP, 1.12), t: 'z', c: 'f-ha', dx: 9 }, { at: scale(f.z, 1.12), t: 'z′', c: 'f-ecl', dx: -10 }, { at: polarPoint(t.psi, t.theta), t: 'X', c: 'f-x', dx: 11 }]); }
    case 'ecliptic': { const S = star(62, 42), d = equatorEcliptic(2, { ra: 62, dec: 42, sunLon: 0 }, false); return small(merge({ ...d, names: [] }), { az: 50, alt: 26 }, [{ at: TOP, t: 'NCP', c: 'f-ha', dx: 14, dy: -11 }, { at: NEP, t: 'NEP', c: 'f-ecl', dx: -17, dy: -9 }, { at: S, t: 'X', c: 'f-x', dx: 11 }]); }
    case 'twilight': {
      const f = 25, dec = 10, at = (H: number) => hadecToVec(H, dec, f), H1 = 94.7, H2 = 114.9, p = equatorialBasis(f).P, level = sweep(0, 360, (A) => altazToVec(-18, A));
      return {
        phi: f, az: 288, alt: 10, fills: [ground, { p: [...arc(p, Z), ...arc(Z, at(H1)), ...arc(at(H1), p)], c: 'f-x', o: 0.18 }],
        lines: [{ p: HOR, c: 'f-hor', w: 1.8 }, { p: level, c: 'f-hor', w: 1.1 }, { p: arc(p, Z), c: 'text', w: 2.2 }, { p: arc(Z, at(H1)), c: 'f-hor', w: 2.2 }, { p: arc(p, at(H1)), c: 'f-ha', w: 2.2 }, { p: arc(p, at(H2)), c: 'f-ha', w: 1.3 }, { p: sweep(0, H1, at), c: 'f-x', w: 1.1 }, { p: sweep(H1, H2, at), c: 'f-x', w: 4 }],
        dots: [{ at: p, c: 'f-ha' }, { at: Z, c: 'text' }, { at: at(H1), c: 'f-x', r: 4.6 }, { at: at(H2), c: 'f-x', r: 4.6 }], names: [{ at: Z, t: 'Z', c: 'text', dy: -10 }, { at: p, t: 'P', c: 'f-ha', dx: -11 }],
      };
    }
    case 'earth': {
      const g = earthShapes(phi), O: Vec3 = [0, 0, EARTH], ring = (d: number) => sweep(0, 360, (h) => scale(hadecToVec(h, d, phi), EARTH)), tan = HOR.map((v) => add(O, scale(v, GROUND)));
      return {
        phi, az: 284, alt: 14, lean: 1,
        fills: [{ p: ring(0), c: 'f-ha', o: 0.08 }, { p: tan, c: 'f-hor', o: 0.16 }, { p: [C, ...g.centre], c: 'f-x', o: 0.3 }, { p: [O, ...g.feet], c: 'f-x', o: 0.3 }],
        lines: [{ p: ring(0), c: 'f-ha', w: 1.6 }, ...[-60, -30, 30, 60].map((d): Stroke => ({ p: ring(d), c: 'text-subtle', w: 0.7 })), { p: [scale(P, -0.68), P], c: 'f-ha', w: 1.6, in: true }, { p: [C, O], c: 'text', w: 1.3, in: true }, { p: [C, g.equator], c: 'text', w: 1.3, in: true }, { p: tan, c: 'f-hor', w: 1.5, in: true }, { p: [O, g.sight], c: 'f-ha', w: 1.8, in: true }, { p: [O, g.zenith], c: 'text', w: 1.3, in: true }, { p: g.centre, c: 'f-x', w: 1.8, in: true }, { p: g.feet, c: 'f-x', w: 1.8, in: true }],
        dots: [{ at: P, c: 'f-ha' }], names: [{ at: P, t: 'NCP', c: 'f-ha', dx: 17 }, { at: g.midCentre, t: 'ϕ', c: 'f-x' }, { at: g.midFeet, t: 'ϕ', c: 'f-x', dy: -2 }],
      };
    }
    case 'horizon': return {
      phi, az: 285, alt: 22, fills: [ground],
      lines: [{ p: HOR, c: 'f-hor', w: 1.7 }, { p: sweep(90, 0, (h) => altazToVec(h, 235)), c: 'text-subtle', w: 0.9 }, { p: sweep(0, 42, (h) => altazToVec(h, 235)), c: 'f-hor', w: 3 }, { p: sweep(0, 235, (A) => altazToVec(0, A)), c: 'f-hor', w: 3 }],
      dots: [{ at: Z, c: 'text' }, { at: X, c: 'f-x', r: 4 }, { at: C, c: 'text', r: 2.4 }], names: [{ at: Z, t: 'Z', c: 'text', dy: -10 }, { at: X, t: 'X', c: 'f-x', dy: -12 }, { at: N, t: 'N', c: 'f-hor', dx: -10 }, { at: altazToVec(22, 235), t: 'h', c: 'f-hor', dx: 11 }, { at: altazToVec(0, 118), t: 'A', c: 'f-hor', dy: -10 }],
    };
    case 'turning': return {
      phi, az: 285, alt: 18, fills: [ground],
      lines: [{ p: HOR, c: 'f-hor', w: 1.5 }, { p: [scale(P, -1), P], c: 'f-ha', w: 1.3, in: true }, ...[-20, 20, 62].map((d): Stroke => ({ p: sweep(0, 360, (h) => hadecToVec(h, d, phi)), c: 'f-x', w: 1.6 }))],
      dots: [{ at: P, c: 'f-ha' }, { at: hadecToVec(50, 20, phi), c: 'f-x', r: 3.4 }], names: [{ at: P, t: 'NCP', c: 'f-ha', dx: -14, dy: -9 }],
    };
    case 'sun': return {
      phi, az: 285, alt: 18, fills: [ground],
      lines: [{ p: HOR, c: 'f-hor', w: 1.5 }, { p: eq, c: 'f-ha', w: 1.5 }, { p: sweep(0, 360, (l) => eclToVec(l, 0, phi, 100)), c: 'f-ecl', w: 2 }],
      dots: [{ at: eclToVec(55, 0, phi, 100), c: 'f-x', r: 5 }],
    };
    case 'triangle': {
      const PZ = arc(P, Z), ZX = arc(Z, X), XP = arc(X, P);
      return {
        phi, az: 285, alt: 24, fills: [ground, { p: [...PZ, ...ZX, ...XP], c: 'f-x', o: 0.22 }],
        lines: [{ p: HOR, c: 'f-hor', w: 1.5 }, { p: PZ, c: 'text', w: 2.4 }, { p: ZX, c: 'f-hor', w: 2.4 }, { p: XP, c: 'f-ha', w: 2.4 }],
        dots: [{ at: P, c: 'f-ha' }, { at: Z, c: 'text' }, { at: X, c: 'f-x', r: 4 }], names: [{ at: P, t: 'P', c: 'f-ha', dx: -11 }, { at: Z, t: 'Z', c: 'text', dy: -10 }, { at: X, t: 'X', c: 'f-x', dx: 11, dy: 4 }],
      };
    }
    case 'mount': {
      const b = baseOf({ tilt: 28, toward: 215, twist: 0 }), ring = sweep(0, 360, (A) => point({ h: 0, A }, b));
      return {
        phi, az: 285, alt: 18, fills: [ground, { p: ring, c: 'f-ecl', o: 0.14 }],
        lines: [{ p: HOR, c: 'f-hor', w: 1.5 }, { p: ring, c: 'f-ecl', w: 1.8 }, { p: arc(Z, b.Z), c: 'text', w: 2.4 }, { p: [C, b.Z], c: 'f-ecl', w: 1.1, in: true }, { p: [scale(b.Z, 0.12), add(scale(b.Z, 0.12), scale(X, 0.24))], c: 'text', w: 5, in: true }, { p: [C, scale(b.Z, 0.12)], c: 'text', w: 2.4, in: true }],
        dots: [{ at: Z, c: 'text' }, { at: b.Z, c: 'f-ecl' }], names: [{ at: Z, t: 'Z', c: 'text', dy: -10 }, { at: b.Z, t: 'Z′', c: 'f-ecl', dx: 11, dy: -5 }],
      };
    }
  }
}

export function TopicArt({ id }: { id: TopicId }) {
  const d = useMemo(() => {
    const a = artOf(id), frame = frameFor(a.az, a.alt, a.phi, a.lean), p = { frame, bow: bowFor(a.phi, frame) }, r = a.lean ? 126 : 96, cy = a.lean ? 146 : 118, at = (v: Vec3) => { const [x, y] = onPage(v, p); return [120 + r * x, cy - r * y] as const; };
    const path = (s: Stroke, back: boolean) => { let pen = false; return s.p.map((v) => { if (!s.in && height(v, frame) < 0 !== back) { pen = false; return ''; } if (s.in && back) return ''; const c = (pen ? 'L' : 'M') + at(v).map((x) => x.toFixed(1)).join(' '); pen = true; return c; }).join(''); };
    return { rim: a.lean ? r * EARTH : r, cy, fills: (a.fills ?? []).map((f) => ({ ...f, d: 'M' + f.p.map((v) => at(v).map((x) => x.toFixed(1)).join(' ')).join('L') + 'z' })), lines: a.lines.map((l) => ({ ...l, front: path(l, false), back: path(l, true) })), dots: (a.dots ?? []).map((q) => ({ ...q, xy: at(q.at) })), names: (a.names ?? []).map((q) => ({ ...q, xy: at(q.at) })) };
  }, [id]);
  const ink = (c: Ink) => `var(--${c})`;
  return (
    <svg viewBox="0 0 240 236" aria-hidden="true" className="art">
      <circle cx="120" cy={d.cy} r={d.rim} fill="none" stroke="var(--text)" strokeWidth="1.3" />
      {d.fills.map((f, i) => <path key={i} d={f.d} fill={ink(f.c)} opacity={f.o} />)}
      {d.lines.map((l, i) => <g key={i} fill="none" stroke={ink(l.c)} strokeWidth={l.w ?? 1.4} strokeLinecap="round" strokeLinejoin="round">{l.back && <path d={l.back} strokeDasharray="4 5" opacity="0.45" />}<path d={l.front} /></g>)}
      {d.dots.map((q, i) => <circle key={i} cx={q.xy[0]} cy={q.xy[1]} r={q.r ?? 3} fill={ink(q.c)} />)}
      {d.names.map((q, i) => <text key={i} x={q.xy[0] + (q.dx ?? 0)} y={q.xy[1] + (q.dy ?? 0)} fill={ink(q.c)} className={/[a-z]|^[A-Z]′?$|ϕ/.test(q.t) && q.t !== 'N' ? 'it' : ''}>{q.t}</text>)}
    </svg>
  );
}
