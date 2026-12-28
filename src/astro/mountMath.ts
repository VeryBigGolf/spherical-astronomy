/** Worked steps for the tilted telescope, as KaTeX source. The same cosine rule as in PZX, in the triangle Z Z' X. */
import type { Section } from './derive';
import { type Hint, type Posture, type Reading, type Solved } from './mount';
import { atan2d, cosd, norm180, norm360, sind } from './sphere';

const c = (k: string, s: string) => `\\htmlClass{k-${k}}{${s}}`;
const h = c('hor', 'h'), A = c('hor', 'A'), h2 = c('ecl', "h'"), A2 = c('ecl', "A'"), i = c('ecl', 'i'), T = c('ecl', 'T'), B = c('ecl', 'B'), t0 = c('ecl', 't');
const n = (x: number, dp = 4) => { const s = Math.abs(x).toFixed(dp); return (x < 0 && Number(s) !== 0 ? '-' : '') + s; };
const d = (x: number, dp = 2) => n(x, dp) + '^\\circ', a = (x: number) => (x < -0.005 ? `(${d(x)})` : d(x));
const lines = (...l: string[]) => `\\begin{aligned}${l.join('\\\\')}\\end{aligned}`;

export function deriveMount(p: Posture, sky: Reading, dial: Reading, solved: { hints: [Hint, Hint]; out: Solved | null } | null): Section[] {
  const x = sky.A - p.toward, s = cosd(p.tilt) * sind(sky.h) + sind(p.tilt) * cosd(sky.h) * cosd(x);
  const num = sind(x) * cosd(sky.h), den = cosd(p.tilt) * cosd(sky.h) * cosd(x) - sind(p.tilt) * sind(sky.h), b = norm180(atan2d(num, den)), flat = Math.hypot(num, den) < 1e-9;
  const out: Section[] = [
    {
      id: 'dialh', title: 'Altitude on the dial', arcs: ['mZZ', 'mZX', 'mX'], tex: lines(`\\sin ${h2} ={}& \\cos ${i}\\sin ${h}`, `&+\\sin ${i}\\cos ${h}\\cos(${A}-${T})`),
      steps: [
        { say: 'In the triangle Z Z′ X the angle at Z lies between the direction of X and the direction in which the base leans.', tex: lines(`\\cos(90^\\circ-${h2}) ={}& \\cos ${i}\\cos(90^\\circ-${h})`, `&+\\sin ${i}\\sin(90^\\circ-${h})\\cos(${A}-${T})`) },
        { say: 'Put the numbers in.', tex: lines(`\\sin ${h2} ={}& \\cos ${d(p.tilt)}\\sin ${a(sky.h)}`, `&+\\sin ${d(p.tilt)}\\cos ${a(sky.h)}\\cos ${a(norm180(x))}`, `={}& ${n(s)}`) },
        { tex: `${h2} = ${c('ecl', d(dial.h))}` },
      ],
      note: 'It is the PZX formula with new names: Z′ does the work of Z, and Z does the work of P.',
    },
    {
      id: 'dialA', title: 'Azimuth on the dial', arcs: ['mZX', 'mA', 'mZZ'], tex: `\\tan ${B}=\\frac{\\cos ${h}\\sin(${A}-${T})}{\\cos ${i}\\cos ${h}\\cos(${A}-${T})-\\sin ${i}\\sin ${h}}`,
      steps: flat ? [{ say: 'X stands at Z′, so the dial has no azimuth for it.', tex: `\\tfrac{0}{0}` }] : [
        { say: 'B is the azimuth of X on the tilted base, counted from the downhill side.', tex: `\\tan ${B}=\\frac{${n(num)}}{${n(den)}}` },
        { say: 'Keep the signs of the top and the bottom apart: together they give the right quadrant.', tex: `${B} = ${c('ecl', d(b))}` },
        { say: 'Then add the direction of the lean and take away the turn of the dial.', tex: `${A2} = ${T}+${B}-${t0} = ${d(p.toward)}+${a(b)}-${d(p.twist)} \\to ${c('ecl', d(norm360(p.toward + b - p.twist)))}` },
      ],
    },
  ];
  if (solved) {
    const { hints: [u, v], out: r } = solved;
    const gap = (q: 'sky' | 'dial') => sind(u[q].h) * sind(v[q].h) + cosd(u[q].h) * cosd(v[q].h) * cosd(u[q].A - v[q].A);
    out.unshift({
      id: 'hints', title: 'The posture from two stars', arcs: ['mHint'], tex: `\\cos\\theta=\\sin h_1\\sin h_2+\\cos h_1\\cos h_2\\cos(A_1-A_2)`,
      steps: r ? [
        { say: 'The angle between the two stars does not care how the telescope stands. Use it to check the readings.', tex: lines(`\\text{sky: }\\cos\\theta &= ${n(gap('sky'))}\\Rightarrow \\theta=${d(r.apart[0])}`, `\\text{dial: }\\cos\\theta &= ${n(gap('dial'))}\\Rightarrow \\theta=${d(r.apart[1])}`) },
        { say: 'Build three directions from the stars: star 1, the direction square to both stars, and the one square to these two. Do it once with the sky numbers and once with the dial numbers.', tex: `\\vec e_1=\\vec s_1,\\quad \\vec e_2=\\frac{\\vec s_1\\times\\vec s_2}{\\sin\\theta},\\quad \\vec e_3=\\vec e_1\\times\\vec e_2` },
        { say: 'The two sets are the same three arrows. So the rotation that carries one set onto the other is the posture, and it carries the zenith to Z′.', tex: `\\vec Z' = \\sum_k (\\vec e_k^{\\,\\text{dial}}\\cdot \\hat z)\\,\\vec e_k^{\\,\\text{sky}}` },
        { say: 'Read off where Z′ stands.', tex: lines(`${i} &= ${c('ecl', d(r.posture.tilt))}`, `${T} &= ${c('ecl', d(r.posture.toward))}`, `${t0} &= ${c('ecl', d(r.posture.twist))}`) },
      ] : [{ say: 'The two stars are at the same place, or exactly opposite. Then the telescope could still turn around them, so choose another star.', tex: `\\sin\\theta = 0` }],
      note: 'One star is not enough: the telescope could still be turned about the line to that star.',
    });
  }
  return out;
}
