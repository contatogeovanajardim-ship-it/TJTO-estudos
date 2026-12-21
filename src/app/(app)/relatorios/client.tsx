"use client";

import { Printer } from "lucide-react";
import { ActionButton } from "@/components/ui";
import { useState } from "react";
import { applySuggestionsAction } from "../acoes-desempenho";

export function PrintButton() {
  return (
    <button type="button" className="btn-ghost" onClick={() => window.print()}>
      <Printer size={15} /> Imprimir / salvar PDF
    </button>
  );
}

export function ApplySuggestions({ monday, count }: { monday: string; count: number }) {
  const [msg, setMsg] = useState<string>();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ActionButton
        className="btn-primary"
        action={() => applySuggestionsAction(monday)}
        confirm={`Adicionar ${count} atividade(s) sugerida(s) ao cronograma da próxima semana?`}
        onDone={(r) => setMsg(r?.ok)}
      >
        Confirmar e incluir no cronograma
      </ActionButton>
      {msg && <span className="text-sm text-ok" role="status">{msg}</span>}
    </div>
  );
}
