import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { isISODate, todayISO } from "@/lib/dates";
import { getReport, reportCsv } from "@/lib/study/reports";

export const dynamic = "force-dynamic";

/** Exporta o relatório do período em CSV (abre no Excel). */
export async function GET(req: Request) {
  await requireUser();
  const u = new URL(req.url);
  const from = u.searchParams.get("de") ?? "", to = u.searchParams.get("ate") ?? "";
  if (!isISODate(from) || !isISODate(to) || to < from) return Response.json({ error: "Período inválido." }, { status: 400 });
  const rep = await getReport(getDb(), { from, to }, todayISO());
  return new Response(reportCsv(rep), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="relatorio-${from}-a-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
