/** Puts a drawing that is given as data on the sphere, with the same ink, fold and labels as everything else. */
import { type ReactNode, useMemo } from 'react';
import * as THREE from 'three';
import type { Area, Drawing } from '../astro/drawing';
import type { Vec3 } from '../astro/sphere';
import { arc, triangleMesh } from './curves';
import { type Dot, Dots, Heads, Ink } from './Ink';
import type { Label } from './Labels';
import type { Inks } from './theme';

type FillOf = (p: { geo: THREE.BufferGeometry; color: string; opacity: number; order: number; sphere?: boolean; paper?: number; edge?: Vec3[] }) => ReactNode;
function Patch({ a, k, Fill }: { a: Area; k: Inks; Fill: FillOf }) {
  const { geo, edge } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    if (a.tri) { const t = triangleMesh(...a.tri); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setIndex(t.idx); return { geo: g, edge: [...arc(a.tri[0], a.tri[1]), ...arc(a.tri[1], a.tri[2]), ...arc(a.tri[2], a.tri[0])] }; }
    const e = a.edge!, o = a.from ?? [0, 0, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([...o, ...e.flat()], 3)); g.setIndex(e.slice(1).flatMap((_, i) => [0, i + 1, i + 2]));
    const whole = Math.hypot(...e[0].map((x, i) => x - e[e.length - 1][i])) < 1e-6; return { geo: g, edge: whole ? undefined : [o, ...e] };
  }, [a]);
  const o = a.o ?? (k.dark ? 0.24 : 0.18);
  return <Fill geo={geo} edge={edge} color={k[a.c]} opacity={o} order={a.tri ? 4 : 2} sphere={!!a.tri} paper={edge ? 0.1 : 0} />;
}
export function Drawn({ d, k, Fill }: { d: Drawing; k: Inks; Fill: FillOf }) {
  const dots = useMemo<Dot[]>(() => d.points.map((p) => ({ at: p.at, size: p.size ?? 4, color: k[p.c ?? 'ink'], kind: p.kind })), [d, k]);
  return (
    <>
      {d.areas.map((a, i) => <Patch key={'a' + i} a={a} k={k} Fill={Fill} />)}
      {d.lines.map((l, i) => <Ink key={'l' + i} points={l.p} color={k[l.c ?? 'ink']} width={l.w ?? 1.6} opacity={l.o ?? 1} dash={l.dash} sphere={!l.in} order={(l.w ?? 1) > 2.5 ? 9 : 6} />)}
      {d.lines.map((l, i) => l.arrow && l.p.length > 3 && <Heads key={'h' + i} tips={[{ at: l.p[l.p.length - 1], from: l.p[l.p.length - 2] }]} color={k[l.c ?? 'ink']} order={10} sphere={!l.in} />)}
      <Dots dots={dots} order={12} />
    </>
  );
}
export const drawnLabels = (d: Drawing): Label[] => d.names.map((n, i) => ({
  id: `d${i}`, at: (Array.isArray(n.at[0]) ? n.at : [n.at]) as Vec3[], tex: n.tex, text: n.text, frame: !n.c || n.c === 'ink' ? undefined : n.c, rank: n.rank ?? 3, strong: n.strong, from: n.from, centre: n.centre, optional: (n.rank ?? 3) >= 7, front: (n.rank ?? 3) >= 5,
}));
export const drawnLines = (d: Drawing) => d.lines.filter((l) => l.p.length > 2).map((l) => l.p);
export const drawnPoints = (d: Drawing) => d.points.filter((p) => (p.size ?? 4) >= 4.5).map((p) => p.at);
