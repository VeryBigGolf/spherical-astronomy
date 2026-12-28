/**
 * One line shader for the whole sphere, so depth cues are never faked by hand:
 *   below the horizon -> dashed     far side of the sphere -> dimmed     seen through the horizon disk -> veiled
 * On the page the first rule gives way to the draughtsman's: drawn half solid, hidden half faint and dashed.
 * The tests run per fragment from the position on the sphere, before it is pressed flat, so they stay right throughout.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { add, scale, type Vec3 } from '../astro/sphere';
import { emphasis, useStore } from '../store';
import { fold, PRESS, pressed, UNI } from './fold';
import { reducedMotion } from './theme';

export const DEPTH = /* glsl */ `
  uniform float uSphere; uniform float uBack; uniform float uGeo;
  float facing(vec3 p) { return mix(dot(p, normalize(cameraPosition)), dot(p, uN), smoothstep(0.0, 0.5, uFlat)); }
  float farSide(vec3 p) { return uSphere * step(1.0, length(cameraPosition)) * (1.0 - smoothstep(mix(-0.07, -0.012, uFlat), mix(-0.03, -0.003, uFlat), facing(p))); }
  float veiled(vec3 p) {
    if (p.z * cameraPosition.z >= 0.0 || length(cameraPosition) < 1.0) return 0.0;
    float t = cameraPosition.z / (cameraPosition.z - p.z);
    return step(length((cameraPosition + t * (p - cameraPosition)).xy), 1.0) * (1.0 - uFlat) * (1.0 - uGeo);
  }
  float depthAlpha(vec3 p) { return mix(1.0, mix(0.42, uBack, uFlat), farSide(p)) * mix(1.0, 0.62, veiled(p)); }
`;
const HEAD = /* glsl */ `uniform float uFlat; uniform vec3 uN;`;

const vert = /* glsl */ `
  attribute vec3 a; attribute vec3 b; attribute vec4 s;
  uniform vec2 uRes; uniform float uWidth; uniform float uLimb; uniform float uDrop;
  ${PRESS}
  varying vec3 vP; varying float vS; varying float vSide;
  /* The outline of a sphere of radius uLimb seen from a finite distance: a circle that always faces the camera. */
  vec3 limb(vec3 p) {
    float d = length(cameraPosition); vec3 w = cameraPosition / d, u = normalize(cross(vec3(0.0, 0.0, 1.0), w) + vec3(1e-6, 0.0, 0.0));
    float q = uLimb; vec3 l = q * q * w / d + q * sqrt(max(0.0, 1.0 - q * q / (d * d))) * (p.x * u + p.y * cross(w, u));
    return mix(l, q * (p.x * uR + p.y * uU), uFlat); /* on the page the outline is the rim */
  }
  void main() {
    vec3 a_ = uLimb > 0.0 ? limb(a) : (modelMatrix * vec4(a, 1.0)).xyz, b_ = uLimb > 0.0 ? limb(b) : (modelMatrix * vec4(b, 1.0)).xyz;
    /* uDrop: the line a point still has to travel to reach its place on the page */
    vec4 A = viewMatrix * vec4(uLimb > 0.0 ? a_ : press(a_, uFlat), 1.0), B = viewMatrix * vec4(uLimb > 0.0 ? b_ : press(b_, uDrop > 0.5 ? 1.0 : uFlat), 1.0);
    float n = -0.004; float ta = 0.0, tb = 1.0;
    if (A.z > n && B.z > n) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (A.z > n) ta = (n - A.z) / (B.z - A.z);
    if (B.z > n) tb = (n - A.z) / (B.z - A.z);
    vec4 A2 = mix(A, B, ta), B2 = mix(A, B, tb);
    vec4 ca = projectionMatrix * A2, cb = projectionMatrix * B2;
    vec2 pa = ca.xy / ca.w * uRes, pb = cb.xy / cb.w * uRes;
    vec2 d = pb - pa; float L = length(d); d = L > 1e-4 ? d / L : vec2(1.0, 0.0);
    float half_ = uWidth * 0.5 + 0.75;
    float t = position.x;
    vec4 c = mix(ca, cb, t);
    c.xy += (vec2(-d.y, d.x) * position.y * half_) * 2.0 / uRes * c.w;
    float k = mix(ta, tb, t);
    vP = mix(a_, b_, k); vS = mix(mix(s.x, s.y, k), mix(s.z, s.w, k), uFlat); vSide = position.y * half_;
    gl_Position = c;
  }`;
const frag = /* glsl */ `
  uniform vec3 uColor; uniform vec3 uInk; uniform float uMono; uniform float uHot; uniform float uOpacity; uniform float uWidth; uniform float uDash;
  varying vec3 vP; varying float vS; varying float vSide;
  ${HEAD} ${DEPTH}
  void main() {
    float edge = 1.0 - smoothstep(uWidth * 0.5 - 0.5, uWidth * 0.5 + 0.75, abs(vSide));
    float al = uOpacity * edge * depthAlpha(vP);
    float under = uDash < 0.0 ? 0.0 : max(uDash, mix(1.0 - smoothstep(-0.004, 0.0, vP.z), farSide(vP), max(uFlat, uGeo)));
    float cyc = fract(vS / 0.062), fw = max(fwidth(vS / 0.062), 0.001);
    float on = smoothstep(0.0, fw, cyc) * (1.0 - smoothstep(0.54 - fw, 0.54, cyc));
    al *= mix(1.0, on * 0.88, under);
    if (al < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, uInk, uMono * (1.0 - uHot)), al);
    #include <colorspace_fragment>
  }`;

export interface InkProps {
  points: Vec3[]; color: string; width?: number; opacity?: number;
  /** Separate strokes: points are read as pairs. */
  pairs?: boolean;
  /** Always dashed (construction lines). */
  dash?: boolean;
  /** False for lines through the inside of the sphere; they are left out of the observer's own view. */
  sphere?: boolean;
  /** Names of the quantities this arc stands for: it pulses when a panel points at one of them. */
  ids?: string[];
  order?: number; dim?: boolean;
  /** The outline of the sphere, or of a globe of this radius: points are a unit circle, turned to face the camera in the shader. */
  limb?: boolean | number;
  /** Strength on the page, 0 to 1: construction lines that a printed figure leaves out are 0. */
  paper?: number;
  /** Strength on the sphere, for marks that belong to the page only. */
  solid?: number;
  /** Points are pairs of the same point: draws its way to the page. */
  drop?: boolean;
}
/** What is on the sphere now, for saving the figure as a file. */
export interface Plotted { points: Vec3[]; pairs?: boolean; color: string; width: number; opacity: number; dash?: boolean; sphere: boolean; head?: boolean; dot?: Dot; /** A shaded area, given by its edge. */ area?: boolean }
export const plotted = new Map<object, () => Plotted[]>();
export const usePlotted = (f: () => Plotted[]) => { const now = useRef(f); now.current = f; useEffect(() => { const key = {}; plotted.set(key, () => now.current()); return () => { plotted.delete(key); }; }, []); };
/** Line weights of a printed figure: one main weight, one for the quantity being measured. */
const penOf = (width: number, printed?: number) => printed ?? (width > 3 ? 2.6 : 1.5);
const DIM = 0.3, DIM_PAGE = 0.5;

const QUAD = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);

export function Ink({ points, color, width = 1.5, opacity = 1, pairs, dash, sphere = true, ids, order = 5, dim, limb, paper = 1, solid = 1, pen, drop }: InkProps & { pen?: number }) {
  const { invalidate } = useThree(), obj = useRef<THREE.Mesh>(null!), rev = useRef(-1);
  const geo = useRef<THREE.InstancedBufferGeometry>(null!);
  const cap = useRef(0);
  // The material is built here, not in JSX: the renderer binding copies plain-number uniforms, which would freeze them.
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: {
    uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uWidth: { value: 1 }, uDash: { value: 0 }, uSphere: { value: 1 }, uLimb: { value: 0 }, uDrop: { value: 0 }, uHot: { value: 0 }, ...UNI, uRes: { value: new THREE.Vector2(1, 1) },
  } }), []);
  const uniforms = mat.uniforms;
  useEffect(() => () => mat.dispose(), [mat]);

  useEffect(() => {
    const g = geo.current, n = pairs ? points.length >> 1 : Math.max(0, points.length - 1);
    if (n > cap.current) {
      cap.current = Math.max(n, 192);
      // three caches the instance limit of the first buffers it sees; without this, longer arcs are cut short
      (g as unknown as { _maxInstanceCount?: number })._maxInstanceCount = undefined;
      g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(cap.current * 3), 3));
      g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(cap.current * 3), 3));
      g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(cap.current * 4), 4));
    }
    if (n) {
      const A = g.getAttribute('a') as THREE.BufferAttribute, B = g.getAttribute('b') as THREE.BufferAttribute, S = g.getAttribute('s') as THREE.BufferAttribute;
      let run = 0;
      for (let i = 0; i < n; i++) {
        const p = points[pairs ? 2 * i : i], q = points[pairs ? 2 * i + 1 : i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        if (pairs) run = 0;
        A.setXYZ(i, ...p); B.setXYZ(i, ...q); S.setXYZW(i, run, run + len, run, run + len); run += len;
      }
      A.needsUpdate = B.needsUpdate = S.needsUpdate = true; rev.current = -1;
    }
    g.instanceCount = n;
    invalidate();
  }, [points, pairs, invalidate]);

  const pulse = useStore((s) => !!ids && emphasis(s).some((x) => ids.includes(x)));
  useEffect(() => { invalidate(); }, [pulse, color, width, opacity, dim, dash, invalidate]);

  /** Length along the line as it lies on the page, so that dashes stay even there too. Only while the page is in sight. */
  const measure = () => {
    const g = geo.current, S = g.getAttribute('s') as THREE.BufferAttribute | undefined, n = pairs ? points.length >> 1 : Math.max(0, points.length - 1);
    rev.current = fold.rev;
    if (!S || !n) return;
    let run = 0, u: Vec3 | null = null;
    for (let i = 0; i < n; i++) {
      if (pairs) { run = 0; u = null; }
      const a: Vec3 = u ?? pressed(points[pairs ? 2 * i : i], 1), b = pressed(points[pairs ? 2 * i + 1 : i + 1], 1), len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      S.setZ(i, run); S.setW(i, run + len); run += len; u = b;
    }
    S.needsUpdate = true;
  };
  const placedPoints = () => { const m = obj.current?.matrixWorld; if (!m) return points; const q = new THREE.Vector3(); return points.map((v): Vec3 => { q.set(...v).applyMatrix4(m); return [q.x, q.y, q.z]; }); };
  usePlotted(() => (drop ? [] : limb === true ? [] : limb ? [{ points: points.map((p): Vec3 => add(scale(fold.frame.r, p[0] * limb), scale(fold.frame.u, p[1] * limb))), color, width: penOf(width, pen), opacity: opacity * paper, sphere: false }] : [{ points: placedPoints(), pairs, color, width: penOf(width, pen), opacity: opacity * paper * (dim ? DIM_PAGE : 1), dash, sphere }]));
  useFrame(({ size, clock, camera }) => {
    if (fold.flat > 0 && rev.current !== fold.rev && !drop && !limb) measure();
    const f = fold.flat, w = width + (penOf(width, pen) - width) * f;
    uniforms.uDrop.value = drop ? 1 : 0; uniforms.uHot.value = pulse ? 1 : 0;
    uniforms.uRes.value.set(size.width, size.height);
    uniforms.uColor.value.set(color);
    uniforms.uDash.value = limb ? -1 : dash ? 1 : 0; uniforms.uLimb.value = limb && camera.position.length() > 1 ? Number(limb) : 0; uniforms.uSphere.value = sphere ? 1 : 0;
    const beat = pulse ? (reducedMotion() ? 1 : 0.5 + 0.5 * Math.sin(clock.elapsedTime * 5)) : 0;
    uniforms.uWidth.value = w + (pulse ? 2 + 3 * beat : 0);
    uniforms.uOpacity.value = !sphere && camera.position.length() < 1 ? 0 : pulse ? 1 : opacity * (solid + (paper - solid) * f) * (dim ? DIM + (DIM_PAGE - DIM) * f : 1) * (drop ? Math.min(1, f * 8) * Math.min(1, (1 - f) * 8) : 1);
    if (pulse && !reducedMotion()) invalidate();
  });

  return (
    <mesh ref={obj} frustumCulled={false} renderOrder={pulse ? 20 : order} material={mat}>
      <instancedBufferGeometry ref={geo} instanceCount={0}>
        <bufferAttribute attach="attributes-position" args={[QUAD, 3]} />
        <bufferAttribute attach="index" args={[new Uint16Array([0, 1, 2, 0, 2, 3]), 1]} />
      </instancedBufferGeometry>
    </mesh>
  );
}

/* ---------- arrowheads: slender and filled, as in a printed figure, and always the same size on screen ---------- */
const hv = /* glsl */ `
  attribute vec3 a; attribute vec3 b; uniform vec2 uRes; uniform float uSize; varying vec3 vP;
  ${PRESS}
  void main() {
    vec3 a_ = (modelMatrix * vec4(a, 1.0)).xyz, b_ = (modelMatrix * vec4(b, 1.0)).xyz; vP = a_;
    vec4 A = viewMatrix * vec4(press(a_, uFlat), 1.0), B = viewMatrix * vec4(press(b_, uFlat), 1.0);
    if (A.z > -0.004 || B.z > -0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 ca = projectionMatrix * A, cb = projectionMatrix * B;
    vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes; float L = length(d); d = L > 1e-3 ? d / L : vec2(0.0);
    ca.xy += (d * position.x + vec2(-d.y, d.x) * position.y) * uSize * 2.0 / uRes * ca.w;
    gl_Position = ca;
  }`;
const hf = /* glsl */ `
  uniform vec3 uColor; uniform vec3 uInk; uniform float uMono; uniform float uHot; uniform float uOpacity; varying vec3 vP;
  ${HEAD} ${DEPTH}
  void main() { float al = uOpacity * depthAlpha(vP); if (al < 0.01) discard; gl_FragColor = vec4(mix(uColor, uInk, uMono * (1.0 - uHot)), al);
    #include <colorspace_fragment>
  }`;
export interface Tip { at: Vec3; from: Vec3 }
const BARB = new Float32Array([-0.12, 0, 0, 1, 0.3, 0, 0.82, 0, 0, 1, -0.3, 0]);
export function Heads({ tips, color, size = 13, opacity = 1, ids, dim, order = 7, sphere = true }: { tips: Tip[]; color: string; size?: number; opacity?: number; ids?: string[]; dim?: boolean; order?: number; sphere?: boolean }) {
  const { invalidate } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: hv, fragmentShader: hf, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uSize: { value: 13 }, uSphere: { value: 1 }, uHot: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, ...UNI } }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(BARB, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(tips.flatMap((t) => t.at)), 3));
    g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(tips.flatMap((t) => t.from)), 3));
    g.instanceCount = tips.length;
    return g;
  }, [tips]);
  useEffect(() => { invalidate(); return () => geo.dispose(); }, [geo, invalidate]);
  const pulse = useStore((s) => !!ids && emphasis(s).some((x) => ids.includes(x)));
  useEffect(() => { invalidate(); }, [pulse, color, opacity, dim, invalidate]);
  usePlotted(() => tips.map((t) => ({ points: [t.at, t.from], color, width: size, opacity: opacity * (dim ? DIM_PAGE : 1), sphere, head: true })));
  useFrame(({ size: s, camera }) => {
    const u = mat.uniforms;
    u.uRes.value.set(s.width, s.height); u.uColor.value.set(color); u.uSize.value = size * (pulse ? 1.5 : 1) * Math.max(0.72, Math.min(1, Math.min(s.width, s.height) / 640)); u.uSphere.value = sphere ? 1 : 0; u.uHot.value = pulse ? 1 : 0;
    u.uOpacity.value = !sphere && camera.position.length() < 1 ? 0 : pulse ? 1 : opacity * (dim ? DIM + (DIM_PAGE - DIM) * fold.flat : 1);
  });
  return tips.length ? <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={pulse ? 21 : order} /> : null;
}

/* ---------- points ---------- */
const pv = /* glsl */ `
  attribute float size; attribute vec3 tint; attribute float kind;
  uniform float uPx; varying vec3 vP; varying vec3 vC; varying float vK; varying float vR;
  ${PRESS}
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vC = tint; vK = kind; vR = size + 2.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(press(vP, uFlat), 1.0); gl_PointSize = (size + 2.0) * 2.0 * uPx; }`;
const pf = /* glsl */ `
  uniform float uOpacity; uniform float uHollow; uniform vec3 uInk; uniform float uMono; varying vec3 vP; varying vec3 vC; varying float vK; varying float vR;
  ${HEAD} ${DEPTH}
  void main() {
    vec2 q = (gl_PointCoord - 0.5) * 2.0 * vR; float r = length(q), R = vR - 2.0, al;
    float under = uHollow * mix(step(vP.z, -0.002), farSide(vP), step(0.5, max(uFlat, uGeo)));
    if (vK < 0.5) { al = 1.0 - smoothstep(R - 0.6, R + 0.6, r); al *= mix(1.0, smoothstep(R - 2.6, R - 1.6, r), under); }
    else if (vK < 1.5) { al = (1.0 - smoothstep(0.5, 1.5, abs(r - R + 0.8))); }
    else { float m = abs(q.x) + abs(q.y); al = 1.0 - smoothstep(R - 0.5, R + 0.7, m); }
    al *= uOpacity * depthAlpha(vP);
    if (al < 0.01) discard;
    gl_FragColor = vec4(mix(vC, uInk, uMono), al);
    #include <colorspace_fragment>
  }`;
export interface Dot { at: Vec3; size: number; color: string; kind?: 'dot' | 'ring' | 'diamond' }

export function Dots({ dots, order = 8, opacity = 1, hollow = true, paper = 1 }: { dots: Dot[]; order?: number; opacity?: number; hollow?: boolean; paper?: number }) {
  const { invalidate } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: pv, fragmentShader: pf, transparent: true, depthTest: false, depthWrite: false, uniforms: { uPx: { value: 1 }, uOpacity: { value: 1 }, uSphere: { value: 1 }, uHollow: { value: 1 }, ...UNI } }), []);
  const uniforms = mat.uniforms;
  useEffect(() => () => mat.dispose(), [mat]);
  const g = useMemo(() => {
    const geo = new THREE.BufferGeometry(), c = new THREE.Color();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(dots.flatMap((d) => d.at), 3));
    geo.setAttribute('size', new THREE.Float32BufferAttribute(dots.map((d) => d.size), 1));
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(dots.flatMap((d) => c.set(d.color).toArray()), 3));
    geo.setAttribute('kind', new THREE.Float32BufferAttribute(dots.map((d) => ({ dot: 0, ring: 1, diamond: 2 })[d.kind ?? 'dot']), 1));
    return geo;
  }, [dots]);
  useEffect(() => { invalidate(); return () => g.dispose(); }, [g, invalidate]);
  usePlotted(() => (paper ? dots.map((d) => ({ points: [d.at], color: d.color, width: d.size, opacity: opacity * paper, sphere: true, dot: d })) : []));
  useFrame(({ gl, size }) => { uniforms.uPx.value = gl.getPixelRatio() * (hollow ? 1 : Math.max(0.5, Math.min(1, Math.min(size.width, size.height) / 760))); uniforms.uOpacity.value = opacity * (1 + (paper - 1) * fold.flat); uniforms.uHollow.value = hollow ? 1 : 0; });
  return (
    <points geometry={g} material={mat} frustumCulled={false} renderOrder={order} />
  );
}
