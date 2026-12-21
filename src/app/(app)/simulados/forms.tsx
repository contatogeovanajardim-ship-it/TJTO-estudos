"use client";

import { useMemo, useState } from "react";
import { Copy, NotebookPen, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Catalog } from "@/lib/study/catalog";
import type { MockRow } from "@/lib/study/mocks";
import { useFormAction } from "@/components/use-form-action";
import { ActionButton, Feedback, Field, Modal } from "@/components/ui";
import { boardOptions, ErrorButton } from "@/components/error-form";
import { todayISO } from "@/lib/dates";
import { deleteMockAction, saveMockAction } from "../acoes-desempenho";

type M = MockRow["m"];
type Row = { key: number; disciplineId: string; questions: string; correct: string };
let seq = 1;

function MockForm({ catalog, m, template, fromTemplate, onDone }: { catalog: Catalog; m?: M; template?: boolean; fromTemplate?: M; onDone: () => void }) {
  const base = m ?? fromTemplate;
  const isTemplate = m ? m.isTemplate : !!template;
  const [contestId, setContestId] = useState(base?.contestId ?? catalog.contests.find((c) => c.isMain)?.id ?? "");
  const [rows, setRows] = useState<Row[]>(
    ((base?.distribution as { disciplineId: string; questions: number; correct: number }[] | null) ?? []).map((r) => ({
      key: seq++,
      disciplineId: r.disciplineId,
      questions: String(r.questions),
      correct: m && !m.isTemplate ? String(r.correct) : "",
    })),
  );
  const [total, setTotal] = useState(base ? String(base.totalQuestions) : "");
  const [correct, setCorrect] = useState(m && !m.isTemplate ? String(m.correct) : "");
  const [state, onSubmit, pending] = useFormAction(async (p, f) => {
    const r = await saveMockAction(p, f);
    if (r?.ok) onDone();
    return r;
  });
  const sumQ = rows.reduce((a, r) => a + (Number(r.questions) || 0), 0);
  const sumC = rows.reduce((a, r) => a + (Number(r.correct) || 0), 0);
  const useDist = rows.length > 0;
  const tq = useDist ? sumQ : Number(total) || 0;
  const tc = useDist ? sumC : Number(correct) || 0;
  const contest = catalog.contests.find((c) => c.id === contestId);
  const positions = catalog.positions.filter((p) => p.contestId === contestId);
  const suggestedBoard = contest?.board && (contest.boardConfirmed || contest.isHistoricalReference) ? contest.board : "";
  const used = useMemo(() => new Set(rows.map((r) => r.disciplineId)), [rows]);
  const today = todayISO();
  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {m && <input type="hidden" name="id" value={m.id} />}
      <input type="hidden" name="isTemplate" value={isTemplate ? "1" : "0"} />
      <Field label="Nome" htmlFor="mf-name" className="sm:col-span-2">
        <input id="mf-name" name="name" className="input" required maxLength={120} defaultValue={m?.name ?? (fromTemplate ? `${fromTemplate.name} — ${today.split("-").reverse().join("/")}` : "")} />
      </Field>
      <Field label="Concurso" htmlFor="mf-contest">
        <select id="mf-contest" name="contestId" className="select" value={contestId} onChange={(e) => setContestId(e.target.value)}>
          <option value="">— (nenhum)</option>
          {catalog.contests.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Cargo" htmlFor="mf-pos">
        <select id="mf-pos" name="positionId" className="select" defaultValue={base?.positionId ?? ""} key={contestId}>
          <option value="">— (nenhum)</option>
          {positions.map((p) => <option key={p.id} value={p.id}>{p.name}{p.provisional ? " (provisório)" : ""}</option>)}
        </select>
      </Field>
      {contest?.isHistoricalReference && (
        <p className="rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn sm:col-span-2">Concurso de referência histórica: a distribuição serve de base, não é a do próximo edital.</p>
      )}
      <Field label="Banca" htmlFor="mf-board">
        <input id="mf-board" name="board" className="input" maxLength={80} defaultValue={base?.board ?? suggestedBoard} key={`b${contestId}`} list="mf-bancas" />
        <datalist id="mf-bancas">{boardOptions(catalog).map((b) => <option key={b} value={b} />)}</datalist>
      </Field>
      {!isTemplate && (
        <Field label="Data" htmlFor="mf-date">
          <input id="mf-date" name="date" type="date" className="input" defaultValue={m?.date ?? today} max={today} required />
        </Field>
      )}
      {isTemplate && <input type="hidden" name="date" value={m?.date ?? today} />}

      <fieldset className="rounded-lg border border-line p-3 sm:col-span-2">
        <legend className="px-1 text-sm font-medium">Distribuição por disciplina {isTemplate ? "" : "(opcional, mas recomendada)"}</legend>
        {rows.length > 0 && (
          <div className="mb-2 grid grid-cols-[1fr_5rem_5rem_2rem] gap-2 text-xs text-ink-soft">
            <span>Disciplina</span><span>Questões</span><span>{isTemplate ? "" : "Acertos"}</span><span />
          </div>
        )}
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-[1fr_5rem_5rem_2rem] items-center gap-2">
              <select name="distDiscipline" className="select" value={r.disciplineId} onChange={(e) => set(r.key, { disciplineId: e.target.value })} required aria-label="Disciplina">
                <option value="">Escolha…</option>
                {catalog.disciplines.map((d) => <option key={d.id} value={d.id} disabled={used.has(d.id) && d.id !== r.disciplineId}>{d.name}</option>)}
              </select>
              <input name="distQuestions" type="number" min={1} className="input" value={r.questions} onChange={(e) => set(r.key, { questions: e.target.value })} required aria-label="Questões" />
              {isTemplate ? <input type="hidden" name="distCorrect" value="0" /> : (
                <input name="distCorrect" type="number" min={0} className="input" value={r.correct} onChange={(e) => set(r.key, { correct: e.target.value })} required aria-label="Acertos" />
              )}
              {isTemplate && <span />}
              <button type="button" className="rounded p-1 text-ink-soft hover:text-bad" title="Remover linha" aria-label="Remover linha" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><X size={14} /></button>
            </div>
          ))}
        </div>
        <button type="button" className="btn-ghost mt-2 text-xs" onClick={() => setRows((rs) => [...rs, { key: seq++, disciplineId: "", questions: "", correct: "" }])}><Plus size={14} /> Adicionar disciplina</button>
        {useDist && <p className="mt-2 text-xs text-ink-soft">Total pela distribuição: {sumQ} questões{isTemplate ? "" : `, ${sumC} acertos`}.</p>}
      </fieldset>

      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
        <Field label="Questões" htmlFor="mf-total">
          <input id="mf-total" name="totalQuestions" type="number" min={1} className="input" required readOnly={useDist} value={useDist ? String(sumQ) : total} onChange={(e) => setTotal(e.target.value)} />
        </Field>
        {!isTemplate && (
          <>
            <Field label="Acertos" htmlFor="mf-correct">
              <input id="mf-correct" name="correct" type="number" min={0} className="input" required readOnly={useDist} value={useDist ? String(sumC) : correct} onChange={(e) => setCorrect(e.target.value)} />
            </Field>
            <Field label="Erros (inclui em branco)" htmlFor="mf-wrong">
              <input id="mf-wrong" name="wrong" type="number" className="input" readOnly value={tq >= tc ? String(tq - tc) : ""} />
            </Field>
          </>
        )}
      </div>
      {!isTemplate && tq > 0 && <p className="text-sm text-ink-soft sm:col-span-2" aria-live="polite">Acerto: {((tc / tq) * 100).toFixed(1).replace(".", ",")}%</p>}
      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
        <Field label="Tempo de prova (min)" htmlFor="mf-dur">
          <input id="mf-dur" name="durationMin" type="number" min={1} max={720} className="input" defaultValue={base?.durationMin ?? ""} />
        </Field>
        {!isTemplate && (
          <>
            <Field label="Tempo usado (min)" htmlFor="mf-used">
              <input id="mf-used" name="timeUsedMin" type="number" min={1} max={720} className="input" defaultValue={m?.timeUsedMin ?? ""} />
            </Field>
            <Field label="Nota (opcional)" htmlFor="mf-score">
              <input id="mf-score" name="score" type="number" step="0.01" min={0} className="input" defaultValue={m?.score ?? ""} />
            </Field>
          </>
        )}
      </div>
      <Field label="Observações" htmlFor="mf-notes" className="sm:col-span-2">
        <textarea id="mf-notes" name="notes" className="input" rows={2} maxLength={4000} defaultValue={m?.notes ?? ""} />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function MockButton({ catalog, m, template, fromTemplate, label, className = "btn-primary", title }: { catalog: Catalog; m?: M; template?: boolean; fromTemplate?: M; label: React.ReactNode; className?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const heading = m ? (m.isTemplate ? "Editar modelo" : "Editar simulado") : template ? "Novo modelo de simulado" : fromTemplate ? `Novo simulado a partir de “${fromTemplate.name}”` : "Registrar simulado";
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} title={title} aria-label={title}>{label}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={heading} wide>
        <MockForm catalog={catalog} m={m} template={template} fromTemplate={fromTemplate} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function MockActions({ row, catalog }: { row: MockRow; catalog: Catalog }) {
  const m = row.m;
  const icon = "rounded p-1.5 text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30";
  const left = m.wrong - row.inErrorBook;
  return (
    <div className="flex items-center gap-0.5">
      {!m.isTemplate && (
        <ErrorButton
          catalog={catalog}
          className={icon}
          disabled={left <= 0}
          title={left > 0 ? `Enviar errada ao caderno (faltam ${left})` : "Todas as erradas já estão no caderno"}
          label={<NotebookPen size={15} />}
          origin={`Errada ${row.inErrorBook + 1} de ${m.wrong} do simulado “${m.name}”.`}
          e={{ date: m.date, disciplineId: row.dist[0]?.disciplineId ?? null, board: m.board, contestId: m.contestId, mockExamId: m.id }}
        />
      )}
      {m.isTemplate && <MockButton catalog={catalog} fromTemplate={m} className={icon} title="Usar este modelo" label={<Copy size={15} />} />}
      <MockButton catalog={catalog} m={m} className={icon} title="Editar" label={<Pencil size={15} />} />
      <ActionButton className={`${icon} hover:text-bad`} title="Excluir" action={() => deleteMockAction(m.id)} confirm={m.isTemplate ? "Excluir este modelo?" : "Excluir este simulado? As questões dele deixam de contar no desempenho."}>
        <Trash2 size={15} />
      </ActionButton>
    </div>
  );
}
