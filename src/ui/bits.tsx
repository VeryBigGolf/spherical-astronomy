import katex from 'katex';
import { type FormulaId, formulaOf } from '../formulas';
import { memo, type ReactNode, useEffect, useId, useState } from 'react';
import { parseAngle } from '../astro/format';

export const Tex = memo(function Tex({ t, block }: { t: string; block?: boolean }) {
  const html = katex.renderToString(t, { throwOnError: false, trust: true, strict: false, displayMode: false });
  return <span className={block ? 'tex block' : ''} dangerouslySetInnerHTML={{ __html: block ? html.replace('<span class="katex-html"', '<span class="katex-html" style="display:inline-block"') : html }} />;
});

/** The formulas that follow from a step or a question, each with the way to its proof. */
export const Proofs = ({ of, apart }: { of: readonly FormulaId[]; /** In a new tab, so that an open question is not lost. */ apart?: boolean }) => <div className="given">{of.map((id) => { const f = formulaOf(id)!, t = f.short ?? f.tex[0]; return <a key={id} href={`#formulas/${id}`} target={apart ? '_blank' : undefined} rel="noopener"><span>{f.name}</span>{t && <Tex block t={'\\displaystyle ' + t} />}<span className="see">See the proof</span></a>; })}</div>;

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

/** A text box that reads 12.5, −16 42 58 or 6h45m, and keeps what was typed when it cannot. */
export function AngleField({ id, value, show, unit, step, onCommit, label, disabled, describedBy, width = 106 }: {
  id: string; value: number; show: string; unit: 'deg' | 'hour'; step: number; onCommit: (deg: number) => string | null | void; label: string; disabled?: boolean; describedBy?: string; width?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setDraft(null); setError(null); }, [value]);
  const commit = () => {
    if (draft === null) return;
    const v = parseAngle(draft, unit);
    if (v === null) { setError(unit === 'hour' ? 'Write it as 6.75, 6 45 09 or 6h45m.' : 'Write it as 12.5 or −16 42 58.'); return; }
    const e = onCommit(v) ?? null;
    setError(e); if (!e) setDraft(null);
  };
  return (
    <span className="relative">
      <input id={id} aria-label={label} className="field angle text-right" style={{ width }} value={draft ?? show} inputMode="text" autoComplete="off" spellCheck={false} disabled={disabled}
        aria-invalid={!!error} aria-describedby={error ? id + '-e' : describedBy}
        onFocus={(e) => e.target.select()} onChange={(e) => { setDraft(e.target.value); setError(null); }} onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') { setDraft(null); setError(null); }
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); onCommit(value + (e.key === 'ArrowUp' ? step : -step)); }
        }} />
      {error && <span id={id + '-e'} role="alert" className="absolute right-0 top-full z-10 mt-1 w-56 rounded-sm bg-ink px-2 py-1 text-xs text-ground">{error}</span>}
    </span>
  );
}

export interface Mark { at: number; label?: string; long?: boolean; diamond?: boolean }
export interface Zone { from: number; to: number; kind: 'solid' | 'hatch' }

export function Scale({ label, value, min, max, step, minor, marks, zones = [], needle, onChange, text, disabled }: {
  label: string; value: number; min: number; max: number; step: number; minor: number; marks: Mark[]; zones?: Zone[]; needle: string; onChange: (v: number) => void; text: string; disabled?: boolean;
}) {
  const uid = useId(), pc = (x: number) => ((x - min) / (max - min)) * 100 + '%';
  const from = Math.ceil(min / minor - 1e-9), ticks = Array.from({ length: Math.max(0, Math.floor(max / minor + 1e-9) - from + 1) }, (_, i) => (from + i) * minor);
  return (
    <div className="scale" style={{ ['--needle' as string]: needle }}>
      <svg aria-hidden="true">
        <defs><pattern id={uid} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke={needle} strokeWidth="1.4" /></pattern></defs>
        {zones.filter((z) => z.to > z.from).map((z, i) => <rect key={i} x={pc(z.from)} width={((z.to - z.from) / (max - min)) * 100 + '%'} y="12" height="12" fill={z.kind === 'hatch' ? `url(#${uid})` : needle} opacity={z.kind === 'hatch' ? 0.5 : 0.24} />)}
        {ticks.map((t) => <line key={t} x1={pc(t)} x2={pc(t)} y1="19" y2="24" stroke="var(--border-strong)" />)}
        <line x1="0" x2="100%" y1="24" y2="24" stroke="var(--border-strong)" />
        {marks.map((m, i) => (
          <g key={i}>
            {m.diamond
              ? <svg x={pc(m.at)} y="7" overflow="visible"><path d="M0 0L4 5L0 10L-4 5Z" fill="var(--f-x)" /></svg>
              : <line x1={pc(m.at)} x2={pc(m.at)} y1={m.long ? 10 : 14} y2="24" stroke="var(--text)" />}
            {m.label && <text x={pc(m.at)} y="38" textAnchor={m.at === min ? 'start' : m.at === max ? 'end' : 'middle'}>{m.label}</text>}
          </g>
        ))}
      </svg>
      <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Check({ on, onChange, children, note, swatch }: { on: boolean; onChange: () => void; children: ReactNode; note?: ReactNode; swatch?: string }) {
  return (
    <label className="check" style={swatch ? { ['--swatch' as string]: swatch } : undefined}>
      <input type="checkbox" checked={on} onChange={onChange} />
      <span>{children}</span>
      {note && <span className="text-muted">{note}</span>}
    </label>
  );
}
