import { norm360 } from './sphere';

export const MINUS = '\u2212';
const signed = (x: number, s: string) => (x < 0 ? MINUS : '') + s;

/** Decimal degrees with a true minus sign, never "-0.0". */
export function deg(x: number, dp = 2): string {
  const s = Math.abs(x).toFixed(dp);
  return signed(Number(s) === 0 ? 0 : x, s) + '°';
}
export function num(x: number, dp = 4): string {
  const s = Math.abs(x).toFixed(dp);
  return signed(Number(s) === 0 ? 0 : x, s);
}
/** Degrees shown as hours, minutes and seconds of time. */
export function hms(x: number, secs = true): string {
  const unit = secs ? 3600 : 60;
  let t = Math.round((norm360(x) / 15) * unit) % (24 * unit);
  const s = secs ? t % 60 : 0;
  if (secs) t = Math.floor(t / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 60))}h ${p(t % 60)}m` + (secs ? ` ${p(s)}s` : '');
}
export function duration(hours: number): string {
  const m = Math.round(hours * 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/**
 * Read an angle as students write it: 12.5 | -16 42 58 | -16:42:58 | 16°42′58″ | 6h45m09s | 6h 45.15m | 12°S.
 * A plain number, or a colon/space list, is in `unit`; an explicit h always means hours. Returns degrees or null.
 */
export function parseAngle(text: string, unit: 'deg' | 'hour' = 'deg'): number | null {
  let t = text.trim().replace(/[\u2212\u2013]/g, '-').replace(/,/g, '.').toLowerCase();
  if (!t) return null;
  let sign = 1;
  const hemi = t.match(/([nsew])$/);
  if (hemi && !/[hm]\s*\d*\.?\d*\s*s$/.test(t)) {
    if (hemi[1] === 's' || hemi[1] === 'w') sign = -1;
    t = t.slice(0, -1).trim();
  }
  if (/^[+-]/.test(t)) { if (t[0] === '-') sign = -sign; t = t.slice(1).trim(); }
  const hours = /^\d*\.?\d+\s*h/.test(t);
  if (!/^[\d.\s:hdms°'"′″]+$/.test(t)) return null;
  const parts = t.split(/[\s:hdms°'"′″]+/).filter(Boolean);
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^(\d+\.?\d*|\.\d+)$/.test(p))) return null;
  const [a, b = 0, c = 0] = parts.map(Number);
  if (b >= 60 || c >= 60) return null;
  return sign * (a + b / 60 + c / 3600) * (hours || unit === 'hour' ? 15 : 1);
}
