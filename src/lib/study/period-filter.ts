import { isISODate, todayISO } from "@/lib/dates";
import { lastNDays, monthRange, type Range } from "./period";

export const PERIOD_OPTIONS = {
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
  mes: "Este mês",
  "12m": "Últimos 12 meses",
  tudo: "Todo o período",
} as const;
export type PeriodKey = keyof typeof PERIOD_OPTIONS;

/** Converte o filtro de período da URL num intervalo (null = todo o período). */
export function parsePeriod(key: string | undefined, def: PeriodKey = "30d", today = todayISO()): { key: PeriodKey; range: Range | null } {
  const k = (key && key in PERIOD_OPTIONS ? key : def) as PeriodKey;
  const range =
    k === "7d" ? lastNDays(7, today) : k === "30d" ? lastNDays(30, today) : k === "90d" ? lastNDays(90, today) : k === "mes" ? monthRange(today) : k === "12m" ? lastNDays(365, today) : null;
  return { key: k, range };
}

export function parseRange(from?: string, to?: string): Range | null {
  if (!from || !to || !isISODate(from) || !isISODate(to) || to < from) return null;
  return { from, to };
}
