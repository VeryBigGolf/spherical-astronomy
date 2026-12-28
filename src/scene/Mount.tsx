/** The leaning telescope: its own zenith Z', horizon and zero, drawn over your sky in one more ink. */
import { useMemo } from 'react';
import * as THREE from 'three';
import { deg } from '../astro/format';
import { type Base, point, type Posture, type Reading } from '../astro/mount';
import { add, altazToVec, scale, separation, type Vec3 } from '../astro/sphere';
import type { State } from '../store';
import type { Show } from '../topics';
import { arc, sweep, triangleMesh, wedge } from './curves';
import { type Dot, Dots, Heads, Ink } from './Ink';
import type { Label } from './Labels';
import { sweepPick } from './geo';
import type { Inks } from './theme';

const Z: Vec3 = [0, 0, 1], C: Vec3 = [0, 0, 0];
export interface MountView { base: Base; posture: Posture; byHints: boolean; found: unknown; /** 1 or −1 when the base leans onto the north or south pole, so that its dials show δ and H. */ onPole: -1 | 0 | 1 }
export function mountShapes(m: MountView, X: Vec3, dial: Reading, hints: State['hints']) {
  const b = m.base, on = (h: number, A: number) => point({ h, A }, b), lean = altazToVec(0, m.posture.toward), v = add(b.Z, scale(Z, -b.Z[2])), n = Math.hypot(...v);
  const stars = hints.map((q) => altazToVec(q.sky.h, q.sky.A));
  return {
    b, X, ring: sweep(0, 360, (A) => on(0, A)), tilt: arc(Z, b.Z), h: sweep(0, dial.h, (t) => on(t, dial.A)), A: sweep(0, dial.A, (t) => on(0, t)), drop: sweep(90, 0, (t) => on(t, dial.A)),
    ZX: arc(Z, X), QX: arc(b.Z, X), angZ: n > 0.02 ? wedge(Z, b.Z, X, Math.min(10, 0.35 * m.posture.tilt)) : null, lean: n > 0.02 ? sweep(0, m.posture.toward, (A) => altazToVec(0, A)) : [], foot: lean, stars, between: arc(stars[0], stars[1]),
  };
}
export type MountShapes = ReturnType<typeof mountShapes>;

export function mountLabels(show: Show, g: MountShapes, m: MountView, sky: Reading, dial: Reading): Label[] {
  const out: Label[] = [], v = (t: number) => (show.values ? `= ${deg(t, 1)}` : undefined), solved = !m.byHints || !!m.found;
  if (solved) {
    out.push({ id: 'Zq', at: [g.b.Z], tex: "Z'", frame: 'ecl', rank: 0, strong: true }, { id: 'Nq', at: [g.b.N], text: '0° on its dial', frame: 'ecl', rank: 6, front: true, optional: true });
    if (show.names) out.push({ id: 'nHq', at: [40, 75, 110, 140, 200, 230, 260, 290, 320, 350].map((A) => point({ h: 0, A }, g.b)), text: 'Its horizon', frame: 'ecl', rank: 7, optional: true, front: true });
    if (m.posture.tilt > 2 && (show.mount === 1 || show.mount === 3 || show.mount === 4)) out.push({ id: 'tilt', at: sweepPick(g.tilt), tex: 'i', text: v(m.posture.tilt), rank: 2 });
  }
  if (show.mount === 2 && show.values) out.push({ id: 'hq', at: sweepPick(g.h), tex: "h'" + ['=-\\delta', '', '=\\delta'][m.onPole + 1], text: v(dial.h), frame: 'ecl', rank: 3 }, { id: 'Aq', at: sweepPick(g.A), tex: "A'" + ['=-H', '', '=H'][m.onPole + 1], text: v(dial.A), frame: 'ecl', rank: 3 });
  if (show.mount === 3 && show.values) {
    const mid = add(add(Z, g.b.Z), g.X), from = scale(mid, 1 / (Math.hypot(...mid) || 1));
    out.push({ id: 'sZX', at: sweepPick(g.ZX), from, tex: '90^\\circ-h', text: v(90 - sky.h), frame: 'hor', rank: 3 }, { id: 'sQX', at: sweepPick(g.QX), from, tex: "90^\\circ-h'", text: v(90 - dial.h), frame: 'ecl', rank: 3 });
    if (g.angZ) out.push({ id: 'aZ', at: [g.angZ.mid(2)], tex: 'A-T', frame: 'hor', rank: 4, centre: true, optional: true });
  }
  if (show.mount === 4) g.stars.forEach((at, i) => out.push({ id: 'star' + i, at: [at], text: `Star ${i + 1}`, frame: 'x', rank: 0, strong: true }));
  if (show.mount === 4 && show.values && separation(g.stars[0], g.stars[1]) > 2) out.push({ id: 'theta', at: sweepPick(g.between), tex: '\\theta', text: v(separation(g.stars[0], g.stars[1])), frame: 'x', rank: 3 });
  return out;
}

export function MountLines({ k, show, g, m, Fill, disk }: { k: Inks; show: Show; g: MountShapes; m: MountView; Fill: (p: { geo: THREE.BufferGeometry; color: string; opacity: number; order: number; sphere?: boolean; paper?: number; edge?: Vec3[] }) => React.ReactNode; disk: (u: Vec3, v: Vec3) => THREE.BufferGeometry }) {
  const plane = useMemo(() => disk(g.b.N, g.b.E), [g.b, disk]), solved = !m.byHints || !!m.found;
  const tri = useMemo(() => { const t = triangleMesh(g.X, Z, g.b.Z), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); q.setIndex(t.idx); return q; }, [g]);
  const dots = useMemo<Dot[]>(() => [
    ...(solved ? [{ at: g.b.Z, size: 4.4, color: k.ecl }, { at: g.b.N, size: 4, color: k.ecl, kind: 'diamond' as const }] : []),
    ...(show.mount === 4 ? g.stars.flatMap((at): Dot[] => [{ at, size: 5.5, color: k.x }, { at, size: 10, color: k.x, kind: 'ring' }]) : []),
  ], [g, k, show.mount, solved]);
  /* the telescope: a pillar square to its base, and a tube that points at the star */
  const top = scale(g.b.Z, 0.11), aim = show.mount === 1 ? add(scale(g.b.Z, 0.5), scale(g.b.N, 0.86)) : show.mount === 4 ? g.stars[0] : g.X;
  return (
    <>
      {solved && <>
        <Fill geo={plane} color={k.ecl} opacity={k.dark ? 0.13 : 0.12} order={2} />
        <Ink points={g.ring} color={k.ecl} width={2.2} order={6} />
        <Ink points={[C, g.b.Z]} color={k.ecl} width={1.2} opacity={0.7} dash sphere={false} order={3} />
        <Ink points={g.tilt} color={k.ink} width={show.mount === 3 ? 3.6 : 3} ids={['mZZ']} order={9} />
        <Ink points={[C, top]} color={k.ink} width={3} sphere={false} order={7} paper={0} /><Ink points={[add(top, scale(aim, -0.07)), add(top, scale(aim, 0.16))]} color={k.ink} width={7} sphere={false} order={7} paper={0} />
      </>}
      {show.mount === 2 && <>
        <Ink points={g.drop} color={k.ecl} width={1.2} opacity={0.8} />
        <Ink points={g.h} color={k.ecl} width={4} ids={['mX']} /><Ink points={g.A} color={k.ecl} width={4} ids={['mA']} order={7} />
        {g.A.length > 3 && <Heads tips={[{ at: g.A[g.A.length - 1], from: g.A[g.A.length - 2] }]} color={k.ecl} />}
      </>}
      {show.mount === 3 && <>
        <Fill geo={tri} color={k.x} opacity={k.dark ? 0.24 : 0.16} order={4} sphere paper={0.1} edge={[...g.tilt, ...g.QX, ...[...g.ZX].reverse()]} />
        <Ink points={g.ZX} color={k.hor} width={3.6} ids={['mZX']} order={9} /><Ink points={g.QX} color={k.ecl} width={3.6} ids={['mX']} order={9} />
        {g.angZ && <Ink points={g.angZ.line} color={k.hor} width={2} order={9} />}
      </>}
      {show.mount === 4 && <Ink points={g.between} color={k.x} width={3} ids={['mHint']} order={8} />}
      <Dots dots={dots} order={11} />
    </>
  );
}
