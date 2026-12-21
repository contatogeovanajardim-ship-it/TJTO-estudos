import { createDb } from "./index";
import { loadEnv } from "./env";
import { seedInitial } from "./seed-data";

loadEnv();

const db = createDb(process.env.DATABASE_URL || "file:./data/tjto.db", process.env.DATABASE_AUTH_TOKEN);

seedInitial(db)
  .then((r) => console.log(r.seeded ? "Configuração inicial criada." : "Configuração inicial já existia; nada alterado."))
  .catch((e) => {
    console.error("Falha na configuração inicial:", e);
    process.exit(1);
  });
