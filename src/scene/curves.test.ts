import { describe, expect, it } from 'vitest';
import { cosd, cross, dot, hadecToVec, separation, sind, type Vec3 } from '../astro/sphere';
import { triangleMesh } from './curves';

describe('shaded triangle', () => {
  const Z: Vec3 = [0, 0, 1];
  it.each([40, 0, -35, 65, -80, -89.5])('fills PZX and nothing else at latitude %d', (phi) => {
    const P: Vec3 = [0, cosd(phi), sind(phi)], X = hadecToVec(52, 19.18, phi);
    const { pos } = triangleMesh(X, P, Z), pts: Vec3[] = [];
    for (let i = 0; i < pos.length; i += 3) pts.push([pos[i], pos[i + 1], pos[i + 2]]);
    for (const [a, b, c] of [[P, Z, X], [Z, X, P], [X, P, Z]]) {
      const n = cross(a, b), side = Math.sign(dot(n, c));
      for (const v of pts) expect(dot(n, v) * side).toBeGreaterThan(-1e-6);
    }
    /* the edge PZ has no gaps, also when P is almost opposite Z */
    const rim = pts.slice(-27), step = Math.max(...rim.slice(1).map((v, i) => separation(v, rim[i])));
    expect(step).toBeLessThan((90 - phi) / 26 + 0.01);
  });
});
