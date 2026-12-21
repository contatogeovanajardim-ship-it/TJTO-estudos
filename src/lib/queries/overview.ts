import { count, eq, and, isNull, asc, type SQL } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { DB } from "@/db";
import * as s from "@/db/schema";

export async function getOverview(db: DB) {
  const n = async (table: SQLiteTable, where?: SQL) => {
    const [{ c }] = await db.select({ c: count() }).from(table).where(where);
    return c;
  };
  const [mainContest] = await db
    .select()
    .from(s.contests)
    .where(and(eq(s.contests.isMain, true), isNull(s.contests.deletedAt)));
  const mainPositions = mainContest
    ? await db
        .select()
        .from(s.positions)
        .where(and(eq(s.positions.contestId, mainContest.id), isNull(s.positions.deletedAt)))
        .orderBy(asc(s.positions.name))
    : [];
  return {
    mainContest,
    mainPositions,
    counts: {
      disciplinas: await n(s.disciplines, isNull(s.disciplines.deletedAt)),
      assuntos: await n(s.topics, isNull(s.topics.deletedAt)),
      blocos: await n(s.scheduleTemplateBlocks, isNull(s.scheduleTemplateBlocks.deletedAt)),
      metas: await n(s.goals, isNull(s.goals.deletedAt)),
      leis: await n(s.laws, isNull(s.laws.deletedAt)),
      concursos: await n(s.contests, isNull(s.contests.deletedAt)),
      sessoes: await n(s.studySessions, isNull(s.studySessions.deletedAt)),
      questoes: await n(s.questionLogs, isNull(s.questionLogs.deletedAt)),
      categoriasDespesa: await n(s.expenseCategories, isNull(s.expenseCategories.deletedAt)),
    },
  };
}
