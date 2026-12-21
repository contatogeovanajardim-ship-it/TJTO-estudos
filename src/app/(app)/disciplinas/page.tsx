import Link from "next/link";
import { getDb } from "@/db";
import { listDisciplines, minutesByDiscipline, topicsWithStats } from "@/lib/study/disciplines";
import { formatMinutes } from "@/lib/dates";
import { ProgressBar } from "@/components/ui";
import { DisciplineButton } from "./forms";

export default async function DisciplinasPage() {
  const db = getDb();
  const [discs, topics, mins] = await Promise.all([listDisciplines(db), topicsWithStats(db), minutesByDiscipline(db)]);
  const DONE = new Set(["estudado", "em_revisao", "dominado"]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Disciplinas</h1>
          <p className="text-sm text-ink-soft">Biblioteca de disciplinas, assuntos e subassuntos. O progresso vem do status de cada assunto.</p>
        </div>
        <DisciplineButton />
      </div>
      {discs.length === 0 ? (
        <div className="card text-sm text-ink-soft">Nenhuma disciplina cadastrada. Use “Nova disciplina” para começar.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {discs.map((d) => {
            const ts = topics.filter((t) => t.disciplineId === d.id);
            const done = ts.filter((t) => DONE.has(t.status)).length;
            const pct = ts.length ? (done / ts.length) * 100 : null;
            const q = ts.reduce((a, t) => a + t.questions, 0);
            return (
              <Link key={d.id} href={`/disciplinas/${d.id}`} className="card block transition-colors hover:border-accent/40">
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                  <span className="truncate font-medium">{d.name}</span>
                </div>
                <ProgressBar value={pct} label={`Progresso de ${d.name}`} />
                <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-ink-soft">
                  <span>{ts.length ? `${done} de ${ts.length} assuntos concluídos` : "Sem assuntos cadastrados"}</span>
                  <span>{formatMinutes(mins.get(d.id) ?? 0)} estudadas · {q} questões</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
