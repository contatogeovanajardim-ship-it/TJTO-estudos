"use server";

/** Ações do servidor da etapa 2 (disciplinas, cronograma, sessões, cronômetro). */
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import type { FormResult } from "@/components/use-form-action";
import { DomainError } from "@/lib/study/errors";
import * as D from "@/lib/study/disciplines";
import * as A from "@/lib/study/activities";
import * as S from "@/lib/study/sessions";
import * as T from "@/lib/study/timer";
import { formatBR } from "@/lib/dates";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const int = (f: FormData, k: string, d = 0) => {
  const v = str(f, k);
  return v === null ? d : Number(v);
};

async function run(fn: () => Promise<string | void>): Promise<FormResult> {
  await requireUser();
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok: ok || "Salvo." };
  } catch (e) {
    if (e instanceof DomainError) return { error: e.message };
    if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Dados inválidos." };
    console.error(e);
    return { error: "Não foi possível salvar. Tente de novo." };
  }
}

// ───────── Disciplinas e assuntos ─────────

const disciplineFrom = (f: FormData) => ({ name: str(f, "name") ?? "", color: str(f, "color") ?? "#64748b", notes: str(f, "notes") });

export async function saveDisciplineAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    if (id) await D.updateDiscipline(getDb(), id, disciplineFrom(f));
    else await D.createDiscipline(getDb(), disciplineFrom(f));
    return id ? "Disciplina atualizada." : "Disciplina criada.";
  });
}

export async function deleteDisciplineAction(id: string) {
  return run(async () => {
    await D.deleteDiscipline(getDb(), id);
    return "Disciplina excluída.";
  });
}

const topicFrom = (f: FormData) => ({
  disciplineId: str(f, "disciplineId") ?? "",
  parentId: str(f, "parentId"),
  name: str(f, "name") ?? "",
  track: (str(f, "track") ?? "ambos") as "ambos",
  status: (str(f, "status") ?? "nao_estudado") as "nao_estudado",
  mastery: str(f, "mastery") as null,
  priority: int(f, "priority"),
  notes: str(f, "notes"),
});

export async function saveTopicAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    if (id) await D.updateTopic(getDb(), id, topicFrom(f));
    else await D.createTopic(getDb(), topicFrom(f));
    return id ? "Assunto atualizado." : "Assunto criado.";
  });
}

export async function deleteTopicAction(id: string) {
  return run(async () => {
    await D.deleteTopic(getDb(), id);
    return "Assunto excluído.";
  });
}

// ───────── Cronograma ─────────

const activityFrom = (f: FormData) => ({
  date: str(f, "date") ?? "",
  startTime: str(f, "startTime"),
  endTime: str(f, "endTime"),
  plannedMin: str(f, "plannedMin") ? int(f, "plannedMin") : undefined,
  disciplineId: str(f, "disciplineId"),
  topicId: str(f, "topicId"),
  subtopic: str(f, "subtopic"),
  contestId: str(f, "contestId"),
  track: (str(f, "track") ?? "ambos") as "ambos",
  method: str(f, "method") as null,
  priority: int(f, "priority"),
  status: (str(f, "status") ?? "nao_iniciado") as "nao_iniciado",
  notes: str(f, "notes"),
});

export async function saveActivityAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    if (id) await A.updateActivity(getDb(), id, activityFrom(f));
    else await A.createActivity(getDb(), activityFrom(f));
    return id ? "Atividade atualizada." : "Atividade criada.";
  });
}

export async function setActivityStatusAction(id: string, status: "concluido" | "nao_realizado" | "em_andamento" | "nao_iniciado", notes?: string) {
  return run(async () => {
    await A.setActivityStatus(getDb(), id, status, notes ?? null);
    return status === "concluido" ? "Atividade concluída." : "Situação atualizada.";
  });
}

export async function notDoneAction(_: FormResult, f: FormData) {
  return run(async () => {
    await A.setActivityStatus(getDb(), str(f, "id") ?? "", "nao_realizado", str(f, "reason"));
    return "Registrado como não realizado.";
  });
}

export async function rescheduleAction(_: FormResult, f: FormData) {
  return run(async () => {
    const date = str(f, "date") ?? "";
    await A.rescheduleActivity(getDb(), str(f, "id") ?? "", date, str(f, "reason"), str(f, "startTime"));
    return `Reprogramada para ${formatBR(date)}. A atividade original ficou no histórico.`;
  });
}

export async function moveActivityAction(id: string, date: string) {
  return run(async () => {
    const r = await A.moveActivity(getDb(), id, date);
    return r.mode === "reprogramada" ? `Reprogramada para ${formatBR(date)} (a original ficou no histórico).` : `Movida para ${formatBR(date)}.`;
  });
}

export async function deleteActivityAction(id: string) {
  return run(async () => {
    await A.deleteActivity(getDb(), id);
    return "Atividade excluída.";
  });
}

export async function generateWeekAction(monday: string) {
  return run(async () => {
    const r = await A.generateWeek(getDb(), monday);
    if (!r.created) return "Esta semana já estava gerada; nada foi duplicado.";
    return `${r.created} atividades criadas a partir do cronograma-base${r.skipped ? ` (${r.skipped} já existiam)` : ""}.`;
  });
}

const blockFrom = (f: FormData) => ({
  weekday: int(f, "weekday"),
  label: str(f, "label") ?? "",
  disciplineId: str(f, "disciplineId"),
  method: str(f, "method") as null,
  startTime: str(f, "startTime"),
  durationMin: int(f, "durationMin", 60),
  track: (str(f, "track") ?? "ambos") as "ambos",
});

export async function saveBlockAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    if (id) await A.updateTemplateBlock(getDb(), id, blockFrom(f));
    else await A.createTemplateBlock(getDb(), blockFrom(f));
    return id ? "Bloco atualizado." : "Bloco adicionado.";
  });
}

export async function deleteBlockAction(id: string) {
  return run(async () => {
    await A.deleteTemplateBlock(getDb(), id);
    return "Bloco removido.";
  });
}

export async function moveBlockAction(id: string, dir: -1 | 1) {
  return run(async () => {
    await A.moveTemplateBlock(getDb(), id, dir);
  });
}

// ───────── Sessões e cronômetro ─────────

const metaFrom = (f: FormData) => ({
  disciplineId: str(f, "disciplineId") ?? "",
  topicId: str(f, "topicId"),
  subtopic: str(f, "subtopic"),
  contestId: str(f, "contestId"),
  track: (str(f, "track") ?? "ambos") as "ambos",
  method: str(f, "method") as null,
  activityId: str(f, "activityId"),
  notes: str(f, "notes"),
});

export async function saveManualSessionAction(_: FormResult, f: FormData) {
  const id = str(f, "id");
  return run(async () => {
    const input = { ...metaFrom(f), date: str(f, "date") ?? "", start: str(f, "start") ?? "", end: str(f, "end") ?? "" };
    if (id) await S.updateManualSession(getDb(), id, input);
    else await S.addManualSession(getDb(), input);
    return id ? "Sessão atualizada." : "Sessão registrada.";
  });
}

export async function deleteSessionAction(id: string) {
  return run(async () => {
    await S.deleteSession(getDb(), id);
    return "Sessão excluída.";
  });
}

export async function startTimerAction(_: FormResult, f: FormData) {
  return run(async () => {
    await T.startTimer(getDb(), metaFrom(f));
    return "Cronômetro iniciado.";
  });
}

export async function pauseTimerAction() {
  return run(async () => {
    await T.pauseTimer(getDb());
    return "Pausado.";
  });
}

export async function resumeTimerAction() {
  return run(async () => {
    await T.resumeTimer(getDb());
    return "Retomado.";
  });
}

export async function finishTimerAction(_: FormResult, f: FormData) {
  return run(async () => {
    const sess = await T.finishTimer(getDb(), { notes: str(f, "notes"), completeActivity: str(f, "completeActivity") === "on" });
    return `Sessão salva: ${Math.round(sess.durationSec / 60)} min.`;
  });
}

export async function discardTimerAction() {
  return run(async () => {
    await T.discardTimer(getDb());
    return "Cronômetro descartado; nada foi registrado.";
  });
}
