/**
 * The fold between the solid sphere and the page. One number, t: 0 is the sphere, 1 is the finished drawing.
 * The page always faces the reader, wherever they stand: its frame is the direction of view. So the sphere is pressed flat
 * where it is, and turning the finished drawing draws it again from the new corner.
 * The store holds what the interface shows; `fold` holds the same thing eased, for the frame being drawn; UNI holds it
 * for every shader at once.
 */
import * as THREE from 'three';
import { create } from 'zustand';
import { bowFor, type Frame, frameFor, height, press, type Page2 } from '../astro/page';
import type { Vec3 } from '../astro/sphere';
import { reducedMotion } from './theme';

export interface Seen { /** Where the reader stands, in whole degrees. */ az: number; alt: number; /** X is on the hidden half. */ behind: boolean; /** Enlarged: the caption steps aside. */ away: boolean }
export const usePage = create<{ t: number; goal: number | null; ink: 'black' | 'colour' } & Seen>(() => ({ t: 0, goal: null, ink: 'black', az: 285, alt: 24, behind: false, away: false }));

export const fold = {
  t: 0, /** Depth pressed out. */ flat: 0, /** 1 when the eye stands square to the page. */ turn: 0, /** How far the eye steps aside on the way, to show that the sheet is flat: 0 to 1. */ swing: 0,
  /** Black ink. */ ink: 0, sheet: 0, /** The view from space: 0 with the zenith up, 1 with the pole up and the Earth drawn. */ geo: 0,
  frame: frameFor(285, 24) as Frame, bow: [0, 0] as Page2, /** Counts every change of the frame, so that dashes can follow. */ rev: 0,
};
export const UNI = {
  uFlat: { value: 0 }, uGeo: { value: 0 }, uN: { value: new THREE.Vector3(0, -1, 0) }, uR: { value: new THREE.Vector3(1, 0, 0) }, uU: { value: new THREE.Vector3(0, 0, 1) }, uBow: { value: new THREE.Vector2() },
  uBack: { value: 0.3 }, uMono: { value: 0 }, uInk: { value: new THREE.Color() },
};

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); };
const FOLD_S = 1.7, GEO_S = 1.3;
let mono = 0, geoT = 0;

/** Moves the fold on by dt seconds. Returns true while anything is still moving. */
export function stepFold(dt: number, geo: boolean): boolean {
  const s = usePage.getState(), still = reducedMotion();
  let t = s.t, busy = false;
  if (s.goal !== null) {
    t = still ? s.goal : s.goal > t ? Math.min(s.goal, t + dt / FOLD_S) : Math.max(s.goal, t - dt / FOLD_S);
    usePage.setState(t === s.goal ? { t, goal: null } : { t });
    busy = true;
  }
  const toward = (x: number, to: number, step: number) => (still ? to : x < to ? Math.min(to, x + step) : Math.max(to, x - step));
  const want = s.ink === 'black' ? 1 : 0, g = geo ? 1 : 0;
  mono = toward(mono, want, dt / 0.3); geoT = toward(geoT, g, dt / GEO_S);
  if (mono !== want || geoT !== g) busy = true;
  fold.t = t; fold.flat = smooth(0.04, 0.72, t); fold.turn = smooth(0.12, 1, t); fold.sheet = smooth(0, 0.35, t); fold.ink = smooth(0.4, 0.95, t) * mono;
  fold.swing = smooth(0, 0.42, t) * (1 - smooth(0.5, 1, t)); fold.geo = smooth(0, 1, geoT);
  UNI.uFlat.value = fold.flat; UNI.uMono.value = fold.ink; UNI.uGeo.value = fold.geo;
  return busy;
}
/** Puts the page in front of a reader at this azimuth and altitude. */
export function facePage(az: number, alt: number, phi: number) {
  const f = frameFor(az, alt, phi, fold.geo), b = bowFor(phi, f);
  const moved = Math.hypot(...f.n.map((x, i) => x - fold.frame.n[i]), ...f.u.map((x, i) => x - fold.frame.u[i]), b[0] - fold.bow[0], b[1] - fold.bow[1]) > 1e-9;
  fold.frame = f; fold.bow = b; if (moved) fold.rev++;
  UNI.uN.value.set(...f.n); UNI.uR.value.set(...f.r); UNI.uU.value.set(...f.u); UNI.uBow.value.set(...b);
}

export const pressed = (v: Vec3, flat = fold.flat) => press(v, { flat, frame: fold.frame, bow: fold.bow });
/** Above 0: on the side of the sphere (or of the page) that faces the reader. */
export function nearness(v: Vec3, cam: THREE.Vector3): number {
  const k = smooth(0, 0.5, fold.flat);
  return ((v[0] * cam.x + v[1] * cam.y + v[2] * cam.z) / cam.length()) * (1 - k) + height(v, fold.frame) * k;
}

export const page = {
  go: (goal: 0 | 1) => usePage.setState({ goal }),
  /** At once, without the motion. */
  set: (t: 0 | 1) => usePage.setState({ t, goal: null }),
  ink: (ink: 'black' | 'colour') => usePage.setState({ ink }),
};
/** Seen nearly side on, P and Z sit on the rim and their angles close up, so the page has its own marks for them. */
export const sideOn = (s: { az: number; alt: number }) => Math.abs(s.alt) < 14 && Math.min(Math.abs(s.az - 90), Math.abs(s.az - 270)) < 16;
export const onPaper = (s: { t: number }) => s.t > 0.6;

/** GLSL twin of press(); the tests in astro/page.test.ts cover the formula. */
export const PRESS = /* glsl */ `
  uniform float uFlat; uniform vec3 uN; uniform vec3 uR; uniform vec3 uU; uniform vec2 uBow;
  vec3 press(vec3 p, float f) {
    vec2 X = vec2(dot(p, uR), dot(p, uU)); float w = dot(p, uN); X += f * w * (uBow - dot(uBow, X) * X);
    return uR * X.x + uU * X.y + uN * w * (1.0 - f);
  }`;
/** Centre and radius of the rim on screen, set by the label layer each frame. */
export const rimOnScreen: [number, number, number] = [0, 0, 1];
