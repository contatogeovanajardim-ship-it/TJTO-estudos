"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, Square, Trash2, Pencil, Plus } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { TimerState } from "@/lib/study/timer";
import type { ActivityRow } from "@/lib/study/activities";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { ContestSelect, DisciplineTopicFields, MethodSelect } from "@/components/study-fields";
import { METHOD_LABEL } from "@/lib/study/labels";
import { formatBR, formatMinutes, formatTime, todayISO } from "@/lib/dates";
import {
  deleteSessionAction,
  discardTimerAction,
  finishTimerAction,
  pauseTimerAction,
  resumeTimerAction,
  saveManualSessionAction,
  startTimerAction,
} from "../acoes";

const hms = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
};

function activityTitle(a: ActivityRow) {
  const extra = [a.topicName, a.disciplineName ? a.subtopic : null].filter(Boolean).join(" · ");
  return `${a.startTime ? a.startTime + " · " : ""}${a.disciplineName ?? a.subtopic ?? "Atividade"}${extra ? " — " + extra : ""}`;
}

export function TimerPanel({
  catalog,
  timer,
  activities,
  preselectActivity,
  serverNow,
}: {
  catalog: Catalog;
  timer: TimerState | null;
  activities: ActivityRow[];
  preselectActivity: string | null;
  serverNow: number;
}) {
  // Corrige diferença entre o relógio do aparelho e o do servidor
  const [skew] = useState(() => serverNow - Date.now());
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    if (!timer?.runningSince) return;
    const i = setInterval(() => setNow(Date.now() + skew), 500);
    return () => clearInterval(i);
  }, [timer?.runningSince, skew]);

  if (!timer) return <StartForm catalog={catalog} activities={activities} preselect={preselectActivity} />;

  const elapsed = timer.accumulatedSec + (timer.runningSince ? Math.max(0, Math.floor((now - timer.runningSince) / 1000)) : 0);
  const disc = catalog.disciplines.find((d) => d.id === timer.payload.disciplineId);
  const topic = catalog.topics.find((t) => t.id === timer.payload.topicId);
  const act = activities.find((a) => a.id === timer.payload.activityId);
  return (
    <div className="card">
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <span className={`badge ${timer.runningSince ? "bg-accent-soft text-accent" : ""}`}>{timer.runningSince ? "Em andamento" : "Pausado"}</span>
        <div className="font-mono text-5xl font-semibold tabular-nums sm:text-6xl" aria-live="off" data-testid="timer-display">{hms(elapsed)}</div>
        <div className="text-sm">
          <span className="font-medium">{disc?.name ?? "Disciplina"}</span>
          {topic && <span className="text-ink-soft"> — {topic.name}</span>}
          {timer.payload.method && <span className="text-ink-soft"> · {METHOD_LABEL[timer.payload.method as keyof typeof METHOD_LABEL]}</span>}
        </div>
        <div className="text-xs text-ink-soft">Iniciado às {formatTime(timer.startedAt)} de {formatBR(todayISO(timer.startedAt))}{act ? ` · atividade: ${activityTitle(act)}` : ""}</div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {timer.runningSince ? (
          <ActionButton action={pauseTimerAction} className="btn-ghost"><Pause size={16} /> Pausar</ActionButton>
        ) : (
          <ActionButton action={resumeTimerAction} className="btn-ghost"><Play size={16} /> Retomar</ActionButton>
        )}
        <ActionButton action={discardTimerAction} className="btn-danger" confirm="Descartar esta sessão? O tempo não será registrado.">
          <Trash2 size={16} /> Descartar
        </ActionButton>
      </div>
      <FinishForm hasActivity={!!timer.payload.activityId} />
    </div>
  );
}

function FinishForm({ hasActivity }: { hasActivity: boolean }) {
  const [state, onSubmit, pending] = useFormAction(finishTimerAction);
  return (
    <form onSubmit={onSubmit} className="mx-auto mt-5 max-w-md space-y-3 border-t border-line pt-4">
      <Field label="Observações da sessão" htmlFor="fin-notes">
        <textarea id="fin-notes" name="notes" className="input" rows={2} placeholder="O que foi estudado, dificuldades…" />
      </Field>
      {hasActivity && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="completeActivity" defaultChecked /> Marcar a atividade do cronograma como concluída
        </label>
      )}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}><Square size={14} /> Finalizar e salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function StartForm({ catalog, activities, preselect }: { catalog: Catalog; activities: ActivityRow[]; preselect: string | null }) {
  const [state, onSubmit, pending] = useFormAction(startTimerAction);
  const [actId, setActId] = useState(preselect && activities.some((a) => a.id === preselect) ? preselect : "");
  const act = activities.find((a) => a.id === actId);
  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <h2 className="font-semibold">Nova sessão</h2>
      {activities.length > 0 && (
        <Field label="Atividade do cronograma de hoje (opcional)" htmlFor="st-act">
          <select id="st-act" name="activityId" className="select" value={actId} onChange={(e) => setActId(e.target.value)}>
            <option value="">— (sessão avulsa)</option>
            {activities.map((a) => <option key={a.id} value={a.id}>{activityTitle(a)}</option>)}
          </select>
        </Field>
      )}
      {/* "key" recria os campos quando a atividade muda, para pré-preencher */}
      <div key={actId} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DisciplineTopicFields catalog={catalog} disciplineId={act?.disciplineId} topicId={act?.topicId} track={act?.track} requireDiscipline idPrefix="st" />
        <MethodSelect value={act?.method} idPrefix="st" />
        <ContestSelect catalog={catalog} value={act?.contestId ?? undefined} idPrefix="st" />
        <Field label="Subassunto / detalhe" htmlFor="st-sub">
          <input id="st-sub" name="subtopic" className="input" defaultValue={act?.subtopic ?? ""} maxLength={160} />
        </Field>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}><Play size={16} /> Iniciar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

type SessionItem = {
  session: {
    id: string; date: string; startedAt: number; endedAt: number; durationSec: number; disciplineId: string | null; topicId: string | null;
    subtopic: string | null; method: string | null; track: string; activityId: string | null; contestId: string | null; source: string; notes: string | null;
  };
  disciplineName: string | null;
  disciplineColor: string | null;
  topicName: string | null;
};

function ManualSessionForm({ catalog, activities, today, s, onDone }: { catalog: Catalog; activities: ActivityRow[]; today: string; s?: SessionItem["session"]; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveManualSessionAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label="Data" htmlFor="ms-date">
        <input id="ms-date" name="date" type="date" className="input" defaultValue={s?.date ?? today} max={today} required />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Início" htmlFor="ms-start">
          <input id="ms-start" name="start" type="time" className="input" defaultValue={s ? formatTime(s.startedAt) : ""} required />
        </Field>
        <Field label="Término" htmlFor="ms-end">
          <input id="ms-end" name="end" type="time" className="input" defaultValue={s ? formatTime(s.endedAt) : ""} required />
        </Field>
      </div>
      <DisciplineTopicFields catalog={catalog} disciplineId={s?.disciplineId} topicId={s?.topicId} track={s?.track} requireDiscipline idPrefix="ms" />
      <MethodSelect value={s?.method} idPrefix="ms" />
      {!s && activities.length > 0 && (
        <Field label="Atividade de hoje (opcional)" htmlFor="ms-act">
          <select id="ms-act" name="activityId" className="select" defaultValue="">
            <option value="">—</option>
            {activities.map((a) => <option key={a.id} value={a.id}>{activityTitle(a)}</option>)}
          </select>
        </Field>
      )}
      {s?.activityId && <input type="hidden" name="activityId" value={s.activityId} />}
      <Field label="Observações" htmlFor="ms-notes" className="sm:col-span-2">
        <textarea id="ms-notes" name="notes" className="input" rows={2} defaultValue={s?.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function ManualSessionButton({ catalog, activities, today, s }: { catalog: Catalog; activities: ActivityRow[]; today: string; s?: SessionItem["session"] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {s ? (
        <button className="rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" title="Editar sessão" aria-label="Editar sessão" onClick={() => setOpen(true)}><Pencil size={14} /></button>
      ) : (
        <button className="btn-ghost" onClick={() => setOpen(true)}><Plus size={16} /> Lançar sessão manual</button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={s ? "Editar sessão" : "Lançar sessão manual"} wide>
        <p className="mb-3 text-xs text-ink-soft">Use para registrar um estudo feito sem o cronômetro. Horários que se sobrepõem a outra sessão são recusados, para não contar o mesmo tempo duas vezes.</p>
        <ManualSessionForm catalog={catalog} activities={activities} today={today} s={s} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function SessionsList({ sessions, catalog, activities }: { sessions: SessionItem[]; catalog: Catalog; activities: ActivityRow[] }) {
  const byDay = useMemo(() => {
    const m = new Map<string, SessionItem[]>();
    sessions.forEach((x) => m.set(x.session.date, [...(m.get(x.session.date) ?? []), x]));
    return [...m.entries()];
  }, [sessions]);
  const today = todayISO();
  return (
    <section className="card">
      <h2 className="mb-3 font-semibold">Sessões dos últimos 14 dias</h2>
      {byDay.length === 0 ? (
        <p className="text-sm text-ink-soft">Nenhuma sessão registrada ainda.</p>
      ) : (
        <div className="space-y-4">
          {byDay.map(([day, items]) => (
            <div key={day}>
              <div className="mb-1 flex justify-between text-xs font-medium text-ink-soft">
                <span>{day === today ? "Hoje" : formatBR(day)}</span>
                <span className="tabular-nums">{formatMinutes(items.reduce((a, x) => a + x.session.durationSec, 0) / 60)}</span>
              </div>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {items.map(({ session: s, disciplineName, disciplineColor, topicName }) => (
                  <li key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: disciplineColor ?? "#999" }} aria-hidden />
                    <span className="w-24 shrink-0 tabular-nums text-ink-soft">{formatTime(s.startedAt)}–{formatTime(s.endedAt)}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {disciplineName ?? "—"}{topicName ? <span className="text-ink-soft"> — {topicName}</span> : null}
                      {s.method && <span className="text-ink-soft"> · {METHOD_LABEL[s.method as keyof typeof METHOD_LABEL]}</span>}
                    </span>
                    <span className="hidden text-xs text-ink-soft sm:inline">{s.source === "cronometro" ? "cronômetro" : "manual"}</span>
                    <span className="w-14 text-right tabular-nums">{formatMinutes(s.durationSec / 60)}</span>
                    <span className="flex gap-0.5">
                      {s.source === "manual" && <ManualSessionButton catalog={catalog} activities={activities} today={today} s={s} />}
                      <ActionButton className="rounded p-1 text-ink-soft hover:bg-muted hover:text-bad" title="Excluir sessão" action={() => deleteSessionAction(s.id)} confirm="Excluir esta sessão? As horas deixam de contar (fica no histórico de alterações).">
                        <Trash2 size={14} />
                      </ActionButton>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
