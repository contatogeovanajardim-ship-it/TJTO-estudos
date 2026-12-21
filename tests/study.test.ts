import { describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "@/db/schema";
import type { DB } from "@/db";
import { seedInitial } from "@/db/seed-data";
import { createDiscipline, createTopic, deleteDiscipline, topicsWithStats, updateDiscipline } from "@/lib/study/disciplines";
import { addManualSession, deleteSession, listSessions } from "@/lib/study/sessions";
import { discardTimer, elapsedSec, finishTimer, getTimer, pauseTimer, resumeTimer, startTimer } from "@/lib/study/timer";
import { createActivity, deleteActivity, generateWeek, isLate, listActivities, moveActivity, rescheduleActivity, setActivityStatus } from "@/lib/study/activities";
import { currentStreak, getCalendar, getDashboard } from "@/lib/study/stats";
import { DEFAULT_PROFILE } from "@/lib/settings";
import { brasiliaInstant } from "@/lib/study/period";
import { todayISO, addDays } from "@/lib/dates";
import { freshDb } from "./helpers";

async function seeded() {
  const db = await freshDb();
  await seedInitial(db);
  return db;
}
async function disc(db: DB, name: string) {
  const [d] = await db.select().from(s.disciplines).where(eq(s.disciplines.name, name));
  return d;
}
async function topic(db: DB, name: string) {
  const [t] = await db.select().from(s.topics).where(eq(s.topics.name, name));
  return t;
}
// Uma data passada fixa evita depender do relógio (sessões no futuro são recusadas)
const D = "2026-12-14"; // segunda-feira

describe("disciplinas e assuntos", () => {
  it("cria, impede nomes repetidos e exclui em cascata sem apagar", async () => {
    const db = await seeded();
    const d = await createDiscipline(db, { name: "Direito Eleitoral", color: "#123456" });
    await expect(createDiscipline(db, { name: "  direito eleitoral ", color: "#123456" })).rejects.toThrow(/Já existe/);
    await expect(updateDiscipline(db, d.id, { name: "Direito Penal", color: "#123456" })).rejects.toThrow(/Já existe/);
    const t = await createTopic(db, { disciplineId: d.id, name: "Alistamento", track: "analista", status: "nao_estudado", priority: 0 });
    const sub = await createTopic(db, { disciplineId: d.id, parentId: t.id, name: "Domicílio eleitoral", track: "analista", status: "nao_estudado", priority: 0 });
    await expect(createTopic(db, { disciplineId: d.id, parentId: sub.id, name: "Nível 3", track: "ambos", status: "nao_estudado", priority: 0 })).rejects.toThrow(/outro nível/);
    await expect(createTopic(db, { disciplineId: d.id, name: "alistamento", track: "ambos", status: "nao_estudado", priority: 0 })).rejects.toThrow(/Já existe/);
    await deleteDiscipline(db, d.id);
    const alive = await db.select().from(s.topics).where(and(eq(s.topics.disciplineId, d.id), isNull(s.topics.deletedAt)));
    expect(alive).toHaveLength(0);
    const all = await db.select().from(s.topics).where(eq(s.topics.disciplineId, d.id));
    expect(all).toHaveLength(2); // continuam no banco
  });
});

describe("sessões de estudo", () => {
  it("registra, recusa sobreposição e atualiza o assunto automaticamente", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Constitucional");
    const tp = await topic(db, "Direitos e garantias fundamentais");
    expect(tp.status).toBe("nao_estudado");

    await addManualSession(db, { date: D, start: "08:00", end: "09:30", disciplineId: dc.id, topicId: tp.id, track: "ambos", method: "pdf" });
    const [t2] = await db.select().from(s.topics).where(eq(s.topics.id, tp.id));
    expect(t2.status).toBe("em_andamento");
    expect(t2.firstStudiedOn).toBe(D);

    // mesmo horário de novo → recusado (não conta duas vezes)
    await expect(addManualSession(db, { date: D, start: "09:00", end: "10:00", disciplineId: dc.id, track: "ambos" })).rejects.toThrow(/duas vezes/);
    // encostado (09:30–10:00) é permitido
    await addManualSession(db, { date: D, start: "09:30", end: "10:00", disciplineId: dc.id, track: "ambos" });

    await expect(addManualSession(db, { date: D, start: "10:00", end: "09:00", disciplineId: dc.id, track: "ambos" })).rejects.toThrow(/depois do início/);
    await expect(addManualSession(db, { date: D, start: "25:00", end: "26:00", disciplineId: dc.id, track: "ambos" })).rejects.toThrow(/inválido/);
    const future = addDays(todayISO(), 2);
    await expect(addManualSession(db, { date: future, start: "08:00", end: "09:00", disciplineId: dc.id, track: "ambos" })).rejects.toThrow(/futuro/);
    // assunto de outra disciplina
    const penal = await disc(db, "Direito Penal");
    await expect(addManualSession(db, { date: D, start: "11:00", end: "12:00", disciplineId: penal.id, topicId: tp.id, track: "ambos" })).rejects.toThrow(/não pertence/);

    const list = await listSessions(db, { from: D, to: D });
    expect(list).toHaveLength(2);
    expect(list.reduce((a, r) => a + r.session.durationSec, 0)).toBe(120 * 60);

    const stats = (await topicsWithStats(db, dc.id)).find((x) => x.id === tp.id)!;
    expect(stats.minutes).toBe(90);

    await deleteSession(db, list[0].session.id);
    expect(await listSessions(db, { from: D, to: D })).toHaveLength(1);
  });
});

describe("cronômetro", () => {
  it("pausa sem contar o tempo parado, sobrevive a nova leitura e grava ao finalizar", async () => {
    const db = await seeded();
    const dc = await disc(db, "Língua Portuguesa");
    const t0 = Date.now() - 3 * 3600_000;
    await startTimer(db, { disciplineId: dc.id, track: "ambos", method: "videoaula" }, t0);
    await expect(startTimer(db, { disciplineId: dc.id, track: "ambos" }, t0)).rejects.toThrow(/Já existe/);
    await pauseTimer(db, t0 + 30 * 60_000); // 30 min estudando
    await resumeTimer(db, t0 + 60 * 60_000); // 30 min parada
    // "recarregar a página": o estado vem do banco
    const st = await getTimer(db);
    expect(st && elapsedSec(st, t0 + 75 * 60_000)).toBe(45 * 60);
    const sess = await finishTimer(db, { notes: "capítulo 1" }, t0 + 90 * 60_000);
    expect(sess.durationSec).toBe(60 * 60); // 90 min − 30 min de pausa
    expect(sess.source).toBe("cronometro");
    expect(await getTimer(db)).toBeNull();
    await expect(pauseTimer(db)).rejects.toThrow(/Nenhum/);

    await startTimer(db, { disciplineId: dc.id, track: "ambos" });
    await discardTimer(db);
    expect(await getTimer(db)).toBeNull();
  });

  it("conclui a atividade ligada, se pedido", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Civil");
    const a = await createActivity(db, { date: D, plannedMin: 60, disciplineId: dc.id, track: "ambos" });
    const t0 = Date.now() - 2 * 3600_000;
    await startTimer(db, { disciplineId: dc.id, track: "ambos", activityId: a.id }, t0);
    await finishTimer(db, { completeActivity: true }, t0 + 50 * 60_000);
    const [row] = await listActivities(db, { from: D, to: D });
    expect(row.status).toBe("concluido");
    expect(row.realizedMin).toBe(50);
    expect(row.plannedMin).toBe(60);
  });
});

describe("cronograma", () => {
  it("calcula o previsto pelos horários e valida", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Penal");
    const a = await createActivity(db, { date: D, startTime: "14:00", endTime: "15:30", disciplineId: dc.id, track: "ambos" });
    expect(a.plannedMin).toBe(90);
    await expect(createActivity(db, { date: D, startTime: "15:00", endTime: "14:00", disciplineId: dc.id, track: "ambos" })).rejects.toThrow();
    await expect(createActivity(db, { date: D, plannedMin: 60, track: "ambos" })).rejects.toThrow();
  });

  it("reprogramar preserva a atividade original", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Penal");
    const a = await createActivity(db, { date: D, plannedMin: 60, disciplineId: dc.id, track: "ambos" });
    const b = await rescheduleActivity(db, a.id, "2026-12-16", "consulta médica");
    const [orig] = await db.select().from(s.activities).where(eq(s.activities.id, a.id));
    expect(orig.status).toBe("reprogramado");
    expect(orig.notes).toMatch(/consulta médica/);
    expect(b.rescheduledFromId).toBe(a.id);
    expect(b.status).toBe("nao_iniciado");
    // reprogramada não aparece duas vezes no planejamento
    const week = await listActivities(db, { from: D, to: "2026-12-20" });
    expect(week).toHaveLength(1);
    await expect(rescheduleActivity(db, a.id, "2026-12-17")).rejects.toThrow(/já foi reprogramada/);
  });

  it("arrastar: futura só muda a data; atrasada vira reprogramação", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Civil");
    const today = "2026-12-15";
    const fut = await createActivity(db, { date: "2026-12-18", plannedMin: 60, disciplineId: dc.id, track: "ambos" });
    expect((await moveActivity(db, fut.id, "2026-12-19", today)).mode).toBe("movida");
    const late = await createActivity(db, { date: "2026-12-14", plannedMin: 60, disciplineId: dc.id, track: "ambos" });
    expect(isLate(late, today)).toBe(true);
    expect((await moveActivity(db, late.id, "2026-12-16", today)).mode).toBe("reprogramada");
    const [old] = await db.select().from(s.activities).where(eq(s.activities.id, late.id));
    expect(old.status).toBe("reprogramado");
  });

  it("não exclui atividade com tempo registrado", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Civil");
    const a = await createActivity(db, { date: D, plannedMin: 60, disciplineId: dc.id, track: "ambos" });
    await addManualSession(db, { date: D, start: "07:00", end: "07:40", disciplineId: dc.id, track: "ambos", activityId: a.id });
    await expect(deleteActivity(db, a.id)).rejects.toThrow(/tempo de estudo/);
    await setActivityStatus(db, a.id, "nao_realizado", "faltou energia");
    const [row] = await db.select().from(s.activities).where(eq(s.activities.id, a.id));
    expect(row.status).toBe("nao_realizado");
    expect(row.notes).toMatch(/faltou energia/);
  });

  it("gera a semana a partir do cronograma-base sem duplicar e pulando o domingo", async () => {
    const db = await seeded();
    const r1 = await generateWeek(db, D);
    expect(r1.created).toBe(24);
    const r2 = await generateWeek(db, D);
    expect(r2.created).toBe(0);
    expect(r2.skipped).toBe(24);
    const acts = await listActivities(db, { from: D, to: "2026-12-20" });
    expect(acts).toHaveLength(24);
    expect(acts.some((a) => a.date === "2026-12-20")).toBe(false);
    expect(acts.reduce((t, a) => t + a.plannedMin, 0)).toBe(24 * 60);
    // reprogramar uma e gerar de novo: não recria a original
    await rescheduleActivity(db, acts[0].id, "2026-12-20");
    expect((await generateWeek(db, D)).created).toBe(0);
    await expect(generateWeek(db, "2026-12-15")).rejects.toThrow(/segunda/);
  });
});

describe("indicadores", () => {
  it("sequência de dias: descanso não quebra; hoje sem estudo não quebra", () => {
    const m = new Map([
      ["2026-12-12", 60], // sábado
      ["2026-12-14", 60], // segunda (domingo 13 é descanso)
      ["2026-12-15", 30],
    ]);
    expect(currentStreak(m, DEFAULT_PROFILE, "2026-12-15")).toBe(3);
    expect(currentStreak(m, DEFAULT_PROFILE, "2026-12-16")).toBe(3); // dia 16 ainda sem estudo
    expect(currentStreak(m, DEFAULT_PROFILE, "2026-12-17")).toBe(0); // 16 passou em branco
  });

  it("dashboard soma só o realizado, sem contar duas vezes", async () => {
    const db = await seeded();
    const today = "2026-12-16"; // quarta
    const dc = await disc(db, "Direito Constitucional");
    const tp = await topic(db, "Organização do Estado");
    const a = await createActivity(db, { date: today, plannedMin: 120, disciplineId: dc.id, track: "ambos" });
    await addManualSession(db, { date: today, start: "08:00", end: "09:00", disciplineId: dc.id, topicId: tp.id, track: "ambos", activityId: a.id });
    await addManualSession(db, { date: "2026-12-14", start: "08:00", end: "10:00", disciplineId: dc.id, track: "tecnico" });
    await addManualSession(db, { date: "2026-12-01", start: "08:00", end: "08:30", disciplineId: dc.id, track: "analista" });

    const d = await getDashboard(db, {}, null, today);
    expect(d.productivity.todayMin).toBe(60);
    expect(d.productivity.weekMin).toBe(180);
    expect(d.productivity.monthMin).toBe(210);
    expect(d.productivity.totalMin).toBe(210);
    expect(d.productivity.plannedWeekMin).toBe(120);
    expect(d.productivity.streak).toBe(1); // 15 (terça) ficou sem estudo
    expect(d.organization.todayTotal).toBe(1);
    expect(d.organization.todayPending).toBe(1); // em andamento, não concluída
    expect(d.performance.total).toBe(0);
    expect(d.performance.accuracy).toBeNull();
    expect(d.performance.best).toBeNull();
    // 45 assuntos, 1 em andamento → nenhum concluído
    expect(d.organization.topicsNotStudied).toBe(44);
    expect(d.tjto.tecnico.total).toBe(45); // todos são do núcleo comum
    expect(d.tjto.trackMin).toEqual({ ambos: 60, tecnico: 120, analista: 30 });

    // filtro por cargo: Técnico inclui núcleo comum, exclui Analista
    const dt = await getDashboard(db, { track: "tecnico" }, null, today);
    expect(dt.productivity.totalMin).toBe(180);
  });

  it("calendário classifica a intensidade pela meta diária", async () => {
    const db = await seeded();
    const dc = await disc(db, "Direito Civil");
    await addManualSession(db, { date: "2026-12-14", start: "08:00", end: "09:00", disciplineId: dc.id, track: "ambos" }); // 1h < 2h
    await addManualSession(db, { date: "2026-12-15", start: "08:00", end: "11:00", disciplineId: dc.id, track: "ambos" }); // 3h
    await addManualSession(db, { date: "2026-12-16", start: "08:00", end: "12:00", disciplineId: dc.id, track: "ambos" }); // 4h
    const cal = await getCalendar(db, { from: "2026-12-01", to: "2026-12-31" }, "2026-12-21");
    const lv = (d: string) => cal.days.find((x) => x.date === d)!.level;
    expect([lv("2026-12-13"), lv("2026-12-14"), lv("2026-12-15"), lv("2026-12-16")]).toEqual([0, 1, 2, 3]);
    expect(cal.days.find((x) => x.date === "2026-12-13")!.restDay).toBe(true);
    expect(cal.heat).toHaveLength(365);
  });

  it("horários em Brasília", () => {
    expect(new Date(brasiliaInstant("2026-12-14", "21:30")).toISOString()).toBe("2026-12-15T00:30:00.000Z");
  });
});
