import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { DomainError } from "./errors";
import { scheduleForTopic } from "./reviews";
import { todayISO } from "@/lib/dates";

export const disciplineInput = z.object({
  name: z.string().trim().min(2, "Informe o nome da disciplina.").max(80, "Nome longo demais."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const topicInput = z.object({
  disciplineId: z.string().min(1),
  parentId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(2, "Informe o nome do assunto.").max(160, "Nome longo demais."),
  track: z.enum(s.TRACKS),
  status: z.enum(s.TOPIC_STATUS),
  mastery: z.enum(s.MASTERY).nullable().optional(),
  priority: z.number().int().min(0).max(2),
  notes: z.string().trim().max(4000).optional().nullable(),
});

const norm = (x: string) => x.trim().toLocaleLowerCase("pt-BR");

export async function listDisciplines(db: DB) {
  return db.select().from(s.disciplines).where(isNull(s.disciplines.deletedAt)).orderBy(asc(s.disciplines.sortOrder), asc(s.disciplines.name));
}

async function assertUniqueDiscipline(db: DB, name: string, exceptId?: string) {
  const rows = await db.select({ id: s.disciplines.id, name: s.disciplines.name }).from(s.disciplines).where(isNull(s.disciplines.deletedAt));
  if (rows.some((r) => r.id !== exceptId && norm(r.name) === norm(name))) {
    throw new DomainError("Já existe uma disciplina com esse nome.");
  }
}

export async function createDiscipline(db: DB, input: z.input<typeof disciplineInput>) {
  const data = disciplineInput.parse(input);
  await assertUniqueDiscipline(db, data.name);
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${s.disciplines.sortOrder}), 0)` }).from(s.disciplines);
  return createRecord(db, s.disciplines, "disciplines", { ...data, notes: data.notes || null, sortOrder: Number(max) + 1 });
}

export async function updateDiscipline(db: DB, id: string, input: z.input<typeof disciplineInput>) {
  const data = disciplineInput.parse(input);
  await assertUniqueDiscipline(db, data.name, id);
  return updateRecord(db, s.disciplines, "disciplines", id, { ...data, notes: data.notes || null });
}

/** Exclui a disciplina e seus assuntos (exclusão lógica: horas e questões antigas continuam no histórico). */
export async function deleteDiscipline(db: DB, id: string) {
  const topics = await db.select({ id: s.topics.id }).from(s.topics).where(and(eq(s.topics.disciplineId, id), isNull(s.topics.deletedAt)));
  for (const t of topics) await softDelete(db, s.topics, "topics", t.id);
  await softDelete(db, s.disciplines, "disciplines", id);
}

async function assertUniqueTopic(db: DB, disciplineId: string, parentId: string | null, name: string, exceptId?: string) {
  const rows = await db
    .select({ id: s.topics.id, name: s.topics.name })
    .from(s.topics)
    .where(
      and(
        eq(s.topics.disciplineId, disciplineId),
        parentId ? eq(s.topics.parentId, parentId) : isNull(s.topics.parentId),
        isNull(s.topics.deletedAt),
      ),
    );
  if (rows.some((r) => r.id !== exceptId && norm(r.name) === norm(name))) {
    throw new DomainError(parentId ? "Já existe um subassunto com esse nome neste assunto." : "Já existe um assunto com esse nome nesta disciplina.");
  }
}

export async function createTopic(db: DB, input: z.input<typeof topicInput>) {
  const data = topicInput.parse(input);
  const parentId = data.parentId ?? null;
  const [disc] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, data.disciplineId), isNull(s.disciplines.deletedAt)));
  if (!disc) throw new DomainError("Disciplina não encontrada.");
  if (parentId) {
    const [parent] = await db.select().from(s.topics).where(and(eq(s.topics.id, parentId), isNull(s.topics.deletedAt)));
    if (!parent || parent.disciplineId !== data.disciplineId) throw new DomainError("Assunto principal inválido.");
    if (parent.parentId) throw new DomainError("Subassuntos não podem ter outro nível abaixo.");
  }
  await assertUniqueTopic(db, data.disciplineId, parentId, data.name);
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${s.topics.sortOrder}), -1)` })
    .from(s.topics)
    .where(eq(s.topics.disciplineId, data.disciplineId));
  return createRecord(db, s.topics, "topics", {
    ...data,
    parentId,
    mastery: data.mastery ?? null,
    notes: data.notes || null,
    sortOrder: Number(max) + 1,
  });
}

export async function updateTopic(db: DB, id: string, input: z.input<typeof topicInput>) {
  const data = topicInput.parse(input);
  const [current] = await db.select().from(s.topics).where(eq(s.topics.id, id));
  if (!current || current.deletedAt) throw new DomainError("Assunto não encontrado.");
  await assertUniqueTopic(db, current.disciplineId, current.parentId, data.name, id);
  const concluding = data.status === "estudado" && (current.status === "nao_estudado" || current.status === "em_andamento");
  const row = await updateRecord(db, s.topics, "topics", id, {
    name: data.name,
    track: data.track,
    status: data.status,
    mastery: data.mastery ?? null,
    priority: data.priority,
    notes: data.notes || null,
    ...(concluding && !current.completedOn ? { completedOn: todayISO() } : {}),
  });
  // Assunto concluído → revisões automáticas (24 h, 7, 15, 30 dias ou os intervalos configurados)
  if (concluding) await scheduleForTopic(db, id);
  return row;
}

/** Marca o assunto como estudado (concluído) e programa as revisões. */
export async function completeTopic(db: DB, id: string) {
  const [t] = await db.select().from(s.topics).where(eq(s.topics.id, id));
  if (!t || t.deletedAt) throw new DomainError("Assunto não encontrado.");
  if (t.status !== "nao_estudado" && t.status !== "em_andamento") throw new DomainError("Este assunto já está concluído.");
  await updateRecord(db, s.topics, "topics", id, { status: "estudado", completedOn: t.completedOn ?? todayISO(), firstStudiedOn: t.firstStudiedOn ?? todayISO() });
  return scheduleForTopic(db, id);
}

export async function deleteTopic(db: DB, id: string) {
  const children = await db.select({ id: s.topics.id }).from(s.topics).where(and(eq(s.topics.parentId, id), isNull(s.topics.deletedAt)));
  for (const c of children) await softDelete(db, s.topics, "topics", c.id);
  await softDelete(db, s.topics, "topics", id);
}

/** Assuntos ativos com estatísticas calculadas dos registros reais. */
export async function topicsWithStats(db: DB, disciplineId?: string) {
  const where = disciplineId ? and(isNull(s.topics.deletedAt), eq(s.topics.disciplineId, disciplineId)) : isNull(s.topics.deletedAt);
  const topics = await db.select().from(s.topics).where(where).orderBy(asc(s.topics.sortOrder), asc(s.topics.name));

  const sess = await db
    .select({
      topicId: s.studySessions.topicId,
      sec: sql<number>`sum(${s.studySessions.durationSec})`,
      first: sql<string>`min(${s.studySessions.date})`,
    })
    .from(s.studySessions)
    .where(isNull(s.studySessions.deletedAt))
    .groupBy(s.studySessions.topicId);
  const qs = await db
    .select({
      topicId: s.questionLogs.topicId,
      total: sql<number>`sum(${s.questionLogs.total})`,
      correct: sql<number>`sum(${s.questionLogs.correct})`,
    })
    .from(s.questionLogs)
    .where(isNull(s.questionLogs.deletedAt))
    .groupBy(s.questionLogs.topicId);
  const rv = await db
    .select({
      topicId: s.reviews.topicId,
      n: sql<number>`count(*)`,
      last: sql<string>`max(${s.reviews.doneOn})`,
    })
    .from(s.reviews)
    .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "concluida")))
    .groupBy(s.reviews.topicId);

  const byId = <T extends { topicId: string | null }>(rows: T[]) => new Map(rows.map((r) => [r.topicId, r]));
  const S = byId(sess), Q = byId(qs), R = byId(rv);
  return topics.map((t) => {
    const ss = S.get(t.id), q = Q.get(t.id), r = R.get(t.id);
    const total = Number(q?.total ?? 0), correct = Number(q?.correct ?? 0);
    return {
      ...t,
      minutes: Math.round(Number(ss?.sec ?? 0) / 60),
      firstStudied: t.firstStudiedOn ?? ss?.first ?? null,
      questions: total,
      accuracy: total ? Math.round((correct / total) * 1000) / 10 : null,
      reviewsDone: Number(r?.n ?? 0),
      lastReview: r?.last ?? null,
    };
  });
}

/** Minutos estudados por disciplina (todas as sessões). */
export async function minutesByDiscipline(db: DB) {
  const rows = await db
    .select({ disciplineId: s.studySessions.disciplineId, sec: sql<number>`sum(${s.studySessions.durationSec})` })
    .from(s.studySessions)
    .where(isNull(s.studySessions.deletedAt))
    .groupBy(s.studySessions.disciplineId);
  return new Map(rows.map((r) => [r.disciplineId, Math.round(Number(r.sec) / 60)]));
}

export async function getDiscipline(db: DB, id: string) {
  const [d] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, id), isNull(s.disciplines.deletedAt)));
  return d ?? null;
}

