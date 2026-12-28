/**
 * The fold between the solid sphere and the page. One number, t: 0 is the sphere, 1 is the finished drawing.
 * The store holds what the interface shows; `fold` holds the same thing eased, for the frame being drawn; UNI holds it
 * for every shader at once.
 */
import * as THREE from 'three';
import { create } from 'zustand';
import { bowFor, press, type Page2 } from '../astro/page';
import type { Vec3 } from '../astro/sphere';
import { reducedMotion } from './theme';

export const usePage = create<{ t: number; goal: number | null; side: 1 | -1; ink: 'black' | 'colour'; /** The sheet is tilted, enlarged or turning over, so the caption steps aside. */ away: boolean }>(() => ({ t: 0, goal: null, side: 1, ink: 'black', away: false }));

export const fold = { t: 0, /** Depth pressed out. */ flat: 0, /** Camera brought square to the page. */ turn: 0, /** Black ink. */ ink: 0, sheet: 0, /** +1 west, -1 east, eased through 0 as the page turns over. */ side: 1, bow: [0, -0.3] as Page2 };
export const UNI = { uFlat: { value: 0 }, uSide: { value: 1 }, uBow: { value: new THREE.Vector2(0, -0.3) }, uBack: { value: 0.3 }, uMono: { value: 0 }, uInk: { value: new THREE.Color() } };

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); };
const FOLD_S = 1.7, TURN_S = 1.0;
let mono = 0;

/** Moves the fold on by dt seconds. Returns true while anything is still moving. */
export function stepFold(dt: number, phi: number): boolean {
  const s = usePage.getState(), still = reducedMotion();
  let t = s.t, busy = false;
  if (s.goal !== null) {
    t = still ? s.goal : s.goal > t ? Math.min(s.goal, t + dt / FOLD_S) : Math.max(s.goal, t - dt / FOLD_S);
    usePage.setState(t === s.goal ? { t, goal: null } : { t });
    busy = true;
  }
  const toward = (x: number, to: number, step: number) => (still ? to : x < to ? Math.min(to, x + step) : Math.max(to, x - step));
  sigma = t === 0 ? s.side : toward(sigma, s.side, (2 * dt) / TURN_S);
  mono = toward(mono, s.ink === 'black' ? 1 : 0, dt / 0.3);
  const b = bowFor(phi), near = still || t === 0 ? 1 : 1 - Math.exp(-dt * 12);
  fold.bow = [fold.bow[0] + (b[0] - fold.bow[0]) * near, fold.bow[1] + (b[1] - fold.bow[1]) * near];
  if (Math.hypot(b[0] - fold.bow[0], b[1] - fold.bow[1]) > 1e-4) busy = true; else fold.bow = b;
  fold.t = t; fold.flat = smooth(0.04, 0.78, t); fold.turn = smooth(0.12, 1, t); fold.sheet = smooth(0, 0.35, t); fold.ink = smooth(0.4, 0.95, t) * mono;
  fold.side = Math.sign(sigma || 1) * smooth(0, 1, Math.abs(sigma));
  if (Math.abs(sigma) < 1e-3) fold.side = 0;
  if (sigma !== s.side || mono !== (s.ink === 'black' ? 1 : 0)) busy = true;
  UNI.uFlat.value = fold.flat; UNI.uSide.value = fold.side; UNI.uBow.value.set(...fold.bow); UNI.uMono.value = fold.ink;
  return busy;
}
let sigma = 1;
/** Bearing of the eye when it looks at the page square on: due west, or due east, by way of south. */
export const facing = () => 180 + 90 * fold.side;

export const pressed = (v: Vec3, flat = fold.flat) => press(v, { flat, side: fold.side, bow: fold.bow });
/** Above 0: on the side of the sphere (or of the page) that faces the reader. */
export function nearness(v: Vec3, cam: THREE.Vector3): number {
  const d = cam.length(), k = smooth(0, 0.5, fold.flat);
  return ((v[0] * cam.x + v[1] * cam.y + v[2] * cam.z) / d) * (1 - k) - v[0] * fold.side * k;
}

export const page = {
  /** West is the textbook side. The east page is used when that is where X stands. */
  go: (goal: 0 | 1, xIsEast = false) => { const s = usePage.getState(); usePage.setState({ goal, ...(goal === 1 && s.t === 0 ? { side: xIsEast ? -1 : 1 } : {}) }); },
  scrub: (t: number, xIsEast = false) => { const s = usePage.getState(); usePage.setState({ t, goal: null, ...(s.t === 0 ? { side: xIsEast ? -1 : 1 } : {}) }); },
  side: (side: 1 | -1) => usePage.setState({ side }),
  ink: (ink: 'black' | 'colour') => usePage.setState({ ink }),
};
export const onPaper = (s: { t: number }) => s.t > 0.6;

/** GLSL twin of press(); the tests in astro/page.test.ts cover the formula. */
export const PRESS = /* glsl */ `
  uniform float uFlat; uniform float uSide; uniform vec2 uBow;
  vec3 press(vec3 p, float f) {
    vec2 X = vec2(-p.y, p.z); X += f * (-p.x * uSide) * (uBow - dot(uBow, X) * X);
    return vec3(p.x * (1.0 - f), -X.x, X.y);
  }`;
/** Centre and radius of the rim on screen, set by the label layer each frame. */
export const rimOnScreen: [number, number, number] = [0, 0, 1];
