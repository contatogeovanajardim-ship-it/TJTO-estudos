import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type DB = LibSQLDatabase<typeof schema>;

function makeClient(url: string, authToken?: string): Client {
  if (url.startsWith("file:")) {
    const file = url.slice("file:".length);
    if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  }
  return createClient({ url, authToken: authToken || undefined });
}

export function createDb(url: string, authToken?: string): DB {
  const client = makeClient(url, authToken);
  return drizzle(client, { schema });
}

const globalForDb = globalThis as unknown as { __db?: DB };

/** Conexão única do aplicativo (reaproveitada entre recarregamentos em desenvolvimento). */
export function getDb(): DB {
  if (!globalForDb.__db) {
    globalForDb.__db = createDb(
      process.env.DATABASE_URL || "file:./data/tjto.db",
      process.env.DATABASE_AUTH_TOKEN,
    );
  }
  return globalForDb.__db;
}

export { schema };
