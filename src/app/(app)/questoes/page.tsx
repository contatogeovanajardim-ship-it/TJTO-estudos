import Link from "next/link";
import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { listQuestionLogs, questionStats, type QFilters } from "@/lib/study/questions";
import { parsePeriod, PERIOD_OPTIONS } from "@/lib/study/period-filter";
import { formatBR, formatMinutes, todayISO } from "@/lib/dates";
import { MASTERY_LABEL, TRACK_LABEL } from "@/lib/study/labels";
import { MONTHS_SHORT } from "@/lib/study/period";
import { Stat, StatGroup } from "@/components/stat";
import { BarChart, ChartCard, HBarChart, LineChart } from "@/components/charts";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { QuestionButton, QuestionRowActions } from "./forms";

type SP = { periodo?: string; disciplina?: string; banca?: string; concurso?: string; cargo?: string };
const pct = (v: number | null | undefined, d = 0) => (v === null || v === undefined ? "—" : `${v.toFixed(d).replace(".", ",")}%`);
const dd = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

export default async function QuestoesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayISO();
  const { key, range } = parsePeriod(sp.periodo, "30d", today);
  const f: QFilters = {
    disciplineId: sp.disciplina || null,
    board: sp.banca || null,
    contestId: sp.concurso || null,
    track: sp.cargo === "tecnico" || sp.cargo === "analista" ? sp.cargo : null,
  };
  const db = getDb();
  const [catalog, st, logs] = await Promise.all([getCatalog(db), questionStats(db, f, range, today), listQuestionLogs(db, f, range)]);
  const c = st.cur, p = st.prev;
  const diff = c.accuracy !== null && p?.accuracy !== null && p?.accuracy !== undefined ? c.accuracy - p.accuracy : null;
  const filtered = !!(f.disciplineId || f.board || f.contestId || f.track);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Questões</h1>
          <p className="text-sm text-ink-soft">Os totais e o % de acertos do sistema saem só destes registros (os simulados entram aqui automaticamente).</p>
        </div>
        <QuestionButton catalog={catalog} boards={st.boards} />
      </div>

      <FilterBar action="/questoes" clearHref={filtered || key !== "30d" ? "/questoes" : undefined}>
        <FilterSelect name="periodo" label="Período" value={key} options={Object.entries(PERIOD_OPTIONS)} />
        <FilterSelect name="disciplina" label="Disciplina" value={sp.disciplina ?? ""} options={[["", "Todas"], ...catalog.disciplines.map((d) => [d.id, d.name] as [string, string])]} />
        <FilterSelect name="banca" label="Banca" value={sp.banca ?? ""} options={[["", "Todas"], ...st.boards.map((b) => [b, b] as [string, string])]} />
        <FilterSelect name="concurso" label="Concurso" value={sp.concurso ?? ""} options={[["", "Todos"], ...catalog.contests.map((x) => [x.id, x.name] as [string, string])]} />
        <FilterSelect name="cargo" label="Cargo" value={sp.cargo ?? ""} options={[["", "Todos"], ["tecnico", "Técnico Judiciário"], ["analista", "Analista Judiciário"]]} />
      </FilterBar>

      <StatGroup title={PERIOD_OPTIONS[key]}>
        <Stat label="Questões resolvidas" value={c.total} detail={c.total ? `${c.correct} certas · ${c.wrong} erradas` : "nenhum registro no período"} empty={!c.total} />
        <Stat
          label="Taxa de acerto"
          value={pct(c.accuracy, 1)}
          trend={diff === null ? null : { text: `${Math.abs(diff).toFixed(1).replace(".", ",")} p.p. vs período anterior`, dir: diff > 0.05 ? "up" : diff < -0.05 ? "down" : "flat" }}
          detail={p && st.prevRange ? `anterior: ${pct(p.accuracy, 1)} (${formatBR(st.prevRange.from)} a ${formatBR(st.prevRange.to)})` : undefined}
          empty={c.accuracy === null}
        />
        <Stat label="Tempo registrado" value={c.timeMin ? formatMinutes(c.timeMin) : "—"} detail={c.timeMin && c.total ? `${(c.timeMin / c.total).toFixed(1).replace(".", ",")} min por questão (quando informado)` : "informe o tempo ao registrar"} empty={!c.timeMin} />
        <Stat label="Disciplinas com questões" value={st.byDiscipline.length} empty={!st.byDiscipline.length} />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Acerto por semana"
          subtitle="Últimas 12 semanas · semanas sem questões ficam em branco"
          empty={st.weekly.every((w) => w.accuracy === null) ? "Ainda não há questões nas últimas 12 semanas." : null}
          table={{ head: ["Semana de", "Questões", "Acerto"], rows: st.weekly.map((w) => [formatBR(w.week), w.total, pct(w.accuracy, 1)]) }}
        >
          <LineChart data={st.weekly.map((w) => ({ key: w.week, label: dd(w.week), value: w.accuracy, tip: `Semana de ${formatBR(w.week)}\n${w.accuracy === null ? "sem questões" : `${pct(w.accuracy, 1)} em ${w.total} questões`}` }))} unit="%" max={100} />
        </ChartCard>
        <ChartCard
          title="Questões por mês"
          subtitle="Últimos 6 meses"
          empty={st.monthly.every((m) => !m.total) ? "Ainda não há questões nos últimos 6 meses." : null}
          table={{ head: ["Mês", "Questões", "Acerto"], rows: st.monthly.map((m) => [`${MONTHS_SHORT[Number(m.month.slice(5, 7)) - 1]}/${m.month.slice(0, 4)}`, m.total, pct(m.accuracy, 1)]) }}
        >
          <BarChart data={st.monthly.map((m) => ({ key: m.month, label: MONTHS_SHORT[Number(m.month.slice(5, 7)) - 1], value: m.total, tip: `${MONTHS_SHORT[Number(m.month.slice(5, 7)) - 1]}/${m.month.slice(0, 4)}\n${m.total} questões · ${pct(m.accuracy, 1)}` }))} />
        </ChartCard>
        <ChartCard
          title="Acerto por disciplina"
          subtitle={PERIOD_OPTIONS[key]}
          empty={!st.byDiscipline.length ? "Sem questões no período." : null}
          table={{ head: ["Disciplina", "Questões", "Certas", "Acerto"], rows: st.byDiscipline.map((d) => [d.name, d.total, d.correct, pct(d.accuracy, 1)]) }}
        >
          <HBarChart data={[...st.byDiscipline].sort((a, b) => b.accuracy - a.accuracy).map((d) => ({ key: d.key, label: d.name, value: d.accuracy, tip: `${d.total} questões` }))} unit="%" max={100} digits={0} />
        </ChartCard>
        <ChartCard
          title="Acerto por banca"
          subtitle={PERIOD_OPTIONS[key]}
          empty={!st.byBoard.length ? "Sem questões no período." : null}
          table={{ head: ["Banca", "Questões", "Acerto"], rows: st.byBoard.map((d) => [d.name || "Banca não informada", d.total, pct(d.accuracy, 1)]) }}
        >
          <HBarChart data={st.byBoard.map((d) => ({ key: d.key, label: d.name || "Banca não informada", value: d.accuracy, tip: `${d.total} questões` }))} unit="%" max={100} digits={0} />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 text-sm font-semibold">Assuntos com muito erro e pouco domínio</h2>
          <p className="mb-3 text-xs text-ink-soft">Pelo menos 5 questões, 40% ou mais de erro, e domínio não informado ou baixo.</p>
          {st.weakTopics.length ? (
            <ul className="space-y-2 text-sm">
              {st.weakTopics.map((t) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">{t.name} <span className="text-ink-soft">· {t.discipline}</span></span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-soft">{pct(t.errorRate)} de erro · {t.mastery ? MASTERY_LABEL[t.mastery] : "domínio não informado"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Nenhum assunto nessa situação (ou ainda não há questões suficientes por assunto).</p>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold">Por concurso e por cargo</h2>
          {st.byContest.length ? (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-soft"><tr><th className="py-1">Recorte</th><th className="py-1 text-right">Questões</th><th className="py-1 text-right">Acerto</th></tr></thead>
              <tbody>
                {st.byContest.map((r) => <tr key={`c${r.key}`} className="border-t border-line"><td className="py-1">{r.name}</td><td className="py-1 text-right tabular-nums">{r.total}</td><td className="py-1 text-right tabular-nums">{pct(r.accuracy, 1)}</td></tr>)}
                {st.byTrack.map((r) => <tr key={`t${r.key}`} className="border-t border-line"><td className="py-1">Trilha: {TRACK_LABEL[r.key as "ambos"] ?? r.key}</td><td className="py-1 text-right tabular-nums">{r.total}</td><td className="py-1 text-right tabular-nums">{pct(r.accuracy, 1)}</td></tr>)}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-ink-soft">Sem questões no período.</p>
          )}
        </section>
      </div>

      <section className="card overflow-x-auto p-0">
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-sm font-semibold">Registros {logs.length >= 200 ? "(200 mais recentes)" : `(${logs.length})`}</h2>
        </div>
        {logs.length ? (
          <table className="mt-2 w-full min-w-[760px] text-sm">
            <thead className="bg-muted text-left text-xs text-ink-soft">
              <tr>
                <th className="px-3 py-2">Data</th>
                <th className="px-3 py-2">Disciplina / assunto</th>
                <th className="px-3 py-2">Banca</th>
                <th className="px-3 py-2 text-right">Questões</th>
                <th className="px-3 py-2 text-right">Acerto</th>
                <th className="px-3 py-2">Caderno</th>
                <th className="px-3 py-2">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((r) => (
                <tr key={r.q.id}>
                  <td className="px-3 py-2 tabular-nums">{formatBR(r.q.date)}</td>
                  <td className="px-3 py-2">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color ?? "var(--color-ink-soft)" }} aria-hidden />
                    {r.discipline ?? "Simulado (sem distribuição)"}
                    {r.topic && <span className="text-ink-soft"> — {r.topic}</span>}
                    {r.mock && <div className="text-xs text-ink-soft">do simulado <Link href="/simulados" className="underline">{r.mock}</Link></div>}
                  </td>
                  <td className="px-3 py-2">{r.q.board ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.q.correct}/{r.q.total}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(r.accuracy)}</td>
                  <td className="px-3 py-2 text-xs text-ink-soft tabular-nums">{r.q.wrong ? `${r.inErrorBook} de ${r.q.wrong} erradas` : "—"}</td>
                  <td className="px-3 py-2"><QuestionRowActions row={r} catalog={catalog} boards={st.boards} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-4 text-sm text-ink-soft">Nenhum registro {filtered ? "com esses filtros" : "no período"}. Use “Registrar questões”.</p>
        )}
      </section>
    </div>
  );
}
