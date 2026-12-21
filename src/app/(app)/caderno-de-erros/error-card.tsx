"use client";

import { useState } from "react";
import { CalendarPlus, Check, ExternalLink, Paperclip, Pencil, Repeat, Trash2, X } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { ErrorRow } from "@/lib/study/errorbook";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { ErrorButton } from "@/components/error-form";
import { ERROR_REASON_LABEL } from "@/lib/study/labels";
import { addDays, formatBR, todayISO } from "@/lib/dates";
import { deleteAttachmentAction, deleteErrorAction, recurrenceAction, reviewFromErrorAction, toggleReviewedAction } from "../acoes-desempenho";

function ReviewForm({ id, onDone }: { id: string; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await reviewFromErrorAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Field label="Data da revisão" htmlFor={`rv-${id}`}>
        <input id={`rv-${id}`} name="date" type="date" className="input" defaultValue={addDays(todayISO(), 1)} required />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Criar revisão</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

const Info = ({ label, children }: { label: string; children: React.ReactNode }) =>
  children ? (
    <div>
      <dt className="text-xs font-medium text-ink-soft">{label}</dt>
      <dd className="whitespace-pre-line">{children}</dd>
    </div>
  ) : null;

export function ErrorCard({ row, catalog }: { row: ErrorRow; catalog: Catalog }) {
  const { e } = row;
  const [open, setOpen] = useState(false);
  const [rev, setRev] = useState(false);
  const icon = "rounded p-1.5 text-ink-soft hover:bg-muted hover:text-ink";
  return (
    <article className="card p-4" data-testid="error-card">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: row.color ?? "var(--color-ink-soft)" }} aria-hidden />
            <span className="font-medium">{row.discipline ?? "—"}</span>
            {row.topic && <span className="text-ink-soft">— {row.topic}{e.subtopic ? ` · ${e.subtopic}` : ""}</span>}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
            <span className="badge">{formatBR(e.date)}</span>
            {e.questionRef && <span className="badge">Questão {e.questionRef}</span>}
            {e.board && <span className="badge">{e.board}</span>}
            {e.reason && <span className="badge bg-warn/10 text-warn">{ERROR_REASON_LABEL[e.reason]}</span>}
            <span className={`badge ${e.reviewed ? "bg-ok/10 text-ok" : ""}`}>{e.reviewed ? "Revisado" : "Não revisado"}</span>
            {e.recurrences > 0 && <span className="badge bg-bad/10 text-bad">{e.recurrences} reincidência{e.recurrences > 1 ? "s" : ""}</span>}
            {row.pendingReview && <span className="badge bg-accent-soft text-accent">Revisão em {formatBR(row.pendingReview)}</span>}
            {(e.questionLogId || e.mockExamId) && <span className="badge">{e.mockExamId ? "do simulado" : "do registro de questões"}</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-0.5">
          <ActionButton className={icon} title={e.reviewed ? "Marcar como não revisado" : "Marcar como revisado"} action={() => toggleReviewedAction(e.id, !e.reviewed)}>
            {e.reviewed ? <X size={15} /> : <Check size={15} />}
          </ActionButton>
          <ActionButton className={icon} title="Errei de novo (reincidência)" action={() => recurrenceAction(e.id)}><Repeat size={15} /></ActionButton>
          <button className={icon} title="Criar revisão" aria-label="Criar revisão" onClick={() => setRev(true)} disabled={!!row.pendingReview}><CalendarPlus size={15} /></button>
          <ErrorButton catalog={catalog} className={icon} title="Editar" label={<Pencil size={15} />} e={e} />
          <ActionButton className={`${icon} hover:text-bad`} title="Excluir" action={() => deleteErrorAction(e.id)} confirm="Excluir este erro do caderno? (fica no histórico de alterações)"><Trash2 size={15} /></ActionButton>
        </div>
      </header>
      {e.statement && <p className={`mt-3 whitespace-pre-line text-sm ${open ? "" : "line-clamp-3"}`}>{e.statement}</p>}
      {(e.markedAnswer || e.correctAnswer) && (
        <div className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {e.markedAnswer && <div><span className="text-xs font-medium text-bad">Marquei: </span>{e.markedAnswer}</div>}
          {e.correctAnswer && <div><span className="text-xs font-medium text-ok">Correta: </span>{e.correctAnswer}</div>}
        </div>
      )}
      {open && (
        <dl className="mt-3 grid gap-3 border-t border-line pt-3 text-sm sm:grid-cols-2">
          <Info label="Explicação">{e.explanation}</Info>
          <Info label="Fundamentação legal">{e.legalBasis}</Info>
          <Info label="Artigo">{e.article}</Info>
          <Info label="Jurisprudência / doutrina">{e.caseLaw}</Info>
          <Info label="Observação pessoal">{e.personalNote}</Info>
          <Info label="Concurso">{row.contest}</Info>
          {e.link && (
            <div>
              <dt className="text-xs font-medium text-ink-soft">Link</dt>
              <dd><a href={e.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all underline">{e.link} <ExternalLink size={12} /></a></dd>
            </div>
          )}
          {row.attachments.length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-ink-soft">Anexos</dt>
              <dd className="mt-1 flex flex-wrap gap-2">
                {row.attachments.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs">
                    <Paperclip size={12} />
                    <a href={`/api/anexos/${a.id}`} target="_blank" rel="noopener" className="underline">{a.fileName}</a>
                    <span className="text-ink-soft">({Math.max(1, Math.round(a.sizeBytes / 1024))} KB)</span>
                    <ActionButton className="ml-1 text-ink-soft hover:text-bad" title="Remover anexo" action={() => deleteAttachmentAction(a.id)} confirm={`Remover o anexo "${a.fileName}"?`}><X size={12} /></ActionButton>
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}
      <button className="mt-2 text-xs text-ink-soft underline" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? "Mostrar menos" : `Ver detalhes${row.attachments.length ? ` e ${row.attachments.length} anexo(s)` : ""}`}
      </button>
      <Modal open={rev} onClose={() => setRev(false)} title="Criar revisão a partir do erro">
        <ReviewForm id={e.id} onDone={() => setRev(false)} />
      </Modal>
    </article>
  );
}
