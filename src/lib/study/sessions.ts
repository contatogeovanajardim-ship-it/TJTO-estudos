import { and, desc, eq, gte, isNull, lte, ne, sql } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { formatTime, isISODate, todayISO } from "@/lib/dates";
import { DomainError } from "./errors";
import { brasiliaInstant, timeToMin, type Range } from "./period";

const MAX_SESSION_SEC = 16 * 3600;

export const sessionMeta = z.object({
  disciplineId: z.string().min(1, "Selecione a disciplina."),
  topicId: z.string().min(1).nullable().optional(),
  subtopic: z.string().trim().max(160).nullable().optional(),
  contestId: z.string().min(1).nullable().optional(),
  track: z.enum(s.TRACKS).default("ambos"),
  method: z.enum(s.STUDY_METHODS).nullable().optional(),
  activityId: z.string().min(1).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});
export type SessionMeta = z.input<typeof sessionMeta>;

export const manualSessionInput = sessionMeta.extend({
  date: z.string().refine(isISODate, "Data inválida."),
  start: z.string().refine((t) => timeToMin(t) !== null, "Horário de início inválido (use HH:MM)."),
  end: z.string().refine((t) => timeToMin(t) !== null, "Horário de término inválido (use HH:MM)."),
});

async function validateRefs(db: DB, m: z.output<typeof sessionMeta>) {
  const [d] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, m.disciplineId), isNull(s.disciplines.deletedAt)));
  if (!d) throw new DomainError("Disciplina não encontrada.");
  if (m.topicId) {
    const [t] = await db.select().from(s.topics).where(and(eq(s.topics.id, m.topicId), isNull(s.topics.deletedAt)));
    if (!t || t.disciplineId !== m.disciplineId) throw new DomainError("O assunto escolhido não pertence a essa disciplina.");
  }
  if (m.activityId) {
    const [a] = await db.select().from(s.activities).where(and(eq(s.activities.id, m.activityId), isNull(s.activities.deletedAt)));
    if (!a) throw new DomainError("Atividade do cronograma não encontrada.");
  }
}

/** Impede duas sessões no mesmo horário — evita contar o mesmo tempo duas vezes. */
async function assertNoOverlap(db: DB, startedAt: number, endedAt: number, exceptId?: string) {
  const conds = [isNull(s.studySessions.deletedAt), sql`${s.studySessions.startedAt} < ${endedAt}`, sql`${s.studySessions.endedAt} > ${startedAt}`];
  if (exceptId) conds.push(ne(s.studySessions.id, exceptId));
  const [clash] = await db.select().from(s.studySessions).where(and(...conds)).limit(1);
  if (clash) {
    throw new DomainError(
      `Já existe uma sessão registrada entre ${formatTime(clash.startedAt)} e ${formatTime(clash.endedAt)} de ${clash.date.split("-").reverse().join("/")}. O mesmo horário não pode ser contado duas vezes.`,
    );
  }
}

/** Efeitos de uma sessão sobre o assunto e a atividade (sem passar por cima do que você definiu). */
async function afterSession(db: DB, m: z.output<typeof sessionMeta>, date: string) {
  if (m.topicId) {
    const [t] = await db.select().from(s.topics).where(eq(s.topics.id, m.topicId));
    const patch: Partial<typeof s.topics.$inferSelect> = {};
    if (t.status === "nao_estudado") patch.status = "em_andamento";
    if (!t.firstStudiedOn || date < t.firstStudiedOn) patch.firstStudiedOn = date;
    if (Object.keys(patch).length) await updateRecord(db, s.topics, "topics", t.id, patch);
  }
  if (m.activityId) {
    const [a] = await db.select().from(s.activities).where(eq(s.activities.id, m.activityId));
    if (a.status === "nao_iniciado") await updateRecord(db, s.activities, "activities", a.id, { status: "em_andamento" });
  }
}

export async function saveSession(
  db: DB,
  meta: SessionMeta,
  startedAt: number,
  endedAt: number,
  source: "cronometro" | "manual",
  durationSec?: number,
) {
  const m = sessionMeta.parse(meta);
  await validateRefs(db, m);
  const dur = durationSec ?? Math.round((endedAt - startedAt) / 1000);
  if (endedAt <= startedAt || dur <= 0) throw new DomainError("O término precisa ser depois do início.");
  if (dur < 60) throw new DomainError("Sessões com menos de 1 minuto não são registradas.");
  if (dur > MAX_SESSION_SEC) throw new DomainError("Uma sessão não pode passar de 16 horas.");
  if (endedAt > Date.now() + 60_000) throw new DomainError("Não é possível registrar estudo no futuro.");
  await assertNoOverlap(db, startedAt, endedAt);
  const date = todayISO(startedAt);
  const row = await createRecord(db, s.studySessions, "study_sessions", {
    date,
    startedAt,
    endedAt,
    durationSec: dur,
    disciplineId: m.disciplineId,
    topicId: m.topicId ?? null,
    subtopic: m.subtopic || null,
    contestId: m.contestId ?? null,
    track: m.track,
    method: m.method ?? null,
    activityId: m.activityId ?? null,
    source,
    notes: m.notes || null,
  });
  await afterSession(db, m, date);
  return row;
}

export async function addManualSession(db: DB, input: z.input<typeof manualSessionInput>) {
  const d = manualSessionInput.parse(input);
  const startedAt = brasiliaInstant(d.date, d.start);
  const endedAt = brasiliaInstant(d.date, d.end);
  if (endedAt <= startedAt) throw new DomainError("O horário de término precisa ser depois do início.");
  return saveSession(db, d, startedAt, endedAt, "manual");
}

export async function updateManualSession(db: DB, id: string, input: z.input<typeof manualSessionInput>) {
  const d = manualSessionInput.parse(input);
  const [cur] = await db.select().from(s.studySessions).where(and(eq(s.studySessions.id, id), isNull(s.studySessions.deletedAt)));
  if (!cur) throw new DomainError("Sessão não encontrada.");
  await validateRefs(db, d);
  const startedAt = brasiliaInstant(d.date, d.start);
  const endedAt = brasiliaInstant(d.date, d.end);
  if (endedAt <= startedAt) throw new DomainError("O horário de término precisa ser depois do início.");
  const dur = Math.round((endedAt - startedAt) / 1000);
  if (dur < 60 || dur > MAX_SESSION_SEC) throw new DomainError("A sessão deve ter entre 1 minuto e 16 horas.");
  await assertNoOverlap(db, startedAt, endedAt, id);
  const out = await updateRecord(db, s.studySessions, "study_sessions", id, {
    date: d.date,
    startedAt,
    endedAt,
    durationSec: dur,
    disciplineId: d.disciplineId,
    topicId: d.topicId ?? null,
    subtopic: d.subtopic || null,
    method: d.method ?? null,
    track: d.track,
    activityId: d.activityId ?? null,
    notes: d.notes || null,
  });
  await afterSession(db, d, d.date);
  return out;
}

export async function deleteSession(db: DB, id: string) {
  await softDelete(db, s.studySessions, "study_sessions", id);
}

export async function listSessions(db: DB, range: Range) {
  return db
    .select({
      session: s.studySessions,
      disciplineName: s.disciplines.name,
      disciplineColor: s.disciplines.color,
      topicName: s.topics.name,
    })
    .from(s.studySessions)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.studySessions.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.studySessions.topicId))
    .where(and(isNull(s.studySessions.deletedAt), gte(s.studySessions.date, range.from), lte(s.studySessions.date, range.to)))
    .orderBy(desc(s.studySessions.startedAt));
}

/** Minutos realizados por atividade (soma das sessões ligadas a ela). */
export async function realizedByActivity(db: DB, activityIds: string[]) {
  if (!activityIds.length) return new Map<string, number>();
  const rows = await db
    .select({ id: s.studySessions.activityId, sec: sql<number>`sum(${s.studySessions.durationSec})` })
    .from(s.studySessions)
    .where(and(isNull(s.studySessions.deletedAt), sql`${s.studySessions.activityId} in ${activityIds}`))
    .groupBy(s.studySessions.activityId);
  return new Map(rows.map((r) => [r.id as string, Math.round(Number(r.sec) / 60)]));
}
