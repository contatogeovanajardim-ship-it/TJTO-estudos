"use client";

import { useActionState, startTransition } from "react";

export type FormResult = { error?: string; ok?: string } | undefined;

/**
 * Envia o formulário para uma server action SEM limpar os campos
 * (o React 19 limpa formulários após "action", o que apagaria o que foi digitado
 * quando há erro de validação).
 */
export function useFormAction(action: (state: FormResult, form: FormData) => Promise<FormResult>) {
  const [state, dispatch, pending] = useActionState<FormResult, FormData>(action, undefined);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(data));
  };
  return [state, onSubmit, pending] as const;
}
