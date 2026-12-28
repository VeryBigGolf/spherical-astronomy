/** The finished page as an SVG file: the same lines, weights and letters that are on screen, in ink on white, or in colour. */
import { height, onPage } from '../astro/page';
import type { Vec3 } from '../astro/sphere';
import { fold, rimOnScreen, UNI, usePage } from './fold';
import { plotted } from './Ink';
import { placed } from './Labels';

const R = 300, C = 390;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const NAMES: Record<string, string> = { phi: 'ϕ', delta: 'δ', alpha: 'α', beta: 'β', lambda: 'λ', theta: 'θ', angle: '∠', odot: '⊙', zeta: 'ζ', circ: '°', prime: '′' };

/** The few KaTeX strings the labels use, as SVG text: italic letters, upright digits and names, subscripts. */
export function texRuns(tex: string): string {
  const t = tex.replace(/\^\{?\\circ\}?/g, '°').replace(/\^\{?\\prime\}?/g, '′').replace(/\\[,\s]/g, ' ').replace(/-/g, '−');
  let out = '', i = 0;
  const run = (s: string, how: 'it' | 'up', sub = false) => { out += `<tspan${how === 'it' ? ' font-style="italic"' : ''}${sub ? ' font-size="70%" baseline-shift="sub"' : ''}>${esc(s)}</tspan>`; };
  const atom = (sub: boolean) => {
    if (t[i] === '{') { const e = t.indexOf('}', i), g = t.slice(i + 1, e).replace(/\\rm\s*/, ''); i = e + 1; run(g, 'up', sub); return; }
    const m = /^\\(mathrm|rm)\s*\{([^}]*)\}/.exec(t.slice(i));
    if (m) { i += m[0].length; run(m[2], 'up', sub); return; }
    const n = /^\\([a-z]+)\s?/.exec(t.slice(i));
    if (n) { i += n[0].length; run(NAMES[n[1]] ?? '', /[ϕδαβλζ]/.test(NAMES[n[1]] ?? '') ? 'it' : 'up', sub); return; }
    run(t[i], /[A-Za-z]/.test(t[i]) ? 'it' : 'up', sub); i++;
  };
  while (i < t.length) { if (t[i] === '_') { i++; atom(true); } else atom(false); }
  return out;
}

export function figureSvg(): string {
  const { ink } = usePage.getState(), f0 = fold.frame, p = { frame: f0, bow: fold.bow }, black = ink === 'black';
  /* coloured inks are made for the look that is on: keep its paper with them */
  const css = getComputedStyle(document.documentElement), dark = !black && css.colorScheme === 'dark', INK = dark ? css.getPropertyValue('--text').trim() : '#111', PAPER = dark ? css.getPropertyValue('--paper').trim() : '#fff';
  const at = (v: Vec3) => { const [x, y] = onPage(v, p); return [C + R * x, C - R * y] as const; };
  const f = (n: number) => n.toFixed(1);
  /* the hidden half: faint dashes, or nothing in the textbook figures */
  const back = UNI.uBack.value;
  const parts: string[] = [], over: string[] = [];
  for (const get of plotted.values()) for (const m of get()) {
    if (m.opacity < 0.03) continue;
    const col = black ? INK : m.color, fade = m.opacity < 0.95 ? ` opacity="${m.opacity.toFixed(2)}"` : '';
    const seen = (v: Vec3) => !m.sphere || height(v, f0) > -0.004;
    if (m.area) {
      if (m.points.every((v) => height(v, f0) > -0.02)) parts.unshift(`<path d="M${m.points.map((v) => at(v).map(f).join(' ')).join('L')}z" fill="${col}"${fade}/>`);
    } else if (m.dot) {
      if (!seen(m.dot.at)) continue;
      const [x, y] = at(m.dot.at), r = m.dot.size, k = m.dot.kind ?? 'dot';
      over.push(k === 'ring' ? `<circle cx="${f(x)}" cy="${f(y)}" r="${r - 0.8}" fill="none" stroke="${col}" stroke-width="1.4"${fade}/>` : k === 'diamond' ? `<path d="M${f(x)} ${f(y - r)}l${r} ${r}l${-r} ${r}l${-r} ${-r}z" fill="${col}"${fade}/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}"${fade}/>`);
    } else if (m.head) {
      if (!seen(m.points[0])) continue;
      const [x, y] = at(m.points[0]), [bx, by] = at(m.points[1]), a = (Math.atan2(by - y, bx - x) * 180) / Math.PI, s = m.width;
      over.push(`<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" d="M${-0.12 * s} 0L${s} ${0.3 * s}L${0.82 * s} 0L${s} ${-0.3 * s}z" fill="${col}"${fade}/>`);
    } else {
      const trace = (want: boolean) => {
        let d = '', pen = false;
        m.points.forEach((v, i) => {
          if (m.pairs && i % 2 === 0) pen = false;
          if (seen(v) !== want) { pen = false; return; }
          const [x, y] = at(v); d += `${pen ? 'L' : 'M'}${f(x)} ${f(y)}`; pen = true;
        });
        return d;
      };
      const front = trace(true), behind = back ? trace(false) : '';
      if (behind) parts.unshift(`<path d="${behind}" fill="none" stroke="${col}" stroke-width="${m.width}" stroke-dasharray="10 8" opacity="${(m.opacity * back).toFixed(2)}"/>`);
      if (front) parts.push(`<path d="${front}" fill="none" stroke="${col}" stroke-width="${m.width}" stroke-linejoin="round"${m.dash ? ' stroke-dasharray="10 8"' : ' stroke-linecap="round"'}${fade}/>`);
    }
  }
  /* letters: from the places they have on screen, scaled to the file */
  const [cx, cy, r] = rimOnScreen;
  const text = [...placed.values()].map(({ l, x, y, turn }) => {
    const X = C + ((x - cx) / r) * R, Y = C + ((y - cy) / r) * R, col = black || !l.frame ? INK : css.getPropertyValue(`--f-${l.frame}`).trim();
    const size = l.strong ? 21 : 17, body = (l.tex ? `<tspan font-family="'Times New Roman',Times,serif">${texRuns(l.tex)}</tspan>` : '') + (l.text ? `<tspan font-family="Arial,Helvetica,sans-serif" font-size="${size - 3}">${l.tex ? ' ' : ''}${esc(l.text)}</tspan>` : '');
    return `<text x="${f(X)}" y="${f(Y)}" font-size="${size}" text-anchor="middle" dominant-baseline="central" fill="${col}" stroke="${PAPER}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"${turn ? ` transform="rotate(${f(turn)} ${f(X)} ${f(Y)})"` : ''}>${body}</text>`;
  });
  const title = document.querySelector('[data-caption]')?.textContent ?? 'Celestial sphere';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2 * C} ${2 * C}" width="${2 * C}" height="${2 * C}"><title>${esc(title)}</title><rect width="100%" height="100%" fill="${PAPER}"/><circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${INK}" stroke-width="2"/>${parts.join('')}${over.join('')}${text.join('')}</svg>`;
}
export function saveText(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
