/**
 * The view from space: the Earth in the middle, the pole up, and one person on it. The sky sphere has radius 1 and the
 * Earth is drawn about half that size so that the ground can be seen; in truth it is a point, which is why the two directions to
 * the pole are parallel. Leaving this view shrinks the Earth to that point and brings the person to the centre.
 */
import { useFrame } from '@react-three/fiber';
import { type ReactNode, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { deg } from '../astro/format';
import { add, cosd, equatorialBasis, hadecToVec, scale, sind, type Vec3 } from '../astro/sphere';
import { useStore } from '../store';
import { showOf } from '../topics';
import { sweep } from './curves';
import { type Dot, Dots, Heads, Ink } from './Ink';
import { fold } from './fold';
import type { Label } from './Labels';
import type { Inks } from './theme';

/** Radius of the drawn Earth, and of the piece of ground that touches it. */
export const EARTH = 0.56, GROUND = 0.46;
const O: Vec3 = [0, 0, EARTH], C: Vec3 = [0, 0, 0], ARC = 0.19;

/** Children keep their place on the ground: on the Earth in the view from space, through the centre otherwise. */
export function OnGround({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => { const g = ref.current; g.position.z = EARTH * fold.geo; g.scale.setScalar(1 + (GROUND - 1) * fold.geo); g.updateMatrixWorld(); }, -1);
  return <group ref={ref}>{children}</group>;
}
function Growing({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(() => { ref.current.scale.setScalar(Math.max(1e-3, fold.geo)); ref.current.updateMatrixWorld(); }, -1);
  return <group ref={ref}>{children}</group>;
}
const at = (o: Vec3, a: Vec3, b: Vec3, t: number, r: number): Vec3 => add(o, add(scale(a, r * cosd(t)), scale(b, r * sind(t))));

export function earthShapes(phi: number) {
  const { P, Q } = equatorialBasis(phi), south = phi < 0, near = south ? scale(P, -1) : P, side: Vec3 = [0, south ? -1 : 1, 0], up: Vec3 = [0, 0, 1], w = Math.abs(phi);
  return {
    P, Q, near, side, w, south,
    /* the latitude at the centre, from the equator to you, and at your feet, from the ground to the pole */
    centre: sweep(0, w, (t) => at(C, Q, near, t, ARC), 3), feet: sweep(0, w, (t) => at(O, side, up, t, ARC), 3),
    restCentre: sweep(w, 90, (t) => at(C, Q, near, t, ARC * 0.74), 3), restFeet: sweep(w, 90, (t) => at(O, side, up, t, ARC * 0.74), 3),
    midCentre: at(C, Q, near, w / 2, ARC * 1.75), midFeet: at(O, side, up, w / 2, ARC * 1.75), restMidCentre: at(C, Q, near, (90 + w) / 2, ARC * 1.5), restMidFeet: at(O, side, up, (90 + w) / 2, ARC * 1.5),
    zenith: add(O, [0, 0, 0.38]), ground: add(O, scale(side, GROUND)), sight: add(O, scale(near, 0.44)), equator: scale(Q, EARTH),
  };
}
const fan = (o: Vec3, p: Vec3[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...o, ...p.flat()], 3)); g.setIndex(p.slice(1).flatMap((_, i) => [0, i + 1, i + 2])); return g; };

export function EarthWorld({ k, Fill, portal }: { k: Inks; Fill: (p: { geo: THREE.BufferGeometry; color: string; opacity: number; order: number; sphere?: boolean; paper?: number; edge?: Vec3[] }) => ReactNode; portal: (labels: Label[], lines: Vec3[][], keep: Vec3[]) => ReactNode }) {
  const s = useStore(), { phi } = s, show = showOf(s), n = show.earth || 5;
  const g = useMemo(() => earthShapes(phi), [phi]);
  const globe = useMemo(() => new THREE.SphereGeometry(EARTH, 72, 48), []);
  const grid = useMemo(() => {
    const on = (H: number, d: number) => scale(hadecToVec(H, d, phi), EARTH);
    return [...[-60, -30, 30, 60].map((d) => sweep(0, 360, (H) => on(H, d))), ...[0, 30, 60, 90, 120, 150].map((H) => sweep(0, 360, (d) => on(H, d)))];
  }, [phi]);
  const equator = useMemo(() => sweep(0, 360, (H) => scale(hadecToVec(H, 0, phi), EARTH)), [phi]);
  const walk = useMemo(() => sweep(0, g.w, (t) => at(C, g.Q, g.near, t, EARTH), 2), [g]);
  const wedges = useMemo(() => ({ centre: fan(C, g.centre), feet: fan(O, g.feet) }), [g]);
  const dots = useMemo<Dot[]>(() => [{ at: g.P, size: 5, color: k.ha }, { at: scale(g.P, -1), size: 4, color: k.ha }], [g, k]);
  const axis = useMemo(() => [scale(g.P, -1), g.P], [g]);
  const labels = useMemo<Label[]>(() => {
    const out: Label[] = [
      { id: 'ncp', at: [g.P], text: 'NCP', frame: 'ha', rank: 0, strong: !g.south }, { id: 'scp', at: [scale(g.P, -1)], text: 'SCP', frame: 'ha', rank: g.south ? 0 : 3, strong: g.south },
      { id: 'eq', at: [scale(hadecToVec(60, 0, phi), EARTH), scale(hadecToVec(100, 0, phi), EARTH)], text: 'Equator', frame: 'ha', rank: 3, optional: true, front: true },
    ];
    const val = `= ${deg(g.w, 1)}`;
    if (n >= 2) out.push({ id: 'phi', at: [g.midCentre], tex: '\\phi', text: n < 4 ? val : undefined, frame: 'x', rank: 0, strong: true, centre: true });
    if (n >= 3) out.push({ id: 'Z', at: [g.zenith], tex: 'Z', rank: 0, strong: true, from: O }, { id: 'N', at: [g.ground], text: g.south ? 'S' : 'N', frame: 'hor', rank: 0, strong: true, from: O }, { id: 'hor', at: [add(O, scale(g.side, -GROUND * 0.8))], text: 'Your ground', frame: 'hor', rank: 4, optional: true });
    if (n >= 4) out.push({ id: 'phi2', at: [g.midFeet], tex: '\\phi', frame: 'x', rank: 0, strong: true, centre: true }, { id: 'to', at: [g.sight], text: `to the ${g.south ? 'SCP' : 'NCP'}`, frame: 'ha', rank: 2, from: O });
    if (n >= 5 && g.w < 75) out.push({ id: 'r1', at: [g.restMidCentre], tex: '90^\\circ-\\phi', rank: 4, centre: true, optional: true }, { id: 'r2', at: [g.restMidFeet], tex: '90^\\circ-\\phi', rank: 4, centre: true, optional: true });
    return s.layers.labels ? out : out.filter((l) => l.strong);
  }, [g, n, phi, s.layers.labels]);
  const lines = useMemo(() => [axis, equator, ...(n >= 2 ? [[C, O], [C, g.equator]] : []), ...(n >= 3 ? [[O, g.zenith], [O, g.ground]] : []), ...(n >= 4 ? [[O, g.sight]] : [])].map((p) => (p.length === 2 ? sweep(0, 1, (t) => add(scale(p[0], 1 - t), scale(p[1], t)), 0.05) : p)), [axis, equator, g, n]);
  const inner = { sphere: false } as const;
  return (
    <>
      <Ink points={axis} color={k.ha} width={n >= 4 ? 2.6 : 1.8} pen={n >= 4 ? 2.2 : 1.5} order={4} {...inner} />
      <Dots dots={dots} order={11} hollow={false} />
      <Growing>
        <Fill geo={globe} color={k.ha} opacity={0.075} order={2} sphere paper={0.04} />
        <Ink points={RING} limb={EARTH} color={k.ink} width={1.8} pen={1.8} order={5} />
        {grid.map((p, i) => <Ink key={i} points={p} color={k.ink} width={0.9} pen={0.9} opacity={0.28} order={3} />)}
        <Ink points={equator} color={k.ha} width={2.2} order={5} />
        {n >= 2 && <>
          <Ink points={walk} color={k.x} width={3.4} order={7} />
          <Ink points={[C, g.equator]} color={k.ink} width={1.6} order={6} {...inner} />
          <Ink points={[C, O]} color={k.ink} width={1.6} order={6} {...inner} />
          <Fill geo={wedges.centre} color={k.x} opacity={0.3} order={6} sphere={false} paper={0.12} edge={[C, ...g.centre]} />
          <Ink points={g.centre} color={k.x} width={2.4} order={7} {...inner} />
        </>}
        {n >= 3 && <>
          <Ink points={[O, g.zenith]} color={k.ink} width={1.8} order={7} {...inner} /><Heads tips={[{ at: g.zenith, from: O }]} color={k.ink} order={8} sphere={false} />
          <Ink points={[O, g.ground]} color={k.hor} width={2.6} order={7} {...inner} /><Heads tips={[{ at: g.ground, from: O }]} color={k.hor} order={8} sphere={false} />
        </>}
        {n >= 4 && <>
          <Ink points={[O, g.sight]} color={k.ha} width={2.6} pen={2.2} order={8} {...inner} /><Heads tips={[{ at: g.sight, from: O }]} color={k.ha} order={9} sphere={false} />
          <Fill geo={wedges.feet} color={k.x} opacity={0.3} order={6} sphere={false} paper={0.12} edge={[O, ...g.feet]} />
          <Ink points={g.feet} color={k.x} width={2.4} order={8} {...inner} />
        </>}
        {n >= 5 && <><Ink points={g.restCentre} color={k.ink} width={1.4} order={7} {...inner} /><Ink points={g.restFeet} color={k.ink} width={1.4} order={7} {...inner} /></>}
      </Growing>
      {portal(labels, lines, [g.P, O, g.midCentre])}
    </>
  );
}
const RING = sweep(0, 360, (x) => [cosd(x), sind(x), 0] as Vec3);
