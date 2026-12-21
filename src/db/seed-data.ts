/**
 * Configuração inicial, a partir do que foi definido no prompt do projeto.
 * Só estrutura e planejamento: nenhum resultado, hora estudada, questão ou valor
 * financeiro é criado aqui. Tudo é editável depois.
 *
 * Idempotente: só roda uma vez (marca "carga_inicial" em settings).
 */
import { eq } from "drizzle-orm";
import type { DB } from "./index";
import * as s from "./schema";
import { newId } from "@/lib/records";
import { DEFAULT_PROFILE, DEFAULT_APPEARANCE, DEFAULT_REVIEW_INTERVALS, DEFAULT_SESSION_METHOD } from "@/lib/settings";

export const SEED_VERSION = 1;

const DISCIPLINES: { name: string; color: string; topics: string[] }[] = [
  { name: "Língua Portuguesa", color: "#2563eb", topics: [] },
  {
    name: "Direito Constitucional",
    color: "#7c3aed",
    topics: [
      "Princípios fundamentais",
      "Direitos e garantias fundamentais",
      "Direitos sociais",
      "Organização do Estado",
      "Administração Pública",
      "Poder Legislativo",
      "Poder Executivo",
      "Poder Judiciário",
      "Funções essenciais à Justiça",
      "Controle de constitucionalidade",
    ],
  },
  {
    name: "Direito Administrativo",
    color: "#0891b2",
    topics: [
      "Princípios administrativos",
      "Organização administrativa",
      "Atos administrativos",
      "Poderes administrativos",
      "Agentes públicos",
      "Responsabilidade civil do Estado",
      "Licitações",
      "Contratos administrativos",
      "Serviços públicos",
      "Controle da Administração Pública",
    ],
  },
  { name: "Direito Civil", color: "#059669", topics: [] },
  {
    name: "Direito Processual Civil",
    color: "#16a34a",
    topics: [
      "Normas fundamentais",
      "Jurisdição",
      "Competência",
      "Sujeitos do processo",
      "Atos processuais",
      "Tutela provisória",
      "Procedimento comum",
      "Provas",
      "Sentença",
      "Recursos",
      "Execução",
    ],
  },
  {
    name: "Direito Penal",
    color: "#dc2626",
    topics: [
      "Aplicação da lei penal",
      "Teoria do crime",
      "Tipicidade",
      "Ilicitude",
      "Culpabilidade",
      "Concurso de pessoas",
      "Penas",
    ],
  },
  {
    name: "Direito Processual Penal",
    color: "#ea580c",
    topics: [
      "Inquérito policial",
      "Ação penal",
      "Provas",
      "Prisões",
      "Medidas cautelares",
      "Procedimentos",
      "Recursos",
    ],
  },
  { name: "Administração Pública", color: "#ca8a04", topics: [] },
  { name: "Legislação Institucional", color: "#9333ea", topics: [] },
  { name: "Informática", color: "#475569", topics: [] },
  { name: "Raciocínio Lógico", color: "#0f766e", topics: [] },
  { name: "Outras disciplinas", color: "#64748b", topics: [] },
];

/** Cronograma-base de 24 h semanais. weekday: 1=segunda … 6=sábado. */
type Block = { label: string; discipline?: string; method?: (typeof s.STUDY_METHODS)[number] };
const Q: Block = { label: "Questões", method: "questoes" };
const d = (discipline: string, label?: string): Block => ({ discipline, label: label ?? discipline });
const WEEK: Record<number, Block[]> = {
  1: [d("Língua Portuguesa", "Português"), d("Direito Constitucional", "Constitucional"), d("Direito Administrativo", "Administrativo"), Q],
  2: [d("Direito Civil", "Civil"), d("Direito Processual Civil", "Processo Civil"), d("Língua Portuguesa", "Português"), d("Legislação Institucional", "Legislação TJTO")],
  3: [d("Direito Penal", "Penal"), d("Direito Processual Penal", "Processo Penal"), d("Direito Administrativo", "Administrativo"), Q],
  4: [d("Direito Constitucional", "Constitucional"), d("Direito Processual Civil", "Processo Civil"), d("Direito Civil", "Civil"), d("Legislação Institucional", "Legislação TJTO")],
  5: [d("Língua Portuguesa", "Português"), d("Administração Pública", "Administração"), d("Direito Penal", "Penal"), Q],
  6: [
    d("Direito Processual Penal", "Processo Penal"),
    d("Direito Processual Civil", "Processo Civil"),
    { label: "Caderno de erros", method: "revisao" },
    { label: "Simulado/questões", method: "simulado" },
  ],
};

const LAWS = [
  "Constituição Federal",
  "Constituição do Estado do Tocantins",
  "Código Civil",
  "Código de Processo Civil",
  "Código Penal",
  "Código de Processo Penal",
  "Lei de Licitações e Contratos (Lei nº 14.133/2021)",
  "Regime Jurídico dos Servidores Públicos Civis do Estado do Tocantins",
  "Regimento Interno do TJTO",
  "Código de Ética do Poder Judiciário do Tocantins",
];

const EXPENSE_CATEGORIES: Record<(typeof s.EXPENSE_GROUPS)[number], string[]> = {
  marketing: [
    "Tráfego pago",
    "Anúncios",
    "Impulsionamentos",
    "Viagens de prospecção",
    "Alimentação em viagens de trabalho",
    "Hospedagem",
    "Combustível",
    "Parcerias e divulgações",
    "Influenciadores",
  ],
  estrutura: [
    "Aluguel",
    "Internet",
    "Energia",
    "Materiais de escritório",
    "Equipamentos",
    "Softwares e ferramentas",
    "Assinaturas",
    "Serviços terceirizados",
  ],
  clientes: [
    "Guias de contribuição previdenciária pagas pelo escritório",
    "Deslocamentos",
    "Emissão de documentos",
    "Taxas",
    "Outros custos operacionais",
  ],
};

export async function seedInitial(db: DB): Promise<{ seeded: boolean }> {
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, "carga_inicial"));
  if (done) return { seeded: false };

  await db.transaction(async (tx) => {
    const setting = (key: string, value: unknown) => tx.insert(s.settings).values({ key, value });
    await setting("perfil_estudos", DEFAULT_PROFILE);
    await setting("aparencia", DEFAULT_APPEARANCE);
    await setting("intervalos_revisao", DEFAULT_REVIEW_INTERVALS);
    await setting("metodologia_sessao", DEFAULT_SESSION_METHOD);

    // Disciplinas e assuntos (referência editável — não é o programa do próximo edital)
    const discId: Record<string, string> = {};
    for (const [i, disc] of DISCIPLINES.entries()) {
      const id = newId();
      discId[disc.name] = id;
      await tx.insert(s.disciplines).values({ id, name: disc.name, color: disc.color, sortOrder: i });
      for (const [j, name] of disc.topics.entries()) {
        await tx.insert(s.topics).values({ id: newId(), disciplineId: id, name, track: "ambos", sortOrder: j });
      }
    }

    // Concurso principal (próximo TJTO) — situação informada, a confirmar oficialmente
    const tjto = newId();
    await tx.insert(s.contests).values({
      id: tjto,
      name: "TJTO — próximo concurso de servidores",
      institution: "Tribunal de Justiça do Estado do Tocantins",
      board: null,
      boardConfirmed: false,
      situation:
        "Concurso autorizado; comissão de planejamento formada; contratação da banca em andamento. Cargos, especialidades e conteúdo sujeitos a confirmação oficial.",
      phase: "pre_edital",
      isMain: true,
      notes:
        "Situação inicial informada pela usuária. Confirmar no portal do TJTO e no Diário da Justiça. Não presumir banca, conteúdo ou formato do concurso de 2022.",
    });
    await tx.insert(s.positions).values([
      {
        id: newId(),
        contestId: tjto,
        name: "Técnico Judiciário",
        track: "tecnico",
        specialty: "A confirmar no edital",
        provisional: true,
        notes: "Referência histórica inicial: edital de 2022 — Apoio Judiciário e Administrativo.",
      },
      {
        id: newId(),
        contestId: tjto,
        name: "Analista Judiciário",
        track: "analista",
        specialty: "A confirmar no edital (trilha provisória de aprofundamento jurídico)",
        provisional: true,
        notes:
          "Especialidade, requisitos e conteúdo definitivos dependem do edital. Não confundir com o cargo de Contador/Distribuidor do edital de 2022.",
      },
    ]);

    // Referência histórica: edital de 2022 (somente as disciplinas indicadas no prompt)
    const ref = newId();
    await tx.insert(s.contests).values({
      id: ref,
      name: "TJTO 2022 — referência histórica",
      institution: "Tribunal de Justiça do Estado do Tocantins",
      board: "FGV",
      boardConfirmed: true,
      situation: "Concurso anterior, usado apenas como referência histórica.",
      phase: "pos_edital",
      isHistoricalReference: true,
      referenceYear: 2022,
      notes:
        "Conteúdo programático detalhado deve ser importado do PDF oficial do edital (etapa 4). A FGV não está confirmada para o próximo concurso.",
    });
    const refPos = newId();
    await tx.insert(s.positions).values({
      id: refPos,
      contestId: ref,
      name: "Técnico Judiciário",
      track: "tecnico",
      specialty: "Apoio Judiciário e Administrativo",
      provisional: false,
    });
    const refDisc: [string, string | undefined][] = [
      ["Língua Portuguesa", "Língua Portuguesa"],
      ["Legislação Específica", "Legislação Institucional"],
      ["Noções de Direito Constitucional", "Direito Constitucional"],
      ["Noções de Direito Administrativo", "Direito Administrativo"],
      ["Noções de Direito Civil", "Direito Civil"],
      ["Noções de Direito Processual Civil", "Direito Processual Civil"],
      ["Noções de Direito Penal", "Direito Penal"],
      ["Noções de Direito Processual Penal", "Direito Processual Penal"],
      ["Noções de Administração", "Administração Pública"],
    ];
    for (const [i, [text, disc]] of refDisc.entries()) {
      await tx.insert(s.syllabusItems).values({
        id: newId(),
        contestId: ref,
        positionId: refPos,
        disciplineId: disc ? discId[disc] : null,
        text,
        sortOrder: i,
      });
    }

    // Cronograma-base
    for (const [wd, blocks] of Object.entries(WEEK)) {
      for (const [slot, b] of blocks.entries()) {
        await tx.insert(s.scheduleTemplateBlocks).values({
          id: newId(),
          weekday: Number(wd),
          slot: slot + 1,
          disciplineId: b.discipline ? discId[b.discipline] : null,
          label: b.label,
          method: b.method ?? null,
          durationMin: 60,
          track: "ambos",
        });
      }
    }

    // Metas iniciais
    await tx.insert(s.goals).values([
      { id: newId(), period: "diaria", metric: "horas", target: 4, label: "Estudar 4 horas por dia" },
      { id: newId(), period: "semanal", metric: "horas", target: 24, label: "Estudar 24 horas por semana" },
      { id: newId(), period: "mensal", metric: "horas", target: 96, label: "Estudar 96 horas por mês" },
      { id: newId(), period: "semanal", metric: "questoes", target: 300, label: "Resolver 300 questões por semana" },
    ]);

    // Plano dos 3 primeiros meses
    await tx.insert(s.planPhases).values([
      {
        id: newId(),
        title: "Mês 1 — Construção da base",
        sortOrder: 1,
        objectives: [
          "Conhecer os conteúdos",
          "Iniciar as disciplinas",
          "Criar o caderno de erros",
          "Estabelecer revisões",
          "Meta inicial de 300 questões por semana",
        ],
      },
      {
        id: newId(),
        title: "Mês 2 — Consolidação",
        sortOrder: 2,
        objectives: [
          "Aprofundar conteúdos",
          "Aumentar a resolução de questões conforme o desempenho",
          "Revisar os conteúdos do primeiro mês",
          "Identificar dificuldades",
        ],
      },
      {
        id: newId(),
        title: "Mês 3 — Aperfeiçoamento",
        sortOrder: 3,
        objectives: ["Intensificar questões", "Realizar simulados", "Revisar legislação", "Treinar discursivas", "Comparar resultados"],
      },
    ]);

    // Legislação (exigência depende do edital → requiredByEdital = null)
    const lawDisc: Record<string, string> = {
      "Constituição Federal": "Direito Constitucional",
      "Código Civil": "Direito Civil",
      "Código de Processo Civil": "Direito Processual Civil",
      "Código Penal": "Direito Penal",
      "Código de Processo Penal": "Direito Processual Penal",
      "Lei de Licitações e Contratos (Lei nº 14.133/2021)": "Direito Administrativo",
    };
    for (const name of LAWS) {
      await tx.insert(s.laws).values({
        id: newId(),
        name,
        disciplineId: discId[lawDisc[name] ?? "Legislação Institucional"],
        requiredByEdital: null,
      });
    }

    // Categorias de despesas do escritório
    for (const [group, names] of Object.entries(EXPENSE_CATEGORIES)) {
      for (const [i, name] of names.entries()) {
        await tx.insert(s.expenseCategories).values({
          id: newId(),
          group: group as (typeof s.EXPENSE_GROUPS)[number],
          name,
          sortOrder: i,
        });
      }
    }

    await setting("carga_inicial", { version: SEED_VERSION, at: new Date().toISOString() });
  });

  return { seeded: true };
}
