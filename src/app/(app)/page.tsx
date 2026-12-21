import Link from "next/link";
import { getDb } from "@/db";
import { getProfile } from "@/lib/settings";
import { getOverview } from "@/lib/queries/overview";
import { WEEKDAYS, formatBR, todayISO } from "@/lib/dates";

const STAGES = [
  { n: 1, title: "Estrutura", items: "Arquitetura, banco de dados, login, navegação, configurações, backup" },
  { n: 2, title: "Gestão de estudos", items: "Dashboard, cronograma, disciplinas, cronômetro, calendário" },
  { n: 3, title: "Desempenho", items: "Questões, caderno de erros, revisões, metas, simulados, relatórios" },
  { n: 4, title: "TJTO", items: "Trilhas, núcleo comum, legislação, jurisprudência, editais, radar, discursivas" },
  { n: 5, title: "Escritório", items: "Clientes, atendimentos, serviços, salário-maternidade, financeiro" },
  { n: 6, title: "Aperfeiçoamento", items: "Diagnóstico inteligente, exportações, ajustes visuais, testes finais" },
];
const CURRENT_STAGE = 1;

export default async function InicioPage() {
  const db = getDb();
  const [profile, ov] = await Promise.all([getProfile(db), getOverview(db)]);
  const restDays = profile.restDays.map((d) => WEEKDAYS[d]).join(", ") || "nenhum";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-ink-soft">Hoje, {formatBR(todayISO())}</p>
        <h1 className="h-page">Início</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          A estrutura da plataforma está pronta. O dashboard com horas, questões e revisões chega na etapa 2 e só vai
          mostrar números que vierem dos seus registros.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card">
          <div className="label">Perfil de estudos</div>
          <div className="text-3xl font-semibold">{profile.weeklyHours} h<span className="text-base font-normal text-ink-soft">/semana</span></div>
          <p className="mt-2 text-sm text-ink-soft">
            {profile.dailyHours} h por dia · {profile.daysPerWeek} dias · descanso: {restDays}
            <br />Meta mensal: {profile.monthlyHours} h · Fase: {profile.phase === "pre_edital" ? "pré-edital" : "pós-edital"}
          </p>
        </div>
        <div className="card md:col-span-2">
          <div className="label">Concurso principal</div>
          {ov.mainContest ? (
            <>
              <div className="font-medium">{ov.mainContest.name}</div>
              <p className="mt-1 text-sm text-ink-soft">{ov.mainContest.situation}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="badge">Banca: {ov.mainContest.boardConfirmed ? ov.mainContest.board : "não confirmada"}</span>
                <span className="badge">
                  Prova: {ov.mainContest.examDate && ov.mainContest.examDateOfficial ? formatBR(ov.mainContest.examDate) : "sem data oficial"}
                </span>
                {ov.mainPositions.map((p) => (
                  <span key={p.id} className="badge">
                    {p.name}
                    {p.provisional ? " (provisório)" : ""}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Nenhum concurso principal cadastrado.</p>
          )}
        </div>
      </div>

      <div className="card">
        <div className="label mb-3">O que já está cadastrado</div>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          {[
            ["Disciplinas", ov.counts.disciplinas],
            ["Assuntos", ov.counts.assuntos],
            ["Blocos do cronograma-base", ov.counts.blocos],
            ["Metas", ov.counts.metas],
            ["Normas (lei seca)", ov.counts.leis],
            ["Concursos", ov.counts.concursos],
            ["Sessões de estudo", ov.counts.sessoes],
            ["Registros de questões", ov.counts.questoes],
          ].map(([label, value]) => (
            <div key={label as string}>
              <dt className="text-ink-soft">{label}</dt>
              <dd className="text-xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-ink-soft">
          Disciplinas, assuntos, cronograma, metas e normas vêm do seu planejamento e são editáveis. Sessões e questões
          começam em zero: nada foi inventado.
        </p>
      </div>

      <div className="card">
        <div className="label mb-3">Etapas de desenvolvimento</div>
        <ol className="space-y-2">
          {STAGES.map((st) => (
            <li key={st.n} className="flex gap-3 text-sm">
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  st.n < CURRENT_STAGE ? "bg-ok text-white" : st.n === CURRENT_STAGE ? "bg-accent text-white dark:text-[#0f1720]" : "bg-muted text-ink-soft"
                }`}
              >
                {st.n}
              </span>
              <span>
                <span className="font-medium">{st.title}</span>
                {st.n === CURRENT_STAGE && <span className="badge ml-2">atual</span>}
                <span className="block text-ink-soft">{st.items}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link href="/configuracoes" className="btn-ghost mt-4">Ajustar configurações</Link>
      </div>
    </div>
  );
}
