/**
 * Revisões espaçadas.
 * - Ao concluir um assunto (status "estudado"), cria as revisões automáticas nos intervalos das configurações.
 * - "Atrasada" é calculado: pendente com data anterior a hoje.
 * - Reagendar cria uma nova revisão e mantém a original no histórico (status "reagendada").
 * - O tempo informado na revisão é só da revisão; horas de estudo continuam vindo apenas das sessões.
 */
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { addDays, isISODate, todayISO } from "@/lib/dates";
import { getSetting, DEFAULT_REVIEW_INTERVALS } from "@/lib/settings";
import { DomainError } from "./errors";
import type { Range } from "./period";

type Mastery = (typeof s.MASTERY)[number];

export async function reviewIntervals(db: DB) {
  return getSetting(db, "intervalos_revisao", DEFAULT_REVIEW_INTERVALS);
}

/** Programa as revisões automáticas de um assunto. Não duplica se já houver automáticas pendentes. */
export async function scheduleForTopic(db: DB, topicId: string, baseDate = todayISO()) {
  const [t] = await db.select().from(s.topics).where(eq(s.topics.id, topicId));
  if (!t || t.deletedAt) throw new DomainError("Assunto não encontrado.");
  const pending = await db
    .select({ id: s.reviews.id })
    .from(s.reviews)
    .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.topicId, topicId), eq(s.reviews.status, "pendente"), eq(s.reviews.kind, "automatica")));
  if (pending.length) return { created: 0, existing: pending.length };
  const intervals = await reviewIntervals(db);
  for (const iv of intervals) {
    await createRecord(db, s.reviews, "reviews", {
      disciplineId: t.disciplineId,
      topicId,
      originalStudyDate: baseDate,
      dueDate: addDays(baseDate, iv.days),
      intervalLabel: iv.label,
      kind: "automatica",
      status: "pendente",
    });
  }
  return { created: intervals.length, existing: 0 };
}

export const reviewInput = z.object({
  disciplineId: z.string().min(1, "Selecione a disciplina."),
  topicId: z.string().min(1).nullable().optional(),
  originalStudyDate: z.string().refine(isISODate, "Data do estudo inválida.").nullable().optional(),
  dueDate: z.string().refine(isISODate, "Informe a data prevista."),
  kind: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  sourceErrorId: z.string().min(1).nullable().optional(),
});

export async function createReview(db: DB, input: z.input<typeof reviewInput>) {
  const d = reviewInput.parse(input);
  if (d.topicId) {
    const [t] = await db.select().from(s.topics).where(and(eq(s.topics.id, d.topicId), isNull(s.topics.deletedAt)));
    if (!t || t.disciplineId !== d.disciplineId) throw new DomainError("O assunto escolhido não pertence a essa disciplina.");
  }
  if (d.sourceErrorId) {
    const dup = await db
      .select({ id: s.reviews.id })
      .from(s.reviews)
      .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.sourceErrorId, d.sourceErrorId), eq(s.reviews.status, "pendente")));
    if (dup.length) throw new DomainError("Este erro já tem uma revisão pendente.");
  }
  return createRecord(db, s.reviews, "reviews", {
    disciplineId: d.disciplineId,
    topicId: d.topicId ?? null,
    originalStudyDate: d.originalStudyDate ?? null,
    dueDate: d.dueDate,
    kind: d.kind || (d.sourceErrorId ? "erro" : "manual"),
    intervalLabel: "personalizado",
    notes: d.notes || null,
    sourceErrorId: d.sourceErrorId ?? null,
    status: "pendente",
  });
}

async function pendingReview(db: DB, id: string) {
  const [r] = await db.select().from(s.reviews).where(eq(s.reviews.id, id));
  if (!r || r.deletedAt) throw new DomainError("Revisão não encontrada.");
  if (r.status !== "pendente") throw new DomainError("Só é possível alterar revisões pendentes.");
  return r;
}

/** Edita data prevista, tipo e observações de uma revisão pendente. */
export async function updateReview(db: DB, id: string, input: { dueDate: string; kind?: string | null; notes?: string | null }) {
  await pendingReview(db, id);
  if (!isISODate(input.dueDate)) throw new DomainError("Data prevista inválida.");
  return updateRecord(db, s.reviews, "reviews", id, { dueDate: input.dueDate, kind: input.kind || null, notes: input.notes || null });
}

export const completeInput = z.object({
  mastery: z.enum(s.MASTERY, { message: "Informe como foi a lembrança do conteúdo." }),
  timeMin: z.number().int().min(1).max(600).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  doneOn: z.string().refine(isISODate).optional(),
});

/** Conclui a revisão e atualiza o domínio do assunto (e o erro de origem, se houver). */
export async function completeReview(db: DB, id: string, input: z.input<typeof completeInput>, today = todayISO()) {
  const r = await pendingReview(db, id);
  const d = completeInput.parse(input);
  const doneOn = d.doneOn ?? today;
  if (doneOn > today) throw new DomainError("A data da revisão não pode estar no futuro.");
  await updateRecord(db, s.reviews, "reviews", id, {
    status: "concluida",
    doneOn,
    mastery: d.mastery,
    timeMin: d.timeMin ?? null,
    notes: [r.notes, d.notes].filter(Boolean).join("\n") || null,
  });
  if (r.topicId) {
    const [t] = await db.select().from(s.topics).where(eq(s.topics.id, r.topicId));
    if (t && !t.deletedAt) {
      const others = await db
        .select({ id: s.reviews.id })
        .from(s.reviews)
        .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.topicId, r.topicId), eq(s.reviews.status, "pendente")));
      let status = t.status;
      if (d.mastery === "dominio_completo" && others.length === 0) status = "dominado";
      else if (t.status === "estudado" || t.status === "dominado") status = "em_revisao";
      else if (t.status === "nao_estudado") status = "em_andamento";
      await updateRecord(db, s.topics, "topics", t.id, { mastery: d.mastery as Mastery, status });
    }
  }
  if (r.sourceErrorId) {
    const [e] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, r.sourceErrorId));
    if (e && !e.deletedAt && !e.reviewed) await updateRecord(db, s.errorEntries, "error_entries", e.id, { reviewed: true });
  }
}

/** Reagenda: a original vira "reagendada" (histórico) e uma nova pendente é criada. */
export async function rescheduleReview(db: DB, id: string, newDate: string, reason?: string | null) {
  const r = await pendingReview(db, id);
  if (!isISODate(newDate)) throw new DomainError("Informe a nova data.");
  if (newDate === r.dueDate) throw new DomainError("Escolha uma data diferente da atual.");
  await updateRecord(db, s.reviews, "reviews", id, {
    status: "reagendada",
    notes: [r.notes, `Reagendada para ${newDate.split("-").reverse().join("/")}${reason ? `: ${reason}` : ""}`].filter(Boolean).join("\n"),
  });
  return createRecord(db, s.reviews, "reviews", {
    disciplineId: r.disciplineId,
    topicId: r.topicId,
    originalStudyDate: r.originalStudyDate,
    dueDate: newDate,
    intervalLabel: r.intervalLabel,
    kind: r.kind,
    status: "pendente",
    sourceErrorId: r.sourceErrorId,
    rescheduledFromId: r.id,
  });
}

export async function cancelReview(db: DB, id: string, reason?: string | null) {
  const r = await pendingReview(db, id);
  await updateRecord(db, s.reviews, "reviews", id, { status: "cancelada", notes: [r.notes, reason ? `Cancelada: ${reason}` : "Cancelada"].filter(Boolean).join("\n") });
}

export async function deleteReview(db: DB, id: string) {
  await softDelete(db, s.reviews, "reviews", id);
}

// ───────── Consultas ─────────

const LOW: string[] = ["nao_lembro", "lembro_parcialmente"];

export type ReviewFilters = { status?: (typeof s.REVIEW_STATUS)[number] | "atrasada" | null; disciplineId?: string | null; range?: Range | null };

function baseRows(db: DB, where: SQL) {
  return db
    .select({ r: s.reviews, discipline: s.disciplines.name, color: s.disciplines.color, topic: s.topics.name, topicMastery: s.topics.mastery, topicPriority: s.topics.priority })
    .from(s.reviews)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.reviews.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.reviews.topicId))
    .where(where);
}

export async function listReviews(db: DB, f: ReviewFilters, today = todayISO()) {
  const c: SQL[] = [isNull(s.reviews.deletedAt)];
  if (f.status === "atrasada") c.push(eq(s.reviews.status, "pendente"), sql`${s.reviews.dueDate} < ${today}`);
  else if (f.status) c.push(eq(s.reviews.status, f.status));
  if (f.disciplineId) c.push(eq(s.reviews.disciplineId, f.disciplineId));
  if (f.range) c.push(gte(s.reviews.dueDate, f.range.from), lte(s.reviews.dueDate, f.range.to));
  const rows = await baseRows(db, and(...c)!).orderBy(f.status && f.status !== "pendente" && f.status !== "atrasada" ? desc(s.reviews.dueDate) : asc(s.reviews.dueDate)).limit(300);
  return rows.map((x) => ({ ...x, late: x.r.status === "pendente" && x.r.dueDate < today }));
}
export type ReviewRow = Awaited<ReturnType<typeof listReviews>>[number];

/**
 * Fila do dia (pendentes com data até hoje), em ordem de prioridade:
 * 1) atrasadas; 2) baixo domínio; 3) muitos erros no caderno; 4) importantes para o edital; 5) periódicas normais.
 */
export async function reviewQueue(db: DB, today = todayISO()) {
  const rows = await baseRows(db, and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "pendente"), lte(s.reviews.dueDate, today))!);
  const topicIds = [...new Set(rows.map((r) => r.r.topicId).filter(Boolean))] as string[];
  const errCounts = topicIds.length
    ? await db
        .select({ id: s.errorEntries.topicId, n: sql<number>`count(*)` })
        .from(s.errorEntries)
        .where(and(isNull(s.errorEntries.deletedAt), eq(s.errorEntries.reviewed, false), inArray(s.errorEntries.topicId, topicIds)))
        .groupBy(s.errorEntries.topicId)
    : [];
  const em = new Map(errCounts.map((e) => [e.id, Number(e.n)]));
  const ERR_MANY = 3;
  const ranked = rows.map((x) => {
    const errors = x.r.topicId ? em.get(x.r.topicId) ?? 0 : 0;
    let rank = 5, reason = "Revisão periódica";
    if (x.r.dueDate < today) { rank = 1; reason = "Atrasada"; }
    else if (x.topicMastery && LOW.includes(x.topicMastery)) { rank = 2; reason = "Domínio baixo"; }
    else if (errors >= ERR_MANY) { rank = 3; reason = `${errors} erros não revisados no caderno`; }
    else if ((x.topicPriority ?? 0) >= 1) { rank = 4; reason = "Assunto prioritário"; }
    return { ...x, late: x.r.dueDate < today, errors, rank, reason };
  });
  ranked.sort((a, b) => a.rank - b.rank || a.r.dueDate.localeCompare(b.r.dueDate) || b.errors - a.errors);
  return ranked;
}
export type QueueItem = Awaited<ReturnType<typeof reviewQueue>>[number];

export async function reviewCounts(db: DB, today = todayISO()) {
  const [r] = await db
    .select({
      today: sql<number>`sum(case when ${s.reviews.status}='pendente' and ${s.reviews.dueDate} = ${today} then 1 else 0 end)`,
      late: sql<number>`sum(case when ${s.reviews.status}='pendente' and ${s.reviews.dueDate} < ${today} then 1 else 0 end)`,
      upcoming: sql<number>`sum(case when ${s.reviews.status}='pendente' and ${s.reviews.dueDate} > ${today} then 1 else 0 end)`,
      done7: sql<number>`sum(case when ${s.reviews.status}='concluida' and ${s.reviews.doneOn} >= ${addDays(today, -6)} then 1 else 0 end)`,
    })
    .from(s.reviews)
    .where(isNull(s.reviews.deletedAt));
  return { today: Number(r.today ?? 0), late: Number(r.late ?? 0), upcoming: Number(r.upcoming ?? 0), done7: Number(r.done7 ?? 0) };
}
