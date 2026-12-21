/**
 * Indicadores calculados dos registros reais. Regras:
 * - Horas: só sessões (study_sessions). Planejado nunca conta como estudado.
 * - Questões: só question_logs. O caderno de erros não soma no total.
 * - Semana: de segunda a domingo. Datas no fuso de Brasília.
 */
import { and, asc, eq, gte, isNull, lte, ne, sql, desc, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { addDays, daysBetween, todayISO, weekday } from "@/lib/dates";
import { getProfile, type StudyProfile } from "@/lib/settings";
import { eachDay, lastNDays, monthRange, weekRange, weekStart, type Range } from "./period";
import { listActivities } from "./activities";

export type Filters = { disciplineId?: string | null; track?: "tecnico" | "analista" | null; contestId?: string | null };

/** Condições comuns das sessões. Cargo: Técnico inclui o núcleo comum ("ambos"); idem Analista. */
function sessionWhere(f: Filters, range?: Range): SQL {
  const c: SQL[] = [isNull(s.studySessions.deletedAt)];
  if (range) c.push(gte(s.studySessions.date, range.from), lte(s.studySessions.date, range.to));
  if (f.disciplineId) c.push(eq(s.studySessions.disciplineId, f.disciplineId));
  if (f.track) c.push(sql`${s.studySessions.track} in (${f.track}, 'ambos')`);
  if (f.contestId) c.push(eq(s.studySessions.contestId, f.contestId));
  return and(...c)!;
}
function questionWhere(f: Filters, range?: Range): SQL {
  const c: SQL[] = [isNull(s.questionLogs.deletedAt)];
  if (range) c.push(gte(s.questionLogs.date, range.from), lte(s.questionLogs.date, range.to));
  if (f.disciplineId) c.push(eq(s.questionLogs.disciplineId, f.disciplineId));
  if (f.track) c.push(sql`${s.questionLogs.track} in (${f.track}, 'ambos')`);
  if (f.contestId) c.push(eq(s.questionLogs.contestId, f.contestId));
  return and(...c)!;
}

/** Minutos estudados por dia. */
export async function minutesPerDay(db: DB, f: Filters, range?: Range): Promise<Map<string, number>> {
  const rows = await db
    .select({ date: s.studySessions.date, sec: sql<number>`sum(${s.studySessions.durationSec})` })
    .from(s.studySessions)
    .where(sessionWhere(f, range))
    .groupBy(s.studySessions.date);
  return new Map(rows.map((r) => [r.date, Number(r.sec) / 60]));
}

const sumMin = (m: Map<string, number>, r: Range) => {
  let t = 0;
  for (const [d, v] of m) if (d >= r.from && d <= r.to) t += v;
  return t;
};

/** Sequência atual: dias seguidos com estudo até hoje. Dias de descanso não quebram nem somam. */
export function currentStreak(days: Map<string, number>, profile: StudyProfile, today = todayISO()): number {
  let streak = 0;
  let d = today;
  // hoje ainda sem estudo não quebra a sequência
  if (!(days.get(d) ?? 0)) d = addDays(d, -1);
  for (let i = 0; i < 3660; i++) {
    const studied = (days.get(d) ?? 0) > 0;
    if (studied) streak++;
    else if (!profile.restDays.includes(weekday(d))) break;
    d = addDays(d, -1);
  }
  return streak;
}

export async function activeGoal(db: DB, period: "diaria" | "semanal" | "mensal", metric: (typeof s.GOAL_METRICS)[number]) {
  const [g] = await db
    .select()
    .from(s.goals)
    .where(and(isNull(s.goals.deletedAt), eq(s.goals.active, true), eq(s.goals.period, period), eq(s.goals.metric, metric)))
    .orderBy(desc(s.goals.createdAt))
    .limit(1);
  return g ?? null;
}

/** Meta de horas diária / semanal / mensal (metas cadastradas; se não houver, o perfil). */
export async function hourGoals(db: DB) {
  const profile = await getProfile(db);
  const [d, w, m] = await Promise.all([activeGoal(db, "diaria", "horas"), activeGoal(db, "semanal", "horas"), activeGoal(db, "mensal", "horas")]);
  return {
    daily: d?.target ?? profile.dailyHours,
    weekly: w?.target ?? profile.weeklyHours,
    monthly: m?.target ?? profile.monthlyHours,
    profile,
  };
}

export async function getDashboard(db: DB, f: Filters, period: Range | null, today = todayISO()) {
  const goals = await hourGoals(db);
  const perDay = await minutesPerDay(db, f);
  const week = weekRange(today), month = monthRange(today);
  const allDates = [...perDay.keys()].sort();
  const firstDate = allDates[0] ?? null;

  const totalMin = [...perDay.values()].reduce((a, b) => a + b, 0);
  const daysSinceFirst = firstDate ? daysBetween(firstDate, today) + 1 : 0;
  const productivity = {
    todayMin: perDay.get(today) ?? 0,
    weekMin: sumMin(perDay, week),
    monthMin: sumMin(perDay, month),
    totalMin,
    dailyAvgMin: daysSinceFirst ? totalMin / daysSinceFirst : null,
    daysStudied: allDates.filter((d) => (perDay.get(d) ?? 0) > 0).length,
    streak: currentStreak(perDay, goals.profile, today),
    firstDate,
    goals,
  };

  // Planejado x realizado na semana (atividades reprogramadas não contam: foram substituídas)
  const weekActs = await listActivities(db, week);
  const plannedWeekMin = weekActs.filter((a) => !f.disciplineId || a.disciplineId === f.disciplineId).reduce((t, a) => t + a.plannedMin, 0);

  // Questões
  const qWhere = questionWhere(f, period ?? undefined);
  const [q] = await db
    .select({ total: sql<number>`coalesce(sum(${s.questionLogs.total}),0)`, correct: sql<number>`coalesce(sum(${s.questionLogs.correct}),0)`, wrong: sql<number>`coalesce(sum(${s.questionLogs.wrong}),0)` })
    .from(s.questionLogs)
    .where(qWhere);
  const byDisc = await db
    .select({
      id: s.questionLogs.disciplineId,
      name: s.disciplines.name,
      total: sql<number>`sum(${s.questionLogs.total})`,
      correct: sql<number>`sum(${s.questionLogs.correct})`,
    })
    .from(s.questionLogs)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.questionLogs.disciplineId))
    .where(qWhere)
    .groupBy(s.questionLogs.disciplineId);
  const discPerf = byDisc
    .map((d) => ({ id: d.id, name: d.name ?? "Sem disciplina", total: Number(d.total), accuracy: Number(d.total) ? (Number(d.correct) / Number(d.total)) * 100 : 0 }))
    .filter((d) => d.total > 0)
    .sort((a, b) => b.accuracy - a.accuracy);
  const MIN_Q = 10; // abaixo disso não há dados suficientes para comparar
  const ranked = discPerf.filter((d) => d.total >= MIN_Q);
  const [mock] = await db
    .select({ n: sql<number>`count(*)`, avg: sql<number>`avg(100.0 * ${s.mockExams.correct} / ${s.mockExams.totalQuestions})` })
    .from(s.mockExams)
    .where(and(isNull(s.mockExams.deletedAt), eq(s.mockExams.isTemplate, false)));

  // Acertos dos últimos 30 dias x 30 dias anteriores
  const last30 = lastNDays(30, today), prev30 = { from: addDays(last30.from, -30), to: addDays(last30.from, -1) };
  const acc = async (r: Range) => {
    const [x] = await db.select({ t: sql<number>`coalesce(sum(${s.questionLogs.total}),0)`, c: sql<number>`coalesce(sum(${s.questionLogs.correct}),0)` }).from(s.questionLogs).where(questionWhere(f, r));
    return Number(x.t) ? (Number(x.c) / Number(x.t)) * 100 : null;
  };
  const acc30 = await acc(last30), accPrev = await acc(prev30);

  // Organização
  const todayActs = await listActivities(db, { from: today, to: today });
  const late = (await listActivities(db, { from: "0000-01-01", to: addDays(today, -1) })).filter((a) => a.late);
  const revCount = async (cond: SQL) => {
    const [r] = await db.select({ n: sql<number>`count(*)` }).from(s.reviews).where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "pendente"), cond));
    return Number(r.n);
  };
  const topicCounts = await db
    .select({ status: s.topics.status, track: s.topics.track, n: sql<number>`count(*)` })
    .from(s.topics)
    .innerJoin(s.disciplines, and(eq(s.disciplines.id, s.topics.disciplineId), isNull(s.disciplines.deletedAt)))
    .where(and(isNull(s.topics.deletedAt), f.disciplineId ? eq(s.topics.disciplineId, f.disciplineId) : undefined))
    .groupBy(s.topics.status, s.topics.track);
  const countTopics = (pred: (r: (typeof topicCounts)[number]) => boolean) => topicCounts.filter(pred).reduce((t, r) => t + Number(r.n), 0);
  const DONE = ["estudado", "em_revisao", "dominado"];
  const trackProgress = (tracks: string[]) => {
    const total = countTopics((r) => tracks.includes(r.track));
    const done = countTopics((r) => tracks.includes(r.track) && DONE.includes(r.status));
    return { total, done, pct: total ? (done / total) * 100 : null };
  };

  // Horas por trilha (cada sessão conta uma vez; núcleo comum aparece separado)
  const trackRows = await db
    .select({ track: s.studySessions.track, sec: sql<number>`sum(${s.studySessions.durationSec})` })
    .from(s.studySessions)
    .where(sessionWhere({ ...f, track: null }, period ?? undefined))
    .groupBy(s.studySessions.track);
  const trackMin = Object.fromEntries(trackRows.map((r) => [r.track, Number(r.sec) / 60])) as Record<string, number>;

  const [main] = await db.select().from(s.contests).where(and(eq(s.contests.isMain, true), isNull(s.contests.deletedAt)));

  return {
    productivity: { ...productivity, plannedWeekMin },
    performance: {
      total: Number(q.total),
      correct: Number(q.correct),
      wrong: Number(q.wrong),
      accuracy: Number(q.total) ? (Number(q.correct) / Number(q.total)) * 100 : null,
      best: ranked[0] ?? null,
      worst: ranked.length > 1 ? ranked[ranked.length - 1] : null,
      minQuestionsForRanking: MIN_Q,
      mockCount: Number(mock.n),
      mockAvg: mock.avg === null ? null : Number(mock.avg),
      discPerf,
    },
    organization: {
      todayTotal: todayActs.length,
      todayDone: todayActs.filter((a) => a.status === "concluido").length,
      todayPending: todayActs.filter((a) => a.status === "nao_iniciado" || a.status === "em_andamento").length,
      late: late.length,
      reviewsToday: await revCount(eq(s.reviews.dueDate, today)),
      reviewsPending: await revCount(gte(s.reviews.dueDate, today)),
      reviewsLate: await revCount(sql`${s.reviews.dueDate} < ${today}`),
      topicsNotStudied: countTopics((r) => r.status === "nao_estudado"),
    },
    evolution: {
      contentPct: trackProgress(["tecnico", "analista", "ambos"]).pct,
      acc30,
      accPrev,
      mastered: countTopics((r) => r.status === "dominado"),
      topicsByStatus: s.TOPIC_STATUS.map((st) => ({ status: st, n: countTopics((r) => r.status === st) })),
    },
    tjto: {
      tecnico: trackProgress(["tecnico", "ambos"]),
      analista: trackProgress(["analista", "ambos"]),
      nucleo: trackProgress(["ambos"]),
      trackMin,
      mainContest: main ?? null,
    },
    todayActs,
    lateActs: late.slice(0, 5),
  };
}

/** Séries para os gráficos do dashboard. */
export async function getDashboardSeries(db: DB, f: Filters, today = todayISO()) {
  const { daily, weekly } = await hourGoals(db);
  const r30 = lastNDays(30, today);
  const perDay = await minutesPerDay(db, f, r30);
  const days = eachDay(r30).map((d) => ({ date: d, hours: (perDay.get(d) ?? 0) / 60 }));

  // 12 semanas
  const firstMonday = addDays(weekStart(today), -7 * 11);
  const perDay84 = await minutesPerDay(db, f, { from: firstMonday, to: addDays(weekStart(today), 6) });
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const from = addDays(firstMonday, 7 * i);
    return { week: from, hours: sumMin(perDay84, { from, to: addDays(from, 6) }) / 60 };
  });

  // Horas por disciplina (90 dias)
  const r90 = lastNDays(90, today);
  const hd = await db
    .select({ name: s.disciplines.name, sec: sql<number>`sum(${s.studySessions.durationSec})` })
    .from(s.studySessions)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.studySessions.disciplineId))
    .where(sessionWhere(f, r90))
    .groupBy(s.studySessions.disciplineId)
    .orderBy(desc(sql`sum(${s.studySessions.durationSec})`));
  const byDiscipline = hd.map((r) => ({ name: r.name ?? "Sem disciplina", hours: Number(r.sec) / 3600 }));

  // Acertos por semana (12 semanas)
  const qw = await db
    .select({ date: s.questionLogs.date, total: s.questionLogs.total, correct: s.questionLogs.correct })
    .from(s.questionLogs)
    .where(questionWhere(f, { from: firstMonday, to: today }));
  const accuracyWeeks = weeks.map((w) => {
    const rows = qw.filter((q) => q.date >= w.week && q.date <= addDays(w.week, 6));
    const t = rows.reduce((a, r) => a + r.total, 0), c = rows.reduce((a, r) => a + r.correct, 0);
    return { week: w.week, accuracy: t ? (c / t) * 100 : null, total: t };
  });

  return { days, weeks, byDiscipline, accuracyWeeks, dailyGoal: daily, weeklyGoal: weekly };
}

/** Dados do calendário de um mês e do mapa de intensidade (365 dias). */
export async function getCalendar(db: DB, month: Range, today = todayISO()) {
  const goals = await hourGoals(db);
  const year = { from: addDays(today, -364), to: today };
  const perDay = await minutesPerDay(db, {}, { from: year.from < month.from ? year.from : month.from, to: month.to > today ? month.to : today });
  const acts = await listActivities(db, month);
  const reviews = await db
    .select({ dueDate: s.reviews.dueDate, status: s.reviews.status })
    .from(s.reviews)
    .where(and(isNull(s.reviews.deletedAt), ne(s.reviews.status, "cancelada"), gte(s.reviews.dueDate, month.from), lte(s.reviews.dueDate, month.to)));
  const mocks = await db
    .select({ date: s.mockExams.date, name: s.mockExams.name })
    .from(s.mockExams)
    .where(and(isNull(s.mockExams.deletedAt), eq(s.mockExams.isTemplate, false), gte(s.mockExams.date, month.from), lte(s.mockExams.date, month.to)));
  const exams = await db
    .select({ date: s.contests.examDate, name: s.contests.name, official: s.contests.examDateOfficial })
    .from(s.contests)
    .where(and(isNull(s.contests.deletedAt), gte(s.contests.examDate, month.from), lte(s.contests.examDate, month.to)));

  const dailyGoalMin = goals.daily * 60;
  const level = (d: string) => {
    const m = perDay.get(d) ?? 0;
    if (m <= 0) return 0; // sem estudo
    if (m < dailyGoalMin * 0.5) return 1; // pouco estudo
    if (m < dailyGoalMin) return 2; // meta parcial
    return 3; // meta cumprida
  };

  const days = eachDay(month).map((d) => {
    const a = acts.filter((x) => x.date === d);
    return {
      date: d,
      minutes: perDay.get(d) ?? 0,
      level: level(d),
      restDay: goals.profile.restDays.includes(weekday(d)),
      activities: a.length,
      activitiesDone: a.filter((x) => x.status === "concluido").length,
      activitiesOpen: a.filter((x) => x.status === "nao_iniciado" || x.status === "em_andamento").length,
      reviews: reviews.filter((r) => r.dueDate === d).length,
      mocks: mocks.filter((m) => m.date === d).map((m) => m.name),
      exams: exams.filter((e) => e.date === d).map((e) => `${e.name}${e.official ? "" : " (data não oficial)"}`),
    };
  });
  const heat = eachDay(year).map((d) => ({ date: d, minutes: perDay.get(d) ?? 0, level: level(d) }));
  return { days, heat, dailyGoalMin, today };
}

/** Tudo o que aconteceu num dia (histórico). */
export async function getDayDetail(db: DB, date: string) {
  const sessions = await db
    .select({ s: s.studySessions, discipline: s.disciplines.name, topic: s.topics.name })
    .from(s.studySessions)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.studySessions.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.studySessions.topicId))
    .where(and(isNull(s.studySessions.deletedAt), eq(s.studySessions.date, date)))
    .orderBy(asc(s.studySessions.startedAt));
  const activities = await listActivities(db, { from: date, to: date }, { includeRescheduled: true });
  const reviews = await db
    .select({ r: s.reviews, discipline: s.disciplines.name, topic: s.topics.name })
    .from(s.reviews)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.reviews.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.reviews.topicId))
    .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.dueDate, date)));
  const questions = await db
    .select({ total: sql<number>`coalesce(sum(${s.questionLogs.total}),0)`, correct: sql<number>`coalesce(sum(${s.questionLogs.correct}),0)` })
    .from(s.questionLogs)
    .where(and(isNull(s.questionLogs.deletedAt), eq(s.questionLogs.date, date)));
  return { sessions, activities, reviews, questions: questions[0] };
}

/** Próximas revisões e últimos erros (listas rápidas do dashboard). */
export async function quickLists(db: DB, today = todayISO()) {
  const nextReviews = await db
    .select({ r: s.reviews, discipline: s.disciplines.name, topic: s.topics.name })
    .from(s.reviews)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.reviews.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.reviews.topicId))
    .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "pendente")))
    .orderBy(asc(s.reviews.dueDate))
    .limit(5);
  const lastErrors = await db
    .select({ e: s.errorEntries, discipline: s.disciplines.name, topic: s.topics.name })
    .from(s.errorEntries)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.errorEntries.topicId))
    .where(isNull(s.errorEntries.deletedAt))
    .orderBy(desc(s.errorEntries.date), desc(s.errorEntries.createdAt))
    .limit(5);
  const errorTopics = await db
    .select({ topic: s.topics.name, discipline: s.disciplines.name, n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .innerJoin(s.topics, eq(s.topics.id, s.errorEntries.topicId))
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .where(isNull(s.errorEntries.deletedAt))
    .groupBy(s.errorEntries.topicId)
    .orderBy(desc(sql`count(*)`))
    .limit(5);
  const nextExam = await db
    .select()
    .from(s.contests)
    .where(and(isNull(s.contests.deletedAt), gte(s.contests.examDate, today)))
    .orderBy(asc(s.contests.examDate))
    .limit(1);

  // Disciplinas que precisam de atenção: estão no cronograma-base e tiveram pouco ou nenhum estudo nos últimos 14 dias
  const r14 = lastNDays(14, today);
  const planned = await db
    .select({ id: s.disciplines.id, name: s.disciplines.name, weekMin: sql<number>`sum(${s.scheduleTemplateBlocks.durationMin})` })
    .from(s.scheduleTemplateBlocks)
    .innerJoin(s.disciplines, and(eq(s.disciplines.id, s.scheduleTemplateBlocks.disciplineId), isNull(s.disciplines.deletedAt)))
    .where(isNull(s.scheduleTemplateBlocks.deletedAt))
    .groupBy(s.disciplines.id);
  const studied = await db
    .select({ id: s.studySessions.disciplineId, sec: sql<number>`sum(${s.studySessions.durationSec})`, last: sql<string>`max(${s.studySessions.date})` })
    .from(s.studySessions)
    .where(sessionWhere({}, r14))
    .groupBy(s.studySessions.disciplineId);
  const st = new Map(studied.map((x) => [x.id, x]));
  const attention = planned
    .map((p) => ({ name: p.name, plannedHours14: (Number(p.weekMin) * 2) / 60, studiedHours14: Number(st.get(p.id)?.sec ?? 0) / 3600 }))
    .filter((p) => p.studiedHours14 < p.plannedHours14 * 0.5)
    .sort((a, b) => a.studiedHours14 / a.plannedHours14 - b.studiedHours14 / b.plannedHours14)
    .slice(0, 5);

  const [{ any }] = await db.select({ any: sql<number>`count(*)` }).from(s.studySessions).where(isNull(s.studySessions.deletedAt));
  // Sem nenhum registro ainda, não há base para apontar disciplinas negligenciadas.
  return { nextReviews, lastErrors, errorTopics, nextExam: nextExam[0] ?? null, attention: Number(any) ? attention : null };
}
