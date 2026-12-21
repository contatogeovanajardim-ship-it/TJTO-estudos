import { eq } from "drizzle-orm";
import { z } from "./zod-pt";
import type { DB } from "@/db";
import { settings, auditLog } from "@/db/schema";
import { newId } from "./records";

export const studyProfileSchema = z
  .object({
    systemName: z.string().trim().min(1, "Informe o nome do sistema.").max(60),
    dailyHours: z.number({ message: "Informe as horas por dia (ex.: 4 ou 3,5)." }).min(0.5, "Mínimo de 0,5 h por dia.").max(16, "Máximo de 16 h por dia."),
    daysPerWeek: z.number().int().min(1, "Deixe pelo menos um dia de estudo na semana.").max(7),
    restDays: z.array(z.number().int().min(0).max(6)),
    weeklyHours: z.number().min(0.5).max(112, "Mais de 112 h por semana não é possível."),
    monthlyHours: z.number({ message: "Informe a meta mensal em horas." }).min(1, "A meta mensal deve ser de pelo menos 1 h.").max(500, "Meta mensal acima de 500 h."),
    blockMinutes: z.number().int("A duração do bloco deve ser em minutos inteiros.").min(15, "Bloco mínimo de 15 minutos.").max(240, "Bloco máximo de 240 minutos."),
    phase: z.enum(["pre_edital", "pos_edital"]),
    timezone: z.literal("America/Sao_Paulo"),
  })
  .refine((p) => p.restDays.length === 7 - p.daysPerWeek, {
    message: "A quantidade de dias de descanso deve completar os 7 dias da semana.",
    path: ["restDays"],
  });

export type StudyProfile = z.infer<typeof studyProfileSchema>;

export const DEFAULT_PROFILE: StudyProfile = {
  systemName: "Central de Estudos TJTO",
  dailyHours: 4,
  daysPerWeek: 6,
  restDays: [0],
  weeklyHours: 24,
  monthlyHours: 96,
  blockMinutes: 60,
  phase: "pre_edital",
  timezone: "America/Sao_Paulo",
};

export const appearanceSchema = z.object({ theme: z.enum(["claro", "escuro", "sistema"]) });
export type Appearance = z.infer<typeof appearanceSchema>;
export const DEFAULT_APPEARANCE: Appearance = { theme: "claro" };

export const reviewIntervalsSchema = z
  .array(z.object({ label: z.string().min(1), days: z.number().int().min(1).max(365) }))
  .min(1);
export const DEFAULT_REVIEW_INTERVALS = [
  { label: "24 horas", days: 1 },
  { label: "7 dias", days: 7 },
  { label: "15 dias", days: 15 },
  { label: "30 dias", days: 30 },
];

/** Sugestão de divisão de cada bloco (minutos). */
export const DEFAULT_SESSION_METHOD = [
  { label: "Teoria", minutes: 30 },
  { label: "Lei seca (quando aplicável)", minutes: 10 },
  { label: "Questões", minutes: 15 },
  { label: "Registro de erros", minutes: 5 },
];

export async function getSetting<T>(db: DB, key: string, fallback: T): Promise<T> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return row ? (row.value as T) : fallback;
}

export async function setSetting<T>(db: DB, key: string, value: T): Promise<void> {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(settings).where(eq(settings.key, key));
    await tx
      .insert(settings)
      .values({ key, value, updatedAt: Date.now() })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: Date.now() } });
    await tx.insert(auditLog).values({
      id: newId(),
      entity: "settings",
      entityId: key,
      action: before ? "update" : "create",
      before: before?.value ?? null,
      after: value,
    });
  });
}

export const getProfile = (db: DB) => getSetting(db, "perfil_estudos", DEFAULT_PROFILE);
export const getAppearance = (db: DB) => getSetting(db, "aparencia", DEFAULT_APPEARANCE);
