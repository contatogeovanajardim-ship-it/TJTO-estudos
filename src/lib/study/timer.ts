/**
 * Cronômetro salvo no servidor: sobrevive a recarregar ou fechar a página.
 * Guarda o tempo acumulado e o instante em que voltou a correr (null = pausado).
 */
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";
import { DomainError } from "./errors";
import { saveSession, sessionMeta, type SessionMeta } from "./sessions";

const ID = "atual";

export type TimerState = {
  startedAt: number;
  accumulatedSec: number;
  runningSince: number | null;
  payload: SessionMeta;
};

export async function getTimer(db: DB): Promise<TimerState | null> {
  const [t] = await db.select().from(s.activeTimer).where(eq(s.activeTimer.id, ID));
  return t ? { startedAt: t.startedAt, accumulatedSec: t.accumulatedSec, runningSince: t.runningSince, payload: t.payload as SessionMeta } : null;
}

export function elapsedSec(t: TimerState, now = Date.now()): number {
  return t.accumulatedSec + (t.runningSince ? Math.floor((now - t.runningSince) / 1000) : 0);
}

export async function startTimer(db: DB, payload: SessionMeta, now = Date.now()) {
  if (await getTimer(db)) throw new DomainError("Já existe um cronômetro em andamento. Finalize-o antes de iniciar outro.");
  const meta = sessionMeta.parse(payload);
  const [d] = await db.select().from(s.disciplines).where(eq(s.disciplines.id, meta.disciplineId));
  if (!d || d.deletedAt) throw new DomainError("Disciplina não encontrada.");
  await db.insert(s.activeTimer).values({ id: ID, startedAt: now, accumulatedSec: 0, runningSince: now, payload: meta });
}

export async function pauseTimer(db: DB, now = Date.now()) {
  const t = await getTimer(db);
  if (!t) throw new DomainError("Nenhum cronômetro em andamento.");
  if (!t.runningSince) return;
  await db.update(s.activeTimer).set({ accumulatedSec: elapsedSec(t, now), runningSince: null }).where(eq(s.activeTimer.id, ID));
}

export async function resumeTimer(db: DB, now = Date.now()) {
  const t = await getTimer(db);
  if (!t) throw new DomainError("Nenhum cronômetro em andamento.");
  if (t.runningSince) return;
  await db.update(s.activeTimer).set({ runningSince: now }).where(eq(s.activeTimer.id, ID));
}

export async function updateTimerPayload(db: DB, payload: SessionMeta) {
  const t = await getTimer(db);
  if (!t) throw new DomainError("Nenhum cronômetro em andamento.");
  await db.update(s.activeTimer).set({ payload: sessionMeta.parse(payload) }).where(eq(s.activeTimer.id, ID));
}

/** Finaliza: grava a sessão (tempo efetivo, sem as pausas) e limpa o cronômetro. */
export async function finishTimer(db: DB, extra: { notes?: string | null; completeActivity?: boolean } = {}, now = Date.now()) {
  const t = await getTimer(db);
  if (!t) throw new DomainError("Nenhum cronômetro em andamento.");
  const dur = elapsedSec(t, now);
  const payload = { ...t.payload, notes: extra.notes ?? t.payload.notes ?? null };
  // Intervalo registrado: termina agora e começa "dur" segundos antes (as pausas ficam de fora).
  const session = await saveSession(db, payload, now - dur * 1000, now, "cronometro", dur);
  await db.delete(s.activeTimer).where(eq(s.activeTimer.id, ID));
  if (extra.completeActivity && payload.activityId) {
    const { setActivityStatus } = await import("./activities");
    await setActivityStatus(db, payload.activityId, "concluido");
  }
  return session;
}

export async function discardTimer(db: DB) {
  await db.delete(s.activeTimer).where(eq(s.activeTimer.id, ID));
}
