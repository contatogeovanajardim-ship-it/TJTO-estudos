import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDb } from "@/db";
import { getCalendar, getDayDetail } from "@/lib/study/stats";
import { addMonths, monthName, monthRange, weekStart } from "@/lib/study/period";
import { addDays, formatBR, formatMinutes, formatTime, isISODate, todayISO, WEEKDAYS, weekday } from "@/lib/dates";
import { ACTIVITY_STATUS_LABEL, METHOD_LABEL } from "@/lib/study/labels";
import { Heatmap } from "./heatmap";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const REVIEW_LABEL: Record<string, string> = { pendente: "Pendente", concluida: "Concluída", reagendada: "Reagendada", cancelada: "Cancelada" };
const LEVEL_LABEL = ["Sem estudo", "Pouco estudo (menos da metade da meta)", "Meta parcial", "Meta cumprida"];

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const base = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? `${sp.mes}-01` : today.slice(0, 8) + "01";
  const month = monthRange(base);
  const day = sp.dia && isISODate(sp.dia) ? sp.dia : today >= month.from && today <= month.to ? today : month.from;
  const db = getDb();
  const [cal, detail] = await Promise.all([getCalendar(db, month, today), getDayDetail(db, day)]);
  const pad = Array.from({ length: (weekday(month.from) + 6) % 7 }, (_, i) => addDays(weekStart(month.from), i));
  const mes = (iso: string) => iso.slice(0, 7);
  const studiedMonth = cal.days.reduce((s, d) => s + d.minutes, 0);
  const metDays = cal.days.filter((d) => d.level === 3).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h-page">Calendário</h1>
        <p className="text-sm text-ink-soft">Cores pelo tempo realmente estudado em cada dia, comparado à meta diária de {formatMinutes(cal.dailyGoalMin)}.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Link className="btn-ghost px-2" href={`/calendario?mes=${mes(addMonths(base, -1))}`} aria-label="Mês anterior" title="Mês anterior"><ChevronLeft size={16} /></Link>
              <Link className="btn-ghost" href="/calendario">Hoje</Link>
              <Link className="btn-ghost px-2" href={`/calendario?mes=${mes(addMonths(base, 1))}`} aria-label="Próximo mês" title="Próximo mês"><ChevronRight size={16} /></Link>
              <h2 className="ml-2 font-semibold">{cap(monthName(base))}</h2>
            </div>
            <div className="text-sm text-ink-soft">
              Estudado no mês: <strong className="text-ink tabular-nums">{formatMinutes(studiedMonth)}</strong> · meta cumprida em <strong className="text-ink">{metDays}</strong> dia{metDays === 1 ? "" : "s"}
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-soft">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {pad.map((d) => <div key={d} aria-hidden />)}
            {cal.days.map((d) => {
              const future = d.date > today;
              return (
                <Link
                  key={d.date}
                  href={`/calendario?mes=${mes(base)}&dia=${d.date}`}
                  className={`relative min-h-16 rounded-lg border p-1 text-xs sm:min-h-20 ${d.date === day ? "border-accent ring-2 ring-accent/40" : "border-line"} `}
                  style={future ? undefined : { background: `var(--ramp-${d.level})`, color: `var(--ramp-ink-${d.level})` }}
                  aria-label={`${formatBR(d.date)}: ${future ? "dia futuro" : `${formatMinutes(d.minutes)} estudados, ${LEVEL_LABEL[d.level]}`}${d.activities ? `, ${d.activitiesDone} de ${d.activities} atividades concluídas` : ""}${d.reviews ? `, ${d.reviews} revisões` : ""}${d.mocks.length ? ", simulado" : ""}${d.exams.length ? ", prova" : ""}`}
                  aria-current={d.date === day ? "date" : undefined}
                  data-testid="cal-day"
                >
                  <div className="flex justify-between">
                    <span className={`font-semibold ${d.date === today ? "underline" : ""}`}>{Number(d.date.slice(8))}</span>
                    {d.restDay && <span className="opacity-70" title="Dia de descanso">desc.</span>}
                  </div>
                  {d.minutes > 0 && <div className="tabular-nums">{formatMinutes(d.minutes)}</div>}
                  <div className="absolute bottom-1 left-1 flex flex-wrap gap-0.5">
                    {d.activitiesOpen > 0 && <Marker c="A" t="Atividades abertas" />}
                    {d.reviews > 0 && <Marker c="R" t="Revisões" />}
                    {d.mocks.length > 0 && <Marker c="S" t="Simulado" />}
                    {d.exams.length > 0 && <Marker c="P" t="Prova" strong />}
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
            {LEVEL_LABEL.map((l, i) => (
              <span key={l} className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded border border-line" style={{ background: `var(--ramp-${i})` }} />{l}</span>
            ))}
            <span>A atividades · R revisões · S simulado · P prova</span>
          </div>
        </section>

        <aside className="card space-y-4" aria-label="Detalhes do dia">
          <div>
            <h2 className="font-semibold">{WEEKDAYS[weekday(day)]}, {formatBR(day)}</h2>
            <p className="text-sm text-ink-soft">
              Estudado: <strong className="text-ink">{formatMinutes(detail.sessions.reduce((s, x) => s + x.s.durationSec, 0) / 60)}</strong>
              {Number(detail.questions.total) > 0 && ` · ${detail.questions.total} questões (${Math.round((Number(detail.questions.correct) / Number(detail.questions.total)) * 100)}% de acerto)`}
            </p>
          </div>
          <DetailList title="Sessões de estudo" empty="Nenhuma sessão registrada.">
            {detail.sessions.map(({ s, discipline, topic }) => (
              <li key={s.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate"><span className="tabular-nums text-ink-soft">{formatTime(s.startedAt)}</span> {discipline ?? "—"}{topic ? ` — ${topic}` : ""}</span>
                <span className="shrink-0 tabular-nums">{formatMinutes(s.durationSec / 60)}</span>
              </li>
            ))}
          </DetailList>
          <DetailList title="Atividades do cronograma" empty="Nada planejado.">
            {detail.activities.map((a) => (
              <li key={a.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{a.startTime && <span className="tabular-nums text-ink-soft">{a.startTime} </span>}{a.disciplineName ?? a.subtopic ?? (a.method ? METHOD_LABEL[a.method as "pdf"] : "Atividade")}</span>
                <span className={`shrink-0 text-xs ${a.late ? "text-bad" : "text-ink-soft"}`}>{ACTIVITY_STATUS_LABEL[(a.late ? "atrasado" : a.status) as "nao_iniciado"]}</span>
              </li>
            ))}
          </DetailList>
          <DetailList title="Revisões previstas" empty="Nenhuma revisão neste dia.">
            {detail.reviews.map(({ r, discipline, topic }) => (
              <li key={r.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">{discipline ?? "—"}{topic ? ` — ${topic}` : ""}</span>
                <span className="shrink-0 text-xs text-ink-soft">{REVIEW_LABEL[r.status]}</span>
              </li>
            ))}
          </DetailList>
          {cal.days.find((d) => d.date === day)?.exams.map((e) => <p key={e} className="text-sm font-medium text-bad">Prova: {e}</p>)}
          {cal.days.find((d) => d.date === day)?.mocks.map((m) => <p key={m} className="text-sm">Simulado: {m}</p>)}
          <Link href={`/cronograma?view=dia&data=${day}`} className="btn-ghost w-full justify-center">Abrir no cronograma</Link>
        </aside>
      </div>

      <section className="card">
        <h2 className="mb-1 font-semibold">Últimos 12 meses</h2>
        <p className="mb-3 text-xs text-ink-soft">Cada quadrado é um dia; quanto mais forte a cor, mais perto (ou acima) da meta diária.</p>
        <Heatmap days={cal.heat} />
      </section>
    </div>
  );
}

function Marker({ c, t, strong }: { c: string; t: string; strong?: boolean }) {
  return (
    <span title={t} className={`rounded px-1 text-[10px] font-bold leading-4 ${strong ? "bg-bad text-white" : "bg-surface/90 text-ink"}`}>{c}</span>
  );
}

function DetailList({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">{title}</h3>
      {children.length ? <ul className="space-y-1 text-sm">{children}</ul> : <p className="text-sm text-ink-soft">{empty}</p>}
    </div>
  );
}
