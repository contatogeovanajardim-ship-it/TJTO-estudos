"use client";

import { useState } from "react";
import type { Catalog } from "@/lib/study/catalog";
import { METHOD_LABEL, TRACK_LABEL } from "@/lib/study/labels";
import { Field } from "./ui";

/** Disciplina → assunto (lista de assuntos filtrada pela disciplina) + trilha sugerida. */
export function DisciplineTopicFields({
  catalog,
  disciplineId: d0,
  topicId: t0,
  track: tr0,
  requireDiscipline,
  idPrefix = "f",
}: {
  catalog: Catalog;
  disciplineId?: string | null;
  topicId?: string | null;
  track?: string | null;
  requireDiscipline?: boolean;
  idPrefix?: string;
}) {
  const [disc, setDisc] = useState(d0 ?? "");
  const [topic, setTopic] = useState(t0 ?? "");
  const [track, setTrack] = useState(tr0 ?? "ambos");
  const topics = catalog.topics.filter((t) => t.disciplineId === disc);
  const roots = topics.filter((t) => !t.parentId);
  return (
    <>
      <Field label="Disciplina" htmlFor={`${idPrefix}-disc`}>
        <select
          id={`${idPrefix}-disc`}
          name="disciplineId"
          className="select"
          value={disc}
          required={requireDiscipline}
          onChange={(e) => {
            setDisc(e.target.value);
            setTopic("");
          }}
        >
          <option value="">{requireDiscipline ? "Selecione…" : "— (sem disciplina)"}</option>
          {catalog.disciplines.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </Field>
      <Field label="Assunto" htmlFor={`${idPrefix}-topic`}>
        <select
          id={`${idPrefix}-topic`}
          name="topicId"
          className="select"
          value={topic}
          disabled={!disc}
          onChange={(e) => {
            setTopic(e.target.value);
            const t = catalog.topics.find((x) => x.id === e.target.value);
            if (t) setTrack(t.track);
          }}
        >
          <option value="">{disc ? (roots.length ? "— (geral da disciplina)" : "Nenhum assunto cadastrado") : "Escolha a disciplina"}</option>
          {roots.map((r) => (
            <optgroup key={r.id} label={r.name}>
              <option value={r.id}>{r.name}</option>
              {topics.filter((t) => t.parentId === r.id).map((c) => <option key={c.id} value={c.id}>↳ {c.name}</option>)}
            </optgroup>
          ))}
        </select>
      </Field>
      <TrackSelect value={track} onChange={setTrack} idPrefix={idPrefix} />
    </>
  );
}

export function TrackSelect({ value, onChange, idPrefix = "f" }: { value: string; onChange?: (v: string) => void; idPrefix?: string }) {
  return (
    <Field label="Trilha / cargo" htmlFor={`${idPrefix}-track`}>
      <select id={`${idPrefix}-track`} name="track" className="select" value={value} onChange={(e) => onChange?.(e.target.value)}>
        {Object.entries(TRACK_LABEL).map(([k, v]) => <option key={k} value={k}>{k === "ambos" ? "Núcleo comum (Técnico e Analista)" : `Só ${v}`}</option>)}
      </select>
    </Field>
  );
}

export function MethodSelect({ value, idPrefix = "f", required }: { value?: string | null; idPrefix?: string; required?: boolean }) {
  return (
    <Field label="Método" htmlFor={`${idPrefix}-method`}>
      <select id={`${idPrefix}-method`} name="method" className="select" defaultValue={value ?? ""} required={required}>
        <option value="">—</option>
        {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </Field>
  );
}

export function ContestSelect({ catalog, value, idPrefix = "f" }: { catalog: Catalog; value?: string | null; idPrefix?: string }) {
  return (
    <Field label="Concurso" htmlFor={`${idPrefix}-contest`}>
      <select id={`${idPrefix}-contest`} name="contestId" className="select" defaultValue={value ?? catalog.contests.find((c) => c.isMain)?.id ?? ""}>
        <option value="">— (nenhum)</option>
        {catalog.contests.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </Field>
  );
}
