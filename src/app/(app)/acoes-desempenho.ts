"use server";

/** Ações do servidor da etapa 3 (questões, caderno de erros, revisões, metas, simulados, relatórios). */
import { getDb } from "@/db";
import { formatBR } from "@/lib/dates";
import { DomainError } from "@/lib/study/errors";
import * as Q from "@/lib/study/questions";
import * as E from "@/lib/study/errorbook";
import * as R from "@/lib/study/reviews";
import * as G from "@/lib/study/goals";
import * as M from "@/lib/study/mocks";
import * as RP from "@/lib/study/reports";
import { completeTopic } from "@/lib/study/disciplines";
import { intOrNull, num, run, str } from "./action-utils";
import type { FormResult } from "@/components/use-form-action";

// ───────── Questões ─────────

const questionFrom = (f: FormData): Q.QuestionInput => ({
  date: str(f, "date") ?? "",
  disciplineId: str(f, "disciplineId") ?? "",
  topicId: str(f, "topicId"),
  board: str(f, "board"),
  contestId: str(f, "contestId"),
  track: (str(f, "track") ?? "ambos") as "ambos",
  platform: str(f, "platform"),
  total: num(f, "total"),
  correct: num(f, "correct"),
  wrong: num(f, "wrong"),
  timeMin: intOrNull(f, "timeMin"),
  notes: str(f, "notes"),
});

export async function saveQuestionAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const db = getDb();
    if (id) {
      await Q.updateQuestionLog(db, id, questionFrom(f));
      return "Registro atualizado.";
    }
    const q = await Q.createQuestionLog(db, questionFrom(f));
    return q.wrong > 0 ? `Registrado: ${q.correct} de ${q.total} certas. Você pode enviar as ${q.wrong} erradas ao caderno de erros.` : `Registrado: ${q.correct} de ${q.total} certas.`;
  });
}

export async function deleteQuestionAction(id: string) {
  return run(async () => {
    await Q.deleteQuestionLog(getDb(), id);
    return "Registro excluído.";
  });
}

// ───────── Caderno de erros ─────────

const errorFrom = (f: FormData): E.ErrorInput => ({
  date: str(f, "date") ?? "",
  disciplineId: str(f, "disciplineId") ?? "",
  topicId: str(f, "topicId"),
  subtopic: str(f, "subtopic"),
  board: str(f, "board"),
  contestId: str(f, "contestId"),
  track: (str(f, "track") ?? "ambos") as "ambos",
  questionRef: str(f, "questionRef"),
  statement: str(f, "statement"),
  markedAnswer: str(f, "markedAnswer"),
  correctAnswer: str(f, "correctAnswer"),
  explanation: str(f, "explanation"),
  legalBasis: str(f, "legalBasis"),
  article: str(f, "article"),
  caseLaw: str(f, "caseLaw"),
  personalNote: str(f, "personalNote"),
  link: str(f, "link"),
  reason: str(f, "reason") as null,
  questionLogId: str(f, "questionLogId"),
  mockExamId: str(f, "mockExamId"),
});

async function saveFiles(id: string, f: FormData) {
  const files = f.getAll("files").filter((x): x is File => typeof x === "object" && x !== null && "arrayBuffer" in x && (x as File).size > 0);
  for (const file of files) {
    await E.addAttachment(getDb(), "error_entries", id, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
  }
  return files.length;
}

export async function saveErrorAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const db = getDb();
    const row = id ? await E.updateError(db, id, errorFrom(f)) : await E.createError(db, errorFrom(f));
    const n = await saveFiles(row.id, f);
    let msg = id ? "Erro atualizado." : "Erro adicionado ao caderno.";
    if (n) msg += ` ${n} anexo(s) salvo(s).`;
    if (!id && f.get("createReview") === "on") {
      const r = await E.reviewFromError(db, row.id, str(f, "reviewDate") ?? undefined);
      msg += ` Revisão marcada para ${formatBR(r.dueDate)}.`;
    }
    return msg;
  });
}

export async function deleteErrorAction(id: string) {
  return run(async () => {
    await E.deleteError(getDb(), id);
    return "Erro excluído.";
  });
}
export async function toggleReviewedAction(id: string, reviewed: boolean) {
  return run(async () => {
    await E.setReviewed(getDb(), id, reviewed);
    return reviewed ? "Marcado como revisado." : "Marcado como não revisado.";
  });
}
export async function recurrenceAction(id: string) {
  return run(async () => {
    const e = await E.addRecurrence(getDb(), id);
    return `Reincidência registrada (${e.recurrences}).`;
  });
}
export async function reviewFromErrorAction(_: FormResult, f: FormData) {
  return run(async () => {
    const r = await E.reviewFromError(getDb(), str(f, "id") ?? "", str(f, "date") ?? undefined);
    return `Revisão marcada para ${formatBR(r.dueDate)}.`;
  });
}
export async function deleteAttachmentAction(id: string) {
  return run(async () => {
    await E.deleteAttachment(getDb(), id);
    return "Anexo removido.";
  });
}

// ───────── Revisões ─────────

export async function saveReviewAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const db = getDb();
    if (id) {
      await R.updateReview(db, id, { dueDate: str(f, "dueDate") ?? "", kind: str(f, "kind"), notes: str(f, "notes") });
      return "Revisão atualizada.";
    }
    const r = await R.createReview(db, {
      disciplineId: str(f, "disciplineId") ?? "",
      topicId: str(f, "topicId"),
      originalStudyDate: str(f, "originalStudyDate"),
      dueDate: str(f, "dueDate") ?? "",
      kind: str(f, "kind"),
      notes: str(f, "notes"),
    });
    return `Revisão marcada para ${formatBR(r.dueDate)}.`;
  });
}
export async function completeReviewAction(_: FormResult, f: FormData) {
  return run(async () => {
    await R.completeReview(getDb(), str(f, "id") ?? "", {
      mastery: (str(f, "mastery") ?? undefined) as "lembro_bem",
      timeMin: intOrNull(f, "timeMin"),
      notes: str(f, "notes"),
      doneOn: str(f, "doneOn") ?? undefined,
    });
    return "Revisão concluída.";
  });
}
export async function rescheduleReviewAction(_: FormResult, f: FormData) {
  return run(async () => {
    const r = await R.rescheduleReview(getDb(), str(f, "id") ?? "", str(f, "date") ?? "", str(f, "reason"));
    return `Reagendada para ${formatBR(r.dueDate)}. A original ficou no histórico.`;
  });
}
export async function cancelReviewAction(id: string) {
  return run(async () => {
    await R.cancelReview(getDb(), id);
    return "Revisão cancelada.";
  });
}
export async function deleteReviewAction(id: string) {
  return run(async () => {
    await R.deleteReview(getDb(), id);
    return "Revisão excluída.";
  });
}
export async function completeTopicAction(id: string) {
  return run(async () => {
    const r = await completeTopic(getDb(), id);
    return r.created ? `Assunto concluído. ${r.created} revisões programadas.` : "Assunto concluído. As revisões já estavam programadas.";
  });
}
export async function scheduleTopicReviewsAction(id: string) {
  return run(async () => {
    const r = await R.scheduleForTopic(getDb(), id);
    return r.created ? `${r.created} revisões programadas.` : `Já existem ${r.existing} revisões automáticas pendentes para este assunto.`;
  });
}

// ───────── Metas ─────────

export async function saveGoalAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const input = {
      period: (str(f, "period") ?? "") as "diaria",
      metric: (str(f, "metric") ?? "") as "horas",
      target: num(f, "target"),
      label: str(f, "label"),
      active: f.get("active") === "on",
    };
    if (id) await G.updateGoal(getDb(), id, input);
    else await G.createGoal(getDb(), input);
    return id ? "Meta atualizada." : "Meta criada.";
  });
}
export async function deleteGoalAction(id: string) {
  return run(async () => {
    await G.deleteGoal(getDb(), id);
    return "Meta excluída.";
  });
}
export async function savePhaseAction(_: FormResult, f: FormData) {
  return run(async () => {
    await G.updatePhase(getDb(), str(f, "id") ?? "", {
      title: str(f, "title") ?? "",
      startDate: str(f, "startDate"),
      endDate: str(f, "endDate"),
      objectives: (str(f, "objectives") ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
      notes: str(f, "notes"),
    });
    return "Fase atualizada.";
  });
}

// ───────── Simulados ─────────

function mockFrom(f: FormData): M.MockInput {
  const ids = f.getAll("distDiscipline").map(String);
  const qs = f.getAll("distQuestions").map(String);
  const cs = f.getAll("distCorrect").map(String);
  const distribution = ids
    .map((d, i) => ({ disciplineId: d, questions: Number(qs[i] || 0), correct: Number(cs[i] || 0) }))
    .filter((r) => r.disciplineId && (r.questions || r.correct));
  return {
    name: str(f, "name") ?? "",
    contestId: str(f, "contestId"),
    positionId: str(f, "positionId"),
    board: str(f, "board"),
    date: str(f, "date") ?? "",
    totalQuestions: num(f, "totalQuestions"),
    correct: str(f, "correct") === null ? 0 : num(f, "correct"),
    wrong: str(f, "wrong") === null ? 0 : num(f, "wrong"),
    score: intOrNull(f, "score"),
    durationMin: intOrNull(f, "durationMin"),
    timeUsedMin: intOrNull(f, "timeUsedMin"),
    distribution,
    isTemplate: f.get("isTemplate") === "1",
    notes: str(f, "notes"),
  };
}

export async function saveMockAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const input = mockFrom(f);
    if (Number.isNaN(input.totalQuestions)) throw new DomainError("Informe a quantidade de questões.");
    if (id) await M.updateMock(getDb(), id, input);
    else await M.createMock(getDb(), input);
    return input.isTemplate ? "Modelo salvo." : id ? "Simulado atualizado." : "Simulado registrado. As questões já entram no seu desempenho.";
  });
}
export async function deleteMockAction(id: string) {
  return run(async () => {
    await M.deleteMock(getDb(), id);
    return "Excluído.";
  });
}

// ───────── Relatórios ─────────

export async function applySuggestionsAction(monday: string) {
  return run(async () => {
    const db = getDb();
    const w = await RP.weeklyStrategic(db, monday);
    if (!w.suggestions.length) return w.applied.length ? "As sugestões já estavam no cronograma." : "Não há sugestões para aplicar.";
    const n = await RP.applySuggestions(db, w.suggestions);
    return n ? `${n} atividade(s) criada(s) na semana de ${formatBR(w.nextMonday)}.` : "As sugestões já estavam no cronograma.";
  });
}
