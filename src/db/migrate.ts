import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb } from "./index";
import { loadEnv } from "./env";

loadEnv();

async function main() {
  const db = createDb(process.env.DATABASE_URL || "file:./data/tjto.db", process.env.DATABASE_AUTH_TOKEN);
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Banco de dados atualizado.");
}

main().catch((e) => {
  console.error("Falha ao migrar o banco:", e);
  process.exit(1);
});
