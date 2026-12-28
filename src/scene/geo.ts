export { add, altazToVec, equatorialBasis, hadecToVec, scale, toConvention, type Vec3 } from '../astro/sphere';
import type { Vec3 } from '../astro/sphere';
/** Middle of a path first, then points on either side of it: places where a label may sit. */
export const sweepPick = (p: Vec3[]): Vec3[] => [0.5, 0.35, 0.65, 0.2, 0.8, 0.93].map((k) => p[Math.round((p.length - 1) * k)]);
