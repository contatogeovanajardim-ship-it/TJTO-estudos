"use client";

/**
 * Gráficos simples em SVG, seguindo regras de visualização:
 * uma cor por série (azul validado), barras finas com ponta arredondada de 4 px,
 * linha de 2 px, grade discreta, um único eixo, dica ao passar o mouse e
 * alternativa em tabela para acessibilidade.
 */
import { useEffect, useRef, useState } from "react";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const fmt = (v: number, d = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

export type Point = { key: string; label: string; value: number | null; tip?: string };

/** Moldura do gráfico com título, legenda opcional e botão "Ver tabela". */
export function ChartCard({
  title,
  subtitle,
  children,
  table,
  empty,
  legend,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  table: { head: string[]; rows: (string | number)[][] };
  empty?: string | null;
  legend?: { label: string; style: React.CSSProperties }[];
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <div className="card">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle && <p className="text-xs text-ink-soft">{subtitle}</p>}
        </div>
        {!empty && (
          <button type="button" className="text-xs text-ink-soft underline-offset-2 hover:underline" onClick={() => setAsTable(!asTable)}>
            {asTable ? "Ver gráfico" : "Ver tabela"}
          </button>
        )}
      </div>
      {empty ? (
        <div className="flex h-40 items-center justify-center rounded-lg bg-muted/60 px-4 text-center text-sm text-ink-soft">{empty}</div>
      ) : asTable ? (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>{table.head.map((h) => <th key={h} className="py-1 pr-3 text-left text-xs font-medium text-ink-soft">{h}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className="py-1 pr-3 tabular-nums">{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend && (
            <div className="mb-2 flex flex-wrap gap-4 text-xs text-ink-soft">
              {legend.map((l) => (
                <span key={l.label} className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-4 rounded-sm" style={l.style} /> {l.label}
                </span>
              ))}
            </div>
          )}
          {children}
        </>
      )}
    </div>
  );
}

function Tooltip({ x, y, w, text }: { x: number; y: number; w: number; text: string }) {
  const lines = text.split("\n");
  const width = Math.max(...lines.map((l) => l.length)) * 6.6 + 16;
  const left = Math.min(Math.max(x - width / 2, 0), w - width);
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-md border border-line bg-surface px-2 py-1 text-xs shadow-md"
      style={{ left, top: Math.max(0, y - 14 * lines.length - 16), width }}
    >
      {lines.map((l, i) => <div key={i} className={i === 0 ? "font-medium" : "text-ink-soft"}>{l}</div>)}
    </div>
  );
}

/** Barras verticais com linha de referência opcional (ex.: meta). */
export function BarChart({ data, height = 180, unit = "", goal, goalLabel, labelEvery = 1 }: { data: Point[]; height?: number; unit?: string; goal?: number; goalLabel?: string; labelEvery?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 34, r: 8, t: 10, b: 22 };
  const max = niceMax(Math.max(goal ?? 0, ...data.map((d) => d.value ?? 0)));
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const slot = iw / data.length;
  const bw = Math.max(3, Math.min(28, slot * 0.6));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label="Gráfico de barras">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--color-ink-soft)">{fmt(t)}{unit}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + slot * i + slot / 2;
          const v = d.value ?? 0;
          const h = (v / max) * ih;
          return (
            <g key={d.key}>
              {v > 0 && (
                <path
                  d={`M${cx - bw / 2},${pad.t + ih} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`}
                  fill="var(--series-1)"
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
              <rect x={pad.l + slot * i} y={pad.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
              {i % labelEvery === 0 && (
                <text x={cx} y={height - 6} textAnchor="middle" fontSize="10" fill="var(--color-ink-soft)">{d.label}</text>
              )}
            </g>
          );
        })}
        {goal !== undefined && goal > 0 && (
          <g>
            <line x1={pad.l} x2={w - pad.r} y1={y(goal)} y2={y(goal)} stroke="var(--color-ink-soft)" strokeDasharray="4 4" strokeWidth={1.5} />
            <text x={w - pad.r} y={y(goal) - 4} textAnchor="end" fontSize="10" fill="var(--color-ink-soft)">{goalLabel ?? "meta"}</text>
          </g>
        )}
      </svg>
      {hover !== null && (
        <Tooltip x={pad.l + slot * hover + slot / 2} y={y(data[hover].value ?? 0)} w={w} text={data[hover].tip ?? `${data[hover].label}\n${fmt(data[hover].value ?? 0)}${unit}`} />
      )}
    </div>
  );
}

/** Barras horizontais (comparação entre categorias), uma cor só, valor ao lado. */
export function HBarChart({ data, unit = "", max: forcedMax, digits = 1 }: { data: Point[]; unit?: string; max?: number; digits?: number }) {
  const max = forcedMax ?? Math.max(1e-9, ...data.map((d) => d.value ?? 0));
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.key} className="grid grid-cols-[minmax(0,10rem)_1fr_3.5rem] items-center gap-2 text-sm" title={d.tip}>
          <span className="truncate text-ink-soft">{d.label}</span>
          <span className="h-3 rounded-r bg-muted">
            <span className="block h-3 rounded-r" style={{ width: `${((d.value ?? 0) / max) * 100}%`, background: "var(--series-1)" }} />
          </span>
          <span className="text-right tabular-nums">{d.value === null ? "—" : `${fmt(d.value, digits)}${unit}`}</span>
        </li>
      ))}
    </ul>
  );
}

/** Linha (ex.: % de acertos). Pontos sem dado ficam como lacuna, não como zero. */
export function LineChart({ data, height = 180, unit = "", min = 0, max: fixedMax }: { data: Point[]; height?: number; unit?: string; min?: number; max?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 34, r: 10, t: 10, b: 22 };
  const max = fixedMax ?? niceMax(Math.max(...data.map((d) => d.value ?? 0)));
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length === 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v: number) => pad.t + ih - ((v - min) / (max - min)) * ih;
  const segs: string[] = [];
  let cur = "";
  data.forEach((d, i) => {
    if (d.value === null) {
      if (cur) segs.push(cur);
      cur = "";
    } else cur += `${cur ? "L" : "M"}${x(i)},${y(d.value)}`;
  });
  if (cur) segs.push(cur);
  const ticks = [min, (min + max) / 2, max];
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label="Gráfico de linha">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--color-ink-soft)">{fmt(t, 0)}{unit}</text>
          </g>
        ))}
        {segs.map((p, i) => <path key={i} d={p} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {data.map((d, i) =>
          d.value === null ? null : <circle key={d.key} cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 3.5} fill="var(--series-1)" stroke="var(--color-surface)" strokeWidth={2} />,
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--color-ink-soft)" strokeOpacity={0.4} />}
        {data.map((d, i) => (
          <g key={`h${d.key}`}>
            <rect x={x(i) - iw / data.length / 2} y={pad.t} width={iw / data.length} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
            {(i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0) && (
              <text x={x(i)} y={height - 6} textAnchor="middle" fontSize="10" fill="var(--color-ink-soft)">{d.label}</text>
            )}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <Tooltip x={x(hover)} y={data[hover].value === null ? pad.t + 20 : y(data[hover].value!)} w={w} text={data[hover].tip ?? `${data[hover].label}\n${data[hover].value === null ? "sem dados" : fmt(data[hover].value!) + unit}`} />
      )}
    </div>
  );
}

/** Barra empilhada única (partes de um todo, categorias ordenadas) com 2 px de espaço entre partes. */
export function StackBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-md">
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} title={`${p.label}: ${p.value}`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        {parts.map((p) => (
          <span key={p.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label}: <span className="tabular-nums text-ink">{p.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
