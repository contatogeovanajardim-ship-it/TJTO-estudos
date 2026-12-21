"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { checkPassword, hashPassword, passwordSchema, requireUser } from "@/lib/auth";
import {
  appearanceSchema,
  reviewIntervalsSchema,
  setSetting,
  studyProfileSchema,
} from "@/lib/settings";
import type { FormState } from "../../actions-auth";

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", "."));

export async function saveProfileAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const restDays = form.getAll("restDays").map(Number);
  const dailyHours = num(form.get("dailyHours"));
  const daysPerWeek = 7 - restDays.length;
  const parsed = studyProfileSchema.safeParse({
    systemName: form.get("systemName"),
    dailyHours,
    daysPerWeek,
    restDays,
    weeklyHours: Math.round(dailyHours * daysPerWeek * 10) / 10,
    monthlyHours: num(form.get("monthlyHours")),
    blockMinutes: num(form.get("blockMinutes")),
    phase: form.get("phase"),
    timezone: "America/Sao_Paulo",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await setSetting(getDb(), "perfil_estudos", parsed.data);
  revalidatePath("/", "layout");
  return { ok: "Perfil salvo." };
}

export async function saveAppearanceAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const parsed = appearanceSchema.safeParse({ theme: form.get("theme") });
  if (!parsed.success) return { error: "Tema inválido." };
  await setSetting(getDb(), "aparencia", parsed.data);
  revalidatePath("/", "layout");
  return { ok: "Aparência salva." };
}

export async function saveIntervalsAction(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const days = form.getAll("days").map((v) => String(v).trim()).filter(Boolean).map(Number);
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 365)) {
    return { error: "Cada intervalo deve ser um número inteiro de dias entre 1 e 365." };
  }
  const unique = [...new Set(days)].sort((a, b) => a - b);
  const intervals = unique.map((d) => ({ label: d === 1 ? "24 horas" : `${d} dias`, days: d }));
  const parsed = reviewIntervalsSchema.safeParse(intervals);
  if (!parsed.success) return { error: "Informe pelo menos um intervalo." };
  await setSetting(getDb(), "intervalos_revisao", parsed.data);
  revalidatePath("/configuracoes");
  return { ok: "Intervalos salvos." };
}

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = passwordSchema.safeParse(form.get("next"));
  if (!next.success) return { error: next.error.issues[0].message };
  if (next.data !== form.get("confirm")) return { error: "As senhas novas não conferem." };
  if (!(await checkPassword(current, user.passwordHash))) return { error: "Senha atual incorreta." };
  await getDb().update(users).set({ passwordHash: await hashPassword(next.data) }).where(eq(users.id, user.id));
  return { ok: "Senha alterada." };
}
