/**
 * Relatórios calculados só dos registros reais. Quando não há dados suficientes, isso é dito.
 */
import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { createRecord } from "@/lib/records";
import { addDays, daysBetween, formatBR, formatMinutes, todayISO, weekday } from "@/lib/dates";
import { getProfile } from "@/lib/settings";
import { DomainError } from "./errors";
import { addMonths, eachDay, monthRange, weekStart, type Range } from "./period";
import { listActivities } from "./activities";
import { goalCompliance, METRIC_LABEL, PERIOD_LABEL, type Metric, type Period } from "./goals";

const acc = (t: number, c: number) => (t ? (c / t) * 100 : null);
export const MIN_Q = 10;

export async function getReport(db: DB, r: Range, today = todayISO()) {
  const until = r.to < today ? r.to : today;
  const days = r.from <= until ? daysBetween(r.from, until) + 1 : 0;

  // Horas
  const sess = await db
    .select({ date: s.studySessions.date, disc: s.studySessions.disciplineId, track: s.studySessions.track, sec: s.studySessions.durationSec })
    .from(s.studySessions)
    .where(and(isNull(s.studySessions.deletedAt), gte(s.studySessions.date, r.from), lte(s.studySessions.date, r.to)));
  const totalMin = sess.reduce((a, x) => a + x.sec, 0) / 60;
  const studiedDays = new Set(sess.map((x) => x.date)).size;

  const disciplines = await db.select().from(s.disciplines).where(isNull(s.disciplines.deletedAt)).orderBy(asc(s.disciplines.sortOrder));
  const minByDisc = new Map<string, number>();
  sess.forEach((x) => x.disc && minByDisc.set(x.disc, (minByDisc.get(x.disc) ?? 0) + x.sec / 60));

  // Questões por disciplina
  const qd = await db
    .select({ disc: s.questionLogs.disciplineId, t: sql<number>`sum(${s.questionLogs.total})`, c: sql<number>`sum(${s.questionLogs.correct})` })
    .from(s.questionLogs)
    .where(and(isNull(s.questionLogs.deletedAt), gte(s.questionLogs.date, r.from), lte(s.questionLogs.date, r.to)))
    .groupBy(s.questionLogs.disciplineId);
  const qm = new Map(qd.map((q) => [q.disc ?? "-", { t: Number(q.t), c: Number(q.c) }]));
  const qTotal = qd.reduce((a, q) => a + Number(q.t), 0), qCorrect = qd.reduce((a, q) => a + Number(q.c), 0);

  // Disciplinas do cronograma-base (para apontar negligenciadas)
  const inPlan = new Set(
    (await db.select({ d: s.scheduleTemplateBlocks.disciplineId }).from(s.scheduleTemplateBlocks).where(isNull(s.scheduleTemplateBlocks.deletedAt))).map((x) => x.d).filter(Boolean) as string[],
  );

  const perDiscipline = disciplines
    .map((d) => {
      const q = qm.get(d.id) ?? { t: 0, c: 0 };
      return { id: d.id, name: d.name, color: d.color, minutes: minByDisc.get(d.id) ?? 0, questions: q.t, correct: q.c, accuracy: acc(q.t, q.c), inPlan: inPlan.has(d.id) };
    })
    .filter((d) => d.minutes > 0 || d.questions > 0 || d.inPlan);
  const studied = perDiscipline.filter((d) => d.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  const neglected = perDiscipline.filter((d) => d.inPlan && d.minutes === 0);
  const ranked = perDiscipline.filter((d) => d.questions >= MIN_Q).sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0));
  const classify = (a: number) => (a >= 75 ? "forte" : a >= 60 ? "mediana" : "fraca");
  const strength = ranked.map((d) => ({ ...d, level: classify(d.accuracy ?? 0) }));

  // Erros
  const errorTopics = await db
    .select({ topic: s.topics.name, discipline: s.disciplines.name, n: sql<number>`count(*)`, rec: sql<number>`sum(${s.errorEntries.recurrences})` })
    .from(s.errorEntries)
    .innerJoin(s.topics, eq(s.topics.id, s.errorEntries.topicId))
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .where(and(isNull(s.errorEntries.deletedAt), gte(s.errorEntries.date, r.from), lte(s.errorEntries.date, r.to)))
    .groupBy(s.errorEntries.topicId)
    .orderBy(desc(sql`count(*) + sum(${s.errorEntries.recurrences})`))
    .limit(10);
  const [errTot] = await db
    .select({ n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .where(and(isNull(s.errorEntries.deletedAt), gte(s.errorEntries.date, r.from), lte(s.errorEntries.date, r.to)));

  // Revisões
  const [rv] = await db
    .select({
      done: sql<number>`coalesce(sum(case when ${s.reviews.status}='concluida' and ${s.reviews.doneOn} between ${r.from} and ${r.to} then 1 else 0 end),0)`,
      pending: sql<number>`coalesce(sum(case when ${s.reviews.status}='pendente' and ${s.reviews.dueDate} between ${r.from} and ${r.to} and ${s.reviews.dueDate} >= ${today} then 1 else 0 end),0)`,
      late: sql<number>`coalesce(sum(case when ${s.reviews.status}='pendente' and ${s.reviews.dueDate} between ${r.from} and ${r.to} and ${s.reviews.dueDate} < ${today} then 1 else 0 end),0)`,
    })
    .from(s.reviews)
    .where(isNull(s.reviews.deletedAt));

  // Cronograma: planejado x realizado
  const acts = await listActivities(db, r, { includeRescheduled: true });
  const valid = acts.filter((a) => a.status !== "reprogramado");
  const schedule = {
    total: valid.length,
    done: valid.filter((a) => a.status === "concluido").length,
    notDone: valid.filter((a) => a.status === "nao_realizado").length,
    late: valid.filter((a) => a.late).length,
    open: valid.filter((a) => !a.late && (a.status === "nao_iniciado" || a.status === "em_andamento")).length,
    rescheduled: acts.filter((a) => a.status === "reprogramado").length,
    plannedMin: valid.reduce((a, x) => a + x.plannedMin, 0),
    realizedMin: valid.reduce((a, x) => a + x.realizedMin, 0),
  };

  // Produtividade semanal (semanas que tocam o período)
  const weeks: { week: string; minutes: number }[] = [];
  for (let w = weekStart(r.from); w <= r.to; w = addDays(w, 7)) {
    const to = addDays(w, 6);
    weeks.push({ week: w, minutes: sess.filter((x) => x.date >= w && x.date <= to).reduce((a, x) => a + x.sec, 0) / 60 });
  }

  // Evolução mensal (6 meses até o fim do período)
  const m0 = monthRange(addMonths(r.to, -5)).from;
  const sessM = await db
    .select({ date: s.studySessions.date, sec: s.studySessions.durationSec })
    .from(s.studySessions)
    .where(and(isNull(s.studySessions.deletedAt), gte(s.studySessions.date, m0), lte(s.studySessions.date, r.to)));
  const qM = await db
    .select({ date: s.questionLogs.date, t: s.questionLogs.total, c: s.questionLogs.correct })
    .from(s.questionLogs)
    .where(and(isNull(s.questionLogs.deletedAt), gte(s.questionLogs.date, m0), lte(s.questionLogs.date, r.to)));
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const mr = monthRange(addMonths(r.to, i - 5));
    const inM = (d: string) => d >= mr.from && d <= mr.to;
    const t = qM.filter((q) => inM(q.date)).reduce((a, q) => a + q.t, 0);
    const c = qM.filter((q) => inM(q.date)).reduce((a, q) => a + q.c, 0);
    return { month: mr.from, minutes: sessM.filter((x) => inM(x.date)).reduce((a, x) => a + x.sec, 0) / 60, questions: t, accuracy: acc(t, c) };
  });

  // Progresso por cargo (assuntos; o núcleo comum conta para os dois)
  const tp = await db
    .select({ track: s.topics.track, status: s.topics.status, n: sql<number>`count(*)` })
    .from(s.topics)
    .innerJoin(s.disciplines, and(eq(s.disciplines.id, s.topics.disciplineId), isNull(s.disciplines.deletedAt)))
    .where(isNull(s.topics.deletedAt))
    .groupBy(s.topics.track, s.topics.status);
  const DONE = ["estudado", "em_revisao", "dominado"];
  const prog = (tracks: string[]) => {
    const t = tp.filter((x) => tracks.includes(x.track)).reduce((a, x) => a + Number(x.n), 0);
    const d = tp.filter((x) => tracks.includes(x.track) && DONE.includes(x.status)).reduce((a, x) => a + Number(x.n), 0);
    return { total: t, done: d, pct: t ? (d / t) * 100 : null };
  };
  const trackMin = { tecnico: 0, analista: 0, ambos: 0 } as Record<string, number>;
  sess.forEach((x) => (trackMin[x.track] = (trackMin[x.track] ?? 0) + x.sec / 60));

  const goals = await goalCompliance(db, r, today);

  return {
    range: r,
    days,
    hours: { totalMin, dailyAvgMin: days ? totalMin / days : null, studiedDays },
    questions: { total: qTotal, correct: qCorrect, accuracy: acc(qTotal, qCorrect) },
    perDiscipline,
    studied,
    neglected,
    strength,
    best: strength[0] ?? null,
    worst: strength.length > 1 ? strength[strength.length - 1] : null,
    errors: { total: Number(errTot.n), topics: errorTopics.map((e) => ({ ...e, n: Number(e.n), rec: Number(e.rec) })) },
    reviews: { done: Number(rv.done), pending: Number(rv.pending), late: Number(rv.late) },
    schedule,
    weeks,
    monthly,
    tracks: { tecnico: prog(["tecnico", "ambos"]), analista: prog(["analista", "ambos"]), nucleo: prog(["ambos"]), minutes: trackMin },
    goals: goals.map((g) => ({ ...g, label: `${METRIC_LABEL[g.goal.metric as Metric]} (${PERIOD_LABEL[g.goal.period as Period].toLowerCase()})` })),
  };
}
export type Report = Awaited<ReturnType<typeof getReport>>;

// ───────── Relatório estratégico semanal ─────────

const SUGG = "Sugestão do relatório semanal";
export type Suggestion = { date: string; disciplineId: string; disciplineName: string; method: "questoes" | "revisao"; minutes: number; reason: string };

export async function weeklyStrategic(db: DB, monday: string, today = todayISO()) {
  if (weekday(monday) !== 1) throw new DomainError("A semana deve começar numa segunda-feira.");
  const r = { from: monday, to: addDays(monday, 6) };
  const rep = await getReport(db, r, today);
  const pending = (await listActivities(db, { from: "0000-01-01", to: r.to })).filter((a) => a.late || (a.date >= r.from && (a.status === "nao_iniciado" || a.status === "em_andamento")));

  // Conteúdos que precisam de reforço: assuntos com mais erros + assuntos com revisão atrasada + domínio baixo
  const lateReviewTopics = await db
    .select({ topic: s.topics.name, discipline: s.disciplines.name, due: s.reviews.dueDate })
    .from(s.reviews)
    .innerJoin(s.topics, eq(s.topics.id, s.reviews.topicId))
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.reviews.disciplineId))
    .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "pendente"), sql`${s.reviews.dueDate} < ${today}`))
    .orderBy(asc(s.reviews.dueDate))
    .limit(10);
  const lowMastery = await db
    .select({ topic: s.topics.name, discipline: s.disciplines.name, mastery: s.topics.mastery })
    .from(s.topics)
    .innerJoin(s.disciplines, eq(s.disciplines.id, s.topics.disciplineId))
    .where(and(isNull(s.topics.deletedAt), sql`${s.topics.mastery} in ('nao_lembro','lembro_parcialmente')`))
    .limit(10);
  const reinforce = [
    ...rep.errors.topics.slice(0, 5).map((t) => ({ topic: t.topic, discipline: t.discipline, why: `${t.n} erro(s) na semana` })),
    ...lateReviewTopics.map((t) => ({ topic: t.topic, discipline: t.discipline, why: `revisão atrasada desde ${formatBR(t.due)}` })),
    ...lowMastery.map((t) => ({ topic: t.topic, discipline: t.discipline, why: t.mastery === "nao_lembro" ? "domínio: não lembro" : "domínio: lembro parcialmente" })),
  ].filter((x, i, a) => a.findIndex((y) => y.topic === x.topic && y.discipline === x.discipline) === i).slice(0, 10);

  // Sugestão para a próxima semana: reforço das disciplinas fracas e das negligenciadas (máx. 4 blocos de 60 min)
  const profile = await getProfile(db);
  const nextMonday = addDays(monday, 7);
  const nextDays = eachDay({ from: nextMonday, to: addDays(nextMonday, 6) }).filter((d) => !profile.restDays.includes(weekday(d)));
  const planned = await listActivities(db, { from: nextMonday, to: addDays(nextMonday, 6) });
  const load = new Map(nextDays.map((d) => [d, planned.filter((a) => a.date === d).reduce((x, a) => x + a.plannedMin, 0)]));
  // Disciplinas já incluídas por uma confirmação anterior não são sugeridas de novo
  const applied = planned.filter((a) => a.notes?.startsWith(SUGG));
  const appliedIds = new Set(applied.map((a) => a.disciplineId));
  const targets: Omit<Suggestion, "date">[] = [
    ...rep.strength.filter((d) => d.level === "fraca").map((d) => ({ disciplineId: d.id, disciplineName: d.name, method: "questoes" as const, minutes: 60, reason: `acerto de ${Math.round(d.accuracy ?? 0)}% na semana` })),
    ...rep.neglected.map((d) => ({ disciplineId: d.id, disciplineName: d.name, method: "revisao" as const, minutes: 60, reason: "não foi estudada na semana" })),
  ]
    .filter((t, i, all) => !appliedIds.has(t.disciplineId) && all.findIndex((x) => x.disciplineId === t.disciplineId) === i)
    .slice(0, Math.max(0, 4 - appliedIds.size));
  const suggestions: Suggestion[] = [];
  for (const t of targets) {
    if (!nextDays.length) break;
    const day = [...load.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0][0];
    load.set(day, (load.get(day) ?? 0) + t.minutes);
    suggestions.push({ ...t, date: day });
  }
  const enoughData = rep.hours.totalMin > 0 || rep.questions.total > 0;
  return { rep, pending, reinforce, suggestions, applied, nextMonday, enoughData };
}

/** Aplica a sugestão (só depois da confirmação): cria as atividades na próxima semana, sem duplicar. */
export async function applySuggestions(db: DB, items: Suggestion[]) {
  let created = 0;
  for (const it of items) {
    const exists = await db
      .select({ id: s.activities.id })
      .from(s.activities)
      .where(and(isNull(s.activities.deletedAt), gte(s.activities.date, weekStart(it.date)), lte(s.activities.date, addDays(weekStart(it.date), 6)), eq(s.activities.disciplineId, it.disciplineId), sql`${s.activities.notes} like ${SUGG + "%"}`));
    if (exists.length) continue;
    await createRecord(db, s.activities, "activities", {
      date: it.date,
      plannedMin: it.minutes,
      disciplineId: it.disciplineId,
      method: it.method,
      track: "ambos",
      priority: 1,
      status: "nao_iniciado",
      notes: `${SUGG}: ${it.reason}`,
    });
    created++;
  }
  return created;
}

// ───────── Exportação CSV (abre no Excel) ─────────

const csvCell = (v: unknown) => {
  const t = v === null || v === undefined ? "" : typeof v === "number" ? String(Math.round(v * 10) / 10).replace(".", ",") : String(v);
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function reportCsv(rep: Report): string {
  const L: unknown[][] = [];
  L.push(["Relatório de estudos", `${formatBR(rep.range.from)} a ${formatBR(rep.range.to)}`]);
  L.push([]);
  L.push(["Resumo"]);
  L.push(["Horas totais", formatMinutes(rep.hours.totalMin)]);
  L.push(["Média diária", rep.hours.dailyAvgMin === null ? "" : formatMinutes(rep.hours.dailyAvgMin)]);
  L.push(["Dias com estudo", rep.hours.studiedDays]);
  L.push(["Questões", rep.questions.total]);
  L.push(["Acertos (%)", rep.questions.accuracy]);
  L.push(["Revisões feitas", rep.reviews.done]);
  L.push(["Revisões pendentes", rep.reviews.pending]);
  L.push(["Revisões atrasadas", rep.reviews.late]);
  L.push(["Atividades concluídas", `${rep.schedule.done} de ${rep.schedule.total}`]);
  L.push([]);
  L.push(["Disciplina", "Horas", "Questões", "Acertos", "Acertos (%)", "No cronograma-base"]);
  rep.perDiscipline.forEach((d) => L.push([d.name, d.minutes / 60, d.questions, d.correct, d.accuracy, d.inPlan ? "sim" : "não"]));
  L.push([]);
  L.push(["Assunto com mais erros", "Disciplina", "Erros", "Reincidências"]);
  rep.errors.topics.forEach((t) => L.push([t.topic, t.discipline, t.n, t.rec]));
  L.push([]);
  L.push(["Semana de", "Horas"]);
  rep.weeks.forEach((w) => L.push([formatBR(w.week), w.minutes / 60]));
  L.push([]);
  L.push(["Mês", "Horas", "Questões", "Acertos (%)"]);
  rep.monthly.forEach((m) => L.push([m.month.slice(0, 7), m.minutes / 60, m.questions, m.accuracy]));
  L.push([]);
  L.push(["Meta", "Períodos cumpridos", "Períodos avaliados"]);
  rep.goals.forEach((g) => L.push([g.label, g.met, g.evaluated]));
  return "\uFEFF" + L.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
