import { getDb } from "@/db";
import { getCatalog } from "@/lib/study/catalog";
import { getTimer } from "@/lib/study/timer";
import { listSessions } from "@/lib/study/sessions";
import { listActivities } from "@/lib/study/activities";
import { lastNDays } from "@/lib/study/period";
import { todayISO } from "@/lib/dates";
import { TimerPanel, SessionsList, ManualSessionButton } from "./timer-ui";

export default async function CronometroPage({ searchParams }: { searchParams: Promise<{ atividade?: string }> }) {
  const { atividade } = await searchParams;
  const db = getDb();
  const today = todayISO();
  const [catalog, timer, sessions, todayActs] = await Promise.all([
    getCatalog(db),
    getTimer(db),
    listSessions(db, lastNDays(14, today)),
    listActivities(db, { from: today, to: today }),
  ]);
  const open = todayActs.filter((a) => a.status === "nao_iniciado" || a.status === "em_andamento");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Cronômetro</h1>
          <p className="text-sm text-ink-soft">O tempo é salvo no servidor: pode recarregar ou fechar a página sem perder a sessão.</p>
        </div>
        <ManualSessionButton catalog={catalog} activities={open} today={today} />
      </div>
      <TimerPanel catalog={catalog} timer={timer} activities={open} preselectActivity={atividade ?? null} serverNow={Date.now()} />
      <SessionsList sessions={sessions} catalog={catalog} activities={open} />
    </div>
  );
}
