/**
 * Backup completo: exporta todas as tabelas em um único JSON e importa de volta.
 * A importação substitui os dados atuais (a conta de acesso é preservada) e
 * roda numa única transação: se algo falhar, nada muda.
 */
import { getTableName, sql } from "drizzle-orm";
import { z } from "./zod-pt";
import type { DB } from "@/db";
import { exportableTables, auditLog } from "@/db/schema";
import { newId } from "./records";

export const BACKUP_FORMAT = "tjto-estudos-backup";
export const BACKUP_VERSION = 1;

export type Backup = {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  tables: Record<string, Record<string, unknown>[]>;
};

export async function exportAll(db: DB): Promise<Backup> {
  const tables: Backup["tables"] = {};
  for (const [key, table] of Object.entries(exportableTables)) {
    tables[key] = (await db.select().from(table)) as Record<string, unknown>[];
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables };
}

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT, { message: "Arquivo não é um backup desta plataforma." }),
  version: z.number().int().max(BACKUP_VERSION, "Backup de uma versão mais nova do sistema."),
  exportedAt: z.string(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

export function parseBackup(raw: unknown): Backup {
  const r = backupSchema.safeParse(raw);
  if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Arquivo de backup inválido.");
  const unknownTables = Object.keys(r.data.tables).filter((t) => !(t in exportableTables));
  if (unknownTables.length) throw new Error(`Tabelas desconhecidas no backup: ${unknownTables.join(", ")}.`);
  return r.data as Backup;
}

export async function importAll(db: DB, backup: Backup): Promise<Record<string, number>> {
  const entries = Object.entries(exportableTables);
  const counts: Record<string, number> = {};
  await db.run(sql`PRAGMA foreign_keys = OFF`);
  try {
    await db.transaction(async (tx) => {
      for (const [, table] of [...entries].reverse()) await tx.delete(table);
      for (const [key, table] of entries) {
        const rows = backup.tables[key] ?? [];
        counts[key] = rows.length;
        for (let i = 0; i < rows.length; i += 200) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await tx.insert(table).values(rows.slice(i, i + 200) as any);
        }
      }
      await tx.insert(auditLog).values({
        id: newId(),
        entity: "backup",
        entityId: backup.exportedAt,
        action: "import",
        after: counts,
      });
    });
  } finally {
    await db.run(sql`PRAGMA foreign_keys = ON`);
  }
  return counts;
}

export function tableLabel(key: string): string {
  const table = exportableTables[key as keyof typeof exportableTables];
  return table ? getTableName(table) : key;
}
