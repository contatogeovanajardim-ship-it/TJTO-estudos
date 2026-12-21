import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb } from "@/db";

/** Banco novo, em arquivo temporário, com todas as migrações aplicadas. */
export async function freshDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tjto-test-"));
  const db = createDb(`file:${path.join(dir, "test.db")}`);
  await migrate(db, { migrationsFolder: path.resolve(__dirname, "../drizzle") });
  return db;
}
