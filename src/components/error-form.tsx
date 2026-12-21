"use client";

import { useState } from "react";
import type { Catalog } from "@/lib/study/catalog";
import { useFormAction } from "./use-form-action";
import { Feedback, Field, Modal } from "./ui";
import { ContestSelect, DisciplineTopicFields } from "./study-fields";
import { ERROR_REASON_LABEL } from "@/lib/study/labels";
import { addDays, todayISO } from "@/lib/dates";
import { saveErrorAction } from "@/app/(app)/acoes-desempenho";

export type ErrorDefaults = {
  id?: string;
  date?: string;
  disciplineId?: string | null;
  topicId?: string | null;
  subtopic?: string | null;
  board?: string | null;
  contestId?: string | null;
  track?: string | null;
  questionRef?: string | null;
  statement?: string | null;
  markedAnswer?: string | null;
  correctAnswer?: string | null;
  explanation?: string | null;
  legalBasis?: string | null;
  article?: string | null;
  caseLaw?: string | null;
  personalNote?: string | null;
  link?: string | null;
  reason?: string | null;
  questionLogId?: string | null;
  mockExamId?: string | null;
};

const MAX_MB = 5;

/** Bancas já conhecidas: as dos concursos cadastrados (a do próximo TJTO só se estiver confirmada). */
export function boardOptions(catalog: Catalog, extra: string[] = []) {
  const set = new Set<string>(extra);
  catalog.contests.forEach((c) => c.board && (c.boardConfirmed || c.isHistoricalReference) && set.add(c.board));
  return [...set].sort();
}

export function ErrorForm({ catalog, e = {}, onDone, origin }: { catalog: Catalog; e?: ErrorDefaults; onDone: () => void; origin?: string }) {
  const [fileErr, setFileErr] = useState<string>();
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveErrorAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  const today = todayISO();
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" encType="multipart/form-data">
      {e.id && <input type="hidden" name="id" value={e.id} />}
      {e.questionLogId && <input type="hidden" name="questionLogId" value={e.questionLogId} />}
      {e.mockExamId && <input type="hidden" name="mockExamId" value={e.mockExamId} />}
      {origin && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-ink-soft sm:col-span-2">{origin} O erro fica no caderno, mas não soma de novo no total de questões.</p>}
      <Field label="Data" htmlFor="ef-date">
        <input id="ef-date" name="date" type="date" className="input" defaultValue={e.date ?? today} max={today} required />
      </Field>
      <Field label="Identificação da questão" htmlFor="ef-ref" hint="Nº, código no site de questões, prova…">
        <input id="ef-ref" name="questionRef" className="input" maxLength={120} defaultValue={e.questionRef ?? ""} />
      </Field>
      <DisciplineTopicFields catalog={catalog} disciplineId={e.disciplineId} topicId={e.topicId} track={e.track} requireDiscipline idPrefix="ef" />
      <Field label="Subassunto" htmlFor="ef-sub">
        <input id="ef-sub" name="subtopic" className="input" maxLength={160} defaultValue={e.subtopic ?? ""} />
      </Field>
      <Field label="Banca" htmlFor="ef-board">
        <input id="ef-board" name="board" className="input" maxLength={80} defaultValue={e.board ?? ""} list="ef-bancas" />
        <datalist id="ef-bancas">{boardOptions(catalog).map((b) => <option key={b} value={b} />)}</datalist>
      </Field>
      <ContestSelect catalog={catalog} value={e.contestId} idPrefix="ef" />
      <Field label="Motivo do erro" htmlFor="ef-reason" className="sm:col-span-2">
        <select id="ef-reason" name="reason" className="select" defaultValue={e.reason ?? ""}>
          <option value="">— (escolher depois)</option>
          {Object.entries(ERROR_REASON_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Enunciado" htmlFor="ef-statement" className="sm:col-span-2">
        <textarea id="ef-statement" name="statement" className="input" rows={4} maxLength={8000} defaultValue={e.statement ?? ""} />
      </Field>
      <Field label="Alternativa marcada" htmlFor="ef-marked">
        <input id="ef-marked" name="markedAnswer" className="input" maxLength={500} defaultValue={e.markedAnswer ?? ""} />
      </Field>
      <Field label="Alternativa correta" htmlFor="ef-correct">
        <input id="ef-correct" name="correctAnswer" className="input" maxLength={500} defaultValue={e.correctAnswer ?? ""} />
      </Field>
      <Field label="Explicação" htmlFor="ef-expl" className="sm:col-span-2">
        <textarea id="ef-expl" name="explanation" className="input" rows={3} maxLength={8000} defaultValue={e.explanation ?? ""} />
      </Field>
      <Field label="Fundamentação legal" htmlFor="ef-legal">
        <input id="ef-legal" name="legalBasis" className="input" maxLength={2000} defaultValue={e.legalBasis ?? ""} placeholder="Ex.: CF/88" />
      </Field>
      <Field label="Artigo relacionado" htmlFor="ef-art">
        <input id="ef-art" name="article" className="input" maxLength={300} defaultValue={e.article ?? ""} placeholder="Ex.: art. 5º, LXIX" />
      </Field>
      <Field label="Jurisprudência / doutrina" htmlFor="ef-case" className="sm:col-span-2">
        <textarea id="ef-case" name="caseLaw" className="input" rows={2} maxLength={2000} defaultValue={e.caseLaw ?? ""} />
      </Field>
      <Field label="Observação pessoal" htmlFor="ef-note" className="sm:col-span-2">
        <textarea id="ef-note" name="personalNote" className="input" rows={2} maxLength={4000} defaultValue={e.personalNote ?? ""} />
      </Field>
      <Field label="Link" htmlFor="ef-link">
        <input id="ef-link" name="link" type="url" className="input" maxLength={500} defaultValue={e.link ?? ""} placeholder="https://" />
      </Field>
      <Field label="Anexos (imagens ou PDF, até 5 MB cada)" htmlFor="ef-files">
        <input
          id="ef-files"
          name="files"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-sm"
          onChange={(ev) => {
            const big = [...(ev.currentTarget.files ?? [])].find((f) => f.size > MAX_MB * 1024 * 1024);
            setFileErr(big ? `"${big.name}" tem mais de ${MAX_MB} MB.` : undefined);
            if (big) ev.currentTarget.value = "";
          }}
        />
        {fileErr && <span className="mt-1 block text-xs text-bad" role="alert">{fileErr}</span>}
      </Field>
      {!e.id && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2 text-sm sm:col-span-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="createReview" /> Criar revisão deste erro em
          </label>
          <input name="reviewDate" type="date" className="input w-auto" defaultValue={addDays(today, 1)} aria-label="Data da revisão" />
        </div>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function ErrorButton({ catalog, e, label, className = "btn-primary", origin, disabled, title }: { catalog: Catalog; e?: ErrorDefaults; label: React.ReactNode; className?: string; origin?: string; disabled?: boolean; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} disabled={disabled} title={title} aria-label={title}>{label}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={e?.id ? "Editar erro" : "Adicionar ao caderno de erros"} wide>
        <ErrorForm catalog={catalog} e={e} onDone={() => setOpen(false)} origin={origin} />
      </Modal>
    </>
  );
}
