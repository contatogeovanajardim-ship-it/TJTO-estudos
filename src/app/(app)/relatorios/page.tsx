import Link from "next/link";
import { Download } from "lucide-react";
import { getDb } from "@/db";
import { getReport, weeklyStrategic, MIN_Q, type Report } from "@/lib/study/reports";
import { PERIOD_OPTIONS, parsePeriod, parseRange } from "@/lib/study/period-filter";
import { weekStart } from "@/lib/study/period";
import { addDays, formatBR, formatMinutes, todayISO } from "@/lib/dates";
import { METHOD_LABEL } from "@/lib/study/labels";
import { Stat, StatGroup } from "@/components/stat";
import { BarChart, ChartCard, HBarChart } from "@/components/charts";
import { ProgressBar } from "@/components/ui";
import { ApplySuggestions, PrintButton } from "./client";

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v.toFixed(1).replace(".", ",")}%`);
const LEVEL = { forte: "Forte", mediana: "Mediana", fraca: "Fraca" } as Record<string, string>;
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

type SP = Promise<Record<string, string | undefined>>;

export default async function RelatoriosPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tab = sp.aba === "semanal" ? "semanal" : "periodo";
  const today = todayISO();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Relatórios</h1>
          <p className="text-sm text-ink-soft">Tudo calculado só com o que foi realizado e registrado. Nada planejado entra como feito.</p>
        </div>
      </div>
      <nav className="no-print flex flex-wrap gap-1" aria-label="Tipo de relatório">
        {[["periodo", "Por período"], ["semanal", "Estratégico semanal"]].map(([k, l]) => (
          <Link key={k} href={`/relatorios?aba=${k}`} className={tab === k ? "tab tab-active" : "tab"} aria-current={tab === k ? "page" : undefined}>
            {l}
          </Link>
        ))}
      </nav>
      {tab === "periodo" ? <PeriodReport sp={sp} today={today} /> : <WeeklyReport sp={sp} today={today} />}
    </div>
  );
}

async function PeriodReport({ sp, today }: { sp: Record<string, string | undefined>; today: string }) {
  const db = getDb();
  const custom = parseRange(sp.de, sp.ate);
  const p = parsePeriod(sp.periodo, "30d", today);
  const range = custom ?? p.range ?? { from: "2000-01-01", to: today };
  const rep = await getReport(db, range, today);
  const label = custom ? "Período personalizado" : PERIOD_OPTIONS[p.key];
  return (
    <>
      <form className="no-print card flex flex-wrap items-end gap-3 p-3" action="/relatorios" aria-label="Período do relatório">
        <input type="hidden" name="aba" value="periodo" />
        <label className="text-xs text-ink-soft">
          Período rápido
          <select name="periodo" className="select mt-1 block" defaultValue={custom ? "" : p.key}>
            {custom && <option value="">Personalizado</option>}
            {Object.entries(PERIOD_OPTIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <span className="pb-2 text-xs text-ink-soft">ou</span>
        <label className="text-xs text-ink-soft">De<input type="date" name="de" className="input mt-1 block" defaultValue={custom?.from ?? ""} max={today} /></label>
        <label className="text-xs text-ink-soft">Até<input type="date" name="ate" className="input mt-1 block" defaultValue={custom?.to ?? ""} max={today} /></label>
        <button className="btn-ghost">Gerar</button>
        <div className="ml-auto flex flex-wrap gap-2">
          <a className="btn-ghost" href={`/api/relatorio?de=${range.from}&ate=${range.to}`} download><Download size={15} /> Exportar CSV</a>
          <PrintButton />
        </div>
      </form>
      <p className="text-sm">
        <strong>{label}:</strong> {formatBR(range.from)} a {formatBR(range.to)} ({rep.days} {rep.days === 1 ? "dia" : "dias"})
      </p>
      <ReportBody rep={rep} />
    </>
  );
}

function ReportBody({ rep }: { rep: Report }) {
  const s = rep.schedule;
  const done = s.total ? (s.done / s.total) * 100 : null;
  return (
    <div className="space-y-6">
      <StatGroup title="Resumo">
        <Stat label="Horas estudadas" value={formatMinutes(rep.hours.totalMin)} detail={`${rep.hours.studiedDays} ${rep.hours.studiedDays === 1 ? "dia" : "dias"} com estudo`} empty={!rep.hours.totalMin} />
        <Stat label="Média diária" value={rep.hours.dailyAvgMin === null ? "—" : formatMinutes(rep.hours.dailyAvgMin)} detail="sobre todos os dias do período" empty={!rep.hours.totalMin} />
        <Stat label="Questões" value={rep.questions.total} detail={rep.questions.total ? `${rep.questions.correct} acertos` : "nenhuma registrada"} empty={!rep.questions.total} />
        <Stat label="Acerto geral" value={pct(rep.questions.accuracy)} empty={rep.questions.accuracy === null} />
        <Stat label="Erros no caderno" value={rep.errors.total} empty={!rep.errors.total} />
        <Stat label="Revisões feitas" value={rep.reviews.done} detail={`${rep.reviews.late} atrasada(s) · ${rep.reviews.pending} a fazer`} />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Produtividade semanal"
          subtitle="Horas realizadas por semana"
          empty={!rep.weeks.some((w) => w.minutes) ? "Sem horas registradas no período." : null}
          table={{ head: ["Semana de", "Horas"], rows: rep.weeks.map((w) => [formatBR(w.week), formatMinutes(w.minutes)]) }}
        >
          <BarChart data={rep.weeks.map((w) => ({ key: w.week, label: formatBR(w.week).slice(0, 5), value: w.minutes / 60, tip: `Semana de ${formatBR(w.week)}: ${formatMinutes(w.minutes)}` }))} unit="h" labelEvery={rep.weeks.length > 10 ? 2 : 1} />
        </ChartCard>
        <ChartCard
          title="Evolução mensal"
          subtitle="Horas por mês (últimos 6 meses até o fim do período)"
          empty={!rep.monthly.some((m) => m.minutes) ? "Sem horas nos últimos 6 meses." : null}
          table={{ head: ["Mês", "Horas", "Questões", "Acerto"], rows: rep.monthly.map((m) => [`${MONTHS[Number(m.month.slice(5, 7)) - 1]}/${m.month.slice(0, 4)}`, formatMinutes(m.minutes), m.questions, pct(m.accuracy)]) }}
        >
          <BarChart data={rep.monthly.map((m) => ({ key: m.month, label: MONTHS[Number(m.month.slice(5, 7)) - 1], value: m.minutes / 60, tip: `${formatMinutes(m.minutes)} · ${m.questions} questões · acerto ${pct(m.accuracy)}` }))} unit="h" />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Horas por disciplina"
          subtitle="Só as estudadas no período"
          empty={!rep.studied.length ? "Nenhuma disciplina estudada no período." : null}
          table={{ head: ["Disciplina", "Horas", "Questões", "Acerto"], rows: rep.studied.map((d) => [d.name, formatMinutes(d.minutes), d.questions, pct(d.accuracy)]) }}
        >
          <HBarChart data={rep.studied.map((d) => ({ key: d.id, label: d.name, value: d.minutes / 60, tip: formatMinutes(d.minutes) }))} unit="h" />
        </ChartCard>
        <section className="card">
          <h2 className="text-sm font-semibold">Disciplinas fortes, medianas e fracas</h2>
          <p className="mb-3 text-xs text-ink-soft">Pelo acerto em questões. Forte ≥ 75%, mediana ≥ 60%, fraca abaixo disso. Só entram disciplinas com {MIN_Q} questões ou mais.</p>
          {rep.strength.length ? (
            <ul className="divide-y divide-line text-sm">
              {rep.strength.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="min-w-0 truncate">{d.name}</span>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">
                    {pct(d.accuracy)} <span className="text-xs text-ink-soft">({d.questions})</span>
                    <span className={`badge ${d.level === "forte" ? "bg-ok/10 text-ok" : d.level === "fraca" ? "bg-bad/10 text-bad" : "bg-muted"}`}>{LEVEL[d.level]}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Ainda não há questões suficientes para classificar.</p>
          )}
          {rep.neglected.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Negligenciadas (no plano, sem horas no período)</h3>
              <p className="mt-1 text-sm">{rep.neglected.map((d) => d.name).join(", ")}</p>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Cronograma: planejado x realizado</h2>
          {s.total ? (
            <>
              <ProgressBar value={done} label="Atividades concluídas" />
              <p className="mt-1 text-xs text-ink-soft">{s.done} de {s.total} atividades concluídas ({pct(done)})</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-ink-soft">Não realizadas</dt><dd className="tabular-nums">{s.notDone}</dd></div>
                <div><dt className="text-xs text-ink-soft">Atrasadas</dt><dd className="tabular-nums">{s.late}</dd></div>
                <div><dt className="text-xs text-ink-soft">Em aberto</dt><dd className="tabular-nums">{s.open}</dd></div>
                <div><dt className="text-xs text-ink-soft">Reprogramadas</dt><dd className="tabular-nums">{s.rescheduled}</dd></div>
                <div><dt className="text-xs text-ink-soft">Tempo planejado</dt><dd className="tabular-nums">{formatMinutes(s.plannedMin)}</dd></div>
                <div><dt className="text-xs text-ink-soft">Tempo realizado</dt><dd className="tabular-nums">{formatMinutes(s.realizedMin)}</dd></div>
              </dl>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Nenhuma atividade planejada no período.</p>
          )}
        </section>
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Progresso por cargo (assuntos estudados)</h2>
          {[["Técnico Judiciário", rep.tracks.tecnico, rep.tracks.minutes.tecnico], ["Analista Judiciário", rep.tracks.analista, rep.tracks.minutes.analista], ["Núcleo comum", rep.tracks.nucleo, rep.tracks.minutes.ambos]].map(([n, t, m]) => {
            const tt = t as Report["tracks"]["tecnico"];
            return (
              <div key={n as string} className="mb-3">
                <div className="flex justify-between text-sm"><span>{n as string}</span><span className="tabular-nums">{tt.total ? `${tt.done}/${tt.total} · ${pct(tt.pct)}` : "sem assuntos"}</span></div>
                <ProgressBar value={tt.pct} label={n as string} />
                <p className="mt-0.5 text-xs text-ink-soft">{formatMinutes(m as number)} estudadas no período</p>
              </div>
            );
          })}
          <p className="text-xs text-ink-soft">Os assuntos do núcleo comum contam para os dois cargos.</p>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Assuntos com mais erros</h2>
          {rep.errors.topics.length ? (
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {rep.errors.topics.map((t, i) => (
                <li key={i}>{t.topic} <span className="text-xs text-ink-soft">· {t.discipline ?? "—"} · {t.n} erro(s){t.rec ? `, ${t.rec} reincidência(s)` : ""}</span></li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-soft">Nenhum erro com assunto informado no período.</p>
          )}
        </section>
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Cumprimento das metas</h2>
          {rep.goals.length ? (
            <ul className="divide-y divide-line text-sm">
              {rep.goals.map((g) => (
                <li key={g.goal.id} className="flex justify-between gap-2 py-1.5">
                  <span>{g.label}</span>
                  <span className="tabular-nums">{g.evaluated ? `${g.met} de ${g.evaluated} período(s)` : "sem dados"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Nenhuma meta ativa. <Link href="/metas" className="underline">Criar metas</Link></p>
          )}
        </section>
      </div>
    </div>
  );
}

async function WeeklyReport({ sp, today }: { sp: Record<string, string | undefined>; today: string }) {
  const db = getDb();
  const cur = weekStart(today);
  const monday = sp.semana && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? weekStart(sp.semana) : addDays(cur, -7);
  const w = await weeklyStrategic(db, monday, today);
  const prev = addDays(monday, -7), next = addDays(monday, 7);
  const r = w.rep;
  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link className="btn-ghost" href={`/relatorios?aba=semanal&semana=${prev}`}>← Semana anterior</Link>
        {next <= cur && <Link className="btn-ghost" href={`/relatorios?aba=semanal&semana=${next}`}>Próxima semana →</Link>}
        <div className="ml-auto flex gap-2">
          <a className="btn-ghost" href={`/api/relatorio?de=${monday}&ate=${addDays(monday, 6)}`} download><Download size={15} /> Exportar CSV</a>
          <PrintButton />
        </div>
      </div>
      <p className="text-sm"><strong>Semana de {formatBR(monday)} a {formatBR(addDays(monday, 6))}</strong>{monday === cur ? " (em andamento)" : ""}</p>

      {!w.enoughData && <p className="card text-sm text-ink-soft">Nenhuma hora ou questão registrada nesta semana. O relatório fica completo quando houver registros.</p>}

      <StatGroup title="O que foi feito">
        <Stat label="Horas estudadas" value={formatMinutes(r.hours.totalMin)} empty={!r.hours.totalMin} />
        <Stat label="Questões" value={r.questions.total} detail={r.questions.total ? `acerto ${pct(r.questions.accuracy)}` : undefined} empty={!r.questions.total} />
        <Stat label="Revisões feitas" value={r.reviews.done} />
        <Stat label="Atividades concluídas" value={`${r.schedule.done}/${r.schedule.total}`} empty={!r.schedule.total} />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Disciplinas</h2>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-xs text-ink-soft">Estudadas</dt><dd>{r.studied.length ? r.studied.map((d) => `${d.name} (${formatMinutes(d.minutes)})`).join(", ") : "nenhuma"}</dd></div>
            <div><dt className="text-xs text-ink-soft">Não estudadas (no plano)</dt><dd>{r.neglected.length ? r.neglected.map((d) => d.name).join(", ") : "nenhuma"}</dd></div>
            <div><dt className="text-xs text-ink-soft">Melhor desempenho</dt><dd>{r.best ? `${r.best.name} · ${pct(r.best.accuracy)}` : `— (mínimo de ${MIN_Q} questões)`}</dd></div>
            <div><dt className="text-xs text-ink-soft">Pior desempenho</dt><dd>{r.worst ? `${r.worst.name} · ${pct(r.worst.accuracy)}` : "—"}</dd></div>
          </dl>
        </section>
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold">Conteúdos que precisam de reforço</h2>
          {w.reinforce.length ? (
            <ul className="space-y-1 text-sm">
              {w.reinforce.map((t, i) => <li key={i}>{t.topic} <span className="text-xs text-ink-soft">· {t.discipline ?? "—"} · {t.why}</span></li>)}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Nenhum assunto apontado: não há erros com assunto informado, revisões atrasadas nem assuntos com domínio baixo.</p>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className="mb-2 text-sm font-semibold">Pendências ({w.pending.length})</h2>
        {w.pending.length ? (
          <ul className="divide-y divide-line text-sm">
            {w.pending.slice(0, 15).map((a) => (
              <li key={a.id} className="flex justify-between gap-2 py-1.5">
                <span className="min-w-0">{a.disciplineName ?? a.subtopic ?? "Atividade"}{a.topicName ? ` — ${a.topicName}` : ""}{a.method ? ` · ${METHOD_LABEL[a.method as keyof typeof METHOD_LABEL] ?? a.method}` : ""}</span>
                <span className={`shrink-0 text-xs ${a.late ? "text-bad" : "text-ink-soft"}`}>{formatBR(a.date)}{a.late ? " · atrasada" : ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">Nenhuma pendência.</p>
        )}
        {w.pending.length > 15 && <p className="mt-2 text-xs text-ink-soft">E mais {w.pending.length - 15}. <Link className="underline" href="/cronograma?view=lista">Ver no cronograma</Link></p>}
      </section>

      <section className="card">
        <h2 className="text-sm font-semibold">Sugestão para a semana de {formatBR(w.nextMonday)}</h2>
        <p className="mb-3 text-xs text-ink-soft">Reforço das disciplinas fracas e das que ficaram sem estudo, nos dias com menos carga (os dias de descanso ficam de fora). Nada é alterado até você confirmar.</p>
        {w.applied.length > 0 && (
          <div className="mb-3 rounded-lg bg-ok/10 px-3 py-2 text-sm">
            <p className="font-medium text-ok">Já incluídas no cronograma:</p>
            <ul className="mt-1 text-xs">
              {w.applied.map((a) => <li key={a.id}>{formatBR(a.date)} · {a.disciplineName ?? "—"} · {formatMinutes(a.plannedMin)}</li>)}
            </ul>
          </div>
        )}
        {w.suggestions.length ? (
          <>
            <ul className="mb-3 divide-y divide-line text-sm">
              {w.suggestions.map((s, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-2 py-1.5">
                  <span>{formatBR(s.date)} · {s.disciplineName} · {METHOD_LABEL[s.method]} · {formatMinutes(s.minutes)}</span>
                  <span className="text-xs text-ink-soft">{s.reason}</span>
                </li>
              ))}
            </ul>
            <div className="no-print"><ApplySuggestions monday={monday} count={w.suggestions.length} /></div>
          </>
        ) : (
          !w.applied.length && <p className="text-sm text-ink-soft">Sem sugestões: nenhuma disciplina fraca (com {MIN_Q}+ questões) ou esquecida nesta semana.</p>
        )}
      </section>
    </div>
  );
}
