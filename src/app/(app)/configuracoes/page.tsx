import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLog } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import {
  DEFAULT_REVIEW_INTERVALS,
  DEFAULT_SESSION_METHOD,
  getAppearance,
  getProfile,
  getSetting,
} from "@/lib/settings";
import { formatDateTime } from "@/lib/dates";
import { AppearanceForm, BackupPanel, IntervalsForm, PasswordForm, ProfileForm } from "./forms";

const ACTIONS: Record<string, string> = {
  create: "Criou",
  update: "Alterou",
  delete: "Excluiu",
  restore: "Restaurou",
  import: "Importou",
};
const ENTITIES: Record<string, string> = {
  settings: "Configuração",
  backup: "Backup",
};
const KEYS: Record<string, string> = {
  perfil_estudos: "perfil de estudos",
  aparencia: "aparência",
  intervalos_revisao: "intervalos de revisão",
  metodologia_sessao: "metodologia por bloco",
  carga_inicial: "configuração inicial",
};

export default async function ConfiguracoesPage() {
  const user = await requireUser();
  const db = getDb();
  const [profile, appearance, intervals, method, history] = await Promise.all([
    getProfile(db),
    getAppearance(db),
    getSetting(db, "intervalos_revisao", DEFAULT_REVIEW_INTERVALS),
    getSetting(db, "metodologia_sessao", DEFAULT_SESSION_METHOD),
    db.select().from(auditLog).orderBy(desc(auditLog.at)).limit(30),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="h-page">Configurações</h1>

      <section className="card">
        <h2 className="mb-4 font-semibold">Perfil de estudos</h2>
        <ProfileForm profile={profile} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 font-semibold">Intervalos de revisão</h2>
          <p className="mb-4 text-sm text-ink-soft">Usados para programar as revisões automáticas quando um assunto é concluído.</p>
          <IntervalsForm days={intervals.map((i) => i.days)} />
        </section>
        <section className="card">
          <h2 className="mb-1 font-semibold">Metodologia sugerida por bloco</h2>
          <p className="mb-3 text-sm text-ink-soft">
            Em blocos de questões, simulado ou revisão, o tempo todo vai para a atividade.
          </p>
          <ul className="space-y-1 text-sm">
            {method.map((m) => (
              <li key={m.label} className="flex justify-between border-b border-line py-1.5 last:border-0">
                <span>{m.label}</span>
                <span className="text-ink-soft">{m.minutes} min</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Aparência</h2>
          <AppearanceForm theme={appearance.theme} />
        </section>
        <section className="card">
          <h2 className="mb-1 font-semibold">Conta</h2>
          <p className="mb-4 text-sm text-ink-soft">
            {user.name} · {user.email}
          </p>
          <PasswordForm />
        </section>
      </div>

      <section className="card">
        <h2 className="mb-1 font-semibold">Backup e restauração</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Baixe uma cópia completa dos seus dados em um arquivo. Para restaurar, envie um arquivo de backup: ele
          substitui todos os dados atuais (sua conta de acesso é mantida).
        </p>
        <BackupPanel />
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Histórico de alterações recentes</h2>
        {history.length === 0 ? (
          <p className="text-sm text-ink-soft">Nenhuma alteração registrada ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-ink-soft">
                  <th className="py-2 pr-4 font-medium">Quando</th>
                  <th className="py-2 pr-4 font-medium">Ação</th>
                  <th className="py-2 font-medium">Registro</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-t border-line">
                    <td className="whitespace-nowrap py-2 pr-4 text-ink-soft">{formatDateTime(h.at)}</td>
                    <td className="py-2 pr-4">{ACTIONS[h.action] ?? h.action}</td>
                    <td className="py-2">
                      {ENTITIES[h.entity] ?? h.entity}{" "}
                      <span className="text-ink-soft">
                        {h.entity === "backup" ? `de ${h.entityId.slice(0, 10).split("-").reverse().join("/")}` : KEYS[h.entityId] ?? h.entityId.slice(0, 40)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
