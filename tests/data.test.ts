import { describe, expect, it } from "vitest";
import { count, eq, isNull } from "drizzle-orm";
import * as s from "@/db/schema";
import { seedInitial } from "@/db/seed-data";
import { createRecord, softDelete, updateRecord, restoreRecord } from "@/lib/records";
import { exportAll, importAll, parseBackup } from "@/lib/backup";
import { DEFAULT_PROFILE, getProfile, setSetting, studyProfileSchema } from "@/lib/settings";
import { signSession, verifySession } from "@/lib/session";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { DB } from "@/db";
import { freshDb } from "./helpers";

const countOf = async (db: DB, t: SQLiteTable) => {
  const [{ c }] = await db.select({ c: count() }).from(t);
  return c;
};

describe("configuração inicial", () => {
  it("cria a estrutura do planejamento uma única vez, sem resultados inventados", async () => {
    const db = await freshDb();
    expect((await seedInitial(db)).seeded).toBe(true);
    expect((await seedInitial(db)).seeded).toBe(false); // segunda execução não duplica

    expect(await countOf(db, s.disciplines)).toBe(12);
    expect(await countOf(db, s.topics)).toBe(45);
    expect(await countOf(db, s.scheduleTemplateBlocks)).toBe(24); // 6 dias × 4 blocos = 24 h
    expect(await countOf(db, s.laws)).toBe(10);

    // nada de resultados ou dinheiro
    for (const t of [s.studySessions, s.questionLogs, s.errorEntries, s.reviews, s.mockExams, s.clients, s.receipts, s.expenses]) {
      expect(await countOf(db, t)).toBe(0);
    }

    // domingo sem blocos; 60 min por bloco
    const blocks = await db.select().from(s.scheduleTemplateBlocks);
    expect(blocks.some((b) => b.weekday === 0)).toBe(false);
    expect(blocks.reduce((a, b) => a + b.durationMin, 0)).toBe(24 * 60);

    // concurso principal: banca não confirmada, cargos provisórios
    const [main] = await db.select().from(s.contests).where(eq(s.contests.isMain, true));
    expect(main.boardConfirmed).toBe(false);
    expect(main.board).toBeNull();
    const pos = await db.select().from(s.positions).where(eq(s.positions.contestId, main.id));
    expect(pos.map((p) => p.track).sort()).toEqual(["analista", "tecnico"]);
    expect(pos.every((p) => p.provisional)).toBe(true);

    // referência histórica separada do próximo concurso
    const [ref] = await db.select().from(s.contests).where(eq(s.contests.isHistoricalReference, true));
    expect(ref.referenceYear).toBe(2022);
    expect(ref.isMain).toBe(false);

    expect(await getProfile(db)).toEqual(DEFAULT_PROFILE);
  });
});

describe("histórico de alterações", () => {
  it("registra criação, edição e exclusão lógica sem apagar o dado", async () => {
    const db = await freshDb();
    const d = await createRecord(db, s.disciplines, "disciplines", { name: "Direito Eleitoral", color: "#000000", sortOrder: 99 });
    await updateRecord(db, s.disciplines, "disciplines", d.id, { name: "Direito Eleitoral (TSE)" });
    await softDelete(db, s.disciplines, "disciplines", d.id);

    const [row] = await db.select().from(s.disciplines).where(eq(s.disciplines.id, d.id));
    expect(row.name).toBe("Direito Eleitoral (TSE)");
    expect(row.deletedAt).not.toBeNull();
    const alive = await db.select().from(s.disciplines).where(isNull(s.disciplines.deletedAt));
    expect(alive.find((x) => x.id === d.id)).toBeUndefined();

    const log = await db.select().from(s.auditLog).where(eq(s.auditLog.entityId, d.id));
    expect(log.map((l) => l.action).sort()).toEqual(["create", "delete", "update"]);
    const upd = log.find((l) => l.action === "update")!;
    expect((upd.before as { name: string }).name).toBe("Direito Eleitoral");
    expect((upd.after as { name: string }).name).toBe("Direito Eleitoral (TSE)");

    await restoreRecord(db, s.disciplines, "disciplines", d.id);
    const [back] = await db.select().from(s.disciplines).where(eq(s.disciplines.id, d.id));
    expect(back.deletedAt).toBeNull();
  });

  it("impede CPF duplicado entre clientes ativos", async () => {
    const db = await freshDb();
    await createRecord(db, s.clients, "clients", { name: "Cliente A (teste)", cpf: "52998224725" });
    await expect(createRecord(db, s.clients, "clients", { name: "Cliente B (teste)", cpf: "52998224725" })).rejects.toThrow();
  });

  it("alterar configuração guarda o valor anterior", async () => {
    const db = await freshDb();
    await seedInitial(db);
    await setSetting(db, "perfil_estudos", { ...DEFAULT_PROFILE, dailyHours: 5, weeklyHours: 30 });
    const [log] = await db.select().from(s.auditLog).where(eq(s.auditLog.entityId, "perfil_estudos"));
    expect((log.before as typeof DEFAULT_PROFILE).dailyHours).toBe(4);
    expect((log.after as typeof DEFAULT_PROFILE).dailyHours).toBe(5);
  });
});

describe("validação do perfil", () => {
  it("rejeita dias de descanso incoerentes e horas fora do limite", () => {
    expect(studyProfileSchema.safeParse(DEFAULT_PROFILE).success).toBe(true);
    expect(studyProfileSchema.safeParse({ ...DEFAULT_PROFILE, restDays: [0, 6] }).success).toBe(false);
    expect(studyProfileSchema.safeParse({ ...DEFAULT_PROFILE, dailyHours: 30 }).success).toBe(false);
  });
});

describe("backup", () => {
  it("exporta e restaura tudo em outro banco, idêntico", async () => {
    const a = await freshDb();
    await seedInitial(a);
    await createRecord(a, s.disciplines, "disciplines", { name: "Disciplina de teste", color: "#111111", sortOrder: 50 });
    const backup = parseBackup(JSON.parse(JSON.stringify(await exportAll(a))));

    const b = await freshDb();
    await importAll(b, backup);
    const again = await exportAll(b);
    for (const [key, rows] of Object.entries(backup.tables)) {
      if (key === "auditLog") continue; // a importação acrescenta um registro próprio
      expect(again.tables[key]).toEqual(rows);
    }
    expect(again.tables.auditLog.length).toBe(backup.tables.auditLog.length + 1);
  });

  it("substitui os dados atuais e rejeita arquivos inválidos", async () => {
    const a = await freshDb();
    const empty = await exportAll(a);
    const b = await freshDb();
    await seedInitial(b);
    await importAll(b, empty);
    expect(await countOf(b, s.disciplines)).toBe(0);

    expect(() => parseBackup({ foo: 1 })).toThrow(/backup/i);
    expect(() => parseBackup({ ...empty, tables: { estranha: [] } })).toThrow(/desconhecidas/);
  });
});

describe("sessão de login", () => {
  it("assina e verifica; rejeita token adulterado", async () => {
    process.env.AUTH_SECRET = "x".repeat(40);
    const t = await signSession("user-1");
    expect(await verifySession(t)).toBe("user-1");
    expect(await verifySession(t.slice(0, -2) + "aa")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
});
