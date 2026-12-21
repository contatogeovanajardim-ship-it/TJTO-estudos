/** Cartão de indicador: número grande, título objetivo, detalhe e variação. */
export function Stat({
  label,
  value,
  detail,
  trend,
  empty,
}: {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  trend?: { text: string; dir: "up" | "down" | "flat" } | null;
  empty?: boolean;
}) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <div className="text-xs font-medium text-ink-soft">{label}</div>
      <div className={`text-2xl font-semibold tracking-tight tabular-nums ${empty ? "text-ink-soft" : ""}`}>{value}</div>
      {(detail || trend) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
          {trend && (
            <span className={trend.dir === "up" ? "text-ok" : trend.dir === "down" ? "text-bad" : ""}>
              {trend.dir === "up" ? "▲" : trend.dir === "down" ? "▼" : "■"} {trend.text}
            </span>
          )}
          {detail}
        </div>
      )}
    </div>
  );
}

export function StatGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">{title}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{children}</div>
    </section>
  );
}
