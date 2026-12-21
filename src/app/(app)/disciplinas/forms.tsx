"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { MASTERY_LABEL, PRIORITY_LABEL, TOPIC_STATUS_LABEL, TRACK_LABEL } from "@/lib/study/labels";
import { deleteDisciplineAction, deleteTopicAction, saveDisciplineAction, saveTopicAction } from "../acoes";
import { completeTopicAction, scheduleTopicReviewsAction } from "../acoes-desempenho";

type Disc = { id: string; name: string; color: string; notes: string | null };

function DisciplineForm({ d, onDone }: { d?: Disc; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveDisciplineAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {d && <input type="hidden" name="id" value={d.id} />}
      <Field label="Nome" htmlFor="d-name">
        <input id="d-name" name="name" className="input" defaultValue={d?.name} required maxLength={80} autoFocus />
      </Field>
      <Field label="Cor" htmlFor="d-color">
        <input id="d-color" name="color" type="color" className="h-9 w-16 rounded border border-line bg-surface" defaultValue={d?.color ?? "#64748b"} />
      </Field>
      <Field label="Observações" htmlFor="d-notes">
        <textarea id="d-notes" name="notes" className="input" rows={2} defaultValue={d?.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function DisciplineButton({ d }: { d?: Disc }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={d ? "btn-ghost" : "btn-primary"} onClick={() => setOpen(true)}>
        {d ? <><Pencil size={14} /> Editar</> : <><Plus size={16} /> Nova disciplina</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={d ? "Editar disciplina" : "Nova disciplina"}>
        <DisciplineForm d={d} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function DeleteDisciplineButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <ActionButton
      className="btn-danger"
      action={() => deleteDisciplineAction(id)}
      confirm={`Excluir "${name}" e seus assuntos? Horas e questões já registradas continuam no histórico.`}
      onDone={(r) => r?.ok && router.push("/disciplinas")}
    >
      <Trash2 size={14} /> Excluir
    </ActionButton>
  );
}

export type TopicRow = {
  id: string;
  disciplineId: string;
  parentId: string | null;
  name: string;
  track: string;
  status: string;
  mastery: string | null;
  priority: number;
  notes: string | null;
};

function TopicForm({ t, disciplineId, parentId, onDone }: { t?: TopicRow; disciplineId: string; parentId?: string | null; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveTopicAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="disciplineId" value={disciplineId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <Field label="Nome" htmlFor="t-name" className="sm:col-span-2">
        <input id="t-name" name="name" className="input" defaultValue={t?.name} required maxLength={160} autoFocus />
      </Field>
      <Field label="Status" htmlFor="t-status">
        <select id="t-status" name="status" className="select" defaultValue={t?.status ?? "nao_estudado"}>
          {Object.entries(TOPIC_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Nível de domínio" htmlFor="t-mastery">
        <select id="t-mastery" name="mastery" className="select" defaultValue={t?.mastery ?? ""}>
          <option value="">— (não avaliado)</option>
          {Object.entries(MASTERY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Trilha" htmlFor="t-track" hint="Núcleo comum conta para Técnico e Analista sem duplicar.">
        <select id="t-track" name="track" className="select" defaultValue={t?.track ?? "ambos"}>
          {Object.entries(TRACK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Prioridade" htmlFor="t-priority">
        <select id="t-priority" name="priority" className="select" defaultValue={t?.priority ?? 0}>
          {Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Observações" htmlFor="t-notes" className="sm:col-span-2">
        <textarea id="t-notes" name="notes" className="input" rows={2} defaultValue={t?.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>Salvar</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function TopicButton({ t, disciplineId, parentId, label, compact }: { t?: TopicRow; disciplineId: string; parentId?: string | null; label?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const title = t ? "Editar assunto" : parentId ? "Novo subassunto" : "Novo assunto";
  return (
    <>
      <button
        className={compact ? "rounded p-1 text-ink-soft hover:bg-muted hover:text-ink" : t ? "btn-ghost" : "btn-primary"}
        onClick={() => setOpen(true)}
        title={title}
        aria-label={title}
      >
        {t ? <Pencil size={14} /> : <Plus size={compact ? 14 : 16} />}
        {!compact && (label ?? title)}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <TopicForm t={t} disciplineId={disciplineId} parentId={parentId} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function DeleteTopicButton({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      className="rounded p-1 text-ink-soft hover:bg-muted hover:text-bad"
      title="Excluir assunto"
      action={() => deleteTopicAction(id)}
      confirm={`Excluir "${name}" (e seus subassuntos)? O histórico de estudo continua salvo.`}
    >
      <Trash2 size={14} />
    </ActionButton>
  );
}

/** Concluir o assunto (programa as revisões automáticas) ou programar as revisões de um assunto já estudado. */
export function TopicStudyActions({ id, name, status }: { id: string; name: string; status: string }) {
  const [msg, setMsg] = useState<string>();
  const icon = "rounded p-1 text-ink-soft hover:bg-muted hover:text-ink";
  const open = status === "nao_estudado" || status === "em_andamento";
  return (
    <>
      {open ? (
        <ActionButton className={icon} title="Concluir assunto" action={() => completeTopicAction(id)} confirm={`Marcar "${name}" como estudado? As revisões automáticas serão programadas a partir de hoje.`} onDone={(r) => setMsg(r?.ok)}>
          <CheckCircle2 size={14} />
        </ActionButton>
      ) : (
        <ActionButton className={icon} title="Programar revisões" action={() => scheduleTopicReviewsAction(id)} onDone={(r) => setMsg(r?.ok)}>
          <CalendarClock size={14} />
        </ActionButton>
      )}
      {msg && <span className="self-center px-1 text-xs text-ok" role="status">{msg}</span>}
    </>
  );
}
