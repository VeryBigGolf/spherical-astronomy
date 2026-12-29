import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { createStore, useStore as useZ } from 'zustand';
import {
  add, altazToVec, cosd, eclToVec, equatorialBasis, hadecToVec, scale, separation, sind, type Vec3,
} from '../astro/sphere';
import { FIELD } from '../astro/stars';
import { read } from '../astro/mount';
import { type Computed, conventions, isHidden, mountOf, skyOf, type State, useComputed, useStore } from '../store';
import { showOf } from '../topics';
import { EarthWorld, OnGround } from './Earth';
import { mountLabels, MountLines, mountShapes } from './Mount';
import { arc, circle, eclipticArc, horizonArc, parallel, radius, sweep, triangleMesh, wedge } from './curves';
import { DEPTH, type Dot, Dots, Heads, Ink, type Tip, usePlotted } from './Ink';
import { buildFigure, type FigDot, type FigFrame } from '../astro/figures';
import { fold, onPaper, PRESS, sideOn, UNI, usePage } from './fold';
import { buildLabels } from './labelText';
import { type Label, LabelDriver, LabelLayer } from './Labels';
import { Clock, fromSpace, pageZoom, Rig } from './Rig';
import { type Inks, useInks } from './theme';
import { bare, drawingOf } from '../lessons';
import { Drawn, drawnLabels, drawnLines, drawnPoints } from './Drawn';

/** Every arc that carries a number, as points. One function, so that lines and labels cannot disagree. */
export function shapes(s: Pick<State, 'phi' | 'dec' | 'ra' | 'lst' | 'az' | 'pole'>, c: Computed) {
  const { phi, dec, ra, lst } = s, { H } = c, { P } = equatorialBasis(phi);
  const X = hadecToVec(H, dec, phi), Z: Vec3 = [0, 0, 1], pole = s.pole === 'NCP' ? P : scale(P, -1);
  const d = c.day, aries = hadecToVec(lst, 0, phi);
  const from = s.az === 'N' ? 0 : 180, { lon, lat } = c.ecl;
  /* an angle mark stays well inside its corner, also when the triangle is small */
  const mark = (r: number, ...sides: number[]) => Math.min(r, 0.3 * Math.min(...sides)), { PZ, PX, ZX } = c.tri;
  return {
    X, pole, aries,
    /* always along the meridian, also at the far pole, where P and Z are opposite and any circle would join them */
    PZ: s.pole === 'NCP' ? sweep(phi, 90, (a) => [0, cosd(a), sind(a)]) : sweep(-phi, 90, (a) => [0, -cosd(a), sind(a)]), PX: arc(pole, X), ZX: arc(Z, X),
    angP: wedge(pole, Z, X, mark(9, PZ, PX)), angZ: wedge(Z, pole, X, mark(9, PZ, ZX)), angX: wedge(X, pole, Z, mark(9, PX, ZX)),
    /* the same two angles as they are marked on the page */
    pageP: wedge(pole, Z, X, mark(15, PZ, PX), 0.5), pageZ: wedge(Z, pole, X, mark(13, PZ, ZX), 0.5),
    /* the height of the raised pole above the horizon */
    lift: sweep(0, Math.abs(phi), (a) => [0, (phi < 0 ? -1 : 1) * cosd(a), sind(a)]),
    alt: sweep(0, c.h, (h) => altazToVec(h, c.AN)), az: horizonArc(from, from + c.A),
    dec: sweep(0, dec, (x) => hadecToVec(H, x, phi)), H: sweep(0, H, (x) => hadecToVec(x, 0, phi)),
    ra: radius(sweep(lst, lst - ra, (x) => hadecToVec(x, 0, phi)), 1.045), lst: radius(sweep(0, lst, (x) => hadecToVec(x, 0, phi)), 1.09),
    lon: eclipticArc(0, lon, phi, lst), lat: sweep(0, lat, (b) => eclToVec(lon, b, phi, lst)),
    rise: d.H0 === null ? null : hadecToVec(-d.H0, dec, phi), set: d.H0 === null ? null : hadecToVec(d.H0, dec, phi),
    upper: hadecToVec(0, dec, phi), lower: hadecToVec(180, dec, phi),
    eclNames: [60, 90, 120, 240, 270, 300, 30, 210].map((l) => eclToVec(l, 0, phi, lst)),
  };
}
export type Shapes = ReturnType<typeof shapes>;

const TICKS: Vec3[] = Array.from({ length: 72 }, (_, i) => i * 5).flatMap((A) => { const v = altazToVec(0, A), k = A % 90 === 0 ? 0.9 : A % 30 === 0 ? 0.93 : A % 10 === 0 ? 0.955 : 0.975; return [scale(v, k), v]; });
const RIM = sweep(0, 360, (x) => [cosd(x), sind(x), 0] as Vec3);
const HORIZON = horizonArc(0, 360), PRIME = circle([0, 0, 1], [1, 0, 0]), MERIDIAN = circle([0, 0, 1], [0, 1, 0]);
const DROP_FROM: Vec3[] = [30, 60, 90, 120, 150].flatMap((a) => [altazToVec(0, 180 + a), altazToVec(0, a)]);
const CIRCLE = MERIDIAN;
const CARDINALS: Vec3[] = [[0, 0.9, 0], [0, -0.9, 0], [0.9, 0, 0], [-0.9, 0, 0]];
const PLUMB: Vec3[] = [[0, 0, 1], [0, 0, -1]];
const GRID_HOR: Vec3[][] = [-60, -30, 30, 60].map((h) => sweep(0, 360, (A) => altazToVec(h, A))).concat([30, 60, 120, 150].map((A) => sweep(0, 360, (x) => add(scale([0, 0, 1], cosd(x)), scale(altazToVec(0, A), sind(x))))));
/* Equatorial grid and stars live in the turning frame: x to ♈, y to 6h, z to the north celestial pole. */
const sky = (ra: number, dec: number): Vec3 => [cosd(dec) * cosd(ra), cosd(dec) * sind(ra), sind(dec)];
const GRID_EQU: Vec3[][] = [-60, -30, 30, 60].map((d) => sweep(0, 360, (a) => sky(a, d))).concat([0, 30, 60, 90, 120, 150].map((a) => sweep(0, 360, (x) => [cosd(x) * cosd(a), cosd(x) * sind(a), sind(x)] as Vec3)));

/** The end of a counted arc, as an arrowhead. */
const tip = (p: Vec3[]): Tip[] => (p.length < 2 || Math.hypot(...add(p[p.length - 1], scale(p[0], -1))) < 0.03 ? [] : [{ at: p[p.length - 1], from: p[p.length - 2] }]);

/** The faintest shading toward the edge, so that the sphere reads as a solid. Not a light: it says nothing about position. */
function Skin({ color, ground, dark }: { color: string; ground: string; dark: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uK: { value: 0.1 }, uFlat: UNI.uFlat },
    vertexShader: 'varying vec3 n; varying vec3 e; void main(){ n = position; e = normalize(cameraPosition - position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uC; uniform vec3 uGround; uniform float uK; uniform float uFlat; varying vec3 n; varying vec3 e; void main(){ if (length(cameraPosition) < 1.0) { if (n.z > 0.0) discard; gl_FragColor = vec4(uGround, 0.2); return; } float f = dot(normalize(n), normalize(e)); if (f < 0.0) discard; gl_FragColor = vec4(uC, (pow(1.0 - f, 3.0) * uK + 0.012) * pow(1.0 - uFlat, 2.0));
      #include <colorspace_fragment>
    }`,
  }), []);
  mat.uniforms.uC.value.set(color); mat.uniforms.uGround.value.set(ground); mat.uniforms.uK.value = dark ? 0.2 : 0.22;
  return <mesh renderOrder={0} material={mat}><sphereGeometry args={[1, 96, 64]} /></mesh>;
}

function Fill({ geo, color, opacity, order, sphere = false, paper = 0, edge }: { /** The outline, for the saved figure. */ edge?: Vec3[]; geo: THREE.BufferGeometry; color: string; opacity: number; order: number; sphere?: boolean; /** Strength on the page. */ paper?: number }) {
  const { invalidate } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uSphere: { value: 0 }, uPaper: { value: 0 }, ...UNI },
    vertexShader: `varying vec3 vP; ${PRESS} void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(press(vP, uFlat), 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform vec3 uInk; uniform float uMono; uniform float uOpacity; uniform float uPaper; uniform float uFlat; uniform vec3 uN; varying vec3 vP; ${DEPTH} void main(){ if (uSphere < 0.5 && length(cameraPosition) < 1.0) discard; float under = 1.0 - smoothstep(-0.003, 0.0, vP.z);
      gl_FragColor = vec4(mix(uColor, uInk, uMono), mix(uOpacity * mix(1.0, 0.6, under * uSphere * (1.0 - uGeo)), uPaper, uFlat) * mix(1.0, mix(0.62, 0.0, uFlat), farSide(vP)));
      #include <colorspace_fragment>
    }`,
  }), []);
  mat.uniforms.uColor.value.set(color); mat.uniforms.uOpacity.value = opacity; mat.uniforms.uSphere.value = sphere ? 1 : 0; mat.uniforms.uPaper.value = paper;
  usePlotted(() => (edge && paper ? [{ points: edge, color, width: 0, opacity: paper, sphere: true, area: true }] : []));
  useEffect(() => { invalidate(); return () => geo.dispose(); }, [geo, invalidate]);
  return <mesh geometry={geo} material={mat} renderOrder={order} frustumCulled={false} />;
}
const disk = (u: Vec3, v: Vec3) => {
  const n = 96, pos = [0, 0, 0], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * 360; pos.push(...add(scale(u, cosd(t)), scale(v, sind(t)))); if (i) idx.push(0, i, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
};
const mesh = (a: Vec3, b: Vec3, c: Vec3) => { const t = triangleMesh(a, b, c), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setIndex(t.idx); return g; };

function Sky() {
  const { phi, lst } = useStore(), quiz = useStore((s) => s.mode === 'quiz'), L = showOf(useStore()), triangle = L.dim;
  const k = useInks();
  const m = useMemo(() => {
    const x = hadecToVec(lst, 0, phi), y = hadecToVec(lst - 90, 0, phi), { P } = equatorialBasis(phi);
    return new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...P));
  }, [phi, lst]);
  const field = useMemo(() => {
    const d: Dot[] = [];
    for (let i = 0; i < FIELD.length; i += 3) d.push({ at: sky(FIELD[i], FIELD[i + 1]), size: Math.max(0.55, 3.1 - 0.62 * FIELD[i + 2]), color: k.ink });
    return d;
  }, [k.ink]);
  const { invalidate } = useThree();
  useEffect(() => invalidate(), [m, invalidate]);
  const off = triangle || quiz ? 0.45 : 1;
  return (
    <group matrixAutoUpdate={false} matrix={m} matrixWorldNeedsUpdate>
      {L.stars && <Dots dots={field} order={1} opacity={0.78 * off} hollow={false} paper={0} />}
      {L.gridEqu && GRID_EQU.map((p, i) => <Ink key={i} points={p} color={k.ha} width={0.9} opacity={0.34} order={3} dim={triangle} />)}
    </group>
  );
}

/** The page itself: a sheet that faces the reader, sized to the window. */
function Sheet({ color, edge }: { color: string; edge: string }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uE: { value: new THREE.Color() }, uA: { value: 0 }, uHalf: { value: new THREE.Vector3(1, 1, 0) }, uR: UNI.uR, uU: UNI.uU },
    vertexShader: 'uniform vec3 uHalf; uniform vec3 uR; uniform vec3 uU; varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(uR * (position.x * uHalf.x) + uU * (position.y * uHalf.y + uHalf.z), 1.0); }',
    fragmentShader: `uniform vec3 uC; uniform vec3 uE; uniform float uA; varying vec2 q; void main(){ vec2 d = (1.0 - abs(q)) / max(fwidth(q), vec2(1e-5)); float e = 1.0 - smoothstep(0.6, 1.6, min(d.x, d.y)); gl_FragColor = vec4(mix(uC, uE, e), uA);
      #include <colorspace_fragment>
    }`,
  }), []);
  mat.uniforms.uC.value.set(color); mat.uniforms.uE.value.set(edge);
  const geo = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  useFrame(({ size }) => {
    const aspect = size.width / size.height, half = (1.2 / Math.sin(Math.PI / 15) / Math.min(1, aspect * 0.98) / pageZoom(size.width)) * Math.tan(Math.PI / 15);
    mat.uniforms.uA.value = fold.sheet;
    mat.uniforms.uHalf.value.set(half * aspect, half, -0.075 * (aspect < 1 ? 0.6 : 1));
  }, -1);
  return <mesh geometry={geo} material={mat} renderOrder={-1} frustumCulled={false} />;
}

interface Cast { host: React.RefObject<HTMLDivElement | null>; hover: number | null }
function World(p: Cast) {
  const k = useInks(), figures = useStore((s) => s.mode === 'figures'), space = useStore(fromSpace), ball = useStore(bare), ground = useStore((s) => s.mode !== 'figures' && (!fromSpace(s) || showOf(s).earth >= 3));
  /* the Earth stays for a moment while it shrinks to a point */
  const [shrinking, setShrinking] = useState(false), was = useRef(space);
  useEffect(() => {
    if (was.current === space) return;
    was.current = space; setShrinking(!space); if (space) return;
    const t = setTimeout(() => setShrinking(false), 1400); return () => clearTimeout(t);
  }, [space]);
  UNI.uInk.value.set(k.ink); UNI.uBack.value = figures ? 0 : 0.3;
  return (
    <>
      <Sheet color={k.paper} edge={k.edge} />
      <Skin color={k.ink} ground={k.hor} dark={k.dark} />
      <Ink points={RIM} color={k.ink} width={1.2} pen={2} opacity={0.75} sphere={false} order={2} limb />
      {!figures && !ball && <Ground k={k} full={ground} />}
      {(space || shrinking) && <EarthWorld k={k} Fill={Fill} portal={(labels, lines, keep) => (space ? <LabelPortal labels={labels} host={p.host} keep={keep} lines={lines} /> : null)} />}
      {figures ? <FigureWorld host={p.host} /> : ball ? <BallWorld host={p.host} /> : !space && <SkyWorld {...p} />}
    </>
  );
}
/** The horizon and the person on it. The same piece of ground in every view. */
function Ground({ k, full }: { k: Inks; full: boolean }) {
  const plane = useMemo(() => disk([0, 1, 0], [1, 0, 0]), []), scope = useStore((s) => showOf(s).mount > 0), space = useStore(fromSpace), begun = useStore((s) => !fromSpace(s) || showOf(s).earth >= 2);
  return (
    <OnGround>
      {full && <>
        <Fill geo={plane} color={k.hor} opacity={k.dark ? 0.13 : 0.12} order={2} />
        <Ink points={HORIZON} color={k.hor} width={2.4} order={6} />
        {!space && <Ink points={TICKS} pairs color={k.hor} width={1} opacity={0.75} order={4} paper={0} />}
        <Ink points={CARDINALS} pairs color={k.hor} width={1} opacity={0.5} sphere={false} order={4} paper={0} />
      </>}
      {begun && !scope && <Observer color={k.ink} />}
    </OnGround>
  );
}

/** A lesson that needs only the ball: its drawing is all there is. */
function BallWorld({ host }: { host: Cast['host'] }) {
  const s = useStore(), k = useInks(), { topic, step, ball, turn, ra, dec, lst, phi, sunLon, layers } = s, d = useMemo(() => drawingOf(s)!, [topic, step, ball, turn, ra, dec, lst, phi, sunLon, layers]);
  const labels = useMemo(() => { const l = drawnLabels(d); return layers.labels ? l : l.filter((x) => x.strong); }, [d, layers.labels]);
  return <><Drawn d={d} k={k} Fill={Fill} /><LabelPortal labels={labels} host={host} keep={useMemo(() => drawnPoints(d), [d])} lines={useMemo(() => drawnLines(d), [d])} /></>;
}

/** One of the textbook figures: the same lines and the same fold, with its own list of what to draw. */
function FigureWorld({ host }: { host: Cast['host'] }) {
  const fig = useStore((s) => s.fig), names = useStore((s) => s.layers.labels), k = useInks(), compact = useThree((t) => t.size.width < 600);
  const f = useMemo(() => buildFigure(fig, compact ? 1.19 : undefined), [fig, compact]);
  const col = (x?: FigFrame) => (x ? k[x] : k.ink);
  const labels = useMemo<Label[]>(() => f.labels.filter((l) => names || /^[A-Z]$/.test(l.id)).map((l, i) => ({
    id: l.id, at: l.at, tex: l.tex, text: l.text, frame: l.frame, toward: l.toward, along: l.along, centre: l.centre, front: true,
    rank: /^[A-Z]$/.test(l.id) ? (l.id === 'X' || l.id === 'Y' ? 0 : 1) : 3 + i / 100, strong: /^[A-Z]$/.test(l.id), tight: /^[A-Z]$/.test(l.id),
  })), [f, names]);
  const dots = useMemo(() => f.dots.flatMap((d: FigDot): Dot[] => (d.kind === 'sun' ? [{ at: d.at, size: 2.4, color: col(d.frame) }, { at: d.at, size: 8, color: col(d.frame), kind: 'ring' }] : [{ at: d.at, size: d.kind === 'star' ? 4.4 : 3, color: col(d.frame) }])), [f, k]);
  const lines = useMemo(() => [...f.curves.map((c) => c.pts), CIRCLE], [f]);
  return (
    <>
      <Ink points={MERIDIAN} color={k.ink} width={1.8} pen={2} ids={['meridian']} />
      {f.curves.map((c, i) => <Ink key={'c' + i} points={c.pts} color={col(c.frame)} width={c.weight === 'bold' ? 3.4 : c.weight === 'fine' ? 1.3 : 1.9} pen={c.weight === 'bold' ? 2.8 : c.weight === 'fine' ? 1.1 : 1.5} dash={c.dash} ids={c.ids} order={c.weight === 'bold' ? 7 : 6} sphere={!c.out} />)}
      {f.curves.map((c, i) => c.heads && <Heads key={'h' + i} tips={c.heads} color={col(c.frame)} ids={c.ids} order={8} sphere={!c.out} />)}
      <Drops points={useMemo(() => f.dots.map((d) => d.at), [f])} color={k.ink} />
      <Dots dots={dots} order={11} />
      <LabelPortal labels={labels} host={host} keep={useMemo(() => f.dots.map((d) => d.at), [f])} lines={lines} />
    </>
  );
}

/** While the sphere is being pressed flat, a few points show the straight way they take to the page. */
function Drops({ points, color }: { points: Vec3[]; color: string }) {
  const pairs = useMemo(() => [...points, ...DROP_FROM].flatMap((p) => [p, p]), [points]);
  return <Ink points={pairs} pairs drop color={color} width={1} pen={1} opacity={0.55} order={3} sphere={false} />;
}

function SkyWorld({ host, hover }: Cast) {
  const s = useStore(), c = useComputed(), k = useInks();
  const hidden = isHidden(s);
  const { phi, dec, ra, lst } = s, { az, pole } = conventions(s), L = showOf(s);
  const g = useMemo(() => shapes({ phi, dec, ra, lst, az, pole }, c), [phi, dec, ra, lst, az, pole, c]);
  const fixed = useMemo(() => {
    const { P, Q, W } = equatorialBasis(phi);
    return { P, equator: sweep(0, 360, (H) => hadecToVec(H, 0, phi)), axis: [P, scale(P, -1)] as Vec3[], disk: disk(Q, W), ew: [W, scale(W, -1)] };
  }, [phi]);
  const trail = useMemo(() => parallel(dec, phi), [dec, phi]);
  const arrow = useMemo(() => tip(sweep(c.H + 6, c.H + 12, (H) => hadecToVec(H, dec, phi))), [c.H, dec, phi]);
  const paper = usePage(onPaper), flatMarks = usePage((x) => onPaper(x) && sideOn(x)), side = usePage(sideOn);
  const ecl = useMemo(() => {
    const at = (l: number, b = 0) => eclToVec(l, b, phi, lst);
    return { circle: eclipticArc(0, 360, phi, lst), disk: disk(at(0), at(90)), pole: at(0, 90), poleS: at(0, -90) };
  }, [phi, lst]);
  const raTicks = useMemo(() => Array.from({ length: 24 }, (_, i) => hadecToVec(lst - i * 15, 0, phi)).flatMap((v, i) => [scale(v, i % 6 ? 1.022 : 1.045), scale(v, i % 6 ? 1.0 : 1.0)]), [lst, phi]);
  const fill = useMemo(() => mesh(g.X, g.pole, [0, 0, 1]), [g]), solid = separation(g.pole, [0, 0, 1]) < 179.9;
  const quizBlind = hidden && s.quiz!.q.kind === 'status';
  const mv = mountOf(s), sky = skyOf(s), dial = read(g.X, mv.base), m = L.mount ? mountShapes(mv, g.X, dial, s.hints) : null;
  const compact = useThree((t) => t.size.width < 600), extra = useMemo(() => drawingOf(s), [s]);
  const labels = useMemo(() => [...(extra ? drawnLabels(extra) : []), ...buildLabels({ ...s, az, pole }, L, c, g, hidden, quizBlind, hover, compact, paper, flatMarks), ...(m ? mountLabels(L, m, mv, sky, dial) : [])], [s, c, g, hidden, quizBlind, hover, compact, paper, flatMarks, extra]);
  const tri = L.tri > 1, dim = L.dim;
  const day = c.day;

  const vertical = useMemo(() => (c.azDefined ? sweep(90, 0, (h) => altazToVec(h, c.AN)) : []), [c.AN, c.azDefined]);
  const hourCircle = useMemo(() => (cosd(dec) > 1e-9 ? sweep(90, -90, (d) => hadecToVec(c.H, d, phi)) : []), [c.H, phi, dec]);
  const eclMeridian = useMemo(() => sweep(90, 0, (b) => eclToVec(c.ecl.lon, b * (c.ecl.lat < 0 ? -1 : 1), phi, lst)), [c.ecl, phi, lst]);

  const dots = useMemo(() => {
    const d: Dot[] = [
      { at: [0, 0, 1], size: 3.6, color: k.ink }, ...(paper || !L.plumb ? [] : [{ at: [0, 0, -1] as Vec3, size: 3, color: k.ink }]),
      ...(L.poles || L.tri ? [{ at: fixed.P, size: 4, color: k.ha }, ...(L.poles ? [{ at: scale(fixed.P, -1), size: 4, color: k.ha }] : [])] : []),
    ];
    if (L.ecl) d.push({ at: g.aries, size: 4, color: k.ecl, kind: 'diamond' }, { at: scale(g.aries, -1), size: 4, color: k.ecl, kind: 'diamond' }, { at: ecl.pole, size: 2.6, color: k.ecl }, { at: ecl.poleS, size: 2.6, color: k.ecl });
    else if (L.ra || L.lst) d.push({ at: g.aries, size: 4, color: k.ecl, kind: 'diamond' });
    return d;
  }, [k, fixed.P, L.ecl, L.ra, L.lst, L.poles, L.plumb, L.tri, g.aries, ecl, paper]);
  const dayDots = useMemo(() => {
    const d: Dot[] = [];
    if (g.rise && g.set) d.push({ at: g.rise, size: 5, color: k.x, kind: 'diamond' }, { at: g.set, size: 5, color: k.x, kind: 'diamond' });
    d.push({ at: g.upper, size: 3.4, color: k.x }, { at: g.lower, size: 3.4, color: k.x });
    return d;
  }, [g.rise, g.set, g.upper, g.lower, k.x]);
  const star = useMemo<Dot[]>(() => [{ at: g.X, size: s.object === 'sun' ? 8 : 6.5, color: k.x }, { at: g.X, size: s.object === 'sun' ? 13 : 11, color: k.x, kind: 'ring' }], [g.X, k.x, s.object]);
  const heads = useMemo(() => ({ az: tip(g.az), H: tip(g.H), ra: tip(g.ra), lst: tip(g.lst), lon: tip(g.lon) }), [g]);
  const lines = useMemo(() => [...(L.equator ? [fixed.equator] : []), HORIZON, CIRCLE, ...(L.trail && !quizBlind && !tri ? [trail] : []), ...(L.ecl ? [ecl.circle] : []), ...(extra ? drawnLines(extra) : []), ...(m ? [m.ring, m.tilt, ...(L.mount === 3 ? [m.ZX, m.QX] : [])] : []), ...(tri ? [g.PZ, g.PX, g.ZX, ...[flatMarks ? g.pageP : g.angP, flatMarks ? g.pageZ : g.angZ, g.angX].flatMap((w) => (w ? [w.line] : []))] : [...(L.h ? [vertical] : []), ...(L.dec ? [hourCircle] : [])])], [s, fixed, trail, ecl, g, tri, vertical, hourCircle, L.trail, L.ecl, quizBlind, paper]);
  const dayTick = (v: Vec3) => arc(hadecOffset(v, fixed.P, -4), hadecOffset(v, fixed.P, 4));

  return (
    <>
      <Sky />

      {/* meridian and prime vertical */}
      {L.meridian && <Ink points={MERIDIAN} color={k.ink} width={L.mark === 'meridian' ? 3.6 : 1.6} opacity={L.mark === 'meridian' ? 1 : 0.85} ids={['meridian']} dim={dim && !paper} />}
      {L.plumb && <Ink points={PLUMB} color={k.ink} width={0.9} opacity={0.45} dash sphere={false} order={3} dim={dim} paper={0} />}
      {L.prime && <Ink points={PRIME} color={k.hor} width={1.1} opacity={0.75} dim={dim} paper={0} />}
      {L.gridHor && GRID_HOR.map((p, i) => <Ink key={i} points={p} color={k.hor} width={0.9} opacity={0.34} order={3} dim={dim} />)}

      {/* equator and axis */}
      {L.equator && <Fill geo={fixed.disk} color={k.ha} opacity={dim ? 0.02 : 0.055} order={2} />}
      {L.equator && <Ink points={fixed.equator} color={k.ha} width={1.9} dim={dim} />}
      {L.poles && <Ink points={fixed.axis} color={k.ha} width={1.1} opacity={0.7} sphere={false} order={3} dim={dim} paper={0} />}

      {s.mode === 'learn' && s.topic === 'turning' && s.step === 0 && <Ink points={g.lift} color={k.x} width={4} order={8} />}

      {/* ecliptic */}
      {L.ecl && <>
        <Fill geo={ecl.disk} color={k.ecl} opacity={dim ? 0.03 : 0.08} order={2} />
        <Ink points={ecl.circle} color={k.ecl} width={1.8} ids={['ecliptic']} dim={dim} />
      </>}
      {L.ecl && L.eclXY && <>
        <Ink points={g.lon} color={k.ecl} width={4} ids={['lon']} dim={dim} />
        <Heads tips={heads.lon} color={k.ecl} ids={['lon']} dim={dim} />
        <Ink points={eclMeridian} color={k.ecl} width={1} opacity={0.7} dim={dim} />
        <Ink points={g.lat} color={k.ecl} width={4} ids={['lat']} dim={dim} />
      </>}

      {/* horizontal coordinates of X */}
      {L.h && <>
        <Ink points={vertical} color={k.hor} width={1.2} opacity={0.8} dim={dim} />
        {c.azDefined && <Ink points={g.alt} color={k.hor} width={tri ? 2 : 4} ids={['h']} dim={dim} />}
        {L.A && c.azDefined && !hidden && <Ink points={g.az} color={k.hor} width={4.4} ids={['A']} dim={dim} order={7} />}
        {L.A && c.azDefined && !hidden && <Heads tips={heads.az} color={k.hor} ids={['A']} dim={dim} />}
      </>}

      {/* hour angle and declination */}
      {(L.dec || L.H) && <Ink points={hourCircle} color={k.ha} width={1.2} opacity={0.8} dim={dim} />}
      {L.dec && <Ink points={g.dec} color={k.ha} width={tri ? 2 : 4} ids={['dec']} dim={dim} />}
      {L.H && <>
        <Ink points={g.H} color={k.ha} width={4.4} ids={['H']} dim={dim} order={7} />
        <Heads tips={heads.H} color={k.ha} ids={['H']} dim={dim} />
      </>}

      {/* right ascension and sidereal time, just outside the equator so that LST = H + α can be read off */}
      {(L.ra || L.lst) && (!hidden || s.quiz!.q.kind === 'hourangle') && <>
        <Ink points={raTicks} pairs color={k.cel} width={1.1} opacity={0.8} dim={dim} paper={0} />
        {L.ra && <><Ink points={g.ra} color={k.cel} width={3} ids={['ra']} dim={dim} />
        <Heads tips={heads.ra} color={k.cel} ids={['ra']} dim={dim} /></>}
        {L.lst && <><Ink points={g.lst} color={k.cel} width={1.8} ids={['lst']} dim={dim} />
        <Heads tips={heads.lst} color={k.cel} ids={['lst']} dim={dim} /></>}
      </>}

      {/* the day of X */}
      {L.trail && <>
        <Ink points={trail} color={k.x} width={1.9} opacity={tri ? 0.55 : 0.95} ids={['trail']} order={6} />
        <Heads tips={arrow} color={k.x} opacity={tri ? 0.55 : 0.95} />
      </>}
      {L.day && <>
        <Dots dots={dayDots} order={8} opacity={tri ? 0.5 : 1} />
        <Ink points={dayTick(g.upper)} color={k.x} width={2} opacity={tri ? 0.5 : 1} ids={['upper']} order={7} />
        <Ink points={dayTick(g.lower)} color={k.x} width={2} opacity={tri ? 0.5 : 1} ids={['lower']} order={7} />
        {g.rise && <Ink points={dayTick(g.rise)} color={k.x} width={0.01} opacity={0} ids={['rise']} order={7} />}
        {g.set && <Ink points={dayTick(g.set)} color={k.x} width={0.01} opacity={0} ids={['set']} order={7} />}
      </>}
      {s.mode === 'quiz' && !hidden && s.quiz!.q.kind === 'upper' && <Ink points={sweep(0, day.upper.h, (h) => altazToVec(h, day.upper.A ?? 180))} color={k.hor} width={3} ids={['upper']} order={7} />}
      {s.mode === 'quiz' && !hidden && s.quiz!.q.kind === 'lower' && <Ink points={sweep(0, day.lower.h, (h) => altazToVec(h, day.lower.A ?? 0))} color={k.hor} width={3} ids={['lower']} order={7} />}

      {/* PZX */}
      {tri && <>
        {solid && <Fill geo={fill} edge={[...g.PZ, ...g.ZX, ...[...g.PX].reverse()]} color={k.x} opacity={k.dark ? 0.24 : 0.2} order={4} sphere paper={0.1} />}
        <Ink points={g.PZ} color={k.ink} width={3.6} ids={['PZ']} order={10} />
        <Ink points={g.PX} color={k.ha} width={3.6} ids={['PX']} order={10} />
        <Ink points={g.ZX} color={k.hor} width={3.6} ids={['ZX']} order={10} />
        {L.tri > 2 && <>
        {g.angP && <Ink points={g.angP.line} color={k.ha} width={2} paper={side ? 0 : 1} ids={flatMarks ? undefined : ['angP']} order={9} />}
        {g.angZ && c.tri.Z !== null && <Ink points={g.angZ.line} color={k.hor} width={2} paper={side ? 0 : 1} ids={flatMarks ? undefined : ['angZ']} order={9} />}
        {g.pageP && <Ink points={g.pageP.line} color={k.ha} width={2} solid={0} paper={side ? 1 : 0} ids={flatMarks ? ['angP'] : undefined} order={9} />}
        {g.pageZ && c.tri.Z !== null && <Ink points={g.pageZ.line} color={k.hor} width={2} solid={0} paper={side ? 1 : 0} ids={flatMarks ? ['angZ'] : undefined} order={9} />}
        {g.angX && c.tri.X !== null && <Ink points={g.angX.line} color={k.x} width={2} ids={['angX']} order={9} />}
        </>}
      </>}
      {!tri && s.mode === 'explore' && L.h && !hidden && s.focus.length > 0 && <>
        <Ink points={g.PZ} color={k.ink} width={1.6} opacity={0} ids={['PZ']} order={10} />
        <Ink points={g.PX} color={k.ha} width={1.6} opacity={0} ids={['PX']} order={10} />
        <Ink points={g.ZX} color={k.hor} width={1.6} opacity={0} ids={['ZX']} order={10} />
        {g.angP && <Ink points={g.angP.line} color={k.ha} width={1.6} opacity={0} ids={['angP']} order={10} />}
        {g.angZ && <Ink points={g.angZ.line} color={k.hor} width={1.6} opacity={0} ids={['angZ']} order={10} />}
        {g.angX && <Ink points={g.angX.line} color={k.x} width={1.6} opacity={0} ids={['angX']} order={10} />}
      </>}

      {extra && <Drawn d={extra} k={k} Fill={Fill} />}
      {m && <MountLines k={k} show={L} g={m} m={mv} Fill={Fill} disk={disk} />}
      <Drops points={useMemo(() => (L.object ? [g.X, fixed.ew[0]] : [fixed.ew[0]]), [g.X, fixed.ew, L.object])} color={k.ink} />
      <Dots dots={dots} order={11} />
      {L.object && <Dots dots={star} order={12} />}
      <LabelPortal labels={labels} host={host} keep={[...(L.object ? [g.X] : []), [0, 0, 1], ...(L.poles || L.tri ? [fixed.P] : []), ...(m ? [m.b.Z] : []), ...(extra ? drawnPoints(extra) : [])] as Vec3[]} lines={lines} />
    </>
  );
}
/** Rotate a point of the sphere about the celestial axis by a few degrees: a short piece of its own path. */
function hadecOffset(v: Vec3, P: Vec3, d: number): Vec3 {
  const q = new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(...P), (-d * Math.PI) / 180);
  return [q.x, q.y, q.z];
}

/** A person at the centre, for scale and for "you are here". */
function Observer({ color }: { color: string }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ camera }) => { ref.current.visible = camera.position.length() > 1.2 && (fold.flat < 0.5 || fold.geo > 0.5); ref.current.scale.setScalar((1 + 1.6 * fold.geo) * Math.max(0.01, 1 - 2 * fold.flat * (1 - fold.geo))); });
  return (
    <group ref={ref}>
      <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]} renderOrder={6}>
        <coneGeometry args={[0.017, 0.06, 20]} /><meshBasicMaterial color={color} transparent depthTest={false} />
      </mesh>
      <mesh position={[0, 0, 0.068]} renderOrder={6}>
        <sphereGeometry args={[0.0125, 20, 14]} /><meshBasicMaterial color={color} transparent depthTest={false} />
      </mesh>
    </group>
  );
}

/** Labels are computed inside the canvas tree and drawn outside it. */
const labelStore = createStore<{ list: Label[] }>(() => ({ list: [] }));
function LabelPortal({ labels, host, keep, lines }: { labels: Label[]; host: React.RefObject<HTMLDivElement | null>; keep: Vec3[]; lines: Vec3[][] }) {
  useEffect(() => labelStore.setState({ list: labels }), [labels]);
  return <LabelDriver labels={labels} host={host} keep={keep} lines={lines} />;
}
function Labels({ host }: { host: React.RefObject<HTMLDivElement | null> }) {
  return <LabelLayer labels={useZ(labelStore, (x) => x.list)} host={host} />;
}

/** Without WebGL the sphere cannot be drawn, but every number and derivation still works. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="grid h-full place-content-center gap-1 p-6 pt-16"><h2 className="text-base">The sphere needs WebGL</h2><p className="max-w-80">This browser has 3D graphics turned off or does not support them. Turn on hardware acceleration and reload. The controls, the maths and the quiz work without it.</p></div>
      : this.props.children;
  }
}
const hasWebGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
function NoWebGL(): never { throw new Error('WebGL2 is not available'); }

export default function Scene() {
  const [ok] = useState(hasWebGL);
  return <Guard>{ok ? <Sphere /> : <NoWebGL />}</Guard>;
}

function Sphere() {
  const host = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <>
      <Canvas frameloop="demand" dpr={[1, 2]} flat camera={{ fov: 24, position: [0, -6, 1], up: [0, 0, 1] }} gl={{ antialias: true, alpha: true }} aria-label="Celestial sphere. Drag to orbit, scroll to zoom, drag X to move it. The buttons above it change it from a sphere to a flat drawing." role="img">
        <Clock />
        <Rig onHover={setHover} />
        <World host={host} hover={hover} />
      </Canvas>
      <Labels host={host} />
    </>
  );
}
