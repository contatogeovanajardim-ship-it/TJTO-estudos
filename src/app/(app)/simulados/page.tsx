import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { listMocks, mockInsights } from "@/lib/study/mocks";
import { formatBR, formatMinutes } from "@/lib/dates";
import { Stat, StatGroup } from "@/components/stat";
import { ChartCard, HBarChart, LineChart } from "@/components/charts";
import { MockActions, MockButton } from "./forms";

const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "—" : `${v.toFixed(d).replace(".", ",")}%`);

export default async function SimuladosPage() {
  const db = getDb();
  const [catalog, mocks, templates, ins] = await Promise.all([getCatalog(db), listMocks(db), listMocks(db, true), mockInsights(db)]);
  const dn = new Map(catalog.disciplines.map((d) => [d.id, d.name]));
  const diff = ins.last?.accuracy != null && ins.prev?.accuracy != null ? ins.last.accuracy - ins.prev.accuracy : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Simulados e provas</h1>
          <p className="text-sm text-ink-soft">Cada simulado entra uma vez no desempenho de questões. Questões em branco contam como erradas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MockButton catalog={catalog} template label="+ Novo modelo" className="btn-ghost" />
          <MockButton catalog={catalog} label="+ Registrar simulado" />
        </div>
      </div>

      <StatGroup title="Resumo">
        <Stat label="Simulados feitos" value={ins.count} empty={!ins.count} />
        <Stat label="Média de acerto" value={pct(ins.avg)} empty={ins.avg === null} />
        <Stat
          label="Último simulado"
          value={pct(ins.last?.accuracy)}
          detail={ins.last ? `${ins.last.m.name} · ${formatBR(ins.last.m.date)}` : "nenhum registrado"}
          trend={diff === null ? null : { text: `${Math.abs(diff).toFixed(1).replace(".", ",")} p.p. vs anterior`, dir: diff > 0.05 ? "up" : diff < -0.05 ? "down" : "flat" }}
          empty={!ins.last}
        />
        <Stat label="Maior dificuldade" value={<span className="text-base">{ins.byDiscipline[0]?.name ?? "—"}</span>} detail={ins.byDiscipline[0] ? `${pct(ins.byDiscipline[0].accuracy)} em ${ins.byDiscipline[0].questions} questões` : "informe a distribuição por disciplina"} empty={!ins.byDiscipline.length} />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Evolução do acerto"
          subtitle="Em ordem de data"
          empty={ins.evolution.length < 2 ? "O gráfico aparece a partir do segundo simulado." : null}
          table={{ head: ["Data", "Simulado", "Acerto", "Nota"], rows: ins.evolution.map((e) => [formatBR(e.date), e.name, pct(e.accuracy), e.score ?? "—"]) }}
        >
          <LineChart data={ins.evolution.map((e) => ({ key: e.id, label: formatBR(e.date).slice(0, 5), value: e.accuracy, tip: `${e.name}\n${formatBR(e.date)} · ${pct(e.accuracy)}${e.score !== null ? ` · nota ${e.score}` : ""}` }))} unit="%" max={100} />
        </ChartCard>
        <ChartCard
          title="Acerto por disciplina nos simulados"
          subtitle="Soma de todos os simulados com distribuição · menor acerto primeiro"
          empty={!ins.byDiscipline.length ? "Informe a distribuição por disciplina ao registrar os simulados." : null}
          table={{ head: ["Disciplina", "Questões", "Acerto"], rows: ins.byDiscipline.map((d) => [d.name, d.questions, pct(d.accuracy)]) }}
        >
          <HBarChart data={ins.byDiscipline.map((d) => ({ key: d.id, label: d.name, value: d.accuracy, tip: `${d.questions} questões` }))} unit="%" max={100} digits={0} />
        </ChartCard>
      </div>

      <section className="card overflow-x-auto p-0">
        <h2 className="px-4 pt-4 text-sm font-semibold">Histórico</h2>
        {mocks.length ? (
          <table className="mt-2 w-full min-w-[820px] text-sm">
            <thead className="bg-muted text-left text-xs text-ink-soft">
              <tr>
                <th className="px-3 py-2">Data</th><th className="px-3 py-2">Simulado</th><th className="px-3 py-2">Banca</th>
                <th className="px-3 py-2 text-right">Acertos</th><th className="px-3 py-2 text-right">%</th><th className="px-3 py-2 text-right">Nota</th>
                <th className="px-3 py-2 text-right">Tempo</th><th className="px-3 py-2">Caderno</th><th className="px-3 py-2">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {mocks.map((r) => (
                <tr key={r.m.id} data-testid="mock-row">
                  <td className="px-3 py-2 tabular-nums">{formatBR(r.m.date)}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{r.m.name}</div>
                    <div className="text-xs text-ink-soft">{[r.contest, r.position].filter(Boolean).join(" · ")}</div>
                    {r.dist.length > 0 && <div className="mt-0.5 text-xs text-ink-soft">{r.dist.map((d) => `${dn.get(d.disciplineId) ?? "—"} ${d.correct}/${d.questions}`).join(" · ")}</div>}
                  </td>
                  <td className="px-3 py-2">{r.m.board ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.m.correct}/{r.m.totalQuestions}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(r.accuracy)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.m.score ?? "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.m.timeUsedMin ? `${formatMinutes(r.m.timeUsedMin)}${r.m.durationMin ? ` de ${formatMinutes(r.m.durationMin)}` : ""}` : "—"}</td>
                  <td className="px-3 py-2 text-xs text-ink-soft tabular-nums">{r.m.wrong ? `${r.inErrorBook} de ${r.m.wrong}` : "—"}</td>
                  <td className="px-3 py-2"><MockActions row={r} catalog={catalog} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-4 text-sm text-ink-soft">Nenhum simulado registrado ainda.</p>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-soft">Modelos</h2>
        <p className="mb-3 text-sm text-ink-soft">
          Monte modelos com a distribuição de disciplinas e o tempo de prova para repetir simulados. O sistema não traz distribuição pronta: a do TJTO 2022 só deve ser cadastrada a partir do edital/prova oficial, e o próximo concurso ainda não tem edital.
        </p>
        {templates.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {templates.map((r) => (
              <div key={r.m.id} className="card p-4" data-testid="mock-template">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{r.m.name}</div>
                    <div className="text-xs text-ink-soft">{[r.contest, r.position, r.m.board].filter(Boolean).join(" · ") || "Sem concurso"}</div>
                  </div>
                  <MockActions row={r} catalog={catalog} />
                </div>
                {r.historical && <span className="badge mt-2 bg-warn/10 text-warn">Referência histórica — não confirmada para o próximo edital</span>}
                <p className="mt-2 text-sm">{r.m.totalQuestions} questões{r.m.durationMin ? ` · ${formatMinutes(r.m.durationMin)}` : ""}</p>
                {r.dist.length > 0 && <ul className="mt-1 text-xs text-ink-soft">{r.dist.map((d) => <li key={d.disciplineId}>{dn.get(d.disciplineId) ?? "—"}: {d.questions}</li>)}</ul>}
              </div>
            ))}
          </div>
        ) : (
          <p className="card text-sm text-ink-soft">Nenhum modelo ainda.</p>
        )}
      </section>
    </div>
  );
}
