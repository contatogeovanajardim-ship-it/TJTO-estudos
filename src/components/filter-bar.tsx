import Link from "next/link";

/** Barra de filtros por URL (GET): funciona sem JavaScript e pode ser salva nos favoritos. */
export function FilterBar({ action, children, clearHref }: { action: string; children: React.ReactNode; clearHref?: string }) {
  return (
    <form className="card flex flex-wrap items-end gap-3 p-3" action={action} aria-label="Filtros">
      {children}
      <button className="btn-ghost">Aplicar</button>
      {clearHref && <Link href={clearHref} className="text-sm text-ink-soft underline">Limpar filtros</Link>}
    </form>
  );
}

export function FilterSelect({ name, label, value, options }: { name: string; label: string; value: string; options: (readonly [string, string])[] }) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <select name={name} className="select" defaultValue={value}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function FilterInput({ name, label, value, type = "text", placeholder }: { name: string; label: string; value?: string; type?: string; placeholder?: string }) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <input name={name} type={type} className="input" defaultValue={value ?? ""} placeholder={placeholder} />
    </label>
  );
}
