import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { errorBoards, errorInsights, listErrors, type ErrorFilters } from "@/lib/study/errorbook";
import { parsePeriod, PERIOD_OPTIONS } from "@/lib/study/period-filter";
import { ERROR_REASON_LABEL } from "@/lib/study/labels";
import { Stat, StatGroup } from "@/components/stat";
import { ChartCard, HBarChart } from "@/components/charts";
import { FilterBar, FilterInput, FilterSelect } from "@/components/filter-bar";
import { ErrorButton } from "@/components/error-form";
import { ErrorCard } from "./error-card";

type SP = { q?: string; periodo?: string; disciplina?: string; assunto?: string; banca?: string; concurso?: string; motivo?: string; revisado?: string };

export default async function CadernoPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { key, range } = parsePeriod(sp.periodo, "tudo");
  const f: ErrorFilters = {
    q: sp.q?.trim() || null,
    disciplineId: sp.disciplina || null,
    topicId: sp.assunto || null,
    board: sp.banca || null,
    contestId: sp.concurso || null,
    reason: sp.motivo || null,
    reviewed: sp.revisado === "sim" || sp.revisado === "nao" ? sp.revisado : null,
    range,
  };
  const db = getDb();
  const [catalog, rows, ins, boards] = await Promise.all([getCatalog(db), listErrors(db, f), errorInsights(db, f), errorBoards(db)]);
  const filtered = Object.entries(f).some(([k, v]) => k !== "range" && v) || key !== "tudo";
  const topReason = ins.reasons.find((r) => r.reason);
  const discTopics = f.disciplineId ? catalog.topics.filter((t) => t.disciplineId === f.disciplineId) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Caderno de erros</h1>
          <p className="text-sm text-ink-soft">Registre por que errou para não repetir. O caderno não soma no total de questões — esse número vem do registro de questões.</p>
        </div>
        <ErrorButton catalog={catalog} label="+ Novo erro" />
      </div>

      <FilterBar action="/caderno-de-erros" clearHref={filtered ? "/caderno-de-erros" : undefined}>
        <FilterInput name="q" label="Pesquisar" value={sp.q} placeholder="enunciado, artigo, nota…" />
        <FilterSelect name="periodo" label="Período" value={key} options={Object.entries(PERIOD_OPTIONS)} />
        <FilterSelect name="disciplina" label="Disciplina" value={sp.disciplina ?? ""} options={[["", "Todas"], ...catalog.disciplines.map((d) => [d.id, d.name] as [string, string])]} />
        {discTopics.length > 0 && (
          <FilterSelect name="assunto" label="Assunto" value={sp.assunto ?? ""} options={[["", "Todos"], ...discTopics.map((t) => [t.id, t.name] as [string, string])]} />
        )}
        <FilterSelect name="banca" label="Banca" value={sp.banca ?? ""} options={[["", "Todas"], ...boards.map((b) => [b, b] as [string, string])]} />
        <FilterSelect name="concurso" label="Concurso" value={sp.concurso ?? ""} options={[["", "Todos"], ...catalog.contests.map((x) => [x.id, x.name] as [string, string])]} />
        <FilterSelect name="motivo" label="Motivo" value={sp.motivo ?? ""} options={[["", "Todos"], ...Object.entries(ERROR_REASON_LABEL)]} />
        <FilterSelect name="revisado" label="Situação" value={sp.revisado ?? ""} options={[["", "Todos"], ["nao", "Não revisados"], ["sim", "Revisados"]]} />
      </FilterBar>

      <StatGroup title={filtered ? "Com os filtros aplicados" : "Visão geral"}>
        <Stat label="Erros registrados" value={ins.total} empty={!ins.total} />
        <Stat label="Não revisados" value={ins.open} empty={!ins.open} />
        <Stat label="Reincidências" value={ins.recurrences} detail="vezes que errou de novo a mesma questão" empty={!ins.recurrences} />
        <Stat label="Maior dificuldade" value={<span className="text-base">{topReason?.reason ? ERROR_REASON_LABEL[topReason.reason] : "—"}</span>} detail={topReason ? `${topReason.n} erro(s)` : "informe o motivo ao registrar"} empty={!topReason} />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-1">
          <h2 className="mb-1 text-sm font-semibold">Assuntos com mais erros</h2>
          <p className="mb-3 text-xs text-ink-soft">Erros + reincidências.</p>
          {ins.topics.length ? (
            <ol className="space-y-2 text-sm">
              {ins.topics.map((t, i) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate"><span className="text-ink-soft tabular-nums">{i + 1}.</span> {t.topic} <span className="text-ink-soft">· {t.discipline}</span></span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-soft">{t.n}{t.rec ? ` + ${t.rec} reinc.` : ""}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-soft">Informe o assunto ao registrar o erro para montar o ranking.</p>
          )}
        </section>
        <div className="lg:col-span-2">
          <ChartCard
            title="Motivos dos erros"
            empty={!ins.reasons.some((r) => r.reason) ? "Nenhum erro com motivo informado." : null}
            table={{ head: ["Motivo", "Erros"], rows: ins.reasons.map((r) => [r.reason ? ERROR_REASON_LABEL[r.reason] : "Não informado", r.n]) }}
          >
            <HBarChart data={ins.reasons.filter((r) => r.reason).map((r) => ({ key: r.reason!, label: ERROR_REASON_LABEL[r.reason!], value: r.n }))} digits={0} />
          </ChartCard>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">{rows.length >= 200 ? "200 erros mais recentes" : `${rows.length} erro(s)`}</h2>
        {rows.length ? rows.map((r) => <ErrorCard key={r.e.id} row={r} catalog={catalog} />) : (
          <p className="card text-sm text-ink-soft">{filtered ? "Nenhum erro com esses filtros." : "O caderno está vazio. Adicione um erro aqui ou envie as erradas a partir do registro de questões."}</p>
        )}
      </section>
    </div>
  );
}
