/**
 * Operações de gravação com histórico. Toda criação, edição e exclusão passa por aqui,
 * para que nada se perca: o estado anterior fica registrado em audit_log, e excluir
 * apenas marca "deleted_at" (o registro pode ser restaurado).
 */
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { SQLiteTableWithColumns } from "drizzle-orm/sqlite-core";
import type { DB } from "@/db";
import { auditLog } from "@/db/schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTable = SQLiteTableWithColumns<any>;
type Row = Record<string, unknown> & { id: string };

export function newId(): string {
  return randomUUID();
}

export async function createRecord<TT extends AnyTable>(
  db: DB,
  table: TT,
  entity: string,
  values: Omit<TT["$inferInsert"], "id"> & { id?: string },
): Promise<TT["$inferSelect"]> {
  return db.transaction(async (tx) => {
    const [row] = (await tx
      .insert(table)
      .values({ ...values, id: values.id ?? newId() } as TT["$inferInsert"])
      .returning()) as TT["$inferSelect"][];
    await tx.insert(auditLog).values({ id: newId(), entity, entityId: row.id, action: "create", after: row });
    return row;
  });
}

export async function updateRecord<TT extends AnyTable>(
  db: DB,
  table: TT,
  entity: string,
  id: string,
  changes: Partial<Omit<TT["$inferInsert"], "id">>,
): Promise<TT["$inferSelect"]> {
  return db.transaction(async (tx) => {
    const [before] = (await tx.select().from(table).where(eq(table.id, id))) as Row[];
    if (!before) throw new RecordNotFoundError(entity, id);
    const patch: Record<string, unknown> = { ...changes };
    if ("updatedAt" in before) patch.updatedAt = Date.now();
    const [after] = (await tx.update(table).set(patch).where(eq(table.id, id)).returning()) as TT["$inferSelect"][];
    await tx.insert(auditLog).values({ id: newId(), entity, entityId: id, action: "update", before, after });
    return after;
  });
}

/** Exclusão lógica: some das listas e dos cálculos, mas continua no banco e no histórico. */
export async function softDelete(db: DB, table: AnyTable, entity: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [before] = (await tx.select().from(table).where(eq(table.id, id))) as Row[];
    if (!before) throw new RecordNotFoundError(entity, id);
    const at = Date.now();
    await tx.update(table).set({ deletedAt: at, updatedAt: at }).where(eq(table.id, id));
    await tx.insert(auditLog).values({ id: newId(), entity, entityId: id, action: "delete", before });
  });
}

export async function restoreRecord(db: DB, table: AnyTable, entity: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(table).set({ deletedAt: null, updatedAt: Date.now() }).where(eq(table.id, id));
    await tx.insert(auditLog).values({ id: newId(), entity, entityId: id, action: "restore" });
  });
}

/** Condição "não excluído" para consultas. */
export function alive(table: AnyTable) {
  return isNull(table.deletedAt);
}

export function aliveAnd(table: AnyTable, ...conds: Parameters<typeof and>) {
  return and(isNull(table.deletedAt), ...conds);
}

export class RecordNotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`Registro não encontrado (${entity} ${id}).`);
  }
}
