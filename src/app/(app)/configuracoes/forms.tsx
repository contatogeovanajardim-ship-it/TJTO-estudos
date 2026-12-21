"use client";

import { useState } from "react";
import { useFormAction } from "@/components/use-form-action";
import { useRouter } from "next/navigation";
import type { StudyProfile } from "@/lib/settings";
import { WEEKDAYS } from "@/lib/dates";
import { changePasswordAction, saveAppearanceAction, saveIntervalsAction, saveProfileAction } from "./actions";

function Feedback({ state }: { state?: { error?: string; ok?: string } }) {
  if (state?.error) return <p className="text-sm text-bad" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="text-sm text-ok" role="status">{state.ok}</p>;
  return null;
}

export function ProfileForm({ profile }: { profile: StudyProfile }) {
  const [state, onSubmit, pending] = useFormAction(saveProfileAction);
  const [daily, setDaily] = useState(String(profile.dailyHours).replace(".", ","));
  const [rest, setRest] = useState<number[]>(profile.restDays);
  const dailyNum = Number(daily.replace(",", ".")) || 0;
  const weekly = Math.round(dailyNum * (7 - rest.length) * 10) / 10;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="systemName">Nome do sistema</label>
          <input className="input" id="systemName" name="systemName" defaultValue={profile.systemName} required maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="phase">Fase</label>
          <select className="input" id="phase" name="phase" defaultValue={profile.phase}>
            <option value="pre_edital">Pré-edital</option>
            <option value="pos_edital">Pós-edital</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="blockMinutes">Duração do bloco (min)</label>
          <input className="input" id="blockMinutes" name="blockMinutes" type="number" min={15} max={240} defaultValue={profile.blockMinutes} required />
        </div>
        <div>
          <label className="label" htmlFor="dailyHours">Horas por dia</label>
          <input className="input" id="dailyHours" name="dailyHours" inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} required />
        </div>
        <div>
          <span className="label">Horas por semana</span>
          <div className="input bg-muted">{String(weekly).replace(".", ",")} h <span className="text-ink-soft">(calculado)</span></div>
        </div>
        <div>
          <label className="label" htmlFor="monthlyHours">Meta mensal (h)</label>
          <input className="input" id="monthlyHours" name="monthlyHours" type="number" min={1} max={500} step="0.5" defaultValue={profile.monthlyHours} required />
        </div>
      </div>
      <fieldset>
        <legend className="label">Dias de descanso</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((name, i) => (
            <label key={name} className={`btn-ghost cursor-pointer ${rest.includes(i) ? "border-accent bg-accent-soft text-accent" : ""}`}>
              <input
                type="checkbox"
                name="restDays"
                value={i}
                className="sr-only"
                checked={rest.includes(i)}
                onChange={(e) => setRest(e.target.checked ? [...rest, i] : rest.filter((d) => d !== i))}
              />
              {name}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-ink-soft">{7 - rest.length} dias de estudo por semana · fuso: Brasília · datas DD/MM/AAAA</p>
      </fieldset>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Salvando…" : "Salvar perfil"}</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function IntervalsForm({ days }: { days: number[] }) {
  const [state, onSubmit, pending] = useFormAction(saveIntervalsAction);
  const [values, setValues] = useState<string[]>(days.map(String));
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {values.map((v, i) => (
          <div key={i} className="flex items-center gap-1">
            <input
              className="input w-20"
              name="days"
              type="number"
              min={1}
              max={365}
              value={v}
              aria-label={`Intervalo ${i + 1} em dias`}
              onChange={(e) => setValues(values.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <span className="text-xs text-ink-soft">dias</span>
            {values.length > 1 && (
              <button type="button" className="px-1 text-ink-soft hover:text-bad" aria-label="Remover intervalo" onClick={() => setValues(values.filter((_, j) => j !== i))}>
                ×
              </button>
            )}
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => setValues([...values, ""])}>+ Intervalo</button>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Salvar intervalos</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function AppearanceForm({ theme }: { theme: string }) {
  const [state, onSubmit, pending] = useFormAction(saveAppearanceAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[
          ["claro", "Claro"],
          ["escuro", "Escuro"],
          ["sistema", "Seguir o sistema"],
        ].map(([value, label]) => (
          <label key={value} className="btn-ghost cursor-pointer has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent">
            <input type="radio" name="theme" value={value} defaultChecked={theme === value} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Salvar aparência</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction(changePasswordAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input className="input" name="current" type="password" placeholder="Senha atual" required autoComplete="current-password" />
      <input className="input" name="next" type="password" placeholder="Nova senha (mín. 8 caracteres)" minLength={8} required autoComplete="new-password" />
      <input className="input" name="confirm" type="password" placeholder="Confirmar nova senha" required autoComplete="new-password" />
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>Alterar senha</button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function BackupPanel() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");

  async function onImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(undefined);
    try {
      const res = await fetch("/api/backup", { method: "POST", body: new FormData(e.currentTarget) });
      const data = await res.json();
      if (!res.ok) setMsg({ error: data.erro ?? "Falha ao importar." });
      else {
        setMsg({ ok: `Backup restaurado: ${data.total} registros.` });
        router.refresh();
      }
    } catch {
      setMsg({ error: "Não foi possível enviar o arquivo. Verifique a conexão." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <a className="btn-primary" href="/api/backup">Baixar backup completo</a>
        <p className="mt-2 text-xs text-ink-soft">Arquivo .json com todas as tabelas. Guarde em local seguro: contém seus dados pessoais.</p>
      </div>
      <form onSubmit={onImport} className="space-y-2">
        <label className="input flex cursor-pointer items-center gap-2">
          <span className="btn-ghost px-2 py-1 text-xs">Escolher arquivo</span>
          <span className="truncate text-ink-soft">{fileName || "Nenhum arquivo selecionado"}</span>
          <input
            className="sr-only"
            type="file"
            name="file"
            accept="application/json,.json"
            required
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          />
        </label>
        <input className="input" name="confirmacao" placeholder="Digite SUBSTITUIR para confirmar" required pattern="SUBSTITUIR" aria-label="Confirmação da restauração" />
        <div className="flex items-center gap-3">
          <button className="btn-danger" disabled={busy}>{busy ? "Restaurando…" : "Restaurar backup"}</button>
          <Feedback state={msg} />
        </div>
      </form>
    </div>
  );
}
