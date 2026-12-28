/**
 * Labels are HTML over the canvas (crisp type, KaTeX symbols). Each frame every label looks for the free place
 * nearest its anchor, most important first, and keeps its last place unless another is clearly better. A place that
 * covers another label is bad; one that covers a line is worth avoiding.
 */
import { useFrame, useThree } from '@react-three/fiber';
import katex from 'katex';
import { memo, type RefObject, useLayoutEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { Vec3 } from '../astro/sphere';
import { fold, nearness, rimOnScreen, UNI } from './fold';
import { project } from './Rig';
import { act } from '../store';
import { wordAt } from '../words';

export interface Label {
  id: string;
  /** Possible anchors; the best visible one is used. */
  at: Vec3[];
  tex?: string; text?: string; frame?: 'hor' | 'ha' | 'cel' | 'ecl' | 'x';
  /** Lower is placed first. */
  rank: number;
  strong?: boolean;
  /** Sit centred on the anchor when free (sides and angles). */
  centre?: boolean;
  /** May be dropped when there is no room. */
  optional?: boolean;
  dim?: boolean;
  /** The side of the anchor to try first, in degrees counter-clockwise from the right. Without it: away from the centre. */
  toward?: number;
  /** Two directions on the sphere: the text follows the line between them. */
  along?: [Vec3, Vec3];
  /** Try the side facing away from this point first: a side of the triangle is named outside it, an angle inside. */
  from?: Vec3;
  /** Belongs to one corner: distance from the anchor counts more than a line underneath. */
  tight?: boolean;
  /** Left out where the page hides it. */
  front?: boolean;
}
const cache = new Map<string, string>();
const math = (t: string) => { let h = cache.get(t); if (!h) { h = katex.renderToString(t, { throwOnError: false, output: 'html' }); cache.set(t, h); } return h; };

const Tag = memo(function Tag({ l }: { l: Label }) {
  /* a name on the sphere can be tapped for its meaning; the word list has the same text for the keyboard */
  const word = wordAt(l.id);
  return (
    <div data-label={l.id} onClick={word ? () => act.word(word.id) : undefined} title={word ? `What is this? ${word.name}` : undefined} data-size={(l.tex ?? '') + '|' + (l.text?.length ?? 0) + (l.strong ? 'b' : '')} className={`tag ${l.frame ? 'k-' + l.frame : ''} ${l.strong ? 'strong' : ''} ${l.along ? 'inline' : ''} ${word ? 'word' : ''}`}>
      {l.tex && <span dangerouslySetInnerHTML={{ __html: math(l.tex) }} />}
      {l.text && <span className="num">{l.text}</span>}
    </div>
  );
}, (a, b) => a.l.tex === b.l.tex && a.l.text === b.l.text && a.l.strong === b.l.strong && a.l.frame === b.l.frame && a.l.id === b.l.id);

export function LabelLayer({ labels, host }: { labels: Label[]; host: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={host} className="labels" aria-hidden="true">
      <svg><path /></svg>
      {labels.map((l) => <Tag key={l.id} l={l} />)}
    </div>
  );
}

export interface Place { x: number; y: number; c: number; w: number; h: number; key: string; el: HTMLElement | null; on: boolean; a: number }
/** Where each label is now, for saving the figure. */
export const placed = new Map<string, { l: Label; x: number; y: number; turn: number; alpha: number }>();
const TURN = [0, 35, -35, 70, -70, 110, -110, 180].map((d) => (d * Math.PI) / 180);
const GAP = [7, 12, 18, 32, 50, 72];

const CELL = 6;
/** The lines of the drawing as a coarse map, summed so that the ink under any box is four look-ups. */
class InkMap {
  w = 0; h = 0; sum = new Float32Array(0);
  build(lines: Vec3[][], camera: THREE.Camera, W: number, H: number) {
    this.w = Math.ceil(W / CELL) + 1; this.h = Math.ceil(H / CELL) + 1;
    const { w, h } = this, n = w * h;
    if (this.sum.length !== n) this.sum = new Float32Array(n); else this.sum.fill(0);
    /* on the page the hidden half is drawn too, faintly: worth avoiding, but less */
    const behind = fold.flat > 0.5 && UNI.uBack.value ? 0.4 : 0;
    const g = this.sum, p = { x: 0, y: 0, front: true };
    for (const line of lines) {
      let px = NaN, py = NaN;
      for (const v of line) {
        project(v, camera, W, H, p);
        const ink = nearness(v, camera.position) < -0.03 ? behind : 1;
        if (!p.front || !ink) { px = NaN; continue; }
        const d = Number.isNaN(px) ? 0 : Math.hypot(p.x - px, p.y - py), m = Math.min(60, Math.ceil(d / CELL));
        for (let i = 0; i <= m; i++) {
          const k = m ? i / m : 1, x = Math.round((Number.isNaN(px) ? p.x : px + (p.x - px) * k) / CELL), y = Math.round((Number.isNaN(py) ? p.y : py + (p.y - py) * k) / CELL);
          if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = Math.max(g[y * w + x], ink);
        }
        px = p.x; py = p.y;
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += g[y * w + x]; g[y * w + x] = row + (y ? g[(y - 1) * w + x] : 0); }
  }
  under(x0: number, y0: number, x1: number, y1: number) {
    const { w, h, sum } = this, c = (v: number, m: number) => Math.max(-1, Math.min(m - 1, v));
    const a = c(Math.ceil(x0 / CELL) - 1, w), b = c(Math.floor(x1 / CELL), w), t = c(Math.ceil(y0 / CELL) - 1, h), u = c(Math.floor(y1 / CELL), h);
    const at = (x: number, y: number) => (x < 0 || y < 0 ? 0 : sum[y * w + x]);
    return at(b, u) - at(a, u) - at(b, t) + at(a, t);
  }
}

export function LabelDriver({ labels, host, keep, lines }: { labels: Label[]; host: RefObject<HTMLDivElement | null>; keep: Vec3[]; lines: Vec3[][] }) {
  const { camera, size, invalidate } = useThree();
  const places = useRef(new Map<string, Place>()), ink = useRef(new InkMap());
  const sorted = useMemo(() => [...labels].sort((a, b) => a.rank - b.rank), [labels]);
  useLayoutEffect(() => { invalidate(); }, [labels, invalidate]);

  useFrame(() => {
    const root = host.current; if (!root) return;
    const W = size.width, H = size.height, map = places.current;
    const pt = { x: 0, y: 0, front: true }, mid = { x: 0, y: 0, front: true }, aim = { x: 0, y: 0, front: true };
    project([0, 0, 0], camera, W, H, mid);
    project(fold.frame.u, camera, W, H, pt); rimOnScreen[0] = mid.x; rimOnScreen[1] = mid.y; rimOnScreen[2] = Math.hypot(pt.x - mid.x, pt.y - mid.y) || 1;
    const inside = camera.position.length() < 1, flat = fold.flat;
    root.dataset.paper = fold.ink > 0.5 ? 'black' : fold.sheet > 0.5 ? 'colour' : '';
    /* letters step aside while the view swings between the ground and space */
    root.style.opacity = String(1 - Math.min(1, 6 * fold.geo * (1 - fold.geo)));
    ink.current.build(lines, camera, W, H); placed.clear();
    if (inside) { mid.x = W / 2; mid.y = H * 2; }
    const boxes: number[][] = [];
    for (const v of keep) { project(v, camera, W, H, pt); if (pt.front) boxes.push([pt.x - 7, pt.y - 7, pt.x + 7, pt.y + 7]); }
    /* a line under a label matters less on a small drawing, where there is little free paper to go to */
    const inkCost = 15 * Math.min(1, rimOnScreen[2] / 260);
    let leaders = '', moving = false;
    const live = new Set<string>();
    for (const l of sorted) {
      live.add(l.id);
      let p = map.get(l.id);
      if (!p) { p = { x: NaN, y: NaN, c: -1, w: 0, h: 0, key: '', el: null, on: false, a: 0 }; map.set(l.id, p); }
      if (!p.el || !p.el.isConnected) { p.el = root.querySelector<HTMLElement>(`[data-label="${l.id}"]`); p.key = ''; }
      const el = p.el; if (!el) continue;
      if (p.key !== el.dataset.size) { p.w = el.offsetWidth; p.h = el.offsetHeight; p.key = el.dataset.size!; }
      let best = Infinity, bx = 0, by = 0, bc = -1, ax = 0, ay = 0, farBest = false, hit = 0;
      l.at.forEach((v, vi) => {
        project(v, camera, W, H, pt);
        if (!pt.front) return;
        const far = !inside && nearness(v, camera.position) < -0.05;
        if (far && l.front && flat > 0.5) return;
        let vx = pt.x - mid.x, vy = pt.y - mid.y;
        if (l.from) { project(l.from, camera, W, H, aim); vx = pt.x - aim.x; vy = pt.y - aim.y; }
        const out = l.toward === undefined ? Math.atan2(vy, vx) : (-l.toward * Math.PI) / 180;
        const tryAt = (x: number, y: number, c: number, cost: number) => {
          let over = 0;
          for (const b of boxes) { const ox = Math.min(x + p.w / 2 + 2, b[2]) - Math.max(x - p.w / 2 - 2, b[0]), oy = Math.min(y + p.h / 2, b[3]) - Math.max(y - p.h / 2, b[1]); if (ox > 0 && oy > 0) over += ox * oy; }
          const off = Math.max(0, 6 - (x - p.w / 2)) + Math.max(0, x + p.w / 2 + 6 - W) + Math.max(0, 6 - (y - p.h / 2)) + Math.max(0, y + p.h / 2 + 6 - H);
          const total = over * 3 + off * 30 + cost + (c % 100 === 99 ? 0 : inkCost * ink.current.under(x - p.w / 2 + 2, y - p.h / 2 + 2, x + p.w / 2 - 2, y + p.h / 2 - 2)) + (far && l.at.length > 1 ? 80 : 0) - (c === p.c ? 9 : 0);
          if (total < best) { best = total; bx = x; by = y; bc = c; ax = pt.x; ay = pt.y; farBest = far; hit = over + off; }
        };
        if (l.centre) tryAt(pt.x, pt.y, vi * 100 + 99, l.tight ? vi * 14 : 0);
        GAP.forEach((g, gi) => TURN.forEach((t, ti) => {
          const dx = Math.cos(out + t), dy = Math.sin(out + t);
          const ext = Math.min(p.w / 2 / Math.max(1e-3, Math.abs(dx)), p.h / 2 / Math.max(1e-3, Math.abs(dy)));
          tryAt(pt.x + dx * (g + ext), pt.y + dy * (g + ext), vi * 100 + gi * 8 + ti, g * (l.tight ? 2.6 : 0.7) + Math.abs(t) * (l.from && !l.centre && flat > 0.5 ? 26 : 6) + (l.tight ? vi * 14 : 0));
        }));
      });
      const show = best < Infinity && !(l.optional && hit > 12);
      if (!show) { el.style.opacity = '0'; p.on = false; p.c = -1; continue; }
      boxes.push([bx - p.w / 2 - 2, by - p.h / 2 - 1, bx + p.w / 2 + 2, by + p.h / 2 + 1]);
      // keep the offset from the anchor smooth, never the anchor itself: labels must not lag behind their arc
      const ox = bx - ax, oy = by - ay;
      const k = p.on ? 0.25 : 1;
      p.x = Number.isNaN(p.x) || !p.on ? ox : p.x + (ox - p.x) * k; p.y = Number.isNaN(p.y) || !p.on ? oy : p.y + (oy - p.y) * k;
      if (Math.abs(p.x - ox) + Math.abs(p.y - oy) > 0.6) moving = true; else { p.x = ox; p.y = oy; }
      p.on = true; p.c = bc;
      const cx = ax + p.x, cy = ay + p.y;
      let turn = 0;
      if (l.along) {
        project(l.along[0], camera, W, H, pt); const x0 = pt.x, y0 = pt.y; project(l.along[1], camera, W, H, pt);
        turn = (Math.atan2(pt.y - y0, pt.x - x0) * 180) / Math.PI; if (turn > 90) turn -= 180; else if (turn < -90) turn += 180;
      }
      el.style.transform = `translate(${Math.round(cx - p.w / 2)}px,${Math.round(cy - p.h / 2)}px)${turn ? ` rotate(${turn.toFixed(1)}deg)` : ''}`;
      const fade = (l.dim ? 0.62 : 1) * (farBest ? 0.72 : 1);
      placed.set(l.id, { l, x: cx, y: cy, turn, alpha: fade });
      el.style.opacity = String(fade);
      const nx = Math.max(cx - p.w / 2, Math.min(ax, cx + p.w / 2)), ny = Math.max(cy - p.h / 2, Math.min(ay, cy + p.h / 2)), gap = Math.hypot(nx - ax, ny - ay);
      if (gap > (flat > 0.5 ? (l.strong ? 1e9 : 20) : 14)) leaders += `M${ax.toFixed(1)} ${ay.toFixed(1)}L${nx.toFixed(1)} ${ny.toFixed(1)}`;
    }
    for (const k of map.keys()) if (!live.has(k)) map.delete(k);
    root.querySelector('path')!.setAttribute('d', leaders);
    if (moving) invalidate();
  }, 0);
  return null;
}
