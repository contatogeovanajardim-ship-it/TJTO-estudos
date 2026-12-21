import { describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/db/schema";
import type { DB } from "@/db";
import { seedInitial } from "@/db/seed-data";
import { completeTopic, updateTopic } from "@/lib/study/disciplines";
import { createQuestionLog, deleteQuestionLog, questionStats, updateQuestionLog } from "@/lib/study/questions";
import { addAttachment, addRecurrence, createError, errorInsights, listErrors, reviewFromError } from "@/lib/study/errorbook";
import { cancelReview, completeReview, createReview, listReviews, rescheduleReview, reviewQueue, scheduleForTopic } from "@/lib/study/reviews";
import { createMock, deleteMock, listMocks, mockInsights, updateMock } from "@/lib/study/mocks";
import { createGoal, evaluate, goalsProgress, measure } from "@/lib/study/goals";
import { applySuggestions, getReport, reportCsv, weeklyStrategic } from "@/lib/study/reports";
import { addManualSession } from "@/lib/study/sessions";
import { getDashboard } from "@/lib/study/stats";
import { addDays } from "@/lib/dates";
import { freshDb } from "./helpers";

async function seeded() {
  const db = await freshDb();
  await seedInitial(db);
  return db;
}
const disc = async (db: DB, name: string) => (await db.select().from(s.disciplines).where(eq(s.disciplines.name, name)))[0];
const topic = async (db: DB, name: string) => (await db.select().from(s.topics).where(eq(s.topics.name, name)))[0];
const D = "2026-12-14"; // segunda-feira no passado

describe("questões", () => {
  it("valida acertos + erros = quantidade e calcula o percentual", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    await expect(createQuestionLog(db, { date: D, disciplineId: c.id, total: 20, correct: 15, wrong: 4 })).rejects.toThrow(/precisam somar/);
    await expect(createQuestionLog(db, { date: "2999-01-01", disciplineId: c.id, total: 1, correct: 1, wrong: 0 })).rejects.toThrow(/futuro/);
    await createQuestionLog(db, { date: D, disciplineId: c.id, total: 20, correct: 15, wrong: 5, board: "FGV" });
    await createQuestionLog(db, { date: D, disciplineId: c.id, total: 10, correct: 5, wrong: 5, board: "fgv" });
    const st = await questionStats(db, {}, { from: D, to: D }, D);
    expect(st.cur.total).toBe(30);
    expect(st.cur.accuracy).toBeCloseTo(66.67, 1);
    expect(st.byBoard).toHaveLength(1); // "FGV" e "fgv" são a mesma banca
    expect(st.byDiscipline[0].name).toBe("Direito Constitucional");
  });

  it("caderno de erros não soma questões e respeita o número de erradas", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    const q = await createQuestionLog(db, { date: D, disciplineId: c.id, total: 10, correct: 8, wrong: 2 });
    const base = { date: D, disciplineId: c.id, questionLogId: q.id, statement: "Enunciado" };
    await createError(db, base);
    await createError(db, base);
    await expect(createError(db, base)).rejects.toThrow(/todas já estão no caderno/);
    await expect(updateQuestionLog(db, q.id, { date: D, disciplineId: c.id, total: 10, correct: 9, wrong: 1 })).rejects.toThrow(/não podem ficar abaixo/);
    const dash = await getDashboard(db, {}, null, D);
    expect(dash.performance.total).toBe(10); // os 2 erros do caderno não somam
    await expect(createError(db, { date: D, disciplineId: c.id })).rejects.toThrow(/enunciado/);
  });

  it("registro gerado por simulado só muda pelo simulado", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    const m = await createMock(db, { name: "Simulado 1", date: D, totalQuestions: 10, correct: 7, wrong: 3, distribution: [{ disciplineId: c.id, questions: 10, correct: 7 }] });
    const [log] = await db.select().from(s.questionLogs).where(and(eq(s.questionLogs.mockExamId, m.id), isNull(s.questionLogs.deletedAt)));
    await expect(deleteQuestionLog(db, log.id)).rejects.toThrow(/simulado/);
  });
});

describe("simulados", () => {
  it("valida distribuição, entra uma vez nos totais e acompanha edição/exclusão", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional"), p = await disc(db, "Direito Penal");
    await expect(createMock(db, { name: "X", date: D, totalQuestions: 10, correct: 6, wrong: 4, distribution: [{ disciplineId: c.id, questions: 6, correct: 4 }] })).rejects.toThrow(/soma 6 questões/);
    await expect(createMock(db, { name: "X", date: D, totalQuestions: 10, correct: 6, wrong: 3 })).rejects.toThrow(/em branco/);
    const m = await createMock(db, {
      name: "Simulado TJTO",
      date: D,
      totalQuestions: 20,
      correct: 14,
      wrong: 6,
      distribution: [{ disciplineId: c.id, questions: 12, correct: 10 }, { disciplineId: p.id, questions: 8, correct: 4 }],
    });
    let dash = await getDashboard(db, {}, null, D);
    expect(dash.performance.total).toBe(20);
    expect(dash.performance.mockCount).toBe(1);
    await updateMock(db, m.id, { name: "Simulado TJTO", date: D, totalQuestions: 20, correct: 15, wrong: 5, distribution: [{ disciplineId: c.id, questions: 12, correct: 11 }, { disciplineId: p.id, questions: 8, correct: 4 }] });
    dash = await getDashboard(db, {}, null, D);
    expect(dash.performance.total).toBe(20); // editar não duplica
    expect(dash.performance.correct).toBe(15);
    const ins = await mockInsights(db);
    expect(ins.byDiscipline[0].name).toBe("Direito Penal"); // menor acerto primeiro
    await createError(db, { date: D, disciplineId: p.id, mockExamId: m.id, questionRef: "Q3" });
    expect((await listMocks(db))[0].inErrorBook).toBe(1);
    await deleteMock(db, m.id);
    dash = await getDashboard(db, {}, null, D);
    expect(dash.performance.total).toBe(0);
  });

  it("modelos não entram nos indicadores", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    await createMock(db, { name: "Modelo", date: D, isTemplate: true, totalQuestions: 10, durationMin: 60, distribution: [{ disciplineId: c.id, questions: 10, correct: 0 }] });
    expect((await getDashboard(db, {}, null, D)).performance.total).toBe(0);
    expect(await listMocks(db, true)).toHaveLength(1);
  });
});

describe("revisões", () => {
  it("concluir assunto programa 24h/7/15/30 dias sem duplicar", async () => {
    const db = await seeded();
    const t = await topic(db, "Controle de constitucionalidade");
    await updateTopic(db, t.id, { disciplineId: t.disciplineId, name: t.name, track: t.track, status: "estudado", priority: 0 });
    const rs = await listReviews(db, { status: "pendente" }, D);
    expect(rs.map((r) => r.r.intervalLabel)).toEqual(["24 horas", "7 dias", "15 dias", "30 dias"]);
    const [tt] = await db.select().from(s.topics).where(eq(s.topics.id, t.id));
    expect(tt.completedOn).not.toBeNull();
    expect((await scheduleForTopic(db, t.id)).created).toBe(0);
    await expect(completeTopic(db, t.id)).rejects.toThrow(/já está concluído/);
  });

  it("fila prioriza atrasadas, reagendar mantém histórico e concluir atualiza o domínio", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    const t1 = await topic(db, "Princípios fundamentais"), t2 = await topic(db, "Controle de constitucionalidade");
    const today = "2026-12-20";
    const normal = await createReview(db, { disciplineId: c.id, topicId: t1.id, dueDate: today });
    const late = await createReview(db, { disciplineId: c.id, topicId: t2.id, dueDate: addDays(today, -3) });
    const q = await reviewQueue(db, today);
    expect(q[0].r.id).toBe(late.id);
    expect(q[0].reason).toBe("Atrasada");
    const novo = await rescheduleReview(db, normal.id, addDays(today, 2), "sem tempo");
    const [orig] = await db.select().from(s.reviews).where(eq(s.reviews.id, normal.id));
    expect(orig.status).toBe("reagendada");
    expect(novo.rescheduledFromId).toBe(normal.id);
    await expect(completeReview(db, late.id, {} as never)).rejects.toThrow();
    await completeReview(db, late.id, { mastery: "dominio_completo", timeMin: 20 }, today);
    const [tt] = await db.select().from(s.topics).where(eq(s.topics.id, t2.id));
    expect(tt.mastery).toBe("dominio_completo");
    expect(tt.status).toBe("dominado");
    await cancelReview(db, novo.id, "não precisa");
    expect(await reviewQueue(db, addDays(today, 5))).toHaveLength(0);
  });

  it("revisão criada a partir de erro marca o erro como revisado ao concluir", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    const t = await topic(db, "Princípios fundamentais");
    const e = await createError(db, { date: D, disciplineId: c.id, topicId: t.id, statement: "x", reason: "esqueci" });
    const r = await reviewFromError(db, e.id, addDays(D, 1));
    await expect(reviewFromError(db, e.id)).rejects.toThrow(/já tem uma revisão pendente/);
    await completeReview(db, r.id, { mastery: "lembro_bem" }, addDays(D, 1));
    const [ee] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, e.id));
    expect(ee.reviewed).toBe(true);
    await addRecurrence(db, e.id);
    const [e2] = await db.select().from(s.errorEntries).where(eq(s.errorEntries.id, e.id));
    expect(e2.recurrences).toBe(1);
    expect(e2.reviewed).toBe(false);
    const ins = await errorInsights(db, {});
    expect(ins.topics[0].topic).toBe("Princípios fundamentais");
    expect(ins.reasons[0].reason).toBe("esqueci");
    expect((await listErrors(db, { q: "X" })).length).toBe(1); // busca sem diferenciar maiúsculas
  });
});

describe("anexos", () => {
  it("aceita imagem/PDF até 5 MB", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    const e = await createError(db, { date: D, disciplineId: c.id, statement: "x" });
    await expect(addAttachment(db, "error_entries", e.id, { name: "a.exe", type: "application/x-msdownload", bytes: new Uint8Array([1]) })).rejects.toThrow(/imagem/);
    await expect(addAttachment(db, "error_entries", e.id, { name: "g.png", type: "image/png", bytes: new Uint8Array(5 * 1024 * 1024 + 1) })).rejects.toThrow(/5 MB/);
    await addAttachment(db, "error_entries", e.id, { name: "q.png", type: "image/png", bytes: new Uint8Array([137, 80, 78, 71]) });
    expect((await listErrors(db, {}))[0].attachments).toHaveLength(1);
  });
});

describe("metas", () => {
  it("medem só o realizado e avaliam o ritmo", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional");
    await addManualSession(db, { date: D, start: "08:00", end: "10:00", disciplineId: c.id });
    await createQuestionLog(db, { date: D, disciplineId: c.id, total: 20, correct: 16, wrong: 4 });
    expect((await measure(db, "horas", { from: D, to: D })).value).toBe(2);
    expect((await measure(db, "disciplinas_estudadas", { from: D, to: D })).value).toBe(1);
    // A meta seed de 4h/dia: 2h → não cumprida no dia fechado
    const day = await evaluate(db, { period: "diaria", metric: "horas", target: 4 }, { from: D, to: D }, addDays(D, 1));
    expect(day.state).toBe("nao_cumprida");
    expect(day.pct).toBe(50);
    const accGoal = await evaluate(db, { period: "semanal", metric: "percentual_acertos", target: 75 }, { from: D, to: addDays(D, 6) }, addDays(D, 7));
    expect(accGoal.state).toBe("cumprida");
    const few = await evaluate(db, { period: "diaria", metric: "percentual_acertos", target: 75 }, { from: addDays(D, 1), to: addDays(D, 1) }, addDays(D, 2));
    expect(few.state).toBe("sem_dados");
    // meta criada no meio do mês: o ritmo esperado conta só a partir da criação
    const month = { from: "2026-12-01", to: "2026-12-31" };
    const late = await evaluate(db, { period: "mensal", metric: "horas", target: 100, createdAt: Date.parse("2026-12-21T12:00:00-03:00") }, month, "2026-12-21");
    expect(Math.round(late.expectedPct!)).toBe(9); // 1 de 11 dias
    const early = await evaluate(db, { period: "mensal", metric: "horas", target: 100 }, month, "2026-12-21");
    expect(Math.round(early.expectedPct!)).toBe(68); // 21 de 31 dias
    await expect(createGoal(db, { period: "diaria", metric: "horas", target: 3 })).rejects.toThrow(/Já existe uma meta ativa/);
    await expect(createGoal(db, { period: "semanal", metric: "percentual_acertos", target: 120 })).rejects.toThrow(/100/);
    const g = await goalsProgress(db, D);
    expect(g.length).toBeGreaterThan(0);
  });
});

describe("relatórios", () => {
  it("relatório do período, negligenciadas, CSV e sugestão semanal só aplicada com confirmação", async () => {
    const db = await seeded();
    const c = await disc(db, "Direito Constitucional"), p = await disc(db, "Direito Penal");
    await addManualSession(db, { date: D, start: "08:00", end: "09:30", disciplineId: c.id });
    await createQuestionLog(db, { date: D, disciplineId: p.id, total: 20, correct: 8, wrong: 12 });
    const r = { from: D, to: addDays(D, 6) };
    const rep = await getReport(db, r, addDays(D, 7));
    expect(rep.hours.totalMin).toBe(90);
    expect(rep.questions.accuracy).toBe(40);
    expect(rep.neglected.some((d) => d.name === "Direito Administrativo")).toBe(true);
    expect(rep.worst?.name ?? rep.best?.name).toBe("Direito Penal");
    expect(rep.strength[0].level).toBe("fraca");
    const csv = reportCsv(rep);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Direito Penal;0;20;8;40");
    const w = await weeklyStrategic(db, D, addDays(D, 7));
    expect(w.suggestions.length).toBeGreaterThan(0);
    expect(w.suggestions.every((x) => x.date >= w.nextMonday)).toBe(true);
    expect(new Set(w.suggestions.map((x) => x.disciplineId)).size).toBe(w.suggestions.length); // uma vez por disciplina
    const before = await db.select().from(s.activities).where(isNull(s.activities.deletedAt));
    expect(before).toHaveLength(0); // nada criado sem confirmação
    expect(await applySuggestions(db, w.suggestions)).toBe(w.suggestions.length);
    expect(await applySuggestions(db, w.suggestions)).toBe(0); // não duplica
    // recalculado depois de confirmar: não sugere de novo as mesmas disciplinas (mesmo que mudem de dia)
    const w2 = await weeklyStrategic(db, D, addDays(D, 7));
    expect(w2.applied).toHaveLength(w.suggestions.length);
    expect(w2.suggestions.filter((x) => w.suggestions.some((y) => y.disciplineId === x.disciplineId))).toHaveLength(0);
    const moved = w.suggestions.map((x) => ({ ...x, date: addDays(x.date, 1) }));
    expect(await applySuggestions(db, moved.filter((x) => x.date < addDays(w.nextMonday, 7)))).toBe(0);
  });
});
