/** Worked derivations as KaTeX source. Pure strings: no DOM, so the numbers can be tested. */
import {
  asind, type AzConvention, cosd, diurnal, equToEcl, equToHor, hourAngle, norm360, OBLIQUITY,
  type PoleChoice, pzxTriangle, sind, SINGULAR, tand, toConvention,
} from './sphere';
import { hms, MINUS } from './format';

export interface Step { say?: string; tex: string }
export interface Section { id: string; title: string; arcs: string[]; tex: string; steps: Step[]; note?: string }
export interface Inputs { phi: number; dec: number; ra: number; lst: number; az: AzConvention; pole: PoleChoice; sun: boolean }

/** Coloured symbols. The classes are the coordinate frames: hor, ha, cel, ecl, x. */
const c = (k: string, s: string) => `\\htmlClass{k-${k}}{${s}}`;
export const SYM = {
  phi: '\\phi', h: c('hor', 'h'), z: c('hor', 'z'), Z: c('hor', 'Z'), H: c('ha', 'H'), H0: c('ha', 'H_0'), dec: c('ha', '\\delta'),
  ra: c('cel', '\\alpha'), lst: c('cel', '\\mathrm{LST}'), q: c('x', 'q'), lon: c('ecl', '\\lambda'), lat: c('ecl', '\\beta'), eps: c('ecl', '\\varepsilon'),
  A: (k: AzConvention) => c('hor', `A_{\\mathrm ${k}}`),
};

const n = (x: number, dp = 4) => { const s = Math.abs(x).toFixed(dp); return (x < 0 && Number(s) !== 0 ? '-' : '') + s; };
const d = (x: number, dp = 2) => n(x, dp) + '^\\circ';
/** An angle as a function argument: parenthesised when negative. */
const a = (x: number, k: string, dp = 2) => c(k, x < 0 && Number(x.toFixed(dp)) !== 0 ? `(${d(x, dp)})` : d(x, dp));
const p = (x: number, k: string) => (k === 'phi' ? (x < 0 ? `(${d(x)})` : d(x)) : a(x, k));
const lines = (...l: string[]) => `\\begin{aligned}${l.join('\\\\')}\\end{aligned}`;

export function derive(i: Inputs): Section[] {
  const { phi, dec, ra, lst, az, pole } = i;
  const H = hourAngle(lst, ra);
  const { h, A } = equToHor(H, dec, phi);
  const t = pzxTriangle(phi, dec, H, pole);
  const di = diurnal(phi, dec);
  const N = pole === 'NCP';
  const m = N ? '-' : '+';
  const { phi: f, h: sh, Z, H: sH, H0, dec: sd, ra: sa, lst: sl, q, lon, lat, eps } = SYM;
  const sA = SYM.A(az);
  const cPZ = `90^\\circ${m}${f}`, cPX = `90^\\circ${m}${sd}`, cZX = `90^\\circ-${sh}`;
  const west = t.west;
  /** The angle at P as written: H in the west, 360° − H in the east. */
  const P = west || H === 0 || H === 180 ? sH : `(360^\\circ-${sH})`;
  const out: Section[] = [];

  /* altitude */
  const t1 = sind(phi) * sind(dec), t2 = cosd(phi) * cosd(dec) * cosd(H);
  out.push({
    id: 'altitude', title: 'Altitude: cosine rule for side ZX', arcs: ['ZX', 'h', 'angP'],
    tex: lines(`\\sin ${sh} ={}& \\sin ${f}\\sin ${sd}`, `&+\\cos ${f}\\cos ${sd}\\cos ${sH}`),
    steps: [
      { say: 'Two sides and the angle between them (at P) give the third side.', tex: lines(`\\cos(${cZX}) ={}& \\cos(${cPZ})\\cos(${cPX})`, `&+\\sin(${cPZ})\\sin(${cPX})\\cos ${sH}`) },
      { say: N ? 'Each co-angle turns sine into cosine.' : 'With the south pole as P both cosines change sign, so their product does not.', tex: `\\sin ${sh}=\\sin ${f}\\sin ${sd}+\\cos ${f}\\cos ${sd}\\cos ${sH}` },
      { say: 'Put the numbers in.', tex: lines(`\\sin ${sh} ={}& \\sin ${p(phi, 'phi')}\\sin ${p(dec, 'ha')}`, `&+\\cos ${p(phi, 'phi')}\\cos ${p(dec, 'ha')}`, `&\\quad\\times\\cos ${p(H, 'ha')}`, `={}& ${n(t1)} ${t2 < 0 && n(t2)[0] === '-' ? '-' : '+'} ${n(Math.abs(t2))} = ${n(t1 + t2)}`) },
      { tex: `${sh} = \\arcsin(${n(t1 + t2)}) = ${c('hor', d(h))}` },
    ],
    note: 'cos(360° − H) = cos H, so east and west of the meridian share one formula. Altitude never needs a quadrant check: it lies between −90° and 90°.',
  });

  /* azimuth */
  const s1 = N ? '' : '-';
  if (t.Z === null) {
    out.push({
      id: 'azimuth', title: 'Azimuth: cosine rule for angle Z', arcs: ['angZ', 'A'],
      tex: `\\cos ${Z} = ${s1}\\frac{\\sin ${sd}-\\sin ${f}\\sin ${sh}}{\\cos ${f}\\cos ${sh}}`,
      steps: [{ say: t.degenerate === 'pole-at-zenith' ? 'Here cos ϕ = 0: P and Z are the same point, so the triangle has no angle at Z.' : 'Here cos h = 0: X is at the zenith or the nadir, so it has no azimuth.', tex: `\\frac{0}{0}\\ \\Rightarrow\\ ${Z}\\ \\text{has no value}` }],
      note: t.degenerate === 'pole-at-zenith' ? `At a pole every horizontal direction is ${phi > 0 ? 'south' : 'north'}. The azimuth shown is measured from one chosen meridian, and changes only with H.` : undefined,
    });
  } else {
    const num = sind(dec) - sind(phi) * sind(h), den = cosd(phi) * cosd(h);
    // Azimuth from the interior angle: which side of the meridian, which pole, which origin.
    const val = toConvention(A, az);
    const ruleFor = azimuthRule(az, pole, west, Z);
    out.push({
      id: 'azimuth', title: 'Azimuth: cosine rule for angle Z', arcs: ['angZ', 'A'],
      tex: `\\cos ${Z} = ${s1}\\frac{\\sin ${sd}-\\sin ${f}\\sin ${sh}}{\\cos ${f}\\cos ${sh}}`,
      steps: [
        { say: 'Now ZX is known, use the rule again for the side opposite Z.', tex: lines(`\\cos(${cPX}) ={}& \\cos(${cZX})\\cos(${cPZ})`, `&+\\sin(${cZX})\\sin(${cPZ})\\cos ${Z}`) },
        { say: 'Solve for the angle.', tex: `\\cos ${Z} = ${s1}\\frac{\\sin ${p(dec, 'ha')}-\\sin ${p(phi, 'phi')}\\sin ${p(h, 'hor')}}{\\cos ${p(phi, 'phi')}\\cos ${p(h, 'hor')}} = ${n((N ? 1 : -1) * num / den)}` },
        { tex: `${Z} = \\arccos(${n((N ? 1 : -1) * num / den)}) = ${c('hor', d(t.Z))}` },
        {
          say: t.degenerate === 'meridian' ? 'sin H = 0: X is on the meridian, so it is due north or due south.'
            : `${west ? '0° < H < 180°, so X is west of the meridian' : '180° < H < 360°, so X is east of the meridian'}. The angle at Z starts at the ${N ? 'north' : 'south'}; ${az === 'N' ? 'azimuth here runs from N through E' : 'azimuth here runs from S through W'}.`,
          tex: `${sA} = ${ruleFor} = ${c('hor', d(val))}`,
        },
      ],
      note: 'arccos returns 0° to 180°, which is exactly the range of an interior angle. The side of the meridian comes from H, never from the arccos.',
    });
  }

  /* sine rule */
  const Pin = t.P;
  out.push({
    id: 'sine', title: 'Sine rule, and why it needs care', arcs: ['angZ', 'angX', 'angP', 'PX', 'PZ', 'ZX'],
    tex: `\\frac{\\sin ${Z}}{\\sin(${cPX})}=\\frac{\\sin ${sH}}{\\sin(${cZX})}=\\frac{\\sin ${q}}{\\sin(${cPZ})}`,
    steps: t.Z === null || t.X === null || t.degenerate === 'meridian'
      ? [{ say: t.degenerate === 'meridian' ? 'sin H = 0: the triangle is flat, and every ratio reads 0 = 0.' : 'Two corners coincide, so there is no triangle to solve.', tex: `\\text{no information here}` }]
      : [
        { say: 'Each side faces the angle of the opposite corner.', tex: `\\sin ${Z}=\\frac{\\cos ${sd}\\,\\sin ${P}}{\\cos ${sh}}=${n((cosd(dec) * sind(Pin)) / cosd(h))}` },
        { say: 'arcsin leaves two candidates. Only one fits the cosine rule.', tex: candidates(Z, 'hor', asind((cosd(dec) * sind(Pin)) / cosd(h)), t.Z) },
        { say: 'The same rule gives the parallactic angle.', tex: `\\sin ${q}=\\frac{\\cos ${f}\\,\\sin ${P}}{\\cos ${sh}}=${n((cosd(phi) * sind(Pin)) / cosd(h))}` },
        { tex: candidates(q, 'x', asind((cosd(phi) * sind(Pin)) / cosd(h)), t.X) },
      ],
    note: 'Use the sine rule to check a result, or when you already know whether the angle is acute.',
  });

  /* four parts */
  const den4 = cosd(phi) * tand(dec) - sind(phi) * cosd(H);
  const bad4 = cosd(dec) < SINGULAR || t.Z === null || t.degenerate === 'meridian';
  out.push({
    id: 'four', title: 'Four-parts formula: Z without h', arcs: ['PX', 'angP', 'PZ', 'angZ'],
    tex: `\\tan ${Z}=${N ? '' : '-'}\\frac{\\sin ${sH}}{\\cos ${f}\\tan ${sd}-\\sin ${f}\\cos ${sH}}`,
    steps: bad4
      ? [{ say: 'sin H = 0, or two corners coincide: the cotangents are not defined. Read the direction from the meridian instead.', tex: `\\text{no information here}` }]
      : [
        { say: `Go round the triangle: side PX, angle P, side PZ, angle Z. Inner side PZ, inner angle P.`, tex: lines(`&\\cos(\\text{inner side})\\cos(\\text{inner angle})`, `&=\\sin(\\text{inner side})\\cot(\\text{other side})`, `&\\quad-\\sin(\\text{inner angle})\\cot(\\text{other angle})`) },
        { tex: lines(`\\cos(${cPZ})\\cos ${sH} ={}& \\sin(${cPZ})\\cot(${cPX})`, `&-\\sin ${P}\\cot ${Z}`) },
        ...(Math.abs(den4) < 1e-9
          ? [{ say: 'The denominator is 0, so tan Z has no value and Z is a right angle: X is on the prime vertical.', tex: `${Z}=${c('hor', d(90))}` }]
          : [
            { tex: `\\tan ${Z}=${N ? '' : '-'}\\frac{${n(sind(Pin))}}{${n(cosd(phi) * tand(dec))}${sub(sind(phi) * cosd(H))}}=${n(((N ? 1 : -1) * sind(Pin)) / den4)}` },
            { say: (N ? den4 : -den4) < 0 ? 'The tangent is negative, so Z is in the second quadrant: add 180° to the arctan.' : 'The tangent is positive, so Z is acute.', tex: `${Z}=${c('hor', d(t.Z!))}` },
          ]),
      ],
    note: 'It avoids rounding h first, so it is the shorter route when only the azimuth is asked.',
  });

  /* rising and setting */
  const rs: Step[] = [{ say: 'On the horizon h = 0, so the altitude formula becomes', tex: `0=\\sin ${f}\\sin ${sd}+\\cos ${f}\\cos ${sd}\\cos ${H0}` }];
  if (di.cosH0 === null) rs.push({ say: 'At a pole (ϕ = ±90°, or X at a celestial pole) altitude is constant, so there is no rising or setting.', tex: `${sh}=\\text{constant}=${c('hor', d(di.upper.h))}` });
  else {
    rs.push({ tex: `\\cos ${H0}=-\\tan ${p(phi, 'phi')}\\tan ${p(dec, 'ha')}=${n(di.cosH0)}` });
    if (di.status !== 'rises-sets')
      rs.push({
        say: di.grazes ? 'Exactly on the limit: the path touches the horizon at one point.' : di.status === 'circumpolar' ? 'Less than −1: no solution, and X stays above the horizon.' : 'Greater than 1: no solution, and X stays below the horizon.',
        tex: di.grazes ? `${H0}=${c('ha', d(di.status === 'circumpolar' ? 180 : 0, 0))}` : `|\\cos ${H0}|>1\\ \\Rightarrow\\ \\text{${di.status === 'circumpolar' ? 'circumpolar' : 'never rises'}}`,
      });
    else {
      rs.push({ say: 'X rises at H = −H₀ and sets at H = +H₀.', tex: lines(`${H0} &= ${c('ha', d(di.H0!))} = ${c('ha', texHm(di.H0!))}`, `\\text{time up} &= \\tfrac{2${H0}}{15} = ${di.hoursUp.toFixed(2)}\\ \\text{sidereal h}`) });
      rs.push({ tex: lines(`${sl}_{\\text{rise}} &= ${sa}-${H0} = ${c('cel', texHm(ra - di.H0!))}`, `${sl}_{\\text{set}} &= ${sa}+${H0} = ${c('cel', texHm(ra + di.H0!))}`) });
      rs.push({
        say: 'With h = 0 the azimuth formula loses its second term.',
        tex: lines(`\\cos ${sA} &= ${az === 'N' ? '' : '-'}\\frac{\\sin ${sd}}{\\cos ${f}} = ${n(((az === 'N' ? 1 : -1) * sind(dec)) / cosd(phi))}`, `${sA}\\,\\text{rise} &= ${c('hor', d(toConvention(di.riseAz!, az)))}`, `${sA}\\,\\text{set} &= ${c('hor', d(toConvention(di.setAz!, az)))}`),
      });
    }
  }
  out.push({ id: 'rise', title: 'Rising and setting', arcs: ['rise', 'set', 'trail'], tex: `\\cos ${H0} = -\\tan ${f}\\,\\tan ${sd}`, steps: rs, note: 'Geometric horizon. Refraction (about 34′) and the 16′ radius of the solar disc are left out, so a real sunrise is a few minutes earlier.' });

  /* culmination */
  const lim = 90 - Math.abs(phi), south = phi < 0;
  out.push({
    id: 'culmination', title: 'Culmination, circumpolar and never-rises limits', arcs: ['upper', 'lower', 'trail'],
    tex: lines(`${sh}_{\\text{upper}} &= 90^\\circ-|${f}-${sd}|`, `${sh}_{\\text{lower}} &= |${f}+${sd}|-90^\\circ`),
    steps: [
      { say: 'Set H = 0. The sum becomes a single cosine.', tex: lines(`\\sin ${sh} &= \\cos(${f}-${sd})`, `${sh}_{\\text{upper}} &= ${c('hor', d(di.upper.h))}`) },
      { say: di.upper.A === null ? 'X passes through the zenith.' : di.upper.A === 0 ? 'δ > ϕ: it culminates north of the zenith.' : 'δ < ϕ: it culminates south of the zenith.', tex: di.upper.A === null ? `${sd}=${f}` : `${sA}=${c('hor', d(toConvention(di.upper.A, az), 0))}` },
      { say: 'Set H = 180°.', tex: lines(`\\sin ${sh} &= -\\cos(${f}+${sd})`, `${sh}_{\\text{lower}} &= ${c('hor', d(di.lower.h))}`) },
      { say: `Never sets when the lower one is not below 0°; never rises when the upper one is not above 0°. At ϕ = ${n(phi, 2).replace('-', MINUS)}°:`, tex: lines(`&\\text{circumpolar: }${sd} ${south ? '\\le' : '\\ge'} ${c('ha', d(south ? -lim : lim))}`, `&\\text{never rises: }${sd} ${south ? '\\ge' : '\\le'} ${c('ha', d(south ? lim : -lim))}`) },
    ],
  });

  /* time and ecliptic */
  out.push({
    id: 'time', title: 'Sidereal time and right ascension', arcs: ['H', 'ra', 'lst'],
    tex: `${sl} = ${sH} + ${sa}`,
    steps: [{ say: 'All three are measured along the equator: H and LST westward from the meridian, α eastward from ♈.', tex: lines(`${sH} &= ${c('cel', texHm(lst))}-${c('cel', texHm(ra))}`, `&= ${c('ha', texHm(H))} = ${c('ha', d(H))}`) }],
  });
  const e = equToEcl(ra, dec);
  out.push(i.sun
    ? {
      id: 'ecliptic', title: 'The Sun on the ecliptic', arcs: ['lon', 'dec', 'ecliptic'], tex: `\\sin ${sd}=\\sin ${eps}\\,\\sin ${lon}`,
      steps: [
        { say: 'A right-angled triangle: ♈, the Sun, and its foot on the equator. The Sun has β = 0.', tex: `\\sin ${sd}=\\sin ${a(OBLIQUITY, 'ecl')}\\sin ${a(e.lon, 'ecl')}=${n(sind(dec))}` },
        { tex: lines(`${sd} &= ${c('ha', d(dec))}`, `\\tan ${sa} &= \\cos ${eps}\\tan ${lon}\\Rightarrow ${sa}=${c('cel', texHm(ra))}`) },
      ],
    }
    : {
      id: 'ecliptic', title: 'Ecliptic coordinates', arcs: ['lon', 'lat', 'ecliptic'],
      tex: lines(`\\sin ${lat} ={}& \\sin ${sd}\\cos ${eps}`, `&-\\cos ${sd}\\sin ${eps}\\sin ${sa}`),
      steps: [
        { say: `Triangle: celestial pole, ecliptic pole, X. The poles are ε = ${OBLIQUITY.toFixed(2)}° apart.`, tex: `${lat}=${c('ecl', d(e.lat))}` },
        { tex: `\\tan ${lon}=\\frac{\\sin ${sa}\\cos ${eps}+\\tan ${sd}\\sin ${eps}}{\\cos ${sa}}\\Rightarrow ${lon}=${c('ecl', d(e.lon))}` },
      ],
      note: 'Take λ in the same half as α: cos λ has the sign of cos α.',
    });
  return out;
}

/** From the interior angle at Z (which starts at the chosen pole's side) to the displayed azimuth. */
export function azimuthRule(az: AzConvention, pole: PoleChoice, west: boolean, Z: string): string {
  const same = (az === 'N') === (pole === 'NCP');
  // Clockwise seen from above: N, E, S, W. From N, east is +. From S, west is +.
  if (same) return (az === 'N') === west ? `360^\\circ-${Z}` : Z;
  return (az === 'N') === west ? `180^\\circ+${Z}` : `180^\\circ-${Z}`;
}
export function azimuthFromAngle(az: AzConvention, pole: PoleChoice, west: boolean, Z: number): number {
  const same = (az === 'N') === (pole === 'NCP');
  if (same) return norm360((az === 'N') === west ? 360 - Z : Z);
  return norm360((az === 'N') === west ? 180 + Z : 180 - Z);
}

/** The two triangles of twilight, with numbers. */
export function deriveTwilight(phi: number, dec: number, dip = 18): Step[] {
  const { phi: f, dec: sd, H } = SYM, k = (sind(-dip) - sind(phi) * sind(dec)) / (cosd(phi) * cosd(dec)), one = -tand(phi) * tand(dec), H1 = Math.acos(one) * 180 / Math.PI, H2 = Math.acos(k) * 180 / Math.PI;
  return [
    { say: 'Sunset: ZS₁ = 90°.', tex: lines(`\\cos ${H}_1&=-\\tan ${f}\\tan ${sd}=${n(one)}`, `${H}_1&=${c('ha', d(H1))}`) },
    { say: `Dark: ZS₂ = 90° + ${dip}° = ${90 + dip}°.`, tex: lines(`\\cos ${H}_2&=\\frac{\\cos ${90 + dip}^\\circ-\\sin ${f}\\sin ${sd}}{\\cos ${f}\\cos ${sd}}`, `&=${n(k)}`, `${H}_2&=${c('ha', d(H2))}`) },
    { say: 'One degree is 4 minutes.', tex: `\\Delta t=4\\,(${H}_2-${H}_1)=${n((H2 - H1) * 4, 1)}\\ \\text{min}` },
  ];
}

const sub = (x: number) => (n(x)[0] === '-' ? '+' : '-') + n(Math.abs(x));
const texHm = (x: number) => { const m = hms(x, false).match(/(\d+)h (\d+)m/)!; return `${m[1]}^{\\mathrm h}${m[2]}^{\\mathrm m}`; };
function candidates(sym: string, k: string, x: number, truth: number): string {
  const second = Math.abs(180 - x - truth) < Math.abs(x - truth);
  const one = c(k, d(x)), two = c(k, d(180 - x));
  const off = (s: string) => `\\cancel{${s}}`;
  return `${sym} = ${second ? off(one) : one}\\ \\text{ or }\\ ${second ? two : off(two)}`;
}
