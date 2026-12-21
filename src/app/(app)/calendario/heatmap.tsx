"use client";

import { useState } from "react";
import { formatBR, formatMinutes } from "@/lib/dates";
import { MONTHS_SHORT } from "@/lib/study/period";

type D = { date: string; minutes: number; level: number };

/** Mapa de intensidade: colunas = semanas (segunda a domingo), cor = rampa sequencial. */
export function Heatmap({ days }: { days: D[] }) {
  const [hover, setHover] = useState<D | null>(null);
  const [table, setTable] = useState(false);
  const first = new Date(days[0].date + "T12:00:00Z").getUTCDay();
  const lead = (first + 6) % 7;
  const cells: (D | null)[] = [...Array(lead).fill(null), ...days];
  const weeks: (D | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const total = days.reduce((s, d) => s + d.minutes, 0);
  const studied = days.filter((d) => d.minutes > 0).length;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-ink-soft" aria-live="polite">
          {hover ? `${formatBR(hover.date)}: ${hover.minutes ? formatMinutes(hover.minutes) : "sem estudo"}` : `${formatMinutes(total)} em ${studied} dia${studied === 1 ? "" : "s"} com estudo`}
        </span>
        <button className="btn-ghost text-xs" onClick={() => setTable((t) => !t)} aria-pressed={table}>{table ? "Ver mapa" : "Ver tabela"}</button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-soft"><tr><th className="py-1">Mês</th><th className="py-1 text-right">Horas</th><th className="py-1 text-right">Dias com estudo</th></tr></thead>
            <tbody>
              {Object.entries(
                days.reduce<Record<string, { m: number; n: number }>>((acc, d) => {
                  const k = d.date.slice(0, 7);
                  acc[k] ??= { m: 0, n: 0 };
                  acc[k].m += d.minutes;
                  if (d.minutes > 0) acc[k].n++;
                  return acc;
                }, {}),
              ).map(([k, v]) => (
                <tr key={k} className="border-t border-line">
                  <td className="py-1">{MONTHS_SHORT[Number(k.slice(5)) - 1]}/{k.slice(0, 4)}</td>
                  <td className="py-1 text-right tabular-nums">{formatMinutes(v.m)}</td>
                  <td className="py-1 text-right tabular-nums">{v.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="flex gap-[3px]" role="img" aria-label={`Mapa de estudo dos últimos 12 meses: ${formatMinutes(total)} em ${studied} dia${studied === 1 ? "" : "s"}.`}>
            {weeks.map((w, i) => (
              <div key={i} className="flex flex-col gap-[3px]">
                {w.map((d, j) =>
                  d ? (
                    <span
                      key={d.date}
                      className="h-3 w-3 rounded-[3px] hover:outline hover:outline-2 hover:outline-ink"
                      style={{ background: `var(--ramp-${d.level})` }}
                      onMouseEnter={() => setHover(d)}
                      onMouseLeave={() => setHover(null)}
                    />
                  ) : (
                    <span key={`v${j}`} className="h-3 w-3" />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
