"use client";

import { useState } from "react";
import { CalendarClock, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { ReviewRow } from "@/lib/study/reviews";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { DisciplineTopicFields } from "@/components/study-fields";
import { MASTERY_LABEL, REVIEW_KIND_LABEL, REVIEW_STATUS_LABEL } from "@/lib/study/labels";
import { addDays, formatBR, todayISO } from "@/lib/dates";
import { cancelReviewAction, completeReviewAction, deleteReviewAction, rescheduleReviewAction, saveReviewAction } from "../acoes-desempenho";

type Item = ReviewRow & { reason?: string };

function useClosingForm(action: Parameters<typeof useFormAction>[0], onDone: () => void) {
  return useFormAction(async (p, f) => {
    const r = await action(p, f);
    if (r?.ok) onDone();
    return r;
  });
}

function CompleteForm({ id, onDone }: { id: string; onDone: () => void }) {
  const [state, onSubmit, pending] = useClosingForm(completeReviewAction, onDone);
  const today = todayISO();
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="label">Como foi a lembrança do conteúdo?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(MASTERY_LABEL).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="mastery" value={k} required /> {v}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Data" htmlFor={`cr-date-${id}`}>
          <input id={`cr-date-${id}`} name="doneOn" type="date" className="input" defaultValue={today} max={today} />
        </Field>
        <Field label="Tempo gasto (min)" htmlFor={`cr-time-${id}`} hint="Só da revisão. Para contar nas horas, use o cronômetro.">
          <input id={`cr-time-${id}`} name="timeMin" type="number" min={1} max={600} className="input" />
        </Field>
      </div>
      <Field label="Observações" htmlFor={`cr-notes-${id}`}>
        <textarea id={`cr-notes-${id}`} name="notes" className="input" rows={2} maxLength={2000} />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Concluir revisão</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function RescheduleForm({ id, current, onDone }: { id: string; current: string; onDone: () => void }) {
  const [state, onSubmit, pending] = useClosingForm(rescheduleReviewAction, onDone);
  const today = todayISO();
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-xs text-ink-soft">Data atual: {formatBR(current)}. A revisão original fica no histórico como reagendada.</p>
      <Field label="Nova data" htmlFor={`rs-date-${id}`}>
        <input id={`rs-date-${id}`} name="date" type="date" className="input" defaultValue={addDays(current < today ? today : current, 1)} required />
      </Field>
      <Field label="Motivo (opcional)" htmlFor={`rs-reason-${id}`}>
        <input id={`rs-reason-${id}`} name="reason" className="input" maxLength={300} />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Reagendar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function EditForm({ r, onDone }: { r: ReviewRow["r"]; onDone: () => void }) {
  const [state, onSubmit, pending] = useClosingForm(saveReviewAction, onDone);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="id" value={r.id} />
      <Field label="Data prevista" htmlFor={`ed-date-${r.id}`}>
        <input id={`ed-date-${r.id}`} name="dueDate" type="date" className="input" defaultValue={r.dueDate} required />
      </Field>
      <Field label="Tipo" htmlFor={`ed-kind-${r.id}`}>
        <input id={`ed-kind-${r.id}`} name="kind" className="input" maxLength={40} defaultValue={r.kind ?? ""} />
      </Field>
      <Field label="Observações" htmlFor={`ed-notes-${r.id}`}>
        <textarea id={`ed-notes-${r.id}`} name="notes" className="input" rows={3} defaultValue={r.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function NewReviewForm({ catalog, onDone }: { catalog: Catalog; onDone: () => void }) {
  const [state, onSubmit, pending] = useClosingForm(saveReviewAction, onDone);
  const today = todayISO();
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <DisciplineTopicFields catalog={catalog} requireDiscipline idPrefix="nr" />
      <Field label="Data do estudo original" htmlFor="nr-orig">
        <input id="nr-orig" name="originalStudyDate" type="date" className="input" max={today} />
      </Field>
      <Field label="Data prevista" htmlFor="nr-due">
        <input id="nr-due" name="dueDate" type="date" className="input" defaultValue={addDays(today, 1)} required />
      </Field>
      <Field label="Tipo" htmlFor="nr-kind" hint="Ex.: lei seca, resumo, flashcards">
        <input id="nr-kind" name="kind" className="input" maxLength={40} />
      </Field>
      <Field label="Observações" htmlFor="nr-notes">
        <input id="nr-notes" name="notes" className="input" maxLength={2000} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Criar revisão</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function NewReviewButton({ catalog }: { catalog: Catalog }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nova revisão</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nova revisão" wide>
        <NewReviewForm catalog={catalog} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function ReviewItem({ x, today, history }: { x: Item; today: string; history?: boolean }) {
  const [modal, setModal] = useState<null | "done" | "resched" | "edit">(null);
  const r = x.r;
  const icon = "rounded p-1.5 text-ink-soft hover:bg-muted hover:text-ink";
  const st = x.late ? "atrasada" : r.status;
  return (
    <li className={`card flex flex-wrap items-center gap-3 p-3 ${x.late ? "border-bad/50" : ""}`} data-testid="review-item">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: x.color ?? "var(--color-ink-soft)" }} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-sm">
          <span className="font-medium">{x.topic ?? x.discipline ?? "Revisão"}</span>
          {x.topic && <span className="text-ink-soft"> · {x.discipline}</span>}
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
          <span className={`badge ${x.late ? "bg-bad/10 text-bad" : r.status === "concluida" ? "bg-ok/10 text-ok" : ""}`}>{REVIEW_STATUS_LABEL[st as "pendente"]}</span>
          <span className="badge">{history && r.doneOn ? `feita em ${formatBR(r.doneOn)}` : `prevista ${r.dueDate === today ? "para hoje" : formatBR(r.dueDate)}`}</span>
          {r.intervalLabel && r.intervalLabel !== "personalizado" && <span className="badge">{r.intervalLabel}</span>}
          {r.kind && <span className="badge">{REVIEW_KIND_LABEL[r.kind] ?? r.kind}</span>}
          {r.mastery && <span className="badge">{MASTERY_LABEL[r.mastery]}</span>}
          {r.timeMin && <span className="badge">{r.timeMin} min</span>}
          {x.reason && <span className="badge bg-accent-soft text-accent">{x.reason}</span>}
        </div>
        {r.notes && <p className="mt-1 whitespace-pre-line text-xs text-ink-soft">{r.notes}</p>}
      </div>
      {r.status === "pendente" ? (
        <div className="flex items-center gap-0.5">
          <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => setModal("done")}><Check size={14} /> Concluir</button>
          <button className={icon} title="Reagendar" aria-label="Reagendar" onClick={() => setModal("resched")}><CalendarClock size={15} /></button>
          <button className={icon} title="Editar" aria-label="Editar" onClick={() => setModal("edit")}><Pencil size={15} /></button>
          <ActionButton className={icon} title="Cancelar revisão" action={() => cancelReviewAction(r.id)} confirm="Cancelar esta revisão? Ela fica no histórico."><X size={15} /></ActionButton>
        </div>
      ) : (
        <ActionButton className={`${icon} hover:text-bad`} title="Excluir do histórico" action={() => deleteReviewAction(r.id)} confirm="Excluir esta revisão do histórico? (fica no registro de alterações)"><Trash2 size={15} /></ActionButton>
      )}
      <Modal open={modal === "done"} onClose={() => setModal(null)} title={`Concluir revisão — ${x.topic ?? x.discipline ?? ""}`}>
        <CompleteForm id={r.id} onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "resched"} onClose={() => setModal(null)} title="Reagendar revisão">
        <RescheduleForm id={r.id} current={r.dueDate} onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Editar revisão">
        <EditForm r={r} onDone={() => setModal(null)} />
      </Modal>
    </li>
  );
}

export function ReviewList({ items, today, history, empty }: { items: Item[]; catalog: Catalog; today: string; history?: boolean; empty: string }) {
  if (!items.length) return <p className="card text-sm text-ink-soft">{empty}</p>;
  return <ul className="space-y-2">{items.map((x) => <ReviewItem key={x.r.id} x={x} today={today} history={history} />)}</ul>;
}
