/**
 * Metas. O progresso considera SOMENTE o que foi realizado:
 * horas = sessões; questões e % de acertos = registros de questões; revisões = revisões concluídas;
 * assuntos estudados = primeiro estudo no período; assuntos concluídos = data de conclusão no período;
 * disciplinas estudadas = disciplinas distintas com sessão no período.
 */
import { and, asc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { daysBetween, isISODate, todayISO } from "@/lib/dates";
import { DomainError } from "./errors";
import { eachDay, monthRange, weekRange, type Range } from "./period";

export type Metric = (typeof s.GOAL_METRICS)[number];
export type Period = "diaria" | "semanal" | "mensal";

export { METRIC_LABEL, METRIC_UNIT, PERIOD_LABEL } from "./labels";
import { METRIC_LABEL, PERIOD_LABEL } from "./labels";
/** Mínimo de questões para avaliar meta de % de acertos. */
export const MIN_Q_FOR_ACCURACY = 10;

export const goalInput = z
  .object({
    period: z.enum(["diaria", "semanal", "mensal"]),
    metric: z.enum(s.GOAL_METRICS),
    target: z.number({ message: "Informe o valor da meta." }).positive("A meta precisa ser maior que zero."),
    label: z.string().trim().max(120).nullable().optional(),
    active: z.boolean().default(true),
  })
  .superRefine((g, ctx) => {
    if (g.metric === "percentual_acertos" && g.target > 100) ctx.addIssue({ code: "custom", path: ["target"], message: "Percentual não pode passar de 100." });
    if (g.metric === "horas" && g.target > (g.period === "diaria" ? 16 : g.period === "semanal" ? 112 : 480))
      ctx.addIssue({ code: "custom", path: ["target"], message: "Meta de horas acima do possível para o período." });
    if (g.metric !== "horas" && g.metric !== "percentual_acertos" && !Number.isInteger(g.target))
      ctx.addIssue({ code: "custom", path: ["target"], message: "Use um número inteiro." });
  });

async function assertSingleActive(db: DB, period: Period, metric: Metric, exceptId?: string) {
  const rows = await db
    .select({ id: s.goals.id })
    .from(s.goals)
    .where(and(isNull(s.goals.deletedAt), eq(s.goals.active, true), eq(s.goals.period, period), eq(s.goals.metric, metric)));
  if (rows.some((r) => r.id !== exceptId)) throw new DomainError("Já existe uma meta ativa com esse período e indicador. Edite a existente.");
}

export async function createGoal(db: DB, input: z.input<typeof goalInput>) {
  const d = goalInput.parse(input);
  if (d.active) await assertSingleActive(db, d.period, d.metric);
  return createRecord(db, s.goals, "goals", { ...d, label: d.label || null, validFrom: todayISO() });
}

export async function updateGoal(db: DB, id: string, input: z.input<typeof goalInput>) {
  const d = goalInput.parse(input);
  if (d.active) await assertSingleActive(db, d.period, d.metric, id);
  return updateRecord(db, s.goals, "goals", id, { ...d, label: d.label || null });
}

export async function deleteGoal(db: DB, id: string) {
  await softDelete(db, s.goals, "goals", id);
}

export function periodRange(p: Period, today = todayISO()): Range {
  return p === "diaria" ? { from: today, to: today } : p === "semanal" ? weekRange(today) : monthRange(today);
}

/** Valor realizado de um indicador num intervalo. */
export async function measure(db: DB, metric: Metric, r: Range): Promise<{ value: number | null; base?: number }> {
  switch (metric) {
    case "horas": {
      const [x] = await db.select({ v: sql<number>`coalesce(sum(${s.studySessions.durationSec}),0)` }).from(s.studySessions)
        .where(and(isNull(s.studySessions.deletedAt), gte(s.studySessions.date, r.from), lte(s.studySessions.date, r.to)));
      return { value: Number(x.v) / 3600 };
    }
    case "questoes":
    case "percentual_acertos": {
      const [x] = await db.select({ t: sql<number>`coalesce(sum(${s.questionLogs.total}),0)`, c: sql<number>`coalesce(sum(${s.questionLogs.correct}),0)` }).from(s.questionLogs)
        .where(and(isNull(s.questionLogs.deletedAt), gte(s.questionLogs.date, r.from), lte(s.questionLogs.date, r.to)));
      const t = Number(x.t);
      if (metric === "questoes") return { value: t };
      return { value: t >= MIN_Q_FOR_ACCURACY ? (Number(x.c) / t) * 100 : null, base: t };
    }
    case "revisoes": {
      const [x] = await db.select({ n: sql<number>`count(*)` }).from(s.reviews)
        .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "concluida"), gte(s.reviews.doneOn, r.from), lte(s.reviews.doneOn, r.to)));
      return { value: Number(x.n) };
    }
    case "assuntos_estudados": {
      const [x] = await db.select({ n: sql<number>`count(*)` }).from(s.topics)
        .where(and(isNull(s.topics.deletedAt), gte(s.topics.firstStudiedOn, r.from), lte(s.topics.firstStudiedOn, r.to)));
      return { value: Number(x.n) };
    }
    case "assuntos_concluidos": {
      const [x] = await db.select({ n: sql<number>`count(*)` }).from(s.topics)
        .where(and(isNull(s.topics.deletedAt), gte(s.topics.completedOn, r.from), lte(s.topics.completedOn, r.to)));
      return { value: Number(x.n) };
    }
    case "disciplinas_estudadas": {
      const [x] = await db.select({ n: sql<number>`count(distinct ${s.studySessions.disciplineId})` }).from(s.studySessions)
        .where(and(isNull(s.studySessions.deletedAt), gte(s.studySessions.date, r.from), lte(s.studySessions.date, r.to)));
      return { value: Number(x.n) };
    }
  }
}

export type GoalState = "cumprida" | "no_ritmo" | "abaixo_do_ritmo" | "nao_cumprida" | "sem_dados" | "em_andamento";

/** Avalia uma meta num intervalo. Para o período atual, compara com o ritmo esperado (dias decorridos). */
export async function evaluate(db: DB, g: { period: Period; metric: Metric; target: number; createdAt?: number }, r: Range, today = todayISO()) {
  const m = await measure(db, g.metric, r);
  const closed = r.to < today;
  const value = m.value;
  let pct: number | null = value === null ? null : Math.min(100, (value / g.target) * 100);
  let state: GoalState;
  let expectedPct: number | null = null;
  if (g.metric === "percentual_acertos") {
    pct = value === null ? null : Math.min(100, (value / g.target) * 100);
    state = value === null ? "sem_dados" : value >= g.target ? "cumprida" : closed ? "nao_cumprida" : "abaixo_do_ritmo";
  } else if (value !== null && value >= g.target) state = "cumprida";
  else if (closed) state = "nao_cumprida";
  else if (g.period === "diaria") state = "em_andamento";
  else {
    // O ritmo esperado começa quando a meta foi criada (não cobra dias anteriores a ela)
    const created = g.createdAt ? todayISO(g.createdAt) : r.from;
    const start = created > r.from && created <= today ? created : r.from;
    const total = daysBetween(start, r.to) + 1;
    const elapsed = daysBetween(start, today) + 1;
    expectedPct = (elapsed / total) * 100;
    // Tolerância de um dia: só alerta quando está claramente atrás
    state = (pct ?? 0) + 100 / total >= expectedPct ? "no_ritmo" : "abaixo_do_ritmo";
  }
  return { value, base: m.base, pct, state, expectedPct, range: r };
}

export async function listGoals(db: DB) {
  return db.select().from(s.goals).where(isNull(s.goals.deletedAt)).orderBy(asc(s.goals.period), asc(s.goals.metric));
}

/** Metas ativas com o progresso do período atual. */
export async function goalsProgress(db: DB, today = todayISO()) {
  const goals = await listGoals(db);
  const out = [];
  for (const g of goals.filter((x) => x.active)) {
    out.push({ goal: g, ...(await evaluate(db, g as { period: Period; metric: Metric; target: number; createdAt: number }, periodRange(g.period as Period, today), today)) });
  }
  return out;
}
export type GoalProgress = Awaited<ReturnType<typeof goalsProgress>>[number];

/** Cumprimento de uma meta nos períodos fechados (ou atual) dentro de um intervalo — usado nos relatórios. */
export async function goalCompliance(db: DB, r: Range, today = todayISO()) {
  const goals = (await listGoals(db)).filter((g) => g.active);
  const res = [];
  for (const g of goals) {
    const periods: Range[] = [];
    const seen = new Set<string>();
    for (const d of eachDay(r)) {
      if (d > today) break;
      const pr = periodRange(g.period as Period, d);
      if (!seen.has(pr.from)) { seen.add(pr.from); periods.push(pr); }
    }
    let met = 0, evaluated = 0;
    for (const p of periods) {
      const e = await evaluate(db, g as { period: Period; metric: Metric; target: number; createdAt: number }, p, today);
      if (e.state === "sem_dados") continue;
      evaluated++;
      if (e.state === "cumprida") met++;
    }
    res.push({ goal: g, met, evaluated });
  }
  return res;
}

// ───────── Plano de fases (3 meses, editável) ─────────

export const phaseInput = z
  .object({
    title: z.string().trim().min(2, "Informe o título.").max(120),
    startDate: z.string().refine(isISODate, "Data inválida.").nullable().optional(),
    endDate: z.string().refine(isISODate, "Data inválida.").nullable().optional(),
    objectives: z.array(z.string().trim().min(1).max(300)).max(20),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .superRefine((p, ctx) => {
    if (p.startDate && p.endDate && p.endDate < p.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "O fim precisa ser depois do início." });
  });

export async function listPhases(db: DB) {
  return db.select().from(s.planPhases).where(isNull(s.planPhases.deletedAt)).orderBy(asc(s.planPhases.sortOrder));
}

export async function updatePhase(db: DB, id: string, input: z.input<typeof phaseInput>) {
  const d = phaseInput.parse(input);
  return updateRecord(db, s.planPhases, "plan_phases", id, { ...d, startDate: d.startDate ?? null, endDate: d.endDate ?? null, notes: d.notes || null });
}
