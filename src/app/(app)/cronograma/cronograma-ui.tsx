"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CalendarClock, Check, Pencil, Plus, Timer, Trash2, Wand2, X } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { ActivityRow } from "@/lib/study/activities";
import type { Range } from "@/lib/study/period";
import { useFormAction, type FormResult } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { ContestSelect, DisciplineTopicFields, MethodSelect } from "@/components/study-fields";
import { ACTIVITY_STATUS_LABEL, METHOD_LABEL, PRIORITY_LABEL, TRACK_LABEL } from "@/lib/study/labels";
import { formatBR, formatMinutes, WEEKDAYS } from "@/lib/dates";
import {
  deleteActivityAction,
  deleteBlockAction,
  generateWeekAction,
  moveActivityAction,
  moveBlockAction,
  notDoneAction,
  rescheduleAction,
  saveActivityAction,
  saveBlockAction,
  setActivityStatusAction,
} from "../acoes";

const OPEN = ["nao_iniciado", "em_andamento"];

function statusClass(a: ActivityRow) {
  if (a.late) return "bg-bad/10 text-bad";
  if (a.status === "concluido") return "bg-ok/10 text-ok";
  if (a.status === "em_andamento") return "bg-accent-soft text-accent";
  if (a.status === "nao_realizado") return "bg-warn/10 text-warn";
  return "";
}

function Flash({ msg }: { msg?: FormResult }) {
  if (!msg) return null;
  return <Feedback state={msg} />;
}

// ───────── Formulário de atividade ─────────

function ActivityForm({ catalog, a, date, onDone }: { catalog: Catalog; a?: ActivityRow; date: string; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveActivityAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      {a && <input type="hidden" name="status" value={a.status} />}
      <Field label="Data" htmlFor="af-date">
        <input id="af-date" name="date" type="date" className="input" defaultValue={a?.date ?? date} required />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Início" htmlFor="af-start">
          <input id="af-start" name="startTime" type="time" className="input" defaultValue={a?.startTime ?? ""} />
        </Field>
        <Field label="Fim" htmlFor="af-end">
          <input id="af-end" name="endTime" type="time" className="input" defaultValue={a?.endTime ?? ""} />
        </Field>
      </div>
      <Field label="Tempo previsto (min)" htmlFor="af-min" hint="Calculado sozinho quando há início e fim.">
        <input id="af-min" name="plannedMin" type="number" min={5} max={960} step={5} className="input" defaultValue={a?.plannedMin || ""} />
      </Field>
      <MethodSelect value={a?.method} idPrefix="af" />
      <DisciplineTopicFields catalog={catalog} disciplineId={a?.disciplineId} topicId={a?.topicId} track={a?.track} idPrefix="af" />
      <Field label="Subassunto / descrição" htmlFor="af-sub">
        <input id="af-sub" name="subtopic" className="input" maxLength={160} defaultValue={a?.subtopic ?? ""} />
      </Field>
      <ContestSelect catalog={catalog} value={a?.contestId} idPrefix="af" />
      <Field label="Prioridade" htmlFor="af-prio">
        <select id="af-prio" name="priority" className="select" defaultValue={String(a?.priority ?? 0)}>
          {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Observações" htmlFor="af-notes" className="sm:col-span-2">
        <textarea id="af-notes" name="notes" className="input" rows={2} defaultValue={a?.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function NewActivityButton({ catalog, date, compact }: { catalog: Catalog; date: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact ? (
        <button className="rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" title={`Nova atividade em ${formatBR(date)}`} aria-label={`Nova atividade em ${formatBR(date)}`} onClick={() => setOpen(true)}>
          <Plus size={14} />
        </button>
      ) : (
        <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nova atividade</button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Nova atividade" wide>
        <ActivityForm catalog={catalog} date={date} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function GenerateWeekButton({ monday }: { monday: string }) {
  const [msg, setMsg] = useState<FormResult>();
  return (
    <span className="inline-flex items-center gap-2">
      <ActionButton action={() => generateWeekAction(monday)} onDone={setMsg} confirm={`Criar as atividades da semana de ${formatBR(monday)} a partir do cronograma-base? Blocos já gerados não são duplicados.`}>
        <Wand2 size={16} /> Gerar semana do cronograma-base
      </ActionButton>
      {msg?.ok && <Flash msg={msg} />}
    </span>
  );
}

// ───────── Ações de uma atividade ─────────

function ReasonForm({ a, kind, onDone }: { a: ActivityRow; kind: "nao" | "reprog"; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await (kind === "nao" ? notDoneAction : rescheduleAction)(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="id" value={a.id} />
      {kind === "reprog" && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Nova data" htmlFor="rp-date">
            <input id="rp-date" name="date" type="date" className="input" required />
          </Field>
          <Field label="Novo início (opcional)" htmlFor="rp-start">
            <input id="rp-start" name="startTime" type="time" className="input" defaultValue={a.startTime ?? ""} />
          </Field>
        </div>
      )}
      <Field label="Motivo" htmlFor="rp-reason">
        <input id="rp-reason" name="reason" className="input" maxLength={300} placeholder={kind === "nao" ? "Ex.: imprevisto no trabalho" : "Ex.: trocar pelo simulado"} />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{kind === "nao" ? "Registrar" : "Reprogramar"}</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function ActivityActions({ a, catalog, today }: { a: ActivityRow; catalog: Catalog; today: string }) {
  const [modal, setModal] = useState<null | "edit" | "nao" | "reprog">(null);
  const open = OPEN.includes(a.status);
  const icon = "rounded p-1 text-ink-soft hover:bg-muted hover:text-ink";
  return (
    <div className="flex flex-wrap items-center gap-0.5">
      {open && (
        <ActionButton className={icon} title="Concluir" action={() => setActivityStatusAction(a.id, "concluido")}>
          <Check size={14} />
        </ActionButton>
      )}
      {open && a.date === today && (
        <Link href={`/cronometro?atividade=${a.id}`} className={icon} title="Iniciar no cronômetro" aria-label="Iniciar no cronômetro">
          <Timer size={14} />
        </Link>
      )}
      {a.status !== "reprogramado" && (
        <button className={icon} title="Editar" aria-label="Editar" onClick={() => setModal("edit")}><Pencil size={14} /></button>
      )}
      {open && (
        <>
          <button className={icon} title="Reprogramar" aria-label="Reprogramar" onClick={() => setModal("reprog")}><CalendarClock size={14} /></button>
          <button className={icon} title="Não realizado" aria-label="Não realizado" onClick={() => setModal("nao")}><X size={14} /></button>
        </>
      )}
      {(a.status === "concluido" || a.status === "nao_realizado") && (
        <ActionButton className={`${icon} text-xs`} title="Reabrir" action={() => setActivityStatusAction(a.id, "nao_iniciado")}>Reabrir</ActionButton>
      )}
      <ActionButton className={`${icon} hover:text-bad`} title="Excluir" action={() => deleteActivityAction(a.id)} confirm="Excluir esta atividade? Fica registrada no histórico de alterações.">
        <Trash2 size={14} />
      </ActionButton>
      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Editar atividade" wide>
        <ActivityForm catalog={catalog} a={a} date={a.date} onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "nao"} onClose={() => setModal(null)} title="Marcar como não realizada">
        <ReasonForm a={a} kind="nao" onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "reprog"} onClose={() => setModal(null)} title="Reprogramar atividade">
        <p className="mb-3 text-xs text-ink-soft">A atividade original fica como &quot;reprogramada&quot; no histórico e uma nova é criada na data escolhida.</p>
        <ReasonForm a={a} kind="reprog" onDone={() => setModal(null)} />
      </Modal>
    </div>
  );
}

function ActivityCard({ a, catalog, today, draggable }: { a: ActivityRow; catalog: Catalog; today: string; draggable?: boolean }) {
  const canDrag = draggable && OPEN.includes(a.status);
  const title = a.disciplineName ?? a.subtopic ?? (a.method ? METHOD_LABEL[a.method as keyof typeof METHOD_LABEL] : "Atividade");
  const st = a.late ? "atrasado" : a.status;
  return (
    <article
      className={`min-w-0 break-words rounded-lg border bg-surface p-2 text-sm ${a.late ? "border-bad/50" : "border-line"} ${canDrag ? "cursor-grab" : ""}`}
      draggable={canDrag}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/atividade", a.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      data-testid="activity-card"
    >
      <div className="flex items-start gap-2">
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.disciplineColor ?? "var(--color-ink-soft)" }} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            {a.startTime && <span className="tabular-nums text-ink-soft">{a.startTime}{a.endTime ? `–${a.endTime}` : ""}</span>}
            <span className="font-medium">{title}</span>
            {a.priority > 0 && <span className="text-xs font-medium text-warn">{PRIORITY_LABEL[a.priority as 0]}</span>}
          </div>
          {(a.topicName || (a.disciplineName && a.subtopic)) && (
            <div className="truncate text-xs text-ink-soft">{[a.topicName, a.disciplineName ? a.subtopic : null].filter(Boolean).join(" · ")}</div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className={`badge ${statusClass(a)}`}>{ACTIVITY_STATUS_LABEL[st as keyof typeof ACTIVITY_STATUS_LABEL]}</span>
            <span className="tabular-nums text-ink-soft" title="Realizado / previsto">{formatMinutes(a.realizedMin)} / {formatMinutes(a.plannedMin)}</span>
            {a.disciplineName && a.method && <span className="text-ink-soft">{METHOD_LABEL[a.method as keyof typeof METHOD_LABEL]}</span>}
            {a.track !== "ambos" && <span className="text-ink-soft">{TRACK_LABEL[a.track as "tecnico"]}</span>}
          </div>
        </div>
      </div>
      <div className="mt-1 border-t border-line pt-1">
        <ActivityActions a={a} catalog={catalog} today={today} />
      </div>
    </article>
  );
}

// ───────── Semana (com arrastar e soltar) e dia ─────────

export function WeekBoard({
  days,
  catalog,
  today,
  restDays,
  single,
}: {
  days: { date: string; label: string; acts: ActivityRow[] }[];
  catalog: Catalog;
  today: string;
  restDays: number[];
  single?: boolean;
}) {
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState<FormResult>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      {!single && <p className="text-xs text-ink-soft">Arraste uma atividade aberta para outro dia para mudá-la de data. No celular, use o botão de reprogramar.</p>}
      {(msg || pending) && <div aria-live="polite">{pending ? <span className="text-sm text-ink-soft">Movendo…</span> : <Flash msg={msg} />}</div>}
      <div className={single ? "" : "grid gap-3 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7"}>
        {days.map((d) => {
          const dow = new Date(d.date + "T12:00:00Z").getUTCDay();
          const rest = restDays.includes(dow);
          const planned = d.acts.reduce((s, a) => s + a.plannedMin, 0);
          const real = d.acts.reduce((s, a) => s + a.realizedMin, 0);
          return (
            <section
              key={d.date}
              aria-label={d.label}
              className={`min-h-28 min-w-0 rounded-xl border p-2 ${over === d.date ? "border-accent bg-accent-soft" : "border-line bg-muted/50"} ${d.date === today ? "ring-2 ring-accent/40" : ""}`}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("text/atividade")) return;
                e.preventDefault();
                setOver(d.date);
              }}
              onDragLeave={() => setOver((o) => (o === d.date ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/atividade");
                const act = days.flatMap((x) => x.acts).find((x) => x.id === id);
                if (!id || !act || act.date === d.date) return;
                start(async () => setMsg(await moveActivityAction(id, d.date)));
              }}
            >
              <header className="mb-2 flex items-center justify-between gap-1">
                <div>
                  <div className={`text-sm font-semibold ${d.date === today ? "text-accent" : ""}`}>{single ? WEEKDAYS[dow] : d.label}{d.date === today ? " · hoje" : ""}</div>
                  <div className="text-xs tabular-nums text-ink-soft">{rest && !d.acts.length ? "Descanso" : `${formatMinutes(real)} / ${formatMinutes(planned)}`}</div>
                </div>
                <NewActivityButton catalog={catalog} date={d.date} compact />
              </header>
              <div className="space-y-2">
                {d.acts.map((a) => <ActivityCard key={a.id} a={a} catalog={catalog} today={today} draggable={!single} />)}
                {!d.acts.length && !rest && <p className="py-2 text-center text-xs text-ink-soft">Nada planejado.</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ───────── Mês ─────────

export function MonthGrid({
  month,
  today,
  days,
}: {
  month: Range;
  today: string;
  days: { date: string; count: number; done: number; late: number; planned: number; realized: number }[];
}) {
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-soft">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = d.date >= month.from && d.date <= month.to;
          return (
            <Link
              key={d.date}
              href={`/cronograma?view=dia&data=${d.date}`}
              className={`min-h-20 rounded-lg border p-1.5 text-xs hover:border-accent ${inMonth ? "border-line bg-surface" : "border-transparent bg-muted/40 text-ink-soft"} ${d.date === today ? "ring-2 ring-accent/40" : ""}`}
              aria-label={`${formatBR(d.date)}: ${d.count} atividades, ${d.done} concluídas`}
            >
              <div className="font-semibold">{Number(d.date.slice(8))}</div>
              {d.count > 0 && (
                <div className="mt-1 space-y-0.5">
                  <div>{d.done}/{d.count} concluídas</div>
                  <div className="tabular-nums text-ink-soft">{formatMinutes(d.realized)} / {formatMinutes(d.planned)}</div>
                  {d.late > 0 && <div className="font-medium text-bad">{d.late} atrasada{d.late > 1 ? "s" : ""}</div>}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// ───────── Lista ─────────

export function ActivityList({ acts, catalog, today }: { acts: ActivityRow[]; catalog: Catalog; today: string }) {
  if (!acts.length) return <p className="card text-sm text-ink-soft">Nenhuma atividade neste mês com esses filtros.</p>;
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-muted text-left text-xs text-ink-soft">
          <tr>
            <th className="px-3 py-2">Data</th>
            <th className="px-3 py-2">Horário</th>
            <th className="px-3 py-2">Atividade</th>
            <th className="px-3 py-2">Situação</th>
            <th className="px-3 py-2 text-right">Realizado / previsto</th>
            <th className="px-3 py-2">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {acts.map((a) => (
            <tr key={a.id} className={a.status === "reprogramado" ? "text-ink-soft" : ""}>
              <td className="px-3 py-2 tabular-nums">{formatBR(a.date)}</td>
              <td className="px-3 py-2 tabular-nums">{a.startTime ? `${a.startTime}${a.endTime ? "–" + a.endTime : ""}` : "—"}</td>
              <td className="px-3 py-2">
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: a.disciplineColor ?? "var(--color-ink-soft)" }} aria-hidden />
                {a.disciplineName ?? a.subtopic ?? "Atividade"}
                {a.topicName && <span className="text-ink-soft"> — {a.topicName}</span>}
                {a.notes && <div className="mt-0.5 whitespace-pre-line text-xs text-ink-soft">{a.notes}</div>}
              </td>
              <td className="px-3 py-2"><span className={`badge ${statusClass(a)}`}>{ACTIVITY_STATUS_LABEL[(a.late ? "atrasado" : a.status) as "nao_iniciado"]}</span></td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMinutes(a.realizedMin)} / {formatMinutes(a.plannedMin)}</td>
              <td className="px-3 py-2">{a.status !== "reprogramado" && <ActivityActions a={a} catalog={catalog} today={today} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ───────── Ciclo semanal (cronograma-base) ─────────

type Block = {
  id: string; weekday: number; slot: number; label: string; disciplineId: string | null; method: string | null;
  startTime: string | null; durationMin: number; track: string; disciplineName: string | null; disciplineColor: string | null;
};

function BlockForm({ catalog, b, weekday, onDone }: { catalog: Catalog; b?: Block; weekday: number; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveBlockAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {b && <input type="hidden" name="id" value={b.id} />}
      <Field label="Dia da semana" htmlFor="bf-wd">
        <select id="bf-wd" name="weekday" className="select" defaultValue={String(b?.weekday ?? weekday)}>
          {WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}
        </select>
      </Field>
      <Field label="Nome do bloco" htmlFor="bf-label">
        <input id="bf-label" name="label" className="input" required maxLength={80} defaultValue={b?.label ?? ""} placeholder="Ex.: Constitucional, Questões" />
      </Field>
      <Field label="Disciplina (opcional)" htmlFor="bf-disc">
        <select id="bf-disc" name="disciplineId" className="select" defaultValue={b?.disciplineId ?? ""}>
          <option value="">— (bloco sem disciplina)</option>
          {catalog.disciplines.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </Field>
      <MethodSelect value={b?.method} idPrefix="bf" />
      <Field label="Início (opcional)" htmlFor="bf-start">
        <input id="bf-start" name="startTime" type="time" className="input" defaultValue={b?.startTime ?? ""} />
      </Field>
      <Field label="Duração (min)" htmlFor="bf-dur">
        <input id="bf-dur" name="durationMin" type="number" min={10} max={480} step={5} className="input" required defaultValue={b?.durationMin ?? 60} />
      </Field>
      <Field label="Trilha" htmlFor="bf-track">
        <select id="bf-track" name="track" className="select" defaultValue={b?.track ?? "ambos"}>
          {Object.entries(TRACK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function BlockButton({ catalog, b, weekday }: { catalog: Catalog; b?: Block; weekday: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {b ? (
        <button className="rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" title="Editar bloco" aria-label="Editar bloco" onClick={() => setOpen(true)}><Pencil size={14} /></button>
      ) : (
        <button className="btn-ghost w-full justify-center text-xs" onClick={() => setOpen(true)}><Plus size={14} /> Adicionar bloco</button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={b ? "Editar bloco" : `Novo bloco — ${WEEKDAYS[weekday]}`} wide>
        <BlockForm catalog={catalog} b={b} weekday={weekday} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function CycleEditor({ blocks, catalog, restDays }: { blocks: Block[]; catalog: Catalog; restDays: number[] }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const total = blocks.filter((b) => !restDays.includes(b.weekday)).reduce((s, b) => s + b.durationMin, 0);
  const icon = "rounded p-1 text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30";
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        Este é o seu cronograma-base. Ele não conta como estudo: serve de modelo para o botão &quot;Gerar semana&quot; nas visões de semana e dia.
        Total por semana (sem dias de descanso): <strong className="text-ink">{formatMinutes(total)}</strong>.
      </p>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {order.map((wd) => {
          const list = blocks.filter((b) => b.weekday === wd);
          const rest = restDays.includes(wd);
          return (
            <section key={wd} className="rounded-xl border border-line bg-muted/50 p-2" aria-label={WEEKDAYS[wd]}>
              <header className="mb-2">
                <div className="text-sm font-semibold">{WEEKDAYS[wd]}</div>
                <div className="text-xs text-ink-soft">{rest ? "Dia de descanso (não gera atividades)" : formatMinutes(list.reduce((s, b) => s + b.durationMin, 0))}</div>
              </header>
              <ol className="space-y-1.5">
                {list.map((b) => (
                  <li key={b.id} className="rounded-lg border border-line bg-surface p-2 text-sm">
                    <div className="flex items-start gap-2">
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: b.disciplineColor ?? "var(--color-ink-soft)" }} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{b.label}</div>
                        <div className="text-xs text-ink-soft">
                          {[b.startTime, formatMinutes(b.durationMin), b.method ? METHOD_LABEL[b.method as "pdf"] : null].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                    </div>
                    <div className="mt-1 flex justify-end gap-0.5">
                      <ActionButton className={icon} title="Subir" action={() => moveBlockAction(b.id, -1)}><ArrowUp size={14} /></ActionButton>
                      <ActionButton className={icon} title="Descer" action={() => moveBlockAction(b.id, 1)}><ArrowDown size={14} /></ActionButton>
                      <BlockButton catalog={catalog} b={b} weekday={wd} />
                      <ActionButton className={`${icon} hover:text-bad`} title="Remover bloco" action={() => deleteBlockAction(b.id)} confirm={`Remover o bloco "${b.label}"? Atividades já geradas não mudam.`}>
                        <Trash2 size={14} />
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-2"><BlockButton catalog={catalog} weekday={wd} /></div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
