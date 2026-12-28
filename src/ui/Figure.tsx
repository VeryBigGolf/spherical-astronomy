/**
 * A drawing beside the text: the unit ball in ink, turned by dragging or with the arrow keys. It is made of plain SVG, so a
 * page of proofs needs no WebGL. Names look for a free place near their point, the most important first.
 */
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { type Drawing, type Hue, type Name, O as MID } from '../astro/drawing';
import { type Frame, frameFor, height } from '../astro/page';
import { dot, type Vec3 } from '../astro/sphere';
import { triangleMesh } from '../scene/curves';
import { reducedMotion } from '../scene/theme';
import { Tex } from './bits';

const INK: Record<Hue, string> = { ink: 'var(--text)', hor: 'var(--f-hor)', ha: 'var(--f-ha)', cel: 'var(--f-cel)', ecl: 'var(--f-ecl)', x: 'var(--f-x)' };
type P2 = [number, number];
const TURN = [0, 40, -40, 80, -80, 125, -125, 180].map((x) => (x * Math.PI) / 180), GAP = [8, 15, 25];
/** Width of a name in pixels, near enough to keep names apart. */
const wide = (n: Name) => (n.tex ? n.tex.replace(/\\(htmlClass|mathrm|text)/g, '').replace(/\\[a-z]+/gi, 'w').replace(/\^w/g, '°').replace(/[{}_^\\]/g, '').length * 9.5 : 0) + (n.text ? n.text.length * 7.6 + (n.tex ? 6 : 0) : 0) + (n.strong ? 3 : 0) + 4;

function lay(d: Drawing, f: Frame, W: number, H: number, reach: number, centre: Vec3) {
  const R = (Math.min(W, H) / 2 - 8) / reach, cx = W / 2 - R * dot(centre, f.r), cy = H / 2 + R * dot(centre, f.u), at = (v: Vec3): P2 => [cx + R * dot(v, f.r), cy - R * dot(v, f.u)], pt = (v: Vec3) => at(v).map((x) => x.toFixed(1)).join(' ');
  const areas = d.areas.flatMap((a) => {
    const o = a.o ?? 0.2;
    if (a.edge) return [{ d: 'M' + [a.from ?? ([0, 0, 0] as Vec3), ...a.edge].map(pt).join('L') + 'z', c: a.c, o }];
    /* only the pieces that face the reader are filled fully; those on the far side are fainter */
    const { pos, idx } = triangleMesh(...a.tri!, 14), v = (i: number): Vec3 => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]; let front = '', back = '';
    for (let i = 0; i < idx.length; i += 3) { const q = [v(idx[i]), v(idx[i + 1]), v(idx[i + 2])], s = 'M' + q.map(pt).join('L') + 'z'; if (height(q[0], f) + height(q[1], f) + height(q[2], f) > 0) front += s; else back += s; }
    return [{ d: back, c: a.c, o: o * 0.4 }, { d: front, c: a.c, o }];
  });
  const ink: P2[] = [];
  const lines = d.lines.map((l) => {
    let front = '', back = '', was: boolean | null = null, last: P2 | null = null;
    for (const v of l.p) {
      const hid = !l.in && height(v, f) < -1e-3, p = at(v), s = p.map((x) => x.toFixed(1)).join(' ');
      if (was === null || hid !== was) { const m = 'M' + (last ? last.map((x) => x.toFixed(1)).join(' ') + 'L' : '') + s; if (hid) back += m; else front += m; } else if (hid) back += 'L' + s; else front += 'L' + s;
      if (!hid && (l.o ?? 1) > 0.5) { const n = last ? Math.min(40, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 5)) : 1; for (let i = 1; i <= n; i++) ink.push(last ? [last[0] + ((p[0] - last[0]) * i) / n, last[1] + ((p[1] - last[1]) * i) / n] : p); }
      was = hid; last = p;
    }
    let head = '';
    if (l.arrow && l.p.length > 1) { const [x, y] = at(l.p[l.p.length - 1]); let j = l.p.length - 2, q = at(l.p[j]); while (j > 0 && Math.hypot(x - q[0], y - q[1]) < 7) q = at(l.p[--j]); const a = Math.atan2(y - q[1], x - q[0]), c = Math.cos(a), s = Math.sin(a); if (Math.hypot(x - q[0], y - q[1]) > 1) head = `M${x + c * 2} ${y + s * 2}L${x - c * 9 - s * 3.8} ${y - s * 9 + c * 3.8}L${x - c * 9 + s * 3.8} ${y - s * 9 - c * 3.8}z`; }
    return { front, back, head, c: l.c ?? 'ink', w: l.w ?? 1.6, o: l.o ?? 1, dash: l.dash };
  });
  const points = d.points.map((p) => ({ xy: at(p.at), c: p.c ?? 'ink', r: (p.size ?? 4) * 0.85, kind: p.kind, back: height(p.at, f) < -0.02 }));
  const boxes = points.map((p) => [p.xy[0] - 6, p.xy[1] - 6, p.xy[0] + 6, p.xy[1] + 6]);
  const names = d.names.map((n, i) => ({ n, i })).filter(({ n }) => n.tex || n.text).sort((a, b) => (a.n.rank ?? 3) - (b.n.rank ?? 3)).map(({ n, i }) => {
    const w = wide(n), h = n.tex ? 21 : 18, list = (Array.isArray(n.at[0]) ? n.at : [n.at]) as Vec3[]; let best = Infinity, x = 0, y = 0, far = false;
    list.forEach((v, vi) => {
      const [px, py] = at(v), [ox, oy] = n.from ? at(n.from) : [cx, cy], off = Math.hypot(px - ox, py - oy) < 3 ? -Math.PI / 2 : Math.atan2(py - oy, px - ox), hid = height(v, f) < -0.05;
      const put = (X: number, Y: number, cost: number) => {
        let c = cost + vi * 8 + (hid && list.length > 1 ? 60 : 0);
        for (const b of boxes) { const a = Math.min(X + w / 2, b[2]) - Math.max(X - w / 2, b[0]), e = Math.min(Y + h / 2, b[3]) - Math.max(Y - h / 2, b[1]); if (a > 0 && e > 0) c += 40 + a * e; }
        for (const [a, e] of ink) if (Math.abs(a - X) < w / 2 && Math.abs(e - Y) < h / 2 - 2) c += 5;
        c += 40 * (Math.max(0, w / 2 + 2 - X) + Math.max(0, X + w / 2 + 2 - W) + Math.max(0, h / 2 - Y) + Math.max(0, Y + h / 2 - H));
        if (c < best) { best = c; x = X; y = Y; far = hid; }
      };
      if (n.centre) put(px, py, 0);
      GAP.forEach((g) => TURN.forEach((t) => { const c = Math.cos(off + t), s = Math.sin(off + t), e = Math.min(w / 2 / Math.max(1e-3, Math.abs(c)), h / 2 / Math.max(1e-3, Math.abs(s))); put(px + c * (g + e), py + s * (g + e), g + Math.abs(t) * 7 + (n.centre ? 14 : 0)); }));
    });
    if ((n.rank ?? 3) >= 7 && best > 60) return null;
    boxes.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
    return { n, i, x, y, far };
  });
  return { R, cx, cy, areas, lines, points, names: names.filter((x) => x !== null) };
}

export function Figure({ d, view, reach = 1.2, centre = MID, label, of }: { d: Drawing; /** The corner it is first seen from. */ view: { az: number; alt: number }; reach?: number; centre?: Vec3; label: string; /** Another value brings the first corner back. */ of?: string | number }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 460, h: 420 }), [eye, setEye] = useState(view), from = useRef<P2 | null>(null), now = useRef(eye); now.current = eye;
  useEffect(() => { const el = box.current!, o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect(); }, []);
  useEffect(() => {
    const a = now.current, turn = ((view.az - a.az + 540) % 360) - 180, rise = view.alt - a.alt;
    if (Math.abs(turn) + Math.abs(rise) < 0.5 || reducedMotion()) { setEye(view); return; }
    let id = 0; const t0 = performance.now(), go = (t: number) => { const x = Math.min(1, (t - t0) / 420), k = 1 - (1 - x) ** 3; setEye({ az: a.az + turn * k, alt: a.alt + rise * k }); if (x < 1) id = requestAnimationFrame(go); };
    id = requestAnimationFrame(go); return () => cancelAnimationFrame(id);
  }, [view.az, view.alt, of]);
  const turn = (x: number, y: number) => setEye((e) => ({ az: (e.az + x + 360) % 360, alt: Math.max(-89, Math.min(89, e.alt + y)) }));
  const key = (e: KeyboardEvent) => { const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (m) { e.preventDefault(); turn(m[0], m[1]); } };
  const move = (e: PointerEvent) => { if (!from.current) return; turn((e.clientX - from.current[0]) * 0.45, (e.clientY - from.current[1]) * 0.45); from.current = [e.clientX, e.clientY]; };
  const g = useMemo(() => lay(d, frameFor(eye.az, eye.alt), size.w, size.h, reach, centre), [d, eye, size, reach, centre]);
  return (
    <div ref={box} className="figure" role="img" aria-label={`${label}. Drag, or use the arrow keys, to turn it.`} tabIndex={0} onKeyDown={key} onPointerDown={(e) => { from.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
      <svg width={size.w} height={size.h} aria-hidden="true">
        <circle cx={g.cx} cy={g.cy} r={g.R} fill="none" stroke="var(--text)" strokeWidth="1.3" opacity="0.7" />
        {g.areas.map((a, i) => <path key={i} d={a.d} fill={INK[a.c]} opacity={a.o} />)}
        {g.lines.map((l, i) => <g key={i} fill="none" stroke={INK[l.c]} strokeWidth={l.w} opacity={l.o} strokeLinecap="round" strokeLinejoin="round">{l.back && <path d={l.back} strokeDasharray="4 5" strokeWidth={Math.min(l.w, 2)} opacity="0.5" />}<path d={l.front} strokeDasharray={l.dash ? '5 5' : undefined} />{l.head && <path d={l.head} fill={INK[l.c]} stroke="none" />}</g>)}
        {g.points.map((p, i) => (p.kind === 'ring' ? <circle key={i} cx={p.xy[0]} cy={p.xy[1]} r={p.r} fill="none" stroke={INK[p.c]} strokeWidth="1.5" /> : p.kind === 'diamond' ? <path key={i} d={`M${p.xy[0]} ${p.xy[1] - 5}l5 5l-5 5l-5 -5z`} fill={INK[p.c]} /> : <circle key={i} cx={p.xy[0]} cy={p.xy[1]} r={p.r} fill={p.back ? 'var(--paper)' : INK[p.c]} stroke={INK[p.c]} strokeWidth="1.4" />))}
      </svg>
      <div aria-hidden="true">{g.names.map(({ n, i, x, y, far }) => <span key={i} className={`fname ${n.c && n.c !== 'ink' ? 'k-' + n.c : ''} ${n.strong ? 'strong' : ''}`} style={{ left: x, top: y, opacity: far ? 0.7 : 1 }}>{n.tex && <Tex t={n.tex} />}{n.text && <span>{n.text}</span>}</span>)}</div>
    </div>
  );
}

/** Which item of a long list is being read: the one under a line that moves down the window as the page is scrolled. */
export function useReading(n: number, reset: string) {
  const [on, setOn] = useState(0), list = useRef<HTMLElement | null>(null);
  useEffect(() => { setOn(0); }, [reset]);
  useEffect(() => {
    const read = () => {
      const el = list.current, root = document.documentElement, room = root.scrollHeight - innerHeight; if (!el || room < 8) return;
      const top = innerWidth < 900 ? innerHeight * 0.46 : 90, line = top + (innerHeight - top - 60) * Math.min(1, scrollY / room), kids = [...el.querySelectorAll<HTMLElement>('[data-item]')];
      let best = 0; kids.forEach((k, i) => { if (k.getBoundingClientRect().top <= line) best = i; }); setOn(Math.min(n - 1, best));
    };
    addEventListener('scroll', read, { passive: true }); return () => removeEventListener('scroll', read);
  }, [n, reset]);
  return { on, setOn, list };
}
