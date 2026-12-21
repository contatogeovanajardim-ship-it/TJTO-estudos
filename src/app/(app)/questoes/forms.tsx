"use client";

import { useState } from "react";
import { NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { QuestionRow } from "@/lib/study/questions";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { ContestSelect, DisciplineTopicFields } from "@/components/study-fields";
import { boardOptions, ErrorButton } from "@/components/error-form";
import { todayISO } from "@/lib/dates";
import { deleteQuestionAction, saveQuestionAction } from "../acoes-desempenho";

type Q = QuestionRow["q"];

function QuestionForm({ catalog, boards, q, onDone }: { catalog: Catalog; boards: string[]; q?: Q; onDone: () => void }) {
  const [total, setTotal] = useState(q ? String(q.total) : "");
  const [correct, setCorrect] = useState(q ? String(q.correct) : "");
  const [wrong, setWrong] = useState(q ? String(q.wrong) : "");
  const [wrongTouched, setWrongTouched] = useState(!!q);
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveQuestionAction(p, f);
    if (r?.ok && q) onDone();
    if (r?.ok && !q) { setTotal(""); setCorrect(""); setWrong(""); setWrongTouched(false); }
    return r;
  });
  const t = Number(total), c = Number(correct), w = Number(wrong);
  const autoWrong = (tt: string, cc: string) => {
    if (!wrongTouched && tt !== "" && cc !== "" && Number(tt) >= Number(cc)) setWrong(String(Number(tt) - Number(cc)));
  };
  const sumOk = total !== "" && correct !== "" && wrong !== "" && c + w === t;
  const today = todayISO();
  const options = boardOptions(catalog, boards);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {q && <input type="hidden" name="id" value={q.id} />}
      <Field label="Data" htmlFor="qf-date">
        <input id="qf-date" name="date" type="date" className="input" defaultValue={q?.date ?? today} max={today} required />
      </Field>
      <Field label="Plataforma" htmlFor="qf-plat" hint="Ex.: TEC, QConcursos, livro">
        <input id="qf-plat" name="platform" className="input" maxLength={80} defaultValue={q?.platform ?? ""} />
      </Field>
      <DisciplineTopicFields catalog={catalog} disciplineId={q?.disciplineId} topicId={q?.topicId} track={q?.track} requireDiscipline idPrefix="qf" />
      <Field label="Banca" htmlFor="qf-board">
        <input id="qf-board" name="board" className="input" maxLength={80} defaultValue={q?.board ?? ""} list="qf-bancas" />
        <datalist id="qf-bancas">{options.map((b) => <option key={b} value={b} />)}</datalist>
      </Field>
      <ContestSelect catalog={catalog} value={q?.contestId} idPrefix="qf" />
      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
        <Field label="Quantidade" htmlFor="qf-total">
          <input id="qf-total" name="total" type="number" min={1} max={2000} className="input" required value={total} onChange={(e) => { setTotal(e.target.value); autoWrong(e.target.value, correct); }} />
        </Field>
        <Field label="Acertos" htmlFor="qf-correct">
          <input id="qf-correct" name="correct" type="number" min={0} className="input" required value={correct} onChange={(e) => { setCorrect(e.target.value); autoWrong(total, e.target.value); }} />
        </Field>
        <Field label="Erros" htmlFor="qf-wrong">
          <input id="qf-wrong" name="wrong" type="number" min={0} className="input" required value={wrong} onChange={(e) => { setWrong(e.target.value); setWrongTouched(true); }} />
        </Field>
      </div>
      <p className={`text-sm sm:col-span-2 ${total && correct && wrong && !sumOk ? "text-bad" : "text-ink-soft"}`} aria-live="polite">
        {!total || !correct || !wrong
          ? "O percentual é calculado automaticamente."
          : sumOk
            ? `Acerto: ${((c / t) * 100).toFixed(1).replace(".", ",")}%`
            : `Acertos + erros = ${c + w}, mas a quantidade é ${t}.`}
      </p>
      <Field label="Tempo gasto (min)" htmlFor="qf-time">
        <input id="qf-time" name="timeMin" type="number" min={1} max={960} className="input" defaultValue={q?.timeMin ?? ""} />
      </Field>
      <Field label="Observações" htmlFor="qf-notes">
        <input id="qf-notes" name="notes" className="input" maxLength={2000} defaultValue={q?.notes ?? ""} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        <Feedback state={state} />
      </div>
      {!q && <p className="text-xs text-ink-soft sm:col-span-2">Depois de salvar, use o botão do caderno na lista para enviar as questões erradas ao caderno de erros.</p>}
    </form>
  );
}

export function QuestionButton({ catalog, boards }: { catalog: Catalog; boards: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Registrar questões</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Registrar questões" wide>
        <QuestionForm catalog={catalog} boards={boards} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function QuestionRowActions({ row, catalog, boards }: { row: QuestionRow; catalog: Catalog; boards: string[] }) {
  const [open, setOpen] = useState(false);
  const q = row.q;
  const icon = "rounded p-1 text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30";
  const left = q.wrong - row.inErrorBook;
  return (
    <div className="flex items-center gap-0.5">
      <ErrorButton
        catalog={catalog}
        className={icon}
        disabled={left <= 0}
        title={left > 0 ? `Enviar errada ao caderno (faltam ${left})` : q.wrong ? "Todas as erradas já estão no caderno" : "Sem questões erradas"}
        label={<NotebookPen size={14} />}
        origin={`Errada ${row.inErrorBook + 1} de ${q.wrong} deste registro.`}
        e={{ date: q.date, disciplineId: q.disciplineId, topicId: q.topicId, board: q.board, contestId: q.contestId, track: q.track, questionLogId: q.id }}
      />
      {q.mockExamId ? (
        <span className="px-1 text-xs text-ink-soft" title="Altere pelo simulado">pelo simulado</span>
      ) : (
        <>
          <button className={icon} title="Editar" aria-label="Editar" onClick={() => setOpen(true)}><Pencil size={14} /></button>
          <ActionButton className={`${icon} hover:text-bad`} title="Excluir" action={() => deleteQuestionAction(q.id)} confirm="Excluir este registro? As questões deixam de contar (fica no histórico de alterações).">
            <Trash2 size={14} />
          </ActionButton>
          <Modal open={open} onClose={() => setOpen(false)} title="Editar registro de questões" wide>
            <QuestionForm catalog={catalog} boards={boards} q={q} onDone={() => setOpen(false)} />
          </Modal>
        </>
      )}
    </div>
  );
}
