import { addDays, todayISO, weekday } from "@/lib/dates";

export type Range = { from: string; to: string }; // inclusivo, "AAAA-MM-DD"

/** Segunda-feira da semana da data (semana de segunda a domingo). */
export function weekStart(iso: string): string {
  const wd = weekday(iso); // 0=dom
  return addDays(iso, wd === 0 ? -6 : 1 - wd);
}

export function weekRange(iso: string): Range {
  const from = weekStart(iso);
  return { from, to: addDays(from, 6) };
}

export function monthRange(iso: string): Range {
  const [y, m] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

export function lastNDays(n: number, today = todayISO()): Range {
  return { from: addDays(today, -(n - 1)), to: today };
}

export function eachDay({ from, to }: Range): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function inRange(d: string, r: Range): boolean {
  return d >= r.from && d <= r.to;
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function monthName(iso: string): string {
  return `${MONTHS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
}
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function addMonths(iso: string, n: number): string {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** "HH:MM" → minutos desde 00:00, ou null. */
export function timeToMin(t: string | null | undefined): number | null {
  if (!t) return null;
  const m = t.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function minToTime(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Instante (ms) de uma data + hora em Brasília (UTC−3, sem horário de verão desde 2019). */
export function brasiliaInstant(date: string, time: string): number {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return Date.UTC(y, mo - 1, d, h + 3, mi);
}
