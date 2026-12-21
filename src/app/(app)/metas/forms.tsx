"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { METRIC_LABEL, PERIOD_LABEL } from "@/lib/study/labels";
import { deleteGoalAction, saveGoalAction, savePhaseAction } from "../acoes-desempenho";

type Goal = { id: string; period: string; metric: string; target: number; label: string | null; active: boolean };
type Phase = { id: string; title: string; startDate: string | null; endDate: string | null; objectives: unknown; notes: string | null };

function GoalForm({ g, onDone }: { g?: Goal; onDone: () => void }) {
  const [metric, setMetric] = useState(g?.metric ?? "horas");
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveGoalAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {g && <input type="hidden" name="id" value={g.id} />}
      <Field label="Período" htmlFor="gf-period">
        <select id="gf-period" name="period" className="select" defaultValue={g?.period ?? "semanal"}>
          {Object.entries(PERIOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Indicador" htmlFor="gf-metric">
        <select id="gf-metric" name="metric" className="select" value={metric} onChange={(e) => setMetric(e.target.value)}>
          {Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label={metric === "horas" ? "Meta (horas)" : metric === "percentual_acertos" ? "Mínimo de acertos (%)" : "Meta (quantidade)"} htmlFor="gf-target">
        <input id="gf-target" name="target" type="number" min={metric === "horas" || metric === "percentual_acertos" ? 0.5 : 1} step={metric === "horas" || metric === "percentual_acertos" ? 0.5 : 1} className="input" defaultValue={g?.target ?? ""} required />
      </Field>
      <Field label="Nome (opcional)" htmlFor="gf-label">
        <input id="gf-label" name="label" className="input" maxLength={120} defaultValue={g?.label ?? ""} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="active" defaultChecked={g ? g.active : true} /> Meta ativa
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function GoalButton({ g }: { g?: Goal }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {g ? (
        <button className="rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" title="Editar meta" aria-label="Editar meta" onClick={() => setOpen(true)}><Pencil size={14} /></button>
      ) : (
        <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nova meta</button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={g ? "Editar meta" : "Nova meta"}>
        <GoalForm g={g} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function DeleteGoalButton({ id }: { id: string }) {
  return (
    <ActionButton className="rounded p-1 text-ink-soft hover:bg-muted hover:text-bad" title="Excluir meta" action={() => deleteGoalAction(id)} confirm="Excluir esta meta? (fica no histórico de alterações)">
      <Trash2 size={14} />
    </ActionButton>
  );
}

function PhaseForm({ p, onDone }: { p: Phase; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (pr, f) => {
    const r = await savePhaseAction(pr, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={p.id} />
      <Field label="Título" htmlFor="pf-title" className="sm:col-span-2">
        <input id="pf-title" name="title" className="input" defaultValue={p.title} required maxLength={120} />
      </Field>
      <Field label="Início" htmlFor="pf-start">
        <input id="pf-start" name="startDate" type="date" className="input" defaultValue={p.startDate ?? ""} />
      </Field>
      <Field label="Fim" htmlFor="pf-end">
        <input id="pf-end" name="endDate" type="date" className="input" defaultValue={p.endDate ?? ""} />
      </Field>
      <Field label="Objetivos (um por linha)" htmlFor="pf-obj" className="sm:col-span-2">
        <textarea id="pf-obj" name="objectives" className="input" rows={6} defaultValue={(p.objectives as string[]).join("\n")} />
      </Field>
      <Field label="Observações" htmlFor="pf-notes" className="sm:col-span-2">
        <textarea id="pf-notes" name="notes" className="input" rows={2} defaultValue={p.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function PhaseButton({ p }: { p: Phase }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" title="Editar fase" aria-label="Editar fase" onClick={() => setOpen(true)}><Pencil size={14} /></button>
      <Modal open={open} onClose={() => setOpen(false)} title="Editar fase do plano" wide>
        <PhaseForm p={p} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
