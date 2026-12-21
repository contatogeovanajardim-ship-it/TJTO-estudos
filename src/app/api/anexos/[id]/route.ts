import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { getAttachment } from "@/lib/study/errorbook";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const a = await getAttachment(getDb(), id);
  if (!a) return Response.json({ error: "Anexo não encontrado." }, { status: 404 });
  return new Response(Buffer.from(a.data, "base64"), {
    headers: {
      "Content-Type": a.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(a.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
