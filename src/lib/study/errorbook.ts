/**
 * Caderno de erros. Não soma nos totais de questões (esses vêm só de question_logs).
 * Um registro de questões ou simulado só pode mandar ao caderno até o número de erradas que tem.
 */
import { and, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { addDays, isISODate, todayISO } from "@/lib/dates";
import { DomainError } from "./errors";
import { createReview } from "./reviews";
import type { Range } from "./period";

const opt = (max: number) => z.string().trim().max(max).nullable().optional();

export const errorInput = z
  .object({
    date: z.string().refine(isISODate, "Data inválida."),
    disciplineId: z.string().min(1, "Selecione a disciplina."),
    topicId: z.string().min(1).nullable().optional(),
    subtopic: opt(160),
    board: opt(80),
    contestId: z.string().min(1).nullable().optional(),
    track: z.enum(s.TRACKS).default("ambos"),
    questionRef: opt(120),
    statement: opt(8000),
    markedAnswer: opt(500),
    correctAnswer: opt(500),
    explanation: opt(8000),
    legalBasis: opt(2000),
    article: opt(300),
    caseLaw: opt(2000),
    personalNote: opt(4000),
    link: z
      .string()
      .trim()
      .max(500)
      .refine((v) => !v || /^https?:\/\//i.test(v), "O link precisa começar com http:// ou https://")
      .nullable()
      .optional(),
    reason: z.enum(s.ERROR_REASONS).nullable().optional(),
    questionLogId: z.string().min(1).nullable().optional(),
    mockExamId: z.string().min(1).nullable().optional(),
  })
  .superRefine((e, ctx) => {
    if (e.date > todayISO()) ctx.addIssue({ code: "custom", path: ["date"], message: "A data não pode estar no futuro." });
    if (!e.statement && !e.questionRef && !e.personalNote)
      ctx.addIssue({ code: "custom", path: ["statement"], message: "Informe o enunciado, a identificação da questão ou uma observação." });
  });
export type ErrorInput = z.input<typeof errorInput>;

const clean = (d: z.output<typeof errorInput>) => {
  const out: Record<string, unknown> = { ...d };
  for (const [k, v] of Object.entries(out)) if (v === "" || v === undefined) out[k] = null;
  return out as typeof d;
};

async function checkLimits(db: DB, d: z.output<typeof errorInput>, exceptId?: string) {
  const [disc] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, d.disciplineId), isNull(s.disciplines.deletedAt)));
  if (!disc) throw new DomainError("Disciplina não encontrada.");
  if (d.topicId) {
    const [t] = await db.select().from(s.topics).where(and(eq(s.topics.id, d.topicId), isNull(s.topics.deletedAt)));
    if (!t || t.disciplineId !== d.disciplineId) throw new DomainError("O assunto escolhido não pertence a essa disciplina.");
  }
  const except = exceptId ? sql`${s.errorEntries.id} <> ${exceptId}` : undefined;
  if (d.questionLogId) {
    const [q] = await db.select().from(s.questionLogs).where(eq(s.questionLogs.id, d.questionLogId));
    if (!q || q.deletedAt) throw new DomainError("Registro de questões não encontrado.");
    const [n] = await db.select({ n: sql<number>`count(*)` }).from(s.errorEntries).where(and(isNull(s.errorEntries.deletedAt), eq(s.errorEntries.questionLogId, q.id), except));
    if (Number(n.n) >= q.wrong) throw new DomainError(`Esse registro tem ${q.wrong} errada(s) e todas já estão no caderno.`);
  }
  if (d.mockExamId) {
    const [m] = await db.select().from(s.mockExams).where(eq(s.mockExams.id, d.mockExamId));
    if (!m || m.deletedAt) throw new DomainError("Simulado não encontrado.");
    const [n] = await db.select({ n: sql<number>`count(*)` }).from(s.errorEntries).where(and(isNull(s.errorEntries.deletedAt), eq(s.errorEntries.mockExamId, m.id), except));
    if (Number(n.n) >= m.wrong) throw new DomainError(`Esse simulado tem ${m.wrong} errada(s) e todas já estão no caderno.`);
  }
}

export async function createError(db: DB, input: ErrorInput) {
  const d = errorInput.parse(input);
  await checkLimits(db, d);
  return createRecord(db, s.errorEntries, "error_entries", clean(d));
}

export async function updateError(db: DB, id: string, input: ErrorInput) {
  const [cur] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, id));
  if (!cur || cur.deletedAt) throw new DomainError("Erro não encontrado.");
  // O vínculo com o registro de origem não muda na edição
  const d = errorInput.parse({ ...input, questionLogId: cur.questionLogId, mockExamId: cur.mockExamId });
  await checkLimits(db, d, id);
  return updateRecord(db, s.errorEntries, "error_entries", id, clean(d));
}

export async function deleteError(db: DB, id: string) {
  await softDelete(db, s.errorEntries, "error_entries", id);
}

export async function setReviewed(db: DB, id: string, reviewed: boolean) {
  return updateRecord(db, s.errorEntries, "error_entries", id, { reviewed });
}

/** Errou de novo a mesma questão: soma uma reincidência e volta a "não revisado". */
export async function addRecurrence(db: DB, id: string) {
  const [e] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, id));
  if (!e || e.deletedAt) throw new DomainError("Erro não encontrado.");
  return updateRecord(db, s.errorEntries, "error_entries", id, { recurrences: e.recurrences + 1, reviewed: false });
}

export async function reviewFromError(db: DB, id: string, dueDate = addDays(todayISO(), 1)) {
  const [e] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, id));
  if (!e || e.deletedAt) throw new DomainError("Erro não encontrado.");
  if (!e.disciplineId) throw new DomainError("Informe a disciplina do erro antes de criar a revisão.");
  return createReview(db, {
    disciplineId: e.disciplineId,
    topicId: e.topicId,
    originalStudyDate: e.date,
    dueDate,
    kind: "erro",
    sourceErrorId: e.id,
    notes: e.questionRef ? `Questão ${e.questionRef}` : null,
  });
}

// ───────── Consultas ─────────

export type ErrorFilters = {
  q?: string | null;
  disciplineId?: string | null;
  topicId?: string | null;
  board?: string | null;
  contestId?: string | null;
  reason?: string | null;
  reviewed?: "sim" | "nao" | null;
  range?: Range | null;
};

function where(f: ErrorFilters): SQL {
  const c: SQL[] = [isNull(s.errorEntries.deletedAt)];
  if (f.disciplineId) c.push(eq(s.errorEntries.disciplineId, f.disciplineId));
  if (f.topicId) c.push(eq(s.errorEntries.topicId, f.topicId));
  if (f.board) c.push(sql`lower(${s.errorEntries.board}) = lower(${f.board})`);
  if (f.contestId) c.push(eq(s.errorEntries.contestId, f.contestId));
  if (f.reason) c.push(sql`${s.errorEntries.reason} = ${f.reason}`);
  if (f.reviewed) c.push(eq(s.errorEntries.reviewed, f.reviewed === "sim"));
  if (f.range) c.push(gte(s.errorEntries.date, f.range.from), lte(s.errorEntries.date, f.range.to));
  if (f.q) {
    const like = `%${f.q.toLowerCase()}%`;
    c.push(
      sql`(lower(coalesce(${s.errorEntries.statement},'')) like ${like} or lower(coalesce(${s.errorEntries.explanation},'')) like ${like}
        or lower(coalesce(${s.errorEntries.personalNote},'')) like ${like} or lower(coalesce(${s.errorEntries.questionRef},'')) like ${like}
        or lower(coalesce(${s.errorEntries.subtopic},'')) like ${like} or lower(coalesce(${s.errorEntries.legalBasis},'')) like ${like}
        or lower(coalesce(${s.errorEntries.article},'')) like ${like})`,
    );
  }
  return and(...c)!;
}

export async function listErrors(db: DB, f: ErrorFilters, limit = 200) {
  const rows = await db
    .select({ e: s.errorEntries, discipline: s.disciplines.name, color: s.disciplines.color, topic: s.topics.name, contest: s.contests.name })
    .from(s.errorEntries)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.errorEntries.topicId))
    .leftJoin(s.contests, eq(s.contests.id, s.errorEntries.contestId))
    .where(where(f))
    .orderBy(desc(s.errorEntries.date), desc(s.errorEntries.createdAt))
    .limit(limit);
  const ids = rows.map((r) => r.e.id);
  const att = ids.length
    ? await db
        .select({ id: s.attachments.id, entityId: s.attachments.entityId, fileName: s.attachments.fileName, mimeType: s.attachments.mimeType, sizeBytes: s.attachments.sizeBytes })
        .from(s.attachments)
        .where(and(isNull(s.attachments.deletedAt), eq(s.attachments.entity, "error_entries"), inArray(s.attachments.entityId, ids)))
    : [];
  const pend = ids.length
    ? await db
        .select({ id: s.reviews.sourceErrorId, due: sql<string>`min(${s.reviews.dueDate})` })
        .from(s.reviews)
        .where(and(isNull(s.reviews.deletedAt), eq(s.reviews.status, "pendente"), inArray(s.reviews.sourceErrorId, ids)))
        .groupBy(s.reviews.sourceErrorId)
    : [];
  const pm = new Map(pend.map((p) => [p.id, p.due]));
  return rows.map((r) => ({ ...r, attachments: att.filter((a) => a.entityId === r.e.id), pendingReview: pm.get(r.e.id) ?? null }));
}
export type ErrorRow = Awaited<ReturnType<typeof listErrors>>[number];

/** Ranking de assuntos com mais erros (reincidências somam) e motivos mais frequentes. */
export async function errorInsights(db: DB, f: ErrorFilters) {
  const w = where(f);
  const topics = await db
    .select({ id: s.errorEntries.topicId, topic: s.topics.name, discipline: s.disciplines.name, n: sql<number>`count(*)`, rec: sql<number>`sum(${s.errorEntries.recurrences})`, open: sql<number>`sum(case when ${s.errorEntries.reviewed} then 0 else 1 end)` })
    .from(s.errorEntries)
    .innerJoin(s.topics, eq(s.topics.id, s.errorEntries.topicId))
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .where(w)
    .groupBy(s.errorEntries.topicId)
    .orderBy(desc(sql`count(*) + sum(${s.errorEntries.recurrences})`))
    .limit(10);
  const reasons = await db
    .select({ reason: s.errorEntries.reason, n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .where(w)
    .groupBy(s.errorEntries.reason)
    .orderBy(desc(sql`count(*)`));
  const disciplines = await db
    .select({ name: s.disciplines.name, n: sql<number>`count(*)` })
    .from(s.errorEntries)
    .innerJoin(s.disciplines, eq(s.disciplines.id, s.errorEntries.disciplineId))
    .where(w)
    .groupBy(s.errorEntries.disciplineId)
    .orderBy(desc(sql`count(*)`));
  const [tot] = await db
    .select({ n: sql<number>`count(*)`, open: sql<number>`coalesce(sum(case when ${s.errorEntries.reviewed} then 0 else 1 end),0)`, rec: sql<number>`coalesce(sum(${s.errorEntries.recurrences}),0)` })
    .from(s.errorEntries)
    .where(w);
  return {
    total: Number(tot.n),
    open: Number(tot.open),
    recurrences: Number(tot.rec),
    topics: topics.map((t) => ({ ...t, n: Number(t.n), rec: Number(t.rec), open: Number(t.open) })),
    reasons: reasons.map((r) => ({ reason: r.reason, n: Number(r.n) })),
    disciplines: disciplines.map((d) => ({ name: d.name, n: Number(d.n) })),
  };
}

export async function errorBoards(db: DB) {
  const rows = await db
    .selectDistinct({ b: s.errorEntries.board })
    .from(s.errorEntries)
    .where(and(isNull(s.errorEntries.deletedAt), sql`${s.errorEntries.board} is not null`));
  return rows.map((r) => r.b!).sort();
}

// ───────── Anexos (imagens e PDFs) ─────────

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED = /^(image\/(png|jpeg|gif|webp)|application\/pdf)$/;

export async function addAttachment(db: DB, entity: "error_entries" | "essays", entityId: string, file: { name: string; type: string; bytes: Uint8Array }) {
  if (!ALLOWED.test(file.type)) throw new DomainError("Envie uma imagem (PNG, JPG, GIF, WEBP) ou um PDF.");
  if (file.bytes.byteLength === 0) throw new DomainError("O arquivo está vazio.");
  if (file.bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new DomainError("Arquivo maior que 5 MB.");
  return createRecord(db, s.attachments, "attachments", {
    entity,
    entityId,
    fileName: file.name.slice(0, 200),
    mimeType: file.type,
    sizeBytes: file.bytes.byteLength,
    data: Buffer.from(file.bytes).toString("base64"),
  });
}

export async function deleteAttachment(db: DB, id: string) {
  await softDelete(db, s.attachments, "attachments", id);
}

export async function getAttachment(db: DB, id: string) {
  const [a] = await db.select().from(s.attachments).where(and(eq(s.attachments.id, id), isNull(s.attachments.deletedAt)));
  return a ?? null;
}
