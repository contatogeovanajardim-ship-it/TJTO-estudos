import { and, asc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { z } from "@/lib/zod-pt";
import { createRecord, softDelete, updateRecord } from "@/lib/records";
import { addDays, isISODate, todayISO, weekday } from "@/lib/dates";
import { getProfile } from "@/lib/settings";
import { DomainError } from "./errors";
import { realizedByActivity } from "./sessions";
import { timeToMin, type Range } from "./period";

type ActivityStatus = (typeof s.ACTIVITY_STATUS)[number];
const OPEN: ActivityStatus[] = ["nao_iniciado", "em_andamento"];

export const activityInput = z
  .object({
    date: z.string().refine(isISODate, "Data inválida."),
    startTime: z.string().nullable().optional(),
    endTime: z.string().nullable().optional(),
    plannedMin: z.number().int().min(0).max(960).optional(),
    disciplineId: z.string().min(1).nullable().optional(),
    topicId: z.string().min(1).nullable().optional(),
    subtopic: z.string().trim().max(160).nullable().optional(),
    contestId: z.string().min(1).nullable().optional(),
    track: z.enum(s.TRACKS).default("ambos"),
    method: z.enum(s.STUDY_METHODS).nullable().optional(),
    priority: z.number().int().min(0).max(2).default(0),
    status: z.enum(s.ACTIVITY_STATUS).default("nao_iniciado"),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .superRefine((a, ctx) => {
    const st = a.startTime ? timeToMin(a.startTime) : null;
    const en = a.endTime ? timeToMin(a.endTime) : null;
    if (a.startTime && st === null) ctx.addIssue({ code: "custom", message: "Horário inicial inválido (use HH:MM).", path: ["startTime"] });
    if (a.endTime && en === null) ctx.addIssue({ code: "custom", message: "Horário final inválido (use HH:MM).", path: ["endTime"] });
    if (st !== null && en !== null && en <= st) ctx.addIssue({ code: "custom", message: "O horário final precisa ser depois do inicial.", path: ["endTime"] });
    if (!a.disciplineId && !a.method) ctx.addIssue({ code: "custom", message: "Informe a disciplina ou o método (ex.: questões, revisão).", path: ["disciplineId"] });
    if (st === null || en === null) {
      if (!a.plannedMin) ctx.addIssue({ code: "custom", message: "Informe o tempo previsto ou os horários de início e fim.", path: ["plannedMin"] });
    }
  });

function normalize(a: z.output<typeof activityInput>) {
  const st = timeToMin(a.startTime), en = timeToMin(a.endTime);
  return {
    date: a.date,
    startTime: a.startTime || null,
    endTime: a.endTime || null,
    plannedMin: st !== null && en !== null ? en - st : a.plannedMin ?? 0,
    disciplineId: a.disciplineId ?? null,
    topicId: a.topicId ?? null,
    subtopic: a.subtopic || null,
    contestId: a.contestId ?? null,
    track: a.track,
    method: a.method ?? null,
    priority: a.priority,
    status: a.status,
    notes: a.notes || null,
  };
}

async function validateRefs(db: DB, a: { disciplineId: string | null; topicId: string | null }) {
  if (a.disciplineId) {
    const [d] = await db.select().from(s.disciplines).where(and(eq(s.disciplines.id, a.disciplineId), isNull(s.disciplines.deletedAt)));
    if (!d) throw new DomainError("Disciplina não encontrada.");
  }
  if (a.topicId) {
    const [t] = await db.select().from(s.topics).where(and(eq(s.topics.id, a.topicId), isNull(s.topics.deletedAt)));
    if (!t || t.disciplineId !== a.disciplineId) throw new DomainError("O assunto escolhido não pertence a essa disciplina.");
  }
}

export async function createActivity(db: DB, input: z.input<typeof activityInput>) {
  const data = normalize(activityInput.parse(input));
  if (data.status === "reprogramado") throw new DomainError("Use a opção Reprogramar para mudar a data de uma atividade.");
  await validateRefs(db, data);
  return createRecord(db, s.activities, "activities", data);
}

export async function updateActivity(db: DB, id: string, input: z.input<typeof activityInput>) {
  const data = normalize(activityInput.parse(input));
  const cur = await getActivity(db, id);
  if (cur.status === "reprogramado") throw new DomainError("Esta atividade já foi reprogramada; edite a nova atividade.");
  if (data.status === "reprogramado") throw new DomainError("Use a opção Reprogramar para mudar a data de uma atividade.");
  await validateRefs(db, data);
  return updateRecord(db, s.activities, "activities", id, data);
}

export async function getActivity(db: DB, id: string) {
  const [a] = await db.select().from(s.activities).where(and(eq(s.activities.id, id), isNull(s.activities.deletedAt)));
  if (!a) throw new DomainError("Atividade não encontrada.");
  return a;
}

export async function setActivityStatus(db: DB, id: string, status: ActivityStatus, notes?: string | null) {
  const cur = await getActivity(db, id);
  if (status === "reprogramado") throw new DomainError("Use a opção Reprogramar.");
  if (cur.status === "reprogramado") throw new DomainError("Esta atividade já foi reprogramada.");
  const patch: Record<string, unknown> = { status };
  if (notes !== undefined && notes !== null && notes.trim()) {
    patch.notes = [cur.notes, notes.trim()].filter(Boolean).join("\n");
  }
  return updateRecord(db, s.activities, "activities", id, patch);
}

/**
 * Reprogramar: a atividade original fica como "reprogramado" (histórico preservado)
 * e uma nova é criada na data escolhida, apontando para a original.
 */
export async function rescheduleActivity(db: DB, id: string, newDate: string, reason?: string | null, newStart?: string | null) {
  if (!isISODate(newDate)) throw new DomainError("Data inválida.");
  const cur = await getActivity(db, id);
  if (cur.status === "reprogramado") throw new DomainError("Esta atividade já foi reprogramada.");
  if (cur.status === "concluido") throw new DomainError("Atividades concluídas não são reprogramadas.");
  if (newDate === cur.date) throw new DomainError("Escolha uma data diferente da atual.");
  let startTime = cur.startTime, endTime = cur.endTime;
  if (newStart !== undefined) {
    const st = timeToMin(newStart);
    if (newStart && st === null) throw new DomainError("Horário inválido.");
    startTime = newStart || null;
    endTime = st !== null ? `${String(Math.floor((st + cur.plannedMin) / 60) % 24).padStart(2, "0")}:${String((st + cur.plannedMin) % 60).padStart(2, "0")}` : null;
    if (st !== null && st + cur.plannedMin >= 24 * 60) throw new DomainError("A atividade passaria da meia-noite; escolha um horário mais cedo.");
  }
  const note = reason?.trim() ? `Reprogramada de ${cur.date.split("-").reverse().join("/")}: ${reason.trim()}` : null;
  await updateRecord(db, s.activities, "activities", id, {
    status: "reprogramado",
    notes: [cur.notes, note].filter(Boolean).join("\n") || null,
  });
  return createRecord(db, s.activities, "activities", {
    date: newDate,
    startTime,
    endTime,
    plannedMin: cur.plannedMin,
    disciplineId: cur.disciplineId,
    topicId: cur.topicId,
    subtopic: cur.subtopic,
    contestId: cur.contestId,
    track: cur.track,
    method: cur.method,
    priority: cur.priority,
    status: "nao_iniciado",
    rescheduledFromId: cur.id,
    templateBlockId: cur.templateBlockId,
    notes: null,
  });
}

/**
 * Arrastar para outro dia. Se a atividade ainda não começou e não está atrasada,
 * apenas muda a data (fica no histórico de alterações). Se já passou do dia
 * (atrasada) ou já foi iniciada, vira reprogramação, preservando o registro original.
 */
export async function moveActivity(db: DB, id: string, newDate: string, today = todayISO()) {
  const cur = await getActivity(db, id);
  if (newDate === cur.date) return { mode: "nada" as const };
  if (cur.status === "nao_iniciado" && cur.date >= today) {
    await updateRecord(db, s.activities, "activities", id, { date: newDate });
    return { mode: "movida" as const };
  }
  await rescheduleActivity(db, id, newDate, "movida no cronograma");
  return { mode: "reprogramada" as const };
}

export async function deleteActivity(db: DB, id: string) {
  const [linked] = await db
    .select({ n: sql<number>`count(*)` })
    .from(s.studySessions)
    .where(and(eq(s.studySessions.activityId, id), isNull(s.studySessions.deletedAt)));
  if (Number(linked.n) > 0) {
    throw new DomainError("Esta atividade tem tempo de estudo registrado. Marque-a como concluída ou não realizada em vez de excluir.");
  }
  await softDelete(db, s.activities, "activities", id);
}

export function isLate(a: { date: string; status: string }, today = todayISO()) {
  return a.date < today && OPEN.includes(a.status as ActivityStatus);
}

export async function listActivities(db: DB, range: Range, opts: { includeRescheduled?: boolean } = {}) {
  const conds = [isNull(s.activities.deletedAt), gte(s.activities.date, range.from), lte(s.activities.date, range.to)];
  if (!opts.includeRescheduled) conds.push(ne(s.activities.status, "reprogramado"));
  const rows = await db
    .select({ a: s.activities, disciplineName: s.disciplines.name, disciplineColor: s.disciplines.color, topicName: s.topics.name })
    .from(s.activities)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.activities.disciplineId))
    .leftJoin(s.topics, eq(s.topics.id, s.activities.topicId))
    .where(and(...conds))
    .orderBy(asc(s.activities.date), sql`coalesce(${s.activities.startTime}, '99:99')`, asc(s.activities.createdAt));
  const realized = await realizedByActivity(db, rows.map((r) => r.a.id));
  const today = todayISO();
  return rows.map((r) => ({
    ...r.a,
    disciplineName: r.disciplineName,
    disciplineColor: r.disciplineColor,
    topicName: r.topicName,
    realizedMin: realized.get(r.a.id) ?? 0,
    late: isLate(r.a, today),
  }));
}
export type ActivityRow = Awaited<ReturnType<typeof listActivities>>[number];

/** Atividades abertas de dias anteriores (atrasadas). */
export async function lateActivities(db: DB, today = todayISO()) {
  return listActivities(db, { from: "0000-01-01", to: addDays(today, -1) }).then((r) => r.filter((a) => a.late));
}

// ───────────── Cronograma-base (ciclo semanal) ─────────────

export const templateBlockInput = z.object({
  weekday: z.number().int().min(0).max(6),
  label: z.string().trim().min(1, "Informe o nome do bloco.").max(80),
  disciplineId: z.string().min(1).nullable().optional(),
  method: z.enum(s.STUDY_METHODS).nullable().optional(),
  startTime: z.string().nullable().optional(),
  durationMin: z.number().int().min(10, "Mínimo de 10 minutos.").max(480, "Máximo de 8 horas."),
  track: z.enum(s.TRACKS).default("ambos"),
});

export async function listTemplate(db: DB) {
  return db
    .select({ b: s.scheduleTemplateBlocks, disciplineName: s.disciplines.name, disciplineColor: s.disciplines.color })
    .from(s.scheduleTemplateBlocks)
    .leftJoin(s.disciplines, eq(s.disciplines.id, s.scheduleTemplateBlocks.disciplineId))
    .where(isNull(s.scheduleTemplateBlocks.deletedAt))
    .orderBy(asc(s.scheduleTemplateBlocks.weekday), asc(s.scheduleTemplateBlocks.slot));
}

export async function createTemplateBlock(db: DB, input: z.input<typeof templateBlockInput>) {
  const d = templateBlockInput.parse(input);
  if (d.startTime && timeToMin(d.startTime) === null) throw new DomainError("Horário inválido (use HH:MM).");
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${s.scheduleTemplateBlocks.slot}), 0)` })
    .from(s.scheduleTemplateBlocks)
    .where(and(eq(s.scheduleTemplateBlocks.weekday, d.weekday), isNull(s.scheduleTemplateBlocks.deletedAt)));
  return createRecord(db, s.scheduleTemplateBlocks, "schedule_template_blocks", {
    ...d,
    disciplineId: d.disciplineId ?? null,
    method: d.method ?? null,
    startTime: d.startTime || null,
    slot: Number(max) + 1,
  });
}

export async function updateTemplateBlock(db: DB, id: string, input: z.input<typeof templateBlockInput>) {
  const d = templateBlockInput.parse(input);
  if (d.startTime && timeToMin(d.startTime) === null) throw new DomainError("Horário inválido (use HH:MM).");
  return updateRecord(db, s.scheduleTemplateBlocks, "schedule_template_blocks", id, {
    ...d,
    disciplineId: d.disciplineId ?? null,
    method: d.method ?? null,
    startTime: d.startTime || null,
  });
}

export async function deleteTemplateBlock(db: DB, id: string) {
  await softDelete(db, s.scheduleTemplateBlocks, "schedule_template_blocks", id);
}

/** Troca a posição do bloco com o vizinho (dir = -1 sobe, +1 desce) no mesmo dia. */
export async function moveTemplateBlock(db: DB, id: string, dir: -1 | 1) {
  const all = (await listTemplate(db)).map((r) => r.b);
  const cur = all.find((b) => b.id === id);
  if (!cur) throw new DomainError("Bloco não encontrado.");
  const day = all.filter((b) => b.weekday === cur.weekday);
  const i = day.findIndex((b) => b.id === id);
  const other = day[i + dir];
  if (!other) return;
  await updateRecord(db, s.scheduleTemplateBlocks, "schedule_template_blocks", cur.id, { slot: other.slot });
  await updateRecord(db, s.scheduleTemplateBlocks, "schedule_template_blocks", other.id, { slot: cur.slot });
}

/**
 * Cria as atividades de uma semana a partir do cronograma-base.
 * Não duplica: um bloco que já gerou atividade naquela data é ignorado.
 * Dias de descanso do perfil são pulados.
 */
export async function generateWeek(db: DB, mondayIso: string) {
  if (weekday(mondayIso) !== 1) throw new DomainError("A semana deve começar numa segunda-feira.");
  const profile = await getProfile(db);
  const blocks = (await listTemplate(db)).map((r) => r.b);
  const days = Array.from({ length: 7 }, (_, i) => addDays(mondayIso, i));
  const existing = await db
    .select({ blockId: s.activities.templateBlockId, date: s.activities.date })
    .from(s.activities)
    .where(and(isNull(s.activities.deletedAt), inArray(s.activities.date, days)));
  const seen = new Set(existing.map((e) => `${e.blockId}|${e.date}`));
  // Atividades reprogramadas a partir de um bloco também contam como "já geradas" na data original
  const resched = await db
    .select({ blockId: s.activities.templateBlockId, date: s.activities.date })
    .from(s.activities)
    .where(and(eq(s.activities.status, "reprogramado"), inArray(s.activities.date, days)));
  resched.forEach((e) => seen.add(`${e.blockId}|${e.date}`));

  let created = 0, skipped = 0;
  for (const date of days) {
    if (profile.restDays.includes(weekday(date))) continue;
    for (const b of blocks.filter((x) => x.weekday === weekday(date))) {
      if (seen.has(`${b.id}|${date}`)) {
        skipped++;
        continue;
      }
      const st = timeToMin(b.startTime);
      await createRecord(db, s.activities, "activities", {
        date,
        startTime: b.startTime,
        endTime: st !== null && st + b.durationMin < 24 * 60 ? `${String(Math.floor((st + b.durationMin) / 60)).padStart(2, "0")}:${String((st + b.durationMin) % 60).padStart(2, "0")}` : null,
        plannedMin: b.durationMin,
        disciplineId: b.disciplineId,
        track: b.track,
        method: b.method,
        priority: 0,
        status: "nao_iniciado",
        templateBlockId: b.id,
        subtopic: b.disciplineId ? null : b.label,
      });
      created++;
    }
  }
  return { created, skipped };
}
