import Link from "next/link";
import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { getDashboard, getDashboardSeries, quickLists, type Filters } from "@/lib/study/stats";
import { goalsProgress, type Metric } from "@/lib/study/goals";
import { METRIC_LABEL, PERIOD_LABEL } from "@/lib/study/labels";
import { lastNDays, monthRange, type Range } from "@/lib/study/period";
import { daysBetween, formatBR, formatMinutes, todayISO } from "@/lib/dates";
import { Stat, StatGroup } from "@/components/stat";
import { ProgressBar } from "@/components/ui";
import { BarChart, ChartCard, HBarChart, LineChart, StackBar } from "@/components/charts";
import { ACTIVITY_STATUS_LABEL, METHOD_LABEL, TOPIC_STATUS_LABEL } from "@/lib/study/labels";

const PERIODS = { "7d": "Últimos 7 dias", "30d": "Últimos 30 dias", mes: "Este mês", tudo: "Todo o período" } as const;
type SP = { periodo?: string; disciplina?: string; cargo?: string; concurso?: string };

const h = (min: number) => formatMinutes(min);
const pct = (v: number | null | undefined, d = 0) => (v === null || v === undefined ? "—" : `${v.toFixed(d).replace(".", ",")}%`);
const dd = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const hrs = (x: number) => x.toFixed(1).replace(".", ",");

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayISO();
  const periodKey = (sp.periodo && sp.periodo in PERIODS ? sp.periodo : "30d") as keyof typeof PERIODS;
  const period: Range | null = periodKey === "7d" ? lastNDays(7, today) : periodKey === "30d" ? lastNDays(30, today) : periodKey === "mes" ? monthRange(today) : null;
  const f: Filters = {
    disciplineId: sp.disciplina || null,
    track: sp.cargo === "tecnico" || sp.cargo === "analista" ? sp.cargo : null,
    contestId: sp.concurso || null,
  };
  const db = getDb();
  const [catalog, d, series, lists, goals] = await Promise.all([getCatalog(db), getDashboard(db, f, period, today), getDashboardSeries(db, f, today), quickLists(db, today), goalsProgress(db, today)]);
  const p = d.productivity, perf = d.performance, org = d.organization, ev = d.evolution;
  const g = p.goals;
  const noStudy = p.totalMin === 0;
  const filtered = !!(f.disciplineId || f.track || f.contestId);
  const accTrend = ev.acc30 !== null && ev.accPrev !== null ? ev.acc30 - ev.accPrev : null;
  const examDays = lists.nextExam?.examDate ? daysBetween(today, lists.nextExam.examDate) : null;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft">Hoje, {formatBR(today)}</p>
          <h1 className="h-page">Dashboard</h1>
          <p className="text-sm text-ink-soft">Todos os números saem dos seus registros. Nada planejado conta como estudado.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/cronometro" className="btn-primary">Iniciar estudo</Link>
          <Link href="/cronograma?view=dia" className="btn-ghost">Cronograma de hoje</Link>
        </div>
      </div>

      <form className="card flex flex-wrap items-end gap-3 p-3" action="/" aria-label="Filtros do dashboard">
        <Sel name="periodo" label="Período (desempenho)" value={periodKey} options={Object.entries(PERIODS)} />
        <Sel name="disciplina" label="Disciplina" value={sp.disciplina ?? ""} options={[["", "Todas"], ...catalog.disciplines.map((x) => [x.id, x.name] as [string, string])]} />
        <Sel name="cargo" label="Cargo" value={sp.cargo ?? ""} options={[["", "Todos"], ["tecnico", "Técnico Judiciário"], ["analista", "Analista Judiciário"]]} />
        <Sel name="concurso" label="Concurso" value={sp.concurso ?? ""} options={[["", "Todos"], ...catalog.contests.map((x) => [x.id, x.name] as [string, string])]} />
        <button className="btn-ghost">Aplicar</button>
        {filtered || periodKey !== "30d" ? <Link href="/" className="text-sm text-ink-soft underline">Limpar filtros</Link> : null}
      </form>

      {noStudy && (
        <div className="card border-accent/40 bg-accent-soft text-sm">
          <strong>Ainda não há estudo registrado{filtered ? " com esses filtros" : ""}.</strong> Use o <Link className="underline" href="/cronometro">cronômetro</Link> ou lance uma sessão manual — os indicadores e gráficos passam a aparecer a partir do primeiro registro.
        </div>
      )}

      <StatGroup title="Produtividade">
        <Stat label="Estudado hoje" value={h(p.todayMin)} detail={<GoalBar value={p.todayMin} goal={g.daily * 60} />} empty={!p.todayMin} />
        <Stat label="Nesta semana" value={h(p.weekMin)} detail={<GoalBar value={p.weekMin} goal={g.weekly * 60} extra={p.plannedWeekMin ? `planejado ${h(p.plannedWeekMin)}` : undefined} />} empty={!p.weekMin} />
        <Stat label="Neste mês" value={h(p.monthMin)} detail={<GoalBar value={p.monthMin} goal={g.monthly * 60} />} empty={!p.monthMin} />
        <Stat label="Sequência de estudo" value={`${p.streak} dia${p.streak === 1 ? "" : "s"}`} detail="dias de descanso não quebram a sequência" empty={!p.streak} />
        <Stat label="Total acumulado" value={h(p.totalMin)} detail={p.firstDate ? `desde ${formatBR(p.firstDate)}` : "sem registros"} empty={noStudy} />
        <Stat label="Média diária" value={p.dailyAvgMin === null ? "—" : h(p.dailyAvgMin)} detail={p.firstDate ? "desde o primeiro estudo" : undefined} empty={p.dailyAvgMin === null} />
        <Stat label="Dias estudados" value={p.daysStudied} empty={!p.daysStudied} />
      </StatGroup>

      <StatGroup title={`Desempenho — ${PERIODS[periodKey].toLowerCase()}`}>
        <Stat label="Questões resolvidas" value={perf.total} detail={perf.total ? `${perf.correct} certas · ${perf.wrong} erradas` : "nenhuma registrada"} empty={!perf.total} />
        <Stat label="Taxa de acerto" value={pct(perf.accuracy)} empty={perf.accuracy === null} />
        <Stat label="Melhor disciplina" value={perf.best ? pct(perf.best.accuracy) : "—"} detail={perf.best ? perf.best.name : `mínimo de ${perf.minQuestionsForRanking} questões por disciplina`} empty={!perf.best} />
        <Stat label="Disciplina mais fraca" value={perf.worst ? pct(perf.worst.accuracy) : "—"} detail={perf.worst ? perf.worst.name : "dados insuficientes"} empty={!perf.worst} />
        <Stat label="Simulados feitos" value={perf.mockCount} detail={perf.mockAvg !== null ? `média ${pct(perf.mockAvg)}` : undefined} empty={!perf.mockCount} />
      </StatGroup>

      <StatGroup title="Organização">
        <Stat label="Atividades de hoje" value={`${org.todayDone}/${org.todayTotal}`} detail={org.todayTotal ? `${org.todayPending} pendente${org.todayPending === 1 ? "" : "s"}` : "nada planejado"} empty={!org.todayTotal} />
        <Stat label="Atividades atrasadas" value={org.late} detail={org.late ? <Link className="underline" href="/cronograma?view=lista&status=atrasado">ver</Link> : "em dia"} empty={!org.late} />
        <Stat label="Revisões de hoje" value={org.reviewsToday} detail={`${org.reviewsLate} atrasada${org.reviewsLate === 1 ? "" : "s"} · ${org.reviewsPending} a fazer`} empty={!org.reviewsToday && !org.reviewsLate} />
        <Stat label="Assuntos não estudados" value={org.topicsNotStudied} empty={!org.topicsNotStudied} />
      </StatGroup>

      <StatGroup title="Evolução">
        <Stat label="Conteúdo estudado" value={pct(ev.contentPct)} detail="assuntos estudados, em revisão ou dominados" empty={ev.contentPct === null} />
        <Stat
          label="Acerto nos últimos 30 dias"
          value={pct(ev.acc30)}
          trend={accTrend === null ? null : { text: `${Math.abs(accTrend).toFixed(1).replace(".", ",")} p.p. vs 30 dias anteriores`, dir: accTrend > 0.05 ? "up" : accTrend < -0.05 ? "down" : "flat" }}
          empty={ev.acc30 === null}
        />
        <Stat label="Assuntos dominados" value={ev.mastered} empty={!ev.mastered} />
      </StatGroup>

      <StatGroup title="TJTO">
        <Stat label="Técnico Judiciário" value={pct(d.tjto.tecnico.pct)} detail={`${d.tjto.tecnico.done} de ${d.tjto.tecnico.total} assuntos`} empty={!d.tjto.tecnico.done} />
        <Stat label="Analista Judiciário" value={pct(d.tjto.analista.pct)} detail={`${d.tjto.analista.done} de ${d.tjto.analista.total} assuntos`} empty={!d.tjto.analista.done} />
        <Stat label="Núcleo comum" value={pct(d.tjto.nucleo.pct)} detail={`${d.tjto.nucleo.done} de ${d.tjto.nucleo.total} assuntos`} empty={!d.tjto.nucleo.done} />
        <Stat
          label="Concurso principal"
          value={<span className="text-base">{d.tjto.mainContest?.name ?? "Nenhum"}</span>}
          detail={d.tjto.mainContest ? `banca ${d.tjto.mainContest.boardConfirmed ? d.tjto.mainContest.board : "não confirmada"} · ${d.tjto.mainContest.examDate && d.tjto.mainContest.examDateOfficial ? `prova em ${formatBR(d.tjto.mainContest.examDate)}` : "sem data oficial"}` : undefined}
        />
      </StatGroup>

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Gráficos</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard
            title="Horas por dia"
            subtitle={`Últimos 30 dias · linha tracejada = meta diária (${hrs(series.dailyGoal)} h)`}
            empty={series.days.every((x) => !x.hours) ? "Sem estudo registrado nos últimos 30 dias." : null}
            table={{ head: ["Dia", "Horas"], rows: series.days.map((x) => [formatBR(x.date), hrs(x.hours)]) }}
          >
            <BarChart data={series.days.map((x) => ({ key: x.date, label: dd(x.date), value: x.hours, tip: `${formatBR(x.date)}\n${h(x.hours * 60)}` }))} unit=" h" goal={series.dailyGoal} goalLabel="meta" labelEvery={5} />
          </ChartCard>
          <ChartCard
            title="Horas por semana"
            subtitle={`Últimas 12 semanas · linha tracejada = meta semanal (${hrs(series.weeklyGoal)} h)`}
            empty={series.weeks.every((x) => !x.hours) ? "Sem estudo registrado nas últimas 12 semanas." : null}
            table={{ head: ["Semana de", "Horas"], rows: series.weeks.map((x) => [formatBR(x.week), hrs(x.hours)]) }}
          >
            <BarChart data={series.weeks.map((x) => ({ key: x.week, label: dd(x.week), value: x.hours, tip: `Semana de ${formatBR(x.week)}\n${h(x.hours * 60)}` }))} unit=" h" goal={series.weeklyGoal} goalLabel="meta" labelEvery={2} />
          </ChartCard>
          <ChartCard
            title="Taxa de acerto por semana"
            subtitle="Últimas 12 semanas · semanas sem questões ficam em branco"
            empty={series.accuracyWeeks.every((x) => x.accuracy === null) ? "Ainda não há questões registradas. Registre em Questões." : null}
            table={{ head: ["Semana de", "Questões", "Acerto"], rows: series.accuracyWeeks.map((x) => [formatBR(x.week), x.total, pct(x.accuracy, 1)]) }}
          >
            <LineChart data={series.accuracyWeeks.map((x) => ({ key: x.week, label: dd(x.week), value: x.accuracy, tip: `Semana de ${formatBR(x.week)}\n${x.accuracy === null ? "sem questões" : `${pct(x.accuracy, 1)} em ${x.total} questões`}` }))} unit="%" max={100} />
          </ChartCard>
          <ChartCard
            title="Certas × erradas"
            subtitle={PERIODS[periodKey]}
            empty={!perf.total ? "Ainda não há questões registradas no período." : null}
            table={{ head: ["Resultado", "Questões"], rows: [["Certas", perf.correct], ["Erradas", perf.wrong]] }}
          >
            <StackBar parts={[{ label: "Certas", value: perf.correct, color: "var(--series-1)" }, { label: "Erradas", value: perf.wrong, color: "var(--series-2)" }]} />
          </ChartCard>
          <ChartCard
            title="Acerto por disciplina"
            subtitle={PERIODS[periodKey]}
            empty={!perf.discPerf.length ? "Ainda não há questões registradas no período." : null}
            table={{ head: ["Disciplina", "Questões", "Acerto"], rows: perf.discPerf.map((x) => [x.name, x.total, pct(x.accuracy, 1)]) }}
          >
            <HBarChart data={perf.discPerf.map((x) => ({ key: x.name, label: x.name, value: x.accuracy, tip: `${x.total} questões` }))} unit="%" max={100} digits={0} />
          </ChartCard>
          <ChartCard
            title="Horas por disciplina"
            subtitle="Últimos 90 dias"
            empty={!series.byDiscipline.length ? "Sem estudo registrado nos últimos 90 dias." : null}
            table={{ head: ["Disciplina", "Horas"], rows: series.byDiscipline.map((x) => [x.name, hrs(x.hours)]) }}
          >
            <HBarChart data={series.byDiscipline.map((x) => ({ key: x.name, label: x.name, value: x.hours }))} unit=" h" />
          </ChartCard>
          <ChartCard
            title="Progresso do conteúdo"
            subtitle="Assuntos por situação"
            empty={!ev.topicsByStatus.some((x) => x.n) ? "Nenhum assunto cadastrado." : null}
            table={{ head: ["Situação", "Assuntos"], rows: ev.topicsByStatus.map((x) => [TOPIC_STATUS_LABEL[x.status], x.n]) }}
          >
            <StackBar parts={ev.topicsByStatus.map((x, i) => ({ label: TOPIC_STATUS_LABEL[x.status], value: x.n, color: ["var(--ramp-0)", "var(--ramp-1)", "var(--ramp-2)", "var(--ramp-3)", "var(--series-1)"][i] }))} />
          </ChartCard>
          <ChartCard
            title="Técnico × Analista"
            subtitle="Assuntos estudados de cada cargo (o núcleo comum conta para os dois)"
            table={{ head: ["Cargo", "Estudados", "Total", "%"], rows: [["Técnico", d.tjto.tecnico.done, d.tjto.tecnico.total, pct(d.tjto.tecnico.pct)], ["Analista", d.tjto.analista.done, d.tjto.analista.total, pct(d.tjto.analista.pct)]] }}
          >
            <HBarChart data={[{ key: "t", label: "Técnico", value: d.tjto.tecnico.pct ?? 0 }, { key: "a", label: "Analista", value: d.tjto.analista.pct ?? 0 }]} unit="%" max={100} digits={0} />
          </ChartCard>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ListCard title="Cronograma do dia" href="/cronograma?view=dia" empty="Nada planejado para hoje.">
          {d.todayActs.map((a) => (
            <li key={a.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{a.startTime && <span className="tabular-nums text-ink-soft">{a.startTime} </span>}{a.disciplineName ?? a.subtopic ?? (a.method ? METHOD_LABEL[a.method as "pdf"] : "Atividade")}</span>
              <span className="shrink-0 text-xs text-ink-soft">{ACTIVITY_STATUS_LABEL[a.status as "nao_iniciado"]}</span>
            </li>
          ))}
        </ListCard>
        <ListCard title="Atrasadas" href="/cronograma?view=lista&status=atrasado" empty="Nenhuma atividade atrasada.">
          {d.lateActs.map((a) => (
            <li key={a.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{a.disciplineName ?? a.subtopic ?? "Atividade"}</span>
              <span className="shrink-0 text-xs text-bad tabular-nums">{formatBR(a.date)}</span>
            </li>
          ))}
        </ListCard>
        {goals.length ? (
          <ListCard title="Metas" empty="">
            {goals.slice(0, 5).map((x) => (
              <li key={x.goal.id}>
                <div className="flex justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">{METRIC_LABEL[x.goal.metric as Metric]} <span className="text-xs text-ink-soft">({PERIOD_LABEL[x.goal.period as keyof typeof PERIOD_LABEL].toLowerCase()})</span></span>
                  <span className={`shrink-0 text-xs tabular-nums ${x.state === "abaixo_do_ritmo" || x.state === "nao_cumprida" ? "text-warn" : x.state === "cumprida" ? "text-ok" : "text-ink-soft"}`}>{x.pct === null ? "sem dados" : `${Math.round(x.pct)}%`}</span>
                </div>
                <ProgressBar value={x.pct} label={`Meta: ${METRIC_LABEL[x.goal.metric as Metric]}`} />
              </li>
            ))}
            <li><Link href="/metas" className="text-xs text-ink-soft underline">Ver todas as metas</Link></li>
          </ListCard>
        ) : (
          <ListCard title="Metas de horas" empty="">
            {[["Hoje", p.todayMin, g.daily], ["Semana", p.weekMin, g.weekly], ["Mês", p.monthMin, g.monthly]].map(([l, v, goal]) => (
              <li key={l as string}>
                <div className="flex justify-between text-sm"><span>{l}</span><span className="tabular-nums text-ink-soft">{h(v as number)} de {hrs(goal as number)} h</span></div>
                <ProgressBar value={Math.min(100, ((v as number) / ((goal as number) * 60 || 1)) * 100)} label={`${l}: meta de horas`} />
              </li>
            ))}
            <li><Link href="/metas" className="text-xs text-ink-soft underline">Criar metas de questões, revisões e acerto</Link></li>
          </ListCard>
        )}
        <ListCard title="Próximas revisões" empty="Nenhuma revisão pendente. Ao concluir um assunto, as revisões são programadas automaticamente.">
          {lists.nextReviews.map(({ r, discipline, topic }) => (
            <li key={r.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{discipline ?? "—"}{topic ? ` — ${topic}` : ""}</span>
              <span className={`shrink-0 text-xs tabular-nums ${r.dueDate < today ? "text-bad" : "text-ink-soft"}`}>{formatBR(r.dueDate)}</span>
            </li>
          ))}
        </ListCard>
        <ListCard title="Últimos erros" empty="Nenhum erro registrado ainda.">
          {lists.lastErrors.map(({ e, discipline, topic }) => (
            <li key={e.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{discipline ?? "—"}{topic ? ` — ${topic}` : ""}</span>
              <span className="shrink-0 text-xs tabular-nums text-ink-soft">{formatBR(e.date)}</span>
            </li>
          ))}
        </ListCard>
        <ListCard title="Assuntos com mais erros" empty="Sem erros registrados.">
          {lists.errorTopics.map((x) => (
            <li key={`${x.discipline}-${x.topic}`} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{x.topic} <span className="text-ink-soft">· {x.discipline}</span></span>
              <span className="shrink-0 tabular-nums">{x.n}</span>
            </li>
          ))}
        </ListCard>
        <ListCard title="Disciplinas que precisam de atenção" empty={lists.attention === null ? "Aparece depois dos primeiros registros de estudo." : "Nenhuma: tudo acima de 50% do planejado nos últimos 14 dias."}>
          {(lists.attention ?? []).map((x) => (
            <li key={x.name} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{x.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-ink-soft">{hrs(x.studiedHours14)} de {hrs(x.plannedHours14)} h (14 dias)</span>
            </li>
          ))}
        </ListCard>
        <div className="card">
          <h3 className="mb-2 text-sm font-semibold">Próxima prova</h3>
          {lists.nextExam ? (
            <>
              <div className="font-medium">{lists.nextExam.name}</div>
              <p className="text-sm text-ink-soft">
                {formatBR(lists.nextExam.examDate!)} · faltam {examDays} dia{examDays === 1 ? "" : "s"}
                {lists.nextExam.examDateOfficial ? "" : " · data ainda não oficial"}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Nenhuma prova com data cadastrada. O próximo concurso do TJTO ainda não tem edital nem data oficial.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function Sel({ name, label, value, options }: { name: string; label: string; value: string; options: (readonly [string, string])[] }) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <select name={name} className="select" defaultValue={value}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function GoalBar({ value, goal, extra }: { value: number; goal: number; extra?: string }) {
  const r = goal ? (value / goal) * 100 : 0;
  return (
    <span>
      {goal ? `${Math.round(r)}% da meta de ${formatMinutes(goal)}` : "sem meta"}
      {extra ? ` · ${extra}` : ""}
    </span>
  );
}

function ListCard({ title, href, empty, children }: { title: string; href?: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div className="card">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        {href && <Link href={href} className="text-xs text-ink-soft underline">abrir</Link>}
      </div>
      {children.length ? <ul className="space-y-2 text-sm">{children}</ul> : <p className="text-sm text-ink-soft">{empty}</p>}
    </div>
  );
}
