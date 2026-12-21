/**
 * Simulados e provas.
 * - Cada simulado gera seus próprios registros de questões (um por disciplina da distribuição),
 *   ligados por mockExamId. Assim ele entra UMA vez nos totais de questões e acertos.
 * - Questões em branco contam como erradas (acertos + erros = total).
 * - Modelos (isTemplate) guardam distribuição e tempo; não entram em nenhum indicador.
 */
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { isISODate, todayISO } from "@/lib/dates";
import { DomainError } from "./errors";

export type DistRow = { disciplineId: string; questions: number; correct: number };

const distRow = z.object({
  disciplineId: z.string().min(1),
  questions: z.number().int().min(1, "Cada disciplina precisa de pelo menos 1 questão.").max(500),
  correct: z.number().int().min(0).max(500).default(0),
});

export const mockInput = z
  .object({
    name: z.string().trim().min(2, "Informe o nome.").max(120),
    contestId: z.string().min(1).nullable().optional(),
    positionId: z.string().min(1).nullable().optional(),
    board: z.string().trim().max(80).nullable().optional(),
    date: z.string().refine(isISODate, "Data inválida."),
    totalQuestions: z.number().int().min(1, "Informe a quantidade de questões.").max(500),
    correct: z.number().int().min(0).default(0),
    wrong: z.number().int().min(0).default(0),
    score: z.number().min(0).max(10000).nullable().optional(),
    durationMin: z.number().int().min(1).max(720).nullable().optional(),
    timeUsedMin: z.number().int().min(1).max(720).nullable().optional(),
    distribution: z.array(distRow).default([]),
    isTemplate: z.boolean().default(false),
    notes: z.string().trim().max(4000).nullable().optional(),
  })
  .superRefine((m, ctx) => {
    const dist = m.distribution;
    const ids = new Set<string>();
    for (const r of dist) {
      if (ids.has(r.disciplineId)) ctx.addIssue({ code: "custom", path: ["distribution"], message: "Cada disciplina pode aparecer só uma vez na distribuição." });
      ids.add(r.disciplineId);
      if (!m.isTemplate && r.correct > r.questions) ctx.addIssue({ code: "custom", path: ["distribution"], message: "Acertos de uma disciplina não podem passar das questões dela." });
    }
    if (dist.length) {
      const q = dist.reduce((a, r) => a + r.questions, 0);
      if (q !== m.totalQuestions) ctx.addIssue({ code: "custom", path: ["distribution"], message: `A distribuição soma ${q} questões, mas o total informado é ${m.totalQuestions}.` });
      if (!m.isTemplate) {
        const c = dist.reduce((a, r) => a + r.correct, 0);
        if (c !== m.correct) ctx.addIssue({ code: "custom", path: ["distribution"], message: `Os acertos por disciplina somam ${c}, mas o total de acertos é ${m.correct}.` });
      }
    }
    if (!m.isTemplate) {
      if (m.correct + m.wrong !== m.totalQuestions)
        ctx.addIssue({ code: "custom", path: ["wrong"], message: `Acertos + erros (${m.correct + m.wrong}) precisam somar o total (${m.totalQuestions}). Questões em branco contam como erradas.` });
      if (m.date > todayISO()) ctx.addIssue({ code: "custom", path: ["date"], message: "A data do simulado feito não pode estar no futuro." });
      if (m.timeUsedMin && m.durationMin && m.timeUsedMin > m.durationMin)
        ctx.addIssue({ code: "custom", path: ["timeUsedMin"], message: "O tempo usado não pode passar do tempo de prova." });
    }
  });
export type MockInput = z.input<typeof mockInput>;

async function trackOf(db: DB, positionId?: string | null) {
  if (!positionId) return "ambos" as const;
  const [p] = await db.select().from(s.positions).where(eq(s.positions.id, positionId));
  return (p?.track ?? "ambos") as "tecnico" | "analista" | "ambos";
}

async function checkRefs(db: DB, d: z.output<typeof mockInput>) {
  for (const r of d.distribution) {
    const [x] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, r.disciplineId), isNull(s.disciplines.deletedAt)));
    if (!x) throw new DomainError("Uma disciplina da distribuição não foi encontrada.");
  }
  if (d.positionId) {
    const [p] = await db.select().from(s.positions).where(eq(s.positions.id, d.positionId));
    if (!p || p.deletedAt || (d.contestId && p.contestId !== d.contestId)) throw new DomainError("O cargo escolhido não pertence a esse concurso.");
  }
}

/** Recria os registros de questões do simulado (exclusão lógica dos antigos). */
async function syncLogs(db: DB, mock: typeof s.mockExams.$inferSelect) {
  const old = await db.select({ id: s.questionLogs.id }).from(s.questionLogs).where(and(eq(s.questionLogs.mockExamId, mock.id), isNull(s.questionLogs.deletedAt)));
  for (const o of old) await softDelete(db, s.questionLogs, "question_logs", o.id);
  if (mock.isTemplate || mock.deletedAt) return;
  const track = await trackOf(db, mock.positionId);
  const dist = (mock.distribution as DistRow[] | null) ?? [];
  const base = { date: mock.date, board: mock.board, contestId: mock.contestId, track, mockExamId: mock.id, platform: "Simulado", notes: `Simulado: ${mock.name}` };
  if (dist.length) {
    for (const r of dist) await createRecord(db, s.questionLogs, "question_logs", { ...base, disciplineId: r.disciplineId, total: r.questions, correct: r.correct, wrong: r.questions - r.correct });
  } else {
    await createRecord(db, s.questionLogs, "question_logs", { ...base, disciplineId: null, total: mock.totalQuestions, correct: mock.correct, wrong: mock.wrong });
  }
}

const values = (d: z.output<typeof mockInput>) => ({
  name: d.name,
  contestId: d.contestId ?? null,
  positionId: d.positionId ?? null,
  board: d.board || null,
  date: d.date,
  totalQuestions: d.totalQuestions,
  correct: d.isTemplate ? 0 : d.correct,
  wrong: d.isTemplate ? 0 : d.wrong,
  score: d.isTemplate ? null : d.score ?? null,
  durationMin: d.durationMin ?? null,
  timeUsedMin: d.isTemplate ? null : d.timeUsedMin ?? null,
  distribution: d.distribution.map((r) => ({ ...r, correct: d.isTemplate ? 0 : r.correct })),
  isTemplate: d.isTemplate,
  notes: d.notes || null,
});

export async function createMock(db: DB, input: MockInput) {
  const d = mockInput.parse(input);
  await checkRefs(db, d);
  const m = await createRecord(db, s.mockExams, "mock_exams", values(d));
  await syncLogs(db, m);
  return m;
}

export async function updateMock(db: DB, id: string, input: MockInput) {
  const [cur] = await db.select().from(s.mockExams).where(eq(s.mockExams.id, id));
  if (!cur || cur.deletedAt) throw new DomainError("Simulado não encontrado.");
  const d = mockInput.parse({ ...input, isTemplate: cur.isTemplate });
  await checkRefs(db, d);
  const linked = (await db.select({ id: s.errorEntries.id }).from(s.errorEntries).where(and(isNull(s.errorEntries.deletedAt), eq(s.errorEntries.mockExamId, id)))).length;
  if (!d.isTemplate && d.wrong < linked) throw new DomainError(`Já há ${linked} erro(s) deste simulado no caderno. Os erros não podem ficar abaixo disso.`);
  const m = await updateRecord(db, s.mockExams, "mock_exams", id, values(d));
  await syncLogs(db, m);
  return m;
}

export async function deleteMock(db: DB, id: string) {
  const [cur] = await db.select().from(s.mockExams).where(eq(s.mockExams.id, id));
  if (!cur || cur.deletedAt) throw new DomainError("Simulado não encontrado.");
  await softDelete(db, s.mockExams, "mock_exams", id);
  const [m] = await db.select().from(s.mockExams).where(eq(s.mockExams.id, id));
  await syncLogs(db, m); // remove os registros de questões gerados por ele
}

// ───────── Consultas ─────────

export async function listMocks(db: DB, templates = false) {
  const rows = await db
    .select({ m: s.mockExams, contest: s.contests.name, historical: s.contests.isHistoricalReference, position: s.positions.name, positionProvisional: s.positions.provisional })
    .from(s.mockExams)
    .leftJoin(s.contests, eq(s.contests.id, s.mockExams.contestId))
    .leftJoin(s.positions, eq(s.positions.id, s.mockExams.positionId))
    .where(and(isNull(s.mockExams.deletedAt), eq(s.mockExams.isTemplate, templates)))
    .orderBy(templates ? asc(s.mockExams.name) : desc(s.mockExams.date), desc(s.mockExams.createdAt));
  const errs = await db.select({ id: s.errorEntries.mockExamId }).from(s.errorEntries).where(isNull(s.errorEntries.deletedAt));
  const em = new Map<string, number>();
  errs.forEach((e) => e.id && em.set(e.id, (em.get(e.id) ?? 0) + 1));
  return rows.map((r) => ({
    ...r,
    dist: ((r.m.distribution as DistRow[] | null) ?? []),
    accuracy: r.m.totalQuestions && !r.m.isTemplate ? (r.m.correct / r.m.totalQuestions) * 100 : null,
    inErrorBook: em.get(r.m.id) ?? 0,
  }));
}
export type MockRow = Awaited<ReturnType<typeof listMocks>>[number];

/** Evolução e disciplinas com mais dificuldade (somando a distribuição dos simulados feitos). */
export async function mockInsights(db: DB) {
  const mocks = await listMocks(db, false);
  const discs = await db.select({ id: s.disciplines.id, name: s.disciplines.name }).from(s.disciplines);
  const dn = new Map(discs.map((d) => [d.id, d.name]));
  const agg = new Map<string, { q: number; c: number }>();
  for (const m of mocks) for (const r of m.dist) {
    const a = agg.get(r.disciplineId) ?? { q: 0, c: 0 };
    a.q += r.questions; a.c += r.correct;
    agg.set(r.disciplineId, a);
  }
  const byDiscipline = [...agg.entries()]
    .map(([id, a]) => ({ id, name: dn.get(id) ?? "—", questions: a.q, accuracy: a.q ? (a.c / a.q) * 100 : 0 }))
    .sort((a, b) => a.accuracy - b.accuracy);
  const evolution = [...mocks].reverse().map((m) => ({ id: m.m.id, date: m.m.date, name: m.m.name, accuracy: m.accuracy, score: m.m.score }));
  const avg = mocks.length ? mocks.reduce((a, m) => a + (m.accuracy ?? 0), 0) / mocks.length : null;
  const last = mocks[0] ?? null, prev = mocks[1] ?? null;
  return { count: mocks.length, avg, last, prev, evolution, byDiscipline };
}
