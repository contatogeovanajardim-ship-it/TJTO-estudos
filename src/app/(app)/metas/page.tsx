import { getDb } from "@/db";
import { goalsProgress, listGoals, listPhases, METRIC_LABEL, MIN_Q_FOR_ACCURACY, PERIOD_LABEL, type GoalState, type Metric, type Period } from "@/lib/study/goals";
import { formatBR, todayISO } from "@/lib/dates";
import { ProgressBar } from "@/components/ui";
import { DeleteGoalButton, GoalButton, PhaseButton } from "./forms";

const STATE: Record<GoalState, { label: string; cls: string }> = {
  cumprida: { label: "Cumprida", cls: "bg-ok/10 text-ok" },
  no_ritmo: { label: "No ritmo", cls: "bg-accent-soft text-accent" },
  abaixo_do_ritmo: { label: "Abaixo do ritmo", cls: "bg-warn/10 text-warn" },
  nao_cumprida: { label: "Não cumprida", cls: "bg-bad/10 text-bad" },
  sem_dados: { label: "Sem dados suficientes", cls: "" },
  em_andamento: { label: "Em andamento", cls: "" },
};

const fmt = (v: number | null, metric: Metric) => {
  if (v === null) return "—";
  if (metric === "horas") return `${v.toFixed(1).replace(".", ",")} h`;
  if (metric === "percentual_acertos") return `${v.toFixed(1).replace(".", ",")}%`;
  return String(Math.round(v));
};

export default async function MetasPage() {
  const db = getDb();
  const today = todayISO();
  const [progress, goals, phases] = await Promise.all([goalsProgress(db, today), listGoals(db), listPhases(db)]);
  const order: Period[] = ["diaria", "semanal", "mensal"];
  const alerts = progress.filter((p) => p.state === "abaixo_do_ritmo");
  const currentPhase = phases.find((p) => p.startDate && p.endDate && p.startDate <= today && today <= p.endDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Metas</h1>
          <p className="text-sm text-ink-soft">O progresso considera só o que foi realizado (sessões, questões, revisões feitas e assuntos), nunca o planejado.</p>
        </div>
        <GoalButton />
      </div>

      {alerts.length > 0 && (
        <div className="card border-warn/40 bg-warn/5 text-sm" role="status">
          <strong className="text-warn">Atenção:</strong>{" "}
          {alerts.map((a) => `${METRIC_LABEL[a.goal.metric as Metric].toLowerCase()} (${PERIOD_LABEL[a.goal.period as Period].toLowerCase()}) em ${Math.round(a.pct ?? 0)}% — o esperado até hoje era ${Math.round(a.expectedPct ?? 0)}%`).join("; ")}.
        </div>
      )}

      {order.map((period) => {
        const items = progress.filter((p) => p.goal.period === period);
        if (!items.length) return null;
        const r = items[0].range;
        return (
          <section key={period}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
              {PERIOD_LABEL[period]} · {r.from === r.to ? formatBR(r.from) : `${formatBR(r.from)} a ${formatBR(r.to)}`}
            </h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => {
                const m = p.goal.metric as Metric;
                return (
                  <div key={p.goal.id} className="card p-4" data-testid="goal-card">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium">{p.goal.label || METRIC_LABEL[m]}</div>
                      <span className={`badge ${STATE[p.state].cls}`}>{STATE[p.state].label}</span>
                    </div>
                    <div className="mt-2 text-2xl font-semibold tabular-nums">
                      {fmt(p.value, m)} <span className="text-sm font-normal text-ink-soft">de {fmt(p.goal.target, m)}{m === "percentual_acertos" ? " (mínimo)" : ""}</span>
                    </div>
                    <div className="mt-2"><ProgressBar value={p.pct} label={`${METRIC_LABEL[m]}: progresso`} /></div>
                    <p className="mt-1 text-xs text-ink-soft">
                      {m === "percentual_acertos"
                        ? p.value === null ? `Avaliada a partir de ${MIN_Q_FOR_ACCURACY} questões (${p.base ?? 0} até agora).` : `${p.base} questões no período.`
                        : `${Math.round(p.pct ?? 0)}% cumprido${p.expectedPct !== null ? ` · esperado até hoje: ${Math.round(p.expectedPct)}%` : ""}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {!progress.length && <p className="card text-sm text-ink-soft">Nenhuma meta ativa. Crie uma em “Nova meta”.</p>}

      <section className="card overflow-x-auto p-0">
        <h2 className="px-4 pt-4 text-sm font-semibold">Todas as metas</h2>
        <table className="mt-2 w-full min-w-[560px] text-sm">
          <thead className="bg-muted text-left text-xs text-ink-soft">
            <tr><th className="px-3 py-2">Período</th><th className="px-3 py-2">Indicador</th><th className="px-3 py-2 text-right">Meta</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Ações</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {goals.map((g) => (
              <tr key={g.id} className={g.active ? "" : "text-ink-soft"}>
                <td className="px-3 py-2">{PERIOD_LABEL[g.period as Period]}</td>
                <td className="px-3 py-2">{g.label || METRIC_LABEL[g.metric as Metric]}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(g.target, g.metric as Metric)}</td>
                <td className="px-3 py-2">{g.active ? "Ativa" : "Pausada"}</td>
                <td className="px-3 py-2"><span className="flex gap-0.5"><GoalButton g={g} /><DeleteGoalButton id={g.id} /></span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">Plano de 3 meses</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {phases.map((p) => (
            <div key={p.id} className={`card p-4 ${currentPhase?.id === p.id ? "border-accent ring-2 ring-accent/30" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold">{p.title}</h3>
                <PhaseButton p={p} />
              </div>
              <p className="text-xs text-ink-soft">{p.startDate && p.endDate ? `${formatBR(p.startDate)} a ${formatBR(p.endDate)}${currentPhase?.id === p.id ? " · fase atual" : ""}` : "Sem datas definidas"}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{(p.objectives as string[]).map((o) => <li key={o}>{o}</li>)}</ul>
              {p.notes && <p className="mt-2 text-xs text-ink-soft">{p.notes}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
