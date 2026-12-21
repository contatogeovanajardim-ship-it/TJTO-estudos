import { notFound } from "next/navigation";
import { findNav } from "@/lib/nav";
import { Icon } from "@/components/icon";

export default async function ModulePlaceholder({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const item = findNav("/" + slug.join("/"));
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <h1 className="h-page flex items-center gap-2">
        <Icon name={item.icon} size={22} strokeWidth={1.8} /> {item.label}
      </h1>
      <div className="card max-w-2xl">
        <span className="badge mb-3">Etapa {item.stage}</span>
        <p className="text-sm">{item.description}</p>
        <p className="mt-3 text-sm text-ink-soft">
          Este módulo será construído na etapa {item.stage}. A estrutura do banco de dados dele já existe, então nada
          precisará ser refeito.
        </p>
      </div>
    </div>
  );
}
