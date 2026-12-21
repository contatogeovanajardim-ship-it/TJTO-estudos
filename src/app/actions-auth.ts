"use server";

import { redirect } from "next/navigation";
import { z } from "@/lib/zod-pt";
import {
  authenticate,
  clearFailures,
  createOwner,
  endSession,
  hasAnyUser,
  loginBlocked,
  passwordSchema,
  registerFailure,
  startSession,
} from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe a senha."),
});

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const key = parsed.data.email.toLowerCase();
  const wait = loginBlocked(key);
  if (wait) return { error: `Muitas tentativas. Aguarde ${Math.ceil(wait / 60)} min e tente de novo.` };
  const userId = await authenticate(parsed.data.email, parsed.data.password);
  if (!userId) {
    registerFailure(key);
    return { error: "E-mail ou senha incorretos." };
  }
  clearFailures(key);
  await startSession(userId);
  redirect("/");
}

const setupSchema = z
  .object({
    name: z.string().trim().min(2, "Informe seu nome.").max(80),
    email: z.string().trim().email("Informe um e-mail válido."),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] });

export async function setupAction(_: FormState, form: FormData): Promise<FormState> {
  if (await hasAnyUser()) return { error: "A conta já foi criada. Recarregue a página para entrar." };
  const parsed = setupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const id = await createOwner(parsed.data.name, parsed.data.email, parsed.data.password);
    await startSession(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível criar a conta." };
  }
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/entrar");
}
