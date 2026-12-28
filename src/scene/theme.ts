import { useSyncExternalStore } from 'react';
export interface Inks { hor: string; ha: string; cel: string; ecl: string; x: string; ink: string; muted: string; ground: string; surface: string; paper: string; edge: string; dark: boolean }
export type InkName = Exclude<keyof Inks, 'dark'>;
const read = (): Inks => {
  const s = getComputedStyle(document.documentElement), v = (n: string) => s.getPropertyValue(n).trim();
  return { hor: v('--f-hor'), ha: v('--f-ha'), cel: v('--f-cel'), ecl: v('--f-ecl'), x: v('--f-x'), ink: v('--text'), muted: v('--text-subtle'), ground: v('--bg'), surface: v('--surface'), paper: v('--paper'), edge: v('--border-strong'), dark: s.colorScheme === 'dark' };
};
let cur: Inks | null = null;
const subs = new Set<() => void>();
const refresh = () => { const n = read(); if (JSON.stringify(n) !== JSON.stringify(cur)) { cur = n; subs.forEach((f) => f()); } };
if (typeof window !== 'undefined') {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
}
export const useInks = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => (cur ??= read()));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
