import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { listActivities, listTemplate } from "@/lib/study/activities";
import { addMonths, eachDay, monthName, monthRange, weekRange, weekStart } from "@/lib/study/period";
import { addDays, formatBR, isISODate, todayISO, WEEKDAYS, weekday } from "@/lib/dates";
import { formatMinutes } from "@/lib/dates";
import { getProfile } from "@/lib/settings";
import { ACTIVITY_STATUS_LABEL } from "@/lib/study/labels";
import { ActivityList, CycleEditor, GenerateWeekButton, MonthGrid, NewActivityButton, WeekBoard } from "./cronograma-ui";

const VIEWS = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["ciclo", "Ciclo semanal"],
  ["lista", "Lista"],
] as const;
type View = (typeof VIEWS)[number][0];

type SP = { view?: string; data?: string; disciplina?: string; status?: string };

function href(p: SP) {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]);
  return `/cronograma?${q}`;
}

export default async function CronogramaPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const view: View = (VIEWS.find(([v]) => v === sp.view)?.[0] ?? "semana") as View;
  const today = todayISO();
  const date = sp.data && isISODate(sp.data) ? sp.data : today;
  const db = getDb();
  const [catalog, profile] = await Promise.all([getCatalog(db), getProfile(db)]);

  let range = weekRange(date);
  let prev = addDays(date, -7), next = addDays(date, 7), title = `Semana de ${formatBR(range.from)} a ${formatBR(range.to)}`;
  if (view === "dia") {
    range = { from: date, to: date };
    prev = addDays(date, -1); next = addDays(date, 1);
    title = `${WEEKDAYS[weekday(date)]}, ${formatBR(date)}`;
  } else if (view === "mes" || view === "lista") {
    range = monthRange(date);
    prev = addMonths(date, -1); next = addMonths(date, 1);
    title = monthName(date);
  }
  // A grade do mês começa na segunda anterior ao dia 1 e termina no domingo seguinte ao último dia
  const fetchRange = view === "mes" ? { from: weekStart(range.from), to: addDays(weekStart(range.to), 6) } : range;
  const acts = view === "ciclo" ? [] : await listActivities(db, fetchRange, { includeRescheduled: view === "lista" });
  const template = view === "ciclo" ? await listTemplate(db) : [];

  const planned = acts.filter((a) => a.status !== "reprogramado" && a.date >= range.from && a.date <= range.to);
  const totPlanned = planned.reduce((s, a) => s + a.plannedMin, 0);
  const totReal = planned.reduce((s, a) => s + a.realizedMin, 0);
  const done = planned.filter((a) => a.status === "concluido").length;
  const late = planned.filter((a) => a.late).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Cronograma</h1>
          <p className="text-sm text-ink-soft">O que está planejado só conta como estudado quando o tempo é registrado no cronômetro ou numa sessão manual.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(view === "semana" || view === "dia") && <GenerateWeekButton monday={weekStart(date)} />}
          {view !== "ciclo" && <NewActivityButton catalog={catalog} date={view === "dia" ? date : date < today ? today : date} />}
        </div>
      </div>

      <nav className="flex flex-wrap gap-1" aria-label="Visões do cronograma">
        {VIEWS.map(([v, l]) => (
          <Link key={v} href={href({ view: v, data: sp.data })} className={v === view ? "tab tab-active" : "tab"} aria-current={v === view ? "page" : undefined}>
            {l}
          </Link>
        ))}
      </nav>

      {view === "ciclo" ? (
        <CycleEditor
          catalog={catalog}
          restDays={profile.restDays}
          blocks={template.map((r) => ({ ...r.b, disciplineName: r.disciplineName, disciplineColor: r.disciplineColor }))}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Link className="btn-ghost px-2" href={href({ ...sp, view, data: prev })} aria-label="Anterior" title="Anterior"><ChevronLeft size={16} /></Link>
              <Link className="btn-ghost" href={href({ ...sp, view, data: undefined })}>Hoje</Link>
              <Link className="btn-ghost px-2" href={href({ ...sp, view, data: next })} aria-label="Próximo" title="Próximo"><ChevronRight size={16} /></Link>
              <h2 className="ml-2 font-semibold">{title.charAt(0).toUpperCase() + title.slice(1)}</h2>
            </div>
            <dl className="flex flex-wrap gap-4 text-sm">
              <div><dt className="inline text-ink-soft">Previsto: </dt><dd className="inline font-medium tabular-nums">{formatMinutes(totPlanned)}</dd></div>
              <div><dt className="inline text-ink-soft">Realizado: </dt><dd className="inline font-medium tabular-nums">{formatMinutes(totReal)}</dd></div>
              <div><dt className="inline text-ink-soft">Concluídas: </dt><dd className="inline font-medium tabular-nums">{done}/{planned.length}</dd></div>
              {late > 0 && <div className="text-bad"><dt className="inline">Atrasadas: </dt><dd className="inline font-medium tabular-nums">{late}</dd></div>}
            </dl>
          </div>

          {view === "semana" && (
            <WeekBoard
              catalog={catalog}
              today={today}
              restDays={profile.restDays}
              days={eachDay(range).map((d) => ({ date: d, label: `${WEEKDAYS[weekday(d)].slice(0, 3)} ${formatBR(d).slice(0, 5)}`, acts: acts.filter((a) => a.date === d) }))}
            />
          )}
          {view === "dia" && (
            <WeekBoard
              catalog={catalog}
              today={today}
              restDays={profile.restDays}
              single
              days={[{ date, label: formatBR(date), acts }]}
            />
          )}
          {view === "mes" && (
            <MonthGrid
              month={range}
              today={today}
              days={eachDay(fetchRange).map((d) => {
                const a = acts.filter((x) => x.date === d);
                return { date: d, count: a.length, done: a.filter((x) => x.status === "concluido").length, late: a.filter((x) => x.late).length, planned: a.reduce((s, x) => s + x.plannedMin, 0), realized: a.reduce((s, x) => s + x.realizedMin, 0) };
              })}
            />
          )}
          {view === "lista" && (
            <ListFilters sp={sp} catalog={catalog}>
              <ActivityList
                catalog={catalog}
                today={today}
                acts={acts.filter((a) => (!sp.disciplina || a.disciplineId === sp.disciplina) && (!sp.status || (sp.status === "atrasado" ? a.late : a.status === sp.status)))}
              />
            </ListFilters>
          )}
        </>
      )}
    </div>
  );
}

function ListFilters({ sp, catalog, children }: { sp: SP; catalog: Awaited<ReturnType<typeof getCatalog>>; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <form className="flex flex-wrap items-end gap-2" action="/cronograma">
        <input type="hidden" name="view" value="lista" />
        {sp.data && <input type="hidden" name="data" value={sp.data} />}
        <label className="text-sm">
          <span className="label">Disciplina</span>
          <select name="disciplina" className="select" defaultValue={sp.disciplina ?? ""}>
            <option value="">Todas</option>
            {catalog.disciplines.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Situação</span>
          <select name="status" className="select" defaultValue={sp.status ?? ""}>
            <option value="">Todas</option>
            {Object.entries(ACTIVITY_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <button className="btn-ghost">Filtrar</button>
      </form>
      {children}
    </div>
  );
}
