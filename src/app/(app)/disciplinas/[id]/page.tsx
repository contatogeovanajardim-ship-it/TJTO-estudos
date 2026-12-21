import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getDb } from "@/db";
import { getDiscipline, topicsWithStats } from "@/lib/study/disciplines";
import { formatBR, formatMinutes } from "@/lib/dates";
import { MASTERY_LABEL, PRIORITY_LABEL, TOPIC_STATUS_LABEL, TRACK_LABEL } from "@/lib/study/labels";
import { ProgressBar } from "@/components/ui";
import { DeleteDisciplineButton, DeleteTopicButton, DisciplineButton, TopicButton, TopicStudyActions } from "../forms";

const STATUS_STYLE: Record<string, string> = {
  nao_estudado: "bg-muted text-ink-soft",
  em_andamento: "bg-accent-soft text-accent",
  estudado: "bg-accent-soft text-accent",
  em_revisao: "bg-accent-soft text-accent",
  dominado: "bg-ok/10 text-ok",
};

export default async function DisciplinaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const d = await getDiscipline(db, id);
  if (!d) notFound();
  const topics = await topicsWithStats(db, id);
  const roots = topics.filter((t) => !t.parentId);
  const DONE = new Set(["estudado", "em_revisao", "dominado"]);
  const done = topics.filter((t) => DONE.has(t.status)).length;
  const minutes = topics.reduce((a, t) => a + t.minutes, 0);

  const row = (t: (typeof topics)[number], sub = false) => (
    <tr key={t.id} className="border-t border-line align-top">
      <td className={`py-2 pr-3 ${sub ? "pl-6" : ""}`}>
        <div className="flex items-start gap-1">
          {sub && <span className="text-ink-soft">↳</span>}
          <div>
            <div className={sub ? "" : "font-medium"}>{t.name}</div>
            <div className="mt-0.5 flex flex-wrap gap-1">
              <span className="badge">{TRACK_LABEL[t.track as keyof typeof TRACK_LABEL]}</span>
              {t.priority > 0 && <span className="badge">Prioridade {PRIORITY_LABEL[t.priority].toLowerCase()}</span>}
            </div>
            {t.notes && <div className="mt-1 max-w-md text-xs text-ink-soft">{t.notes}</div>}
          </div>
        </div>
      </td>
      <td className="py-2 pr-3"><span className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[t.status]}`}>{TOPIC_STATUS_LABEL[t.status as keyof typeof TOPIC_STATUS_LABEL]}</span></td>
      <td className="py-2 pr-3 text-ink-soft">{t.mastery ? MASTERY_LABEL[t.mastery as keyof typeof MASTERY_LABEL] : "—"}</td>
      <td className="py-2 pr-3 tabular-nums">{formatMinutes(t.minutes)}</td>
      <td className="py-2 pr-3 tabular-nums">{formatBR(t.firstStudied)}</td>
      <td className="py-2 pr-3 tabular-nums">{t.reviewsDone}{t.lastReview ? <span className="text-ink-soft"> · {formatBR(t.lastReview)}</span> : ""}</td>
      <td className="py-2 pr-3 tabular-nums">{t.questions ? `${t.questions} · ${t.accuracy?.toLocaleString("pt-BR")}%` : "—"}</td>
      <td className="py-2">
        <div className="flex flex-wrap justify-end gap-0.5">
          <TopicStudyActions id={t.id} name={t.name} status={t.status} />
          {!sub && <TopicButton disciplineId={id} parentId={t.id} compact />}
          <TopicButton t={t} disciplineId={id} compact />
          <DeleteTopicButton id={t.id} name={t.name} />
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      <Link href="/disciplinas" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink"><ChevronLeft size={16} /> Disciplinas</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 rounded-full" style={{ background: d.color }} aria-hidden />
          <h1 className="h-page">{d.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <TopicButton disciplineId={id} label="Novo assunto" />
          <DisciplineButton d={d} />
          <DeleteDisciplineButton id={id} name={d.name} />
        </div>
      </div>
      {d.notes && <p className="text-sm text-ink-soft">{d.notes}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs text-ink-soft">Assuntos concluídos</div>
          <div className="mb-2 text-2xl font-semibold tabular-nums">{done}<span className="text-base font-normal text-ink-soft"> de {topics.length}</span></div>
          <ProgressBar value={topics.length ? (done / topics.length) * 100 : null} label="Progresso da disciplina" />
        </div>
        <div className="card p-4">
          <div className="text-xs text-ink-soft">Tempo estudado (em assuntos)</div>
          <div className="text-2xl font-semibold tabular-nums">{formatMinutes(minutes)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-ink-soft">Questões resolvidas</div>
          <div className="text-2xl font-semibold tabular-nums">{topics.reduce((a, t) => a + t.questions, 0)}</div>
        </div>
      </div>
      <div className="card overflow-x-auto p-0">
        {roots.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">Nenhum assunto cadastrado. Use “Novo assunto”.</p>
        ) : (
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-ink-soft">
                {["Assunto", "Status", "Domínio", "Tempo", "1º estudo", "Revisões", "Questões · acertos", ""].map((h) => (
                  <th key={h} className="px-0 py-2 pr-3 font-medium first:pl-5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="[&_td:first-child]:pl-5 [&_td:last-child]:pr-4">
              {roots.flatMap((r) => [row(r), ...topics.filter((c) => c.parentId === r.id).map((c) => row(c, true))])}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-ink-soft">
        Tempo, 1º estudo, revisões e questões são calculados dos seus registros. Ao registrar a primeira sessão de um assunto “não estudado”, ele passa para “em andamento”.
      </p>
    </div>
  );
}
