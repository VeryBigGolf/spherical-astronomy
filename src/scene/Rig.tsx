/** Camera: orbit, zoom and snap views, the fold onto the page, plus dragging X across the sky. Up is the zenith, or the pole in the view from space. */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { add, hadecToVec, hourAngle, norm180, norm360, scale, type Vec3, vecToAltaz, vecToHadec } from '../astro/sphere';
import { NAMED } from '../astro/stars';
import { act, useStore, type State } from '../store';
import { frameFor, height, unpress } from '../astro/page';
import { facePage, fold, pressed, stepFold, usePage } from './fold';
import { reducedMotion } from './theme';
import { showOf } from '../topics';
import { bare } from '../lessons';
import { seenFrom } from '../turn';

interface Pose { az: number; alt: number; zoom: number; fov: number; inside: number }
const FOV = 24, WIDE = 82;
/** Room on the page for the letters around the rim, and for the caption under the drawing. */
const PAGE_LIFT = 0.075;
/** The textbook figures have dimension lines outside the rim, which need more of a small screen. */
export const pageZoom = (width: number) => (width < 600 && useStore.getState().mode === 'figures' ? 0.85 : 0.93);

export const xIsEast = (s: State) => s.mode !== 'figures' && hourAngle(s.lst, s.ra) > 180;
export const fromSpace = (s: State) => s.mode === 'learn' && s.topic === 'earth';
/** The latitude being drawn: the figure's own while one is open. */
export const phiOf = (s: State) => (s.mode === 'figures' ? s.fig.phi : bare(s) ? 90 : s.phi);

/** A ball without a sky is seen from the corner that suits the step. A triangle near the pole needs a higher one. */
const corner = (s: State) => (s.topic === 'axes' ? seenFrom(s.step) : s.topic === 'ecliptic' ? (s.step === 2 ? { az: 85, alt: 50 } : { az: 55, alt: 24 }) : { az: 285, alt: 24 });
export function poseFor(s: State): Pose {
  if (fromSpace(s)) return { az: s.view.id === 'side' ? 270 : 284, alt: s.view.id === 'side' ? 0 : s.view.id === 'top' || s.view.id === 'pole' ? 89.9 : 14, zoom: 1, fov: FOV, inside: 0 };
  if (s.mode === 'figures' && s.view.id === 'overview') return { az: 285, alt: 24, zoom: 1, fov: FOV, inside: 0 };
  if (bare(s) && (s.view.id === 'overview' || s.view.id === 'side')) return { ...corner(s), ...(s.view.id === 'side' ? { alt: 0 } : {}), zoom: 1, fov: FOV, inside: 0 };
  if (s.mode === 'learn' && s.topic === 'twilight' && s.view.id === 'overview') return { az: 288, alt: 12, zoom: 1, fov: FOV, inside: 0 };
  const H = hourAngle(s.lst, s.ra), x = vecToAltaz(hadecToVec(H, s.dec, s.phi));
  const east = H > 180, tip = s.phi < 0 ? -15 : 15;
  const base = { zoom: 1, fov: FOV, inside: 0 };
  switch (s.view.id) {
    case 'overview': return { ...base, az: east ? 90 - tip : 270 + tip, alt: 24 };
    case 'side': return { ...base, az: xIsEast(s) ? 90 : 270, alt: 0 };
    case 'pole': return { ...base, az: phiOf(s) >= 0 ? 0 : 180, alt: Math.min(89.9, Math.abs(phiOf(s))) };
    case 'top': return { ...base, az: 180, alt: 89.9 };
    case 'observer': { const up = Math.min(68, Math.max(24, x.h * 0.75)); return { zoom: 1, fov: WIDE, inside: 1, az: norm360(x.A + 180), alt: -up }; }
  }
}

/** Screen position of a direction, wherever the fold has put it. Shared with the label layer. */
export function project(v: Vec3 | THREE.Vector3, cam: THREE.Camera, w: number, h: number, out: { x: number; y: number; front: boolean }) {
  tmp.set(...pressed(Array.isArray(v) ? v : ([v.x, v.y, v.z] as Vec3))).applyMatrix4(cam.matrixWorldInverse);
  out.front = tmp.z < -0.005;
  tmp.applyMatrix4(cam.projectionMatrix);
  out.x = (tmp.x * 0.5 + 0.5) * w; out.y = (-tmp.y * 0.5 + 0.5) * h;
  return out;
}
const tmp = new THREE.Vector3(), lift = new THREE.Vector3();

/** X can be taken by hand wherever it is drawn, except in the quiz and in the book's figures. */
const movable = () => { const s = useStore.getState(); return s.mode === 'explore' || (s.mode === 'learn' && showOf(s).object && s.topic !== 'sun' && s.topic !== 'twilight'); };

export function Rig({ onHover }: { onHover: (id: number | null) => void }) {
  const { gl, camera, size, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const pose = useRef<Pose>(poseFor(useStore.getState()));
  const move = useRef<{ from: Pose; to: Pose; t: number } | null>(null);
  const view = useStore((s) => s.view);
  const first = useRef(true), from = useStore((s) => { if (!bare(s)) return ''; const c = corner(s); return `${c.az} ${c.alt}`; });
  /** The page has its own enlargement. */
  const sheet = useRef({ zoom: 1 });
  useEffect(() => usePage.subscribe(() => invalidate()), [invalidate]);
  const mode = useStore((s) => s.mode), space = useStore(fromSpace);
  useEffect(() => { sheet.current.zoom = 1; invalidate(); }, [mode, space, invalidate]);

  useEffect(() => {
    const to = poseFor(useStore.getState());
    if (first.current || reducedMotion()) { pose.current = to; first.current = false; }
    else move.current = { from: { ...pose.current }, to, t: 0 };
    invalidate();
  }, [view, from, invalidate]);
  const around = useStore((s) => s.around);
  useEffect(() => {
    if (!around) return;
    const from = pose.current, to = { ...from, az: norm360(from.az + 180) };
    if (reducedMotion()) pose.current = to; else move.current = { from: { ...from }, to, t: 0 };
    invalidate();
  }, [around, invalidate]);
  useEffect(() => invalidate(), [size, invalidate]);

  useFrame((_, dt) => {
    const m = move.current;
    if (m) {
      m.t = Math.min(1, m.t + Math.min(dt, 0.05) / 0.6);
      const k = 1 - Math.pow(1 - m.t, 3), mix = (a: number, b: number) => a + (b - a) * k;
      const { from: f, to: g } = m;
      pose.current = { az: f.az + norm180(g.az - f.az) * k, alt: mix(f.alt, g.alt), zoom: mix(f.zoom, g.zoom), fov: mix(f.fov, g.fov), inside: mix(f.inside, g.inside) };
      if (m.t === 1) move.current = null;
      invalidate();
    }
    const st = useStore.getState(), phi = phiOf(st);
    if (stepFold(Math.min(dt, 0.05), space)) invalidate();
    const a = pose.current, k = fold.turn, zoomed = sheet.current.zoom, aspect = size.width / size.height;
    facePage(a.az, a.alt, phi);
    /* what the interface says about the view; X counts as hidden only where there is an X */
    const now = usePage.getState(), az = Math.round(norm360(a.az)) % 360, alt = Math.round(a.alt);
    const behind = st.mode !== 'figures' && !space && showOf(st).object && height(hadecToVec(hourAngle(st.lst, st.ra), st.dec, st.phi), fold.frame) < -0.02, away = zoomed > 1.12;
    if (now.az !== az || now.alt !== alt || now.behind !== behind || now.away !== away) usePage.setState({ az, alt, behind, away });
    const p = { zoom: a.zoom + (pageZoom(size.width) * zoomed - a.zoom) * k, fov: a.fov + (FOV - a.fov) * k, inside: a.inside * (1 - k) };
    // Fit the sphere and a margin for labels in the smaller dimension.
    const out = 1.2 / Math.sin(((FOV / 2) * Math.PI) / 180) / Math.min(1, aspect * 0.98) / p.zoom;
    const dist = Math.max(0.02, out * Math.pow(0.02 / out, p.inside));
    cam.fov = p.inside === 1 ? Math.min(110, p.fov / p.zoom) : p.fov;
    cam.near = dist < 1.5 ? 0.005 : 0.1; cam.far = 60;
    /* on the way to the page the eye steps aside and comes back, so that the sphere is seen to become a sheet */
    const aside = reducedMotion() ? 0 : fold.swing, f = frameFor(a.az + 46 * aside, a.alt + (Math.max(-60, Math.min(60, a.alt)) + 8 - a.alt) * aside, phi, fold.geo);
    cam.up.set(...f.u);
    cam.position.set(...scale(f.n, dist));
    cam.lookAt(0, 0, 0);
    if (k > 0) { lift.set(0, 1, 0).applyQuaternion(cam.quaternion).multiplyScalar(-PAGE_LIFT * k * (aspect < 1 ? 0.6 : 1)); cam.position.add(lift); }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }, -2);

  useEffect(() => {
    const el = gl.domElement, touches = new Map<number, PointerEvent>();
    const ray = new THREE.Raycaster(), out = { x: 0, y: 0, front: true };
    let last: { x: number; y: number } | null = null, moved = 0, star = false, far = false, pinch = 0;
    const local = (e: PointerEvent | MouseEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const xPos = () => { const s = useStore.getState(); return hadecToVec(hourAngle(s.lst, s.ra), s.dec, s.phi); };
    const overX = (q: { x: number; y: number }, r: number) => { project(xPos(), cam, el.clientWidth, el.clientHeight, out); return out.front && Math.hypot(out.x - q.x, out.y - q.y) < r; };
    const flat = () => fold.t > 0.98, between = () => fold.t > 0.02 && fold.t < 0.98;
    const isFar = (v: Vec3) => { const c = cam.position; return flat() ? height(v, fold.frame) < 0 : c.length() > 1 && v[0] * c.x + v[1] * c.y + v[2] * c.z < 1; };
    const onSky = (q: { x: number; y: number }): Vec3 | null => {
      ray.setFromCamera(new THREE.Vector2((q.x / el.clientWidth) * 2 - 1, 1 - (q.y / el.clientHeight) * 2), cam);
      const o = ray.ray.origin, d = ray.ray.direction;
      if (flat()) {
        const { n, r, u } = fold.frame, on = (a: THREE.Vector3, b: Vec3) => a.x * b[0] + a.y * b[1] + a.z * b[2];
        const at = o.clone().addScaledVector(d, -on(o, n) / on(d, n)), back = far ? -1 : 1;
        /* the hidden half is the same drawing with the page turned over: height and shift both change sign */
        const v = unpress(on(at, r), on(at, u), fold.frame, [fold.bow[0] * back, fold.bow[1] * back]);
        return far ? add(v, scale(n, -2 * height(v, fold.frame))) : v;
      }
      const b = o.dot(d), c = o.lengthSq() - 1, D = b * b - c;
      const t = D < 0 ? -b : -b + (far || o.length() < 1 ? 1 : -1) * Math.sqrt(D);
      const v = o.clone().addScaledVector(d, t).normalize();
      return [v.x, v.y, v.z];
    };
    const nearest = (q: { x: number; y: number }) => {
      const s = useStore.getState();
      if (!showOf(s).stars || !movable() || fold.flat > 0.3) return null;
      let best: number | null = null, bd = 13;
      for (const n of NAMED) {
        const v = hadecToVec(hourAngle(s.lst, n.ra), n.dec, s.phi);
        if (isFar(v)) continue;
        project(v, cam, el.clientWidth, el.clientHeight, out);
        const dd = Math.hypot(out.x - q.x, out.y - q.y);
        if (out.front && dd < bd) { bd = dd; best = n.id; }
      }
      return best;
    };
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId); touches.set(e.pointerId, e);
      last = local(e); moved = 0; move.current = null;
      star = touches.size === 1 && movable() && !between() && overX(last, e.pointerType === 'touch' ? 24 : 15);
      far = isFar(xPos());
      if (star) useStore.setState({ playing: false });
    };
    const drag = (e: PointerEvent) => {
      const q = local(e);
      if (!touches.has(e.pointerId)) { const hit = nearest(q); onHover(hit); el.style.cursor = movable() && !between() && overX(q, 15) ? 'move' : hit ? 'pointer' : 'grab'; return; }
      touches.set(e.pointerId, e);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinch) zoom(d / pinch);
        pinch = d; moved = 99; return;
      }
      if (!last) return;
      const dx = q.x - last.x, dy = q.y - last.y; last = q; moved += Math.abs(dx) + Math.abs(dy);
      if (star) {
        const v = onSky(q); if (!v) return;
        const s = useStore.getState(), g = vecToHadec(v, s.phi);
        useStore.setState({ object: 'free', starId: null, preset: null, dec: g.dec, lst: norm360(g.H + s.ra) });
      } else {
        const p = pose.current, inner = p.inside === 1 && fold.t < 0.5, k = inner ? cam.fov / el.clientHeight : 0.32;
        pose.current = { ...p, az: norm360(p.az + dx * k * (inner ? -1 : 1)), alt: Math.max(-89.9, Math.min(89.9, p.alt + dy * k)) };
        if (!useStore.getState().moved) useStore.setState({ moved: true });
        el.style.cursor = 'grabbing';
        invalidate();
      }
    };
    const up = (e: PointerEvent) => {
      if (moved < 5 && !star && touches.size === 1) { const hit = nearest(local(e)); if (hit !== null) act.star(hit); }
      invalidate(); touches.delete(e.pointerId); pinch = 0; last = null; star = false; el.style.cursor = 'grab';
    };
    const zoom = (f: number) => {
      if (fold.turn > 0.5) { const z = sheet.current; z.zoom = Math.max(0.6, Math.min(4, z.zoom * f)); invalidate(); return; }
      move.current = null; if (!useStore.getState().moved) useStore.setState({ moved: true }); pose.current = { ...pose.current, zoom: Math.max(0.6, Math.min(5, pose.current.zoom * f)) }; invalidate(); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); };
    const leave = () => onHover(null);
    el.style.touchAction = 'none'; el.style.cursor = 'grab';
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag); el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave); el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up); el.removeEventListener('pointerleave', leave); el.removeEventListener('wheel', wheel);
    };
  }, [gl, cam, invalidate, onHover]);
  return null;
}

/** Advances sidereal time while playing. */
export function Clock() {
  const playing = useStore((s) => s.playing);
  const { invalidate } = useThree();
  useEffect(() => { if (playing) invalidate(); }, [playing, invalidate]);
  useFrame((_, dt) => { if (playing) { act.tick(Math.min(dt, 0.1)); invalidate(); } }, -3);
  return null;
}
