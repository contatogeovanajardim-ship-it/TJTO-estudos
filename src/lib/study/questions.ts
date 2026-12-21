/**
 * Registro de questões. É a ÚNICA fonte dos totais de questões e acertos.
 * O caderno de erros não soma aqui; simulados geram seus próprios registros (ligados por mockExamId)
 * e só podem ser alterados pelo simulado, para nunca contar duas vezes.
 */
import { and, asc, desc, eq, gte, isNull, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { addDays, daysBetween, isISODate, todayISO } from "@/lib/dates";
import { DomainError } from "./errors";
import { addMonths, monthRange, weekStart, type Range } from "./period";

export const questionInput = z
  .object({
    date: z.string().refine(isISODate, "Data inválida."),
    disciplineId: z.string().min(1, "Selecione a disciplina."),
    topicId: z.string().min(1).nullable().optional(),
    board: z.string().trim().max(80).nullable().optional(),
    contestId: z.string().min(1).nullable().optional(),
    track: z.enum(s.TRACKS).default("ambos"),
    platform: z.string().trim().max(80).nullable().optional(),
    total: z.number({ message: "Informe a quantidade." }).int().min(1, "Informe pelo menos 1 questão.").max(2000, "Quantidade alta demais para um registro."),
    correct: z.number({ message: "Informe os acertos." }).int().min(0, "Acertos não podem ser negativos."),
    wrong: z.number({ message: "Informe os erros." }).int().min(0, "Erros não podem ser negativos."),
    timeMin: z.number().int().min(1).max(960).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .superRefine((q, ctx) => {
    if (q.correct + q.wrong !== q.total)
      ctx.addIssue({ code: "custom", path: ["wrong"], message: `Acertos + erros (${q.correct + q.wrong}) precisam somar a quantidade (${q.total}).` });
    if (q.date > todayISO()) ctx.addIssue({ code: "custom", path: ["date"], message: "A data não pode estar no futuro." });
  });
export type QuestionInput = z.input<typeof questionInput>;

async function checkRefs(db: DB, d: z.output<typeof questionInput>) {
  const [disc] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, d.disciplineId), isNull(s.disciplines.deletedAt)));
  if (!disc) throw new DomainError("Disciplina não encontrada.");
  if (d.topicId) {
    const [t] = await db.select().from(s.topics).where(and(eq(s.topics.id, d.topicId), isNull(s.topics.deletedAt)));
    if (!t || t.disciplineId !== d.disciplineId) throw new DomainError("O assunto escolhido não pertence a essa disciplina.");
  }
}

const clean = (d: z.output<typeof questionInput>) => ({
  ...d,
  topicId: d.topicId ?? null,
  board: d.board || null,
  contestId: d.contestId ?? null,
  platform: d.platform || null,
  timeMin: d.timeMin ?? null,
  notes: d.notes || null,
});

export async function createQuestionLog(db: DB, input: QuestionInput) {
  const d = questionInput.parse(input);
  await checkRefs(db, d);
  return createRecord(db, s.questionLogs, "question_logs", clean(d));
}

async function editable(db: DB, id: string) {
  const [q] = await db.select().from(s.questionLogs).where(eq(s.questionLogs.id, id));
  if (!q || q.deletedAt) throw new DomainError("Registro de questões não encontrado.");
  if (q.mockExamId) throw new DomainError("Este registro vem de um simulado. Altere pelo simulado, para não contar duas vezes.");
  return q;
}

export async function updateQuestionLog(db: DB, id: string, input: QuestionInput) {
  await editable(db, id);
  const d = questionInput.parse(input);
  await checkRefs(db, d);
  const linked = await linkedErrorCount(db, id);
  if (d.wrong < linked) throw new DomainError(`Já há ${linked} erro(s) deste registro no caderno. Os erros não podem ficar abaixo disso.`);
  return updateRecord(db, s.questionLogs, "question_logs", id, clean(d));
}

export async function deleteQuestionLog(db: DB, id: string) {
  await editable(db, id);
  await softDelete(db, s.questionLogs, "question_logs", id);
}

export async function linkedErrorCount(db: DB, questionLogId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .where(and(isNull(s.errorEntries.deletedAt), eq(s.errorEntries.questionLogId, questionLogId)));
  return Number(r.n);
}

// ───────── Consultas ─────────

export type QFilters = {
  disciplineId?: string | null;
  topicId?: string | null;
  board?: string | null;
  contestId?: string | null;
  track?: "tecnico" | "analista" | null;
};

export function qWhere(f: QFilters, range?: Range | null): SQL {
  const c: SQL[] = [isNull(s.questionLogs.deletedAt)];
  if (range) c.push(gte(s.questionLogs.date, range.from), lte(s.questionLogs.date, range.to));
  if (f.disciplineId) c.push(eq(s.questionLogs.disciplineId, f.disciplineId));
  if (f.topicId) c.push(eq(s.questionLogs.topicId, f.topicId));
  if (f.board) c.push(sql`lower(${s.questionLogs.board}) = lower(${f.board})`);
  if (f.contestId) c.push(eq(s.questionLogs.contestId, f.contestId));
  if (f.track) c.push(sql`${s.questionLogs.track} in (${f.track}, 'ambos')`);
  return and(...c)!;
}

const acc = (t: number, c: number) => (t ? (c / t) * 100 : null);

export async function listQuestionLogs(db: DB, f: QFilters, range: Range | null, limit = 200) {
  const rows = await db
    .select({ q: s.questionLogs, discipline: s.disciplines.name, color: s.disciplines.color, topic: s.topics.name, mock: s.mockExams.name })
    .from(s.questionLogs)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.questionLogs.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.questionLogs.topicId))
    .leftJoin(s.mockExams, eq(s.mockExams.id, s.questionLogs.mockExamId))
    .where(qWhere(f, range))
    .orderBy(desc(s.questionLogs.date), desc(s.questionLogs.createdAt))
    .limit(limit);
  const errs = await db
    .select({ id: s.errorEntries.questionLogId, n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .where(and(isNull(s.errorEntries.deletedAt), sql`${s.errorEntries.questionLogId} is not null`))
    .groupBy(s.errorEntries.questionLogId);
  const em = new Map(errs.map((e) => [e.id, Number(e.n)]));
  return rows.map((r) => ({ ...r, inErrorBook: em.get(r.q.id) ?? 0, accuracy: acc(r.q.total, r.q.correct) }));
}
export type QuestionRow = Awaited<ReturnType<typeof listQuestionLogs>>[number];

async function totals(db: DB, f: QFilters, range: Range | null) {
  const [r] = await db
    .select({ t: sql<number>`coalesce(sum(${s.questionLogs.total}),0)`, c: sql<number>`coalesce(sum(${s.questionLogs.correct}),0)`, m: sql<number>`coalesce(sum(${s.questionLogs.timeMin}),0)` })
    .from(s.questionLogs)
    .where(qWhere(f, range));
  const t = Number(r.t), c = Number(r.c);
  return { total: t, correct: c, wrong: t - c, accuracy: acc(t, c), timeMin: Number(r.m) };
}

/** Estatísticas da página de questões. range = null → todo o período. */
export async function questionStats(db: DB, f: QFilters, range: Range | null, today = todayISO()) {
  const cur = await totals(db, f, range);
  // Período anterior de mesmo tamanho (para comparação)
  let prev = null as null | Awaited<ReturnType<typeof totals>>;
  let prevRange: Range | null = null;
  if (range) {
    const len = daysBetween(range.from, range.to) + 1;
    prevRange = { from: addDays(range.from, -len), to: addDays(range.from, -1) };
    prev = await totals(db, f, prevRange);
  }
  const group = async (col: SQL, nameCol: SQL) => {
    return db
      .select({ key: col, name: nameCol, t: sql<number>`sum(${s.questionLogs.total})`, c: sql<number>`sum(${s.questionLogs.correct})` })
      .from(s.questionLogs)
      .leftJoin(s.disciplines, eq(s.disciplines.id, s.questionLogs.disciplineId))
      .leftJoin(s.topics, eq(s.topics.id, s.questionLogs.topicId))
      .leftJoin(s.contests, eq(s.contests.id, s.questionLogs.contestId))
      .where(qWhere(f, range))
      .groupBy(col);
  };
  const shape = (rows: { key: unknown; name: unknown; t: number; c: number }[], empty: string) =>
    rows
      .map((r) => ({ key: String(r.key ?? "-"), name: (r.name as string | null) ?? empty, total: Number(r.t), correct: Number(r.c), accuracy: acc(Number(r.t), Number(r.c)) ?? 0 }))
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total);

  const byDiscipline = shape(await group(sql`${s.questionLogs.disciplineId}`, sql`max(${s.disciplines.name})`), "Sem disciplina");
  const byBoard = shape(await group(sql`lower(coalesce(${s.questionLogs.board}, ''))`, sql`max(${s.questionLogs.board})`), "Banca não informada");
  const byContest = shape(await group(sql`${s.questionLogs.contestId}`, sql`max(${s.contests.name})`), "Sem concurso");
  const byTrack = shape(await group(sql`${s.questionLogs.track}`, sql`${s.questionLogs.track}`), "—");

  // Assuntos: acerto x erros no caderno x domínio → "alto erro e baixo domínio"
  const byTopicRows = await db
    .select({ id: s.questionLogs.topicId, name: s.topics.name, discipline: s.disciplines.name, mastery: s.topics.mastery, t: sql<number>`sum(${s.questionLogs.total})`, c: sql<number>`sum(${s.questionLogs.correct})` })
    .from(s.questionLogs)
    .innerJoin(s.topics, eq(s.topics.id, s.questionLogs.topicId))
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.questionLogs.disciplineId))
    .where(qWhere(f, range))
    .groupBy(s.questionLogs.topicId);
  const LOW = ["nao_lembro", "lembro_parcialmente"];
  const weakTopics = byTopicRows
    .map((r) => ({ id: r.id!, name: r.name, discipline: r.discipline, mastery: r.mastery, total: Number(r.t), errorRate: 100 - (acc(Number(r.t), Number(r.c)) ?? 0) }))
    .filter((r) => r.total >= 5 && r.errorRate >= 40 && (!r.mastery || LOW.includes(r.mastery)))
    .sort((a, b) => b.errorRate - a.errorRate)
    .slice(0, 10);

  // Evolução semanal (12 semanas) e mensal (6 meses)
  const firstMonday = addDays(weekStart(today), -7 * 11);
  const rows = await db
    .select({ date: s.questionLogs.date, t: s.questionLogs.total, c: s.questionLogs.correct })
    .from(s.questionLogs)
    .where(qWhere(f, { from: addMonths(monthRange(today).from, -5), to: today }));
  const sumIn = (r: Range) => {
    const x = rows.filter((q) => q.date >= r.from && q.date <= r.to);
    const t = x.reduce((a, q) => a + q.t, 0), c = x.reduce((a, q) => a + q.c, 0);
    return { total: t, correct: c, accuracy: acc(t, c) };
  };
  const weekly = Array.from({ length: 12 }, (_, i) => {
    const from = addDays(firstMonday, 7 * i);
    return { week: from, ...sumIn({ from, to: addDays(from, 6) }) };
  });
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const m = monthRange(addMonths(today, i - 5));
    return { month: m.from, ...sumIn(m) };
  });

  const boards = await db
    .selectDistinct({ b: s.questionLogs.board })
    .from(s.questionLogs)
    .where(and(isNull(s.questionLogs.deletedAt), sql`${s.questionLogs.board} is not null`))
    .orderBy(asc(s.questionLogs.board));

  return { cur, prev, prevRange, byDiscipline, byBoard, byContest, byTrack, weakTopics, weekly, monthly, boards: boards.map((b) => b.b!) };
}
