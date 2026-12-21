/** Datas sempre no fuso de Brasília. Armazenamento: "AAAA-MM-DD"; exibição: "DD/MM/AAAA". */
export const TIMEZONE = "America/Sao_Paulo";

const isoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data de hoje (ou do instante informado) em Brasília, como "AAAA-MM-DD". */
export function todayISO(at: Date | number = Date.now()): string {
  return isoFmt.format(typeof at === "number" ? new Date(at) : at);
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** "AAAA-MM-DD" → "DD/MM/AAAA". Valores vazios viram "—". */
export function formatBR(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** "DD/MM/AAAA" → "AAAA-MM-DD" (ou null se inválida). */
export function parseBR(br: string): string | null {
  const m = br.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return isISODate(iso) ? iso : null;
}

/** Soma dias a uma data "AAAA-MM-DD". */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Dia da semana (0=domingo … 6=sábado) de uma data "AAAA-MM-DD". */
export function weekday(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Diferença em dias (b − a). */
export function daysBetween(a: string, b: string): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((tb - ta) / 86_400_000);
}

/** Instante → "HH:MM" (24 h, Brasília). */
export function formatTime(at: number | Date): string {
  return timeFmt.format(typeof at === "number" ? new Date(at) : at);
}

/** Instante → "DD/MM/AAAA HH:MM". */
export function formatDateTime(at: number): string {
  return `${formatBR(todayISO(at))} ${formatTime(at)}`;
}

/** Minutos → "3h20" / "45min". */
export function formatMinutes(min: number): string {
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
