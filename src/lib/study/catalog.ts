import { and, asc, isNull } from "drizzle-orm";
import type { DB } from "@/db";
import * as s from "@/db/schema";

export type Catalog = {
  disciplines: { id: string; name: string; color: string }[];
  topics: { id: string; disciplineId: string; parentId: string | null; name: string; track: string }[];
  contests: { id: string; name: string; isMain: boolean; board: string | null; boardConfirmed: boolean; isHistoricalReference: boolean }[];
  positions: { id: string; contestId: string; name: string; track: string | null; provisional: boolean }[];
};

/** Listas usadas nos formulários (disciplina → assunto, concurso). */
export async function getCatalog(db: DB): Promise<Catalog> {
  const disciplines = await db
    .select({ id: s.disciplines.id, name: s.disciplines.name, color: s.disciplines.color })
    .from(s.disciplines)
    .where(isNull(s.disciplines.deletedAt))
    .orderBy(asc(s.disciplines.sortOrder), asc(s.disciplines.name));
  const topics = await db
    .select({ id: s.topics.id, disciplineId: s.topics.disciplineId, parentId: s.topics.parentId, name: s.topics.name, track: s.topics.track })
    .from(s.topics)
    .where(isNull(s.topics.deletedAt))
    .orderBy(asc(s.topics.sortOrder), asc(s.topics.name));
  const contests = await db
    .select({ id: s.contests.id, name: s.contests.name, isMain: s.contests.isMain, board: s.contests.board, boardConfirmed: s.contests.boardConfirmed, isHistoricalReference: s.contests.isHistoricalReference })
    .from(s.contests)
    .where(and(isNull(s.contests.deletedAt)))
    .orderBy(asc(s.contests.name));
  const positions = await db
    .select({ id: s.positions.id, contestId: s.positions.contestId, name: s.positions.name, track: s.positions.track, provisional: s.positions.provisional })
    .from(s.positions)
    .where(isNull(s.positions.deletedAt))
    .orderBy(asc(s.positions.name));
  return { disciplines, topics, positions, contests: contests.filter((c) => c.isMain).concat(contests.filter((c) => !c.isMain)) };
}
