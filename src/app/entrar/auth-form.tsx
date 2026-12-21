"use client";

import { useFormAction } from "@/components/use-form-action";
import { loginAction, setupAction } from "../actions-auth";

export function AuthForm({ mode }: { mode: "login" | "setup" }) {
  const [state, onSubmit, pending] = useFormAction(mode === "setup" ? setupAction : loginAction);
  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      {mode === "setup" && (
        <div>
          <label className="label" htmlFor="name">Nome</label>
          <input className="input" id="name" name="name" required autoComplete="name" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          required
          minLength={mode === "setup" ? 8 : undefined}
          autoComplete={mode === "setup" ? "new-password" : "current-password"}
        />
      </div>
      {mode === "setup" && (
        <div>
          <label className="label" htmlFor="confirm">Confirmar senha</label>
          <input className="input" id="confirm" name="confirm" type="password" required autoComplete="new-password" />
        </div>
      )}
      {state?.error && <p className="text-sm text-bad" role="alert">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Aguarde…" : mode === "setup" ? "Criar conta e entrar" : "Entrar"}
      </button>
    </form>
  );
}
