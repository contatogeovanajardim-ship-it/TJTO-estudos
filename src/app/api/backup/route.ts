import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { exportAll, importAll, parseBackup } from "@/lib/backup";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** Baixa o backup completo em JSON. */
export async function GET() {
  await requireUser();
  const backup = await exportAll(getDb());
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-tjto-estudos-${todayISO()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Restaura um backup (substitui todos os dados, menos a conta de acesso). */
export async function POST(req: Request) {
  await requireUser();
  try {
    const form = await req.formData();
    if (form.get("confirmacao") !== "SUBSTITUIR") {
      return NextResponse.json({ erro: "Confirmação ausente. Digite SUBSTITUIR para continuar." }, { status: 400 });
    }
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ erro: "Selecione o arquivo de backup (.json)." }, { status: 400 });
    }
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ erro: "Arquivo maior que 50 MB." }, { status: 400 });
    }
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      return NextResponse.json({ erro: "O arquivo não é um JSON válido." }, { status: 400 });
    }
    const counts = await importAll(getDb(), parseBackup(raw));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return NextResponse.json({ ok: true, total });
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : "Falha ao importar." }, { status: 400 });
  }
}
