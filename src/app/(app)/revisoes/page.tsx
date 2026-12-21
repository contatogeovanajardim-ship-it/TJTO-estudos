import Link from "next/link";
import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { listReviews, reviewCounts, reviewQueue, reviewIntervals } from "@/lib/study/reviews";
import { addDays, formatBR, todayISO } from "@/lib/dates";
import { Stat, StatGroup } from "@/components/stat";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { NewReviewButton, ReviewList } from "./forms";

const TABS = [
  ["fila", "Fila de hoje"],
  ["proximas", "Próximas"],
  ["historico", "Histórico"],
] as const;
type SP = { aba?: string; disciplina?: string };

export default async function RevisoesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tab = (TABS.find(([k]) => k === sp.aba)?.[0] ?? "fila") as (typeof TABS)[number][0];
  const today = todayISO();
  const db = getDb();
  const disciplineId = sp.disciplina || null;
  const [catalog, counts, intervals] = await Promise.all([getCatalog(db), reviewCounts(db, today), reviewIntervals(db)]);
  const queue = tab === "fila" ? (await reviewQueue(db, today)).filter((x) => !disciplineId || x.r.disciplineId === disciplineId) : [];
  const upcoming = tab === "proximas" ? await listReviews(db, { status: "pendente", disciplineId, range: { from: addDays(today, 1), to: "9999-12-31" } }, today) : [];
  const history = tab === "historico" ? (await listReviews(db, { disciplineId }, today)).filter((x) => x.r.status !== "pendente").sort((a, b) => (b.r.doneOn ?? b.r.dueDate).localeCompare(a.r.doneOn ?? a.r.dueDate)) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Revisões</h1>
          <p className="text-sm text-ink-soft">
            Ao concluir um assunto, as revisões são programadas sozinhas em {intervals.map((i) => i.label).join(", ")} (mude em <Link href="/configuracoes" className="underline">Configurações</Link>).
          </p>
        </div>
        <NewReviewButton catalog={catalog} />
      </div>

      <StatGroup title="Situação">
        <Stat label="Para hoje" value={counts.today} empty={!counts.today} />
        <Stat label="Atrasadas" value={counts.late} detail={counts.late ? "aparecem primeiro na fila" : "em dia"} empty={!counts.late} />
        <Stat label="Próximas" value={counts.upcoming} empty={!counts.upcoming} />
        <Stat label="Feitas nos últimos 7 dias" value={counts.done7} empty={!counts.done7} />
      </StatGroup>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Abas de revisões">
          {TABS.map(([k, l]) => (
            <Link key={k} href={`/revisoes?aba=${k}${disciplineId ? `&disciplina=${disciplineId}` : ""}`} className={k === tab ? "tab tab-active" : "tab"} aria-current={k === tab ? "page" : undefined}>{l}</Link>
          ))}
        </nav>
        <FilterBar action="/revisoes">
          <input type="hidden" name="aba" value={tab} />
          <FilterSelect name="disciplina" label="Disciplina" value={sp.disciplina ?? ""} options={[["", "Todas"], ...catalog.disciplines.map((d) => [d.id, d.name] as [string, string])]} />
        </FilterBar>
      </div>

      {tab === "fila" && (
        <>
          <p className="text-xs text-ink-soft">Ordem: 1) atrasadas · 2) domínio baixo · 3) muitos erros no caderno · 4) assuntos prioritários · 5) periódicas.</p>
          <ReviewList items={queue.map((x) => ({ ...x, reason: x.reason }))} catalog={catalog} today={today} empty="Nenhuma revisão para hoje. Quando você concluir assuntos, as revisões aparecem aqui." />
        </>
      )}
      {tab === "proximas" && <ReviewList items={upcoming} catalog={catalog} today={today} empty="Nenhuma revisão programada para os próximos dias." />}
      {tab === "historico" && <ReviewList items={history} catalog={catalog} today={today} history empty={`Nenhuma revisão concluída, reagendada ou cancelada até ${formatBR(today)}.`} />}
    </div>
  );
}
