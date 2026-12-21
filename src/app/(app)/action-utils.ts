import "server-only";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { requireUser } from "@/lib/auth";
import type { FormResult } from "@/components/use-form-action";
import { DomainError } from "@/lib/study/errors";

export const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
export const int = (f: FormData, k: string, d = 0) => {
  const v = str(f, k);
  return v === null ? d : Number(v);
};
export const intOrNull = (f: FormData, k: string) => {
  const v = str(f, k);
  return v === null ? null : Number(v.replace(",", "."));
};
export const num = (f: FormData, k: string) => {
  const v = str(f, k);
  return v === null ? NaN : Number(v.replace(",", "."));
};

/** Executa a ação com login obrigatório e converte erros de regra/validação em mensagem. */
export async function run(fn: () => Promise<string | void>): Promise<FormResult> {
  await requireUser();
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok: ok || "Salvo." };
  } catch (e) {
    if (e instanceof DomainError) return { error: e.message };
    if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Dados inválidos." };
    console.error(e);
    return { error: "Não foi possível salvar. Tente de novo." };
  }
}
