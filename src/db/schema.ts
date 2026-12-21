/**
 * Modelo de dados da plataforma.
 *
 * Convenções:
 * - IDs: texto UUID (gerado no servidor).
 * - Datas de calendário: texto "AAAA-MM-DD" (fuso de Brasília). Exibição em DD/MM/AAAA.
 * - Horários: texto "HH:MM" (24 h).
 * - Instantes (criação, início de sessão etc.): inteiro em milissegundos (UTC).
 * - Dinheiro: inteiro em centavos de real.
 * - Exclusão: "deletedAt" (exclusão lógica). Nada é apagado de verdade; o histórico
 *   de alterações fica em audit_log.
 * - Sistema de um único dono (uma conta). Por isso as tabelas não têm user_id.
 */
import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const createdAt = () =>
  integer("created_at", { mode: "number" }).notNull().default(sql`(unixepoch('subsec') * 1000)`);
const updatedAt = () =>
  integer("updated_at", { mode: "number" }).notNull().default(sql`(unixepoch('subsec') * 1000)`);
const deletedAt = () => integer("deleted_at", { mode: "number" });
const meta = () => ({ createdAt: createdAt(), updatedAt: updatedAt(), deletedAt: deletedAt() });

// ───────────────────────────── Núcleo ─────────────────────────────

export const users = sqliteTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

/** Configurações chave → valor (JSON). Ex.: "perfil_estudos", "aparencia". */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: updatedAt(),
});

/** Histórico de alterações importantes (criação, edição, exclusão, restauração). */
export const auditLog = sqliteTable(
  "audit_log",
  {
    id: id(),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action", { enum: ["create", "update", "delete", "restore", "import"] }).notNull(),
    before: text("before", { mode: "json" }),
    after: text("after", { mode: "json" }),
    at: createdAt(),
  },
  (t) => [index("audit_entity_idx").on(t.entity, t.entityId)],
);

/** Anexos (comprovantes, PDFs de correção, imagens de questões, editais). */
export const attachments = sqliteTable(
  "attachments",
  {
    id: id(),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    data: text("data").notNull(), // base64; trocar por armazenamento de objetos se crescer
    ...meta(),
  },
  (t) => [index("attachments_entity_idx").on(t.entity, t.entityId)],
);

// ───────────────────────── Estudos: conteúdo ─────────────────────────

export const TRACKS = ["tecnico", "analista", "ambos"] as const;
export const TOPIC_STATUS = ["nao_estudado", "em_andamento", "estudado", "em_revisao", "dominado"] as const;
export const MASTERY = ["nao_lembro", "lembro_parcialmente", "lembro_bem", "dominio_completo"] as const;

export const disciplines = sqliteTable("disciplines", {
  id: id(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#64748b"),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes"),
  ...meta(),
});

/** Assuntos e subassuntos (parentId aponta para o assunto-pai). */
export const topics = sqliteTable(
  "topics",
  {
    id: id(),
    disciplineId: text("discipline_id").notNull().references(() => disciplines.id),
    parentId: text("parent_id").references((): AnySQLiteColumn => topics.id),
    name: text("name").notNull(),
    track: text("track", { enum: TRACKS }).notNull().default("ambos"),
    status: text("status", { enum: TOPIC_STATUS }).notNull().default("nao_estudado"),
    mastery: text("mastery", { enum: MASTERY }),
    firstStudiedOn: text("first_studied_on"),
    priority: integer("priority").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("topics_discipline_idx").on(t.disciplineId)],
);

// ───────────────────────── Concursos e editais ─────────────────────────

export const contests = sqliteTable("contests", {
  id: id(),
  name: text("name").notNull(),
  institution: text("institution"),
  board: text("board"), // banca
  boardConfirmed: integer("board_confirmed", { mode: "boolean" }).notNull().default(false),
  situation: text("situation"), // texto livre: "autorizado", "edital publicado"…
  phase: text("phase", { enum: ["pre_edital", "pos_edital"] }).notNull().default("pre_edital"),
  isMain: integer("is_main", { mode: "boolean" }).notNull().default(false),
  isHistoricalReference: integer("is_historical_reference", { mode: "boolean" }).notNull().default(false),
  referenceYear: integer("reference_year"),
  registrationStart: text("registration_start"),
  registrationEnd: text("registration_end"),
  examDate: text("exam_date"),
  examDateOfficial: integer("exam_date_official", { mode: "boolean" }).notNull().default(false),
  notes: text("notes"),
  ...meta(),
});

/** Cargos/trilhas de um concurso (Técnico, Analista…). */
export const positions = sqliteTable("positions", {
  id: id(),
  contestId: text("contest_id").notNull().references(() => contests.id),
  name: text("name").notNull(),
  track: text("track", { enum: ["tecnico", "analista"] }),
  specialty: text("specialty"),
  education: text("education"),
  requirements: text("requirements"),
  questionsCount: integer("questions_count"),
  stages: text("stages"),
  provisional: integer("provisional", { mode: "boolean" }).notNull().default(true),
  notes: text("notes"),
  ...meta(),
});

/** Itens do conteúdo programático, vinculados à biblioteca de assuntos. */
export const syllabusItems = sqliteTable(
  "syllabus_items",
  {
    id: id(),
    contestId: text("contest_id").notNull().references(() => contests.id),
    positionId: text("position_id").references(() => positions.id),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    text: text("text").notNull(),
    weight: real("weight"),
    questionsCount: integer("questions_count"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...meta(),
  },
  (t) => [index("syllabus_contest_idx").on(t.contestId)],
);

/** Edital importado (PDF) aguardando ou após confirmação. */
export const editalImports = sqliteTable("edital_imports", {
  id: id(),
  contestId: text("contest_id").references(() => contests.id),
  attachmentId: text("attachment_id").references(() => attachments.id),
  extracted: text("extracted", { mode: "json" }), // estrutura extraída para revisão
  status: text("status", { enum: ["rascunho", "confirmado", "descartado"] }).notNull().default("rascunho"),
  ...meta(),
});

// ───────────────────────── Planejamento e sessões ─────────────────────────

export const STUDY_METHODS = [
  "pdf",
  "videoaula",
  "lei_seca",
  "doutrina",
  "jurisprudencia",
  "questoes",
  "revisao",
  "simulado",
  "discursiva",
] as const;
export const ACTIVITY_STATUS = ["nao_iniciado", "em_andamento", "concluido", "nao_realizado", "reprogramado"] as const;

/** Modelo semanal do ciclo (cronograma-base de 24 h). weekday: 0=domingo … 6=sábado. */
export const scheduleTemplateBlocks = sqliteTable("schedule_template_blocks", {
  id: id(),
  weekday: integer("weekday").notNull(),
  slot: integer("slot").notNull(),
  disciplineId: text("discipline_id").references(() => disciplines.id),
  label: text("label").notNull(),
  method: text("method", { enum: STUDY_METHODS }),
  startTime: text("start_time"),
  durationMin: integer("duration_min").notNull().default(60),
  track: text("track", { enum: TRACKS }).notNull().default("ambos"),
  ...meta(),
});

/** Atividade planejada. Reprogramar cria uma nova atividade e marca a original como "reprogramado". */
export const activities = sqliteTable(
  "activities",
  {
    id: id(),
    date: text("date").notNull(),
    startTime: text("start_time"),
    endTime: text("end_time"),
    plannedMin: integer("planned_min").notNull().default(0),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    subtopic: text("subtopic"),
    contestId: text("contest_id").references(() => contests.id),
    track: text("track", { enum: TRACKS }).notNull().default("ambos"),
    method: text("method", { enum: STUDY_METHODS }),
    priority: integer("priority").notNull().default(0),
    status: text("status", { enum: ACTIVITY_STATUS }).notNull().default("nao_iniciado"),
    rescheduledFromId: text("rescheduled_from_id").references((): AnySQLiteColumn => activities.id),
    templateBlockId: text("template_block_id").references(() => scheduleTemplateBlocks.id),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("activities_date_idx").on(t.date)],
);

/**
 * Sessão de estudo realizada (cronômetro ou lançamento manual).
 * É a ÚNICA fonte de "tempo efetivamente estudado": o tempo realizado de uma
 * atividade é a soma das sessões vinculadas a ela, evitando contagem dupla.
 */
export const studySessions = sqliteTable(
  "study_sessions",
  {
    id: id(),
    date: text("date").notNull(),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at").notNull(),
    durationSec: integer("duration_sec").notNull(),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    subtopic: text("subtopic"),
    contestId: text("contest_id").references(() => contests.id),
    track: text("track", { enum: TRACKS }).notNull().default("ambos"),
    method: text("method", { enum: STUDY_METHODS }),
    activityId: text("activity_id").references(() => activities.id),
    source: text("source", { enum: ["cronometro", "manual"] }).notNull().default("manual"),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("sessions_date_idx").on(t.date)],
);

/** Cronômetro em andamento (no máximo 1), salvo no servidor para sobreviver a recarregamentos. */
export const activeTimer = sqliteTable("active_timer", {
  id: text("id").primaryKey().default("atual"),
  startedAt: integer("started_at").notNull(),
  accumulatedSec: integer("accumulated_sec").notNull().default(0),
  runningSince: integer("running_since"), // null = pausado
  payload: text("payload", { mode: "json" }).notNull(), // disciplina, assunto, método…
});

// ───────────────────────── Desempenho ─────────────────────────

export const questionLogs = sqliteTable(
  "question_logs",
  {
    id: id(),
    date: text("date").notNull(),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    board: text("board"),
    contestId: text("contest_id").references(() => contests.id),
    track: text("track", { enum: TRACKS }).notNull().default("ambos"),
    platform: text("platform"),
    total: integer("total").notNull(),
    correct: integer("correct").notNull(),
    wrong: integer("wrong").notNull(),
    timeMin: integer("time_min"),
    mockExamId: text("mock_exam_id").references((): AnySQLiteColumn => mockExams.id),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("qlogs_date_idx").on(t.date)],
);

export const ERROR_REASONS = [
  "nao_sabia",
  "esqueci",
  "interpretei_errado",
  "confundi_conceitos",
  "desatencao",
  "erro_lei",
  "jurisprudencia",
  "pegadinha",
] as const;

/** Caderno de erros. Não soma no total de questões (isso vem de question_logs). */
export const errorEntries = sqliteTable(
  "error_entries",
  {
    id: id(),
    date: text("date").notNull(),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    subtopic: text("subtopic"),
    board: text("board"),
    contestId: text("contest_id").references(() => contests.id),
    track: text("track", { enum: TRACKS }).notNull().default("ambos"),
    questionRef: text("question_ref"),
    statement: text("statement"),
    markedAnswer: text("marked_answer"),
    correctAnswer: text("correct_answer"),
    explanation: text("explanation"),
    legalBasis: text("legal_basis"),
    article: text("article"),
    caseLaw: text("case_law"),
    personalNote: text("personal_note"),
    link: text("link"),
    reason: text("reason", { enum: ERROR_REASONS }),
    reviewed: integer("reviewed", { mode: "boolean" }).notNull().default(false),
    recurrences: integer("recurrences").notNull().default(0),
    questionLogId: text("question_log_id").references(() => questionLogs.id),
    mockExamId: text("mock_exam_id").references((): AnySQLiteColumn => mockExams.id),
    ...meta(),
  },
  (t) => [index("errors_topic_idx").on(t.topicId)],
);

export const REVIEW_STATUS = ["pendente", "concluida", "reagendada", "cancelada"] as const;

/** Revisões programadas. "Atrasada" é calculado (pendente e data < hoje). */
export const reviews = sqliteTable(
  "reviews",
  {
    id: id(),
    disciplineId: text("discipline_id").references(() => disciplines.id),
    topicId: text("topic_id").references(() => topics.id),
    originalStudyDate: text("original_study_date"),
    dueDate: text("due_date").notNull(),
    intervalLabel: text("interval_label"), // "24h", "7d", "15d", "30d", "personalizado"
    kind: text("kind"),
    timeMin: integer("time_min"),
    mastery: text("mastery", { enum: MASTERY }),
    status: text("status", { enum: REVIEW_STATUS }).notNull().default("pendente"),
    doneOn: text("done_on"),
    sourceErrorId: text("source_error_id").references(() => errorEntries.id),
    rescheduledFromId: text("rescheduled_from_id").references((): AnySQLiteColumn => reviews.id),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("reviews_due_idx").on(t.dueDate)],
);

export const GOAL_METRICS = [
  "horas",
  "questoes",
  "revisoes",
  "assuntos_estudados",
  "assuntos_concluidos",
  "percentual_acertos",
  "disciplinas_estudadas",
] as const;

export const goals = sqliteTable("goals", {
  id: id(),
  period: text("period", { enum: ["diaria", "semanal", "mensal"] }).notNull(),
  metric: text("metric", { enum: GOAL_METRICS }).notNull(),
  target: real("target").notNull(),
  label: text("label"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  validFrom: text("valid_from"),
  validTo: text("valid_to"),
  ...meta(),
});

/** Fases do plano (ex.: Mês 1 — Construção da base). */
export const planPhases = sqliteTable("plan_phases", {
  id: id(),
  title: text("title").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  startDate: text("start_date"),
  endDate: text("end_date"),
  objectives: text("objectives", { mode: "json" }).$type<string[]>().notNull(),
  notes: text("notes"),
  ...meta(),
});

export const mockExams = sqliteTable("mock_exams", {
  id: id(),
  name: text("name").notNull(),
  contestId: text("contest_id").references(() => contests.id),
  positionId: text("position_id").references(() => positions.id),
  board: text("board"),
  date: text("date").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  correct: integer("correct").notNull(),
  wrong: integer("wrong").notNull(),
  score: real("score"),
  durationMin: integer("duration_min"),
  timeUsedMin: integer("time_used_min"),
  distribution: text("distribution", { mode: "json" }), // [{disciplineId, questions, correct}]
  isTemplate: integer("is_template", { mode: "boolean" }).notNull().default(false),
  notes: text("notes"),
  ...meta(),
});

// ───────────────────────── Legislação, jurisprudência, discursivas ─────────────────────────

export const laws = sqliteTable("laws", {
  id: id(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  disciplineId: text("discipline_id").references(() => disciplines.id),
  totalArticles: integer("total_articles"),
  requiredByEdital: integer("required_by_edital", { mode: "boolean" }), // null = ainda não se sabe
  lastReadOn: text("last_read_on"),
  legislativeChanges: text("legislative_changes"),
  sourceUrl: text("source_url"),
  notes: text("notes"),
  ...meta(),
});

export const lawArticles = sqliteTable(
  "law_articles",
  {
    id: id(),
    lawId: text("law_id").notNull().references(() => laws.id),
    label: text("label").notNull(), // "Art. 5º", "Arts. 37 a 41"
    status: text("status", { enum: ["pendente", "estudado", "revisado"] }).notNull().default("pendente"),
    difficult: integer("difficult", { mode: "boolean" }).notNull().default(false),
    reviewCount: integer("review_count").notNull().default(0),
    lastReadOn: text("last_read_on"),
    mastery: integer("mastery"), // 0–100
    notes: text("notes"),
    ...meta(),
  },
  (t) => [index("law_articles_law_idx").on(t.lawId)],
);

export const caseLaw = sqliteTable("case_law", {
  id: id(),
  kind: text("kind", {
    enum: ["sumula_vinculante", "sumula_stf", "sumula_stj", "repercussao_geral", "repetitivo", "informativo", "precedente"],
  }).notNull(),
  court: text("court").notNull(),
  theme: text("theme").notNull(),
  identifier: text("identifier").notNull(),
  thesis: text("thesis").notNull(),
  judgedOn: text("judged_on"),
  publishedOn: text("published_on"),
  rapporteur: text("rapporteur"),
  disciplineId: text("discipline_id").references(() => disciplines.id),
  relatedLaw: text("related_law"),
  importance: integer("importance").notNull().default(2), // 1 baixa … 3 alta
  sourceUrl: text("source_url").notNull(), // obrigatório: referência verificável
  sourceCheckedOn: text("source_checked_on"),
  studyStatus: text("study_status", { enum: ["pendente", "estudado", "revisado"] }).notNull().default("pendente"),
  reviewOn: text("review_on"),
  ...meta(),
});

export const essays = sqliteTable("essays", {
  id: id(),
  theme: text("theme").notNull(),
  disciplineId: text("discipline_id").references(() => disciplines.id),
  date: text("date").notNull(),
  body: text("body"),
  lines: integer("lines"),
  timeMin: integer("time_min"),
  score: real("score"),
  maxScore: real("max_score"),
  criteria: text("criteria"),
  grammarErrors: text("grammar_errors"),
  legalErrors: text("legal_errors"),
  improvements: text("improvements"),
  correctionSource: text("correction_source", { enum: ["propria", "professor", "assistida_ia"] }),
  ...meta(),
});

/** Radar do concurso: só registros com fonte. Classificação obrigatória. */
export const newsItems = sqliteTable("news_items", {
  id: id(),
  contestId: text("contest_id").references(() => contests.id),
  date: text("date").notNull(),
  title: text("title").notNull(),
  category: text("category"), // autorizacao, comissao, banca, edital, retificacao…
  classification: text("classification", {
    enum: ["oficial", "jornalistica", "expectativa", "especulacao"],
  }).notNull(),
  source: text("source").notNull(),
  url: text("url"),
  summary: text("summary"),
  ...meta(),
});

// ───────────────────────────── Escritório ─────────────────────────────

export const CLIENT_STATUS = ["novo", "em_atendimento", "contratado", "em_andamento", "finalizado", "inativo"] as const;
export const LEGAL_AREAS = [
  "previdenciario",
  "trabalhista_reclamante",
  "trabalhista_empresarial",
  "consultoria_assessoria",
  "outros",
] as const;

export const clients = sqliteTable(
  "clients",
  {
    id: id(),
    name: text("name").notNull(),
    cpf: text("cpf"), // apenas dígitos; único quando informado
    phone: text("phone"),
    email: text("email"),
    birthDate: text("birth_date"),
    address: text("address"),
    firstContactOn: text("first_contact_on"),
    origin: text("origin", { enum: ["indicacao", "instagram", "trafego_pago", "prospeccao", "outros"] }),
    status: text("status", { enum: CLIENT_STATUS }).notNull().default("novo"),
    notes: text("notes"),
    ...meta(),
  },
  (t) => [uniqueIndex("clients_cpf_uq").on(t.cpf).where(sql`cpf is not null and deleted_at is null`)],
);

export const consultations = sqliteTable("consultations", {
  id: id(),
  clientId: text("client_id").references(() => clients.id),
  prospectName: text("prospect_name"), // quando ainda não é cliente cadastrado
  date: text("date").notNull(),
  kind: text("kind"),
  subject: text("subject"),
  area: text("area", { enum: LEGAL_AREAS }),
  responsible: text("responsible"),
  origin: text("origin"),
  summary: text("summary"),
  nextStep: text("next_step"),
  returnOn: text("return_on"),
  status: text("status", {
    enum: ["aguardando_retorno", "em_negociacao", "contratado", "nao_contratado", "finalizado"],
  }).notNull(),
  ...meta(),
});

/** Serviço jurídico contratado. Os honorários vivem em fee_installments/receipts. */
export const services = sqliteTable("services", {
  id: id(),
  clientId: text("client_id").notNull().references(() => clients.id),
  area: text("area", { enum: LEGAL_AREAS }).notNull(),
  modality: text("modality"), // benefício previdenciário ou subcategoria empresarial
  description: text("description"),
  counterparty: text("counterparty"), // empresa reclamada
  demandType: text("demand_type"),
  contractedOn: text("contracted_on"),
  feeTotalCents: integer("fee_total_cents").notNull().default(0),
  monthlyFeeCents: integer("monthly_fee_cents"), // assessoria mensal
  paymentMethod: text("payment_method"),
  installments: integer("installments").notNull().default(1),
  phase: text("phase"),
  status: text("status").notNull().default("em_andamento"),
  processNumber: text("process_number"),
  consultationId: text("consultation_id").references(() => consultations.id),
  notes: text("notes"),
  ...meta(),
});

/** Parcelas a receber de um serviço (contratado ≠ recebido). */
export const feeInstallments = sqliteTable("fee_installments", {
  id: id(),
  serviceId: text("service_id").notNull().references(() => services.id),
  number: integer("number").notNull(),
  dueDate: text("due_date"),
  amountCents: integer("amount_cents").notNull(),
  description: text("description"),
  ...meta(),
});

/** Dinheiro que efetivamente entrou. kind separa honorário de reembolso de guia. */
export const receipts = sqliteTable(
  "receipts",
  {
    id: id(),
    clientId: text("client_id").references(() => clients.id),
    serviceId: text("service_id").references(() => services.id),
    installmentId: text("installment_id").references(() => feeInstallments.id),
    kind: text("kind", { enum: ["honorario", "reembolso_guia", "outra"] }).notNull().default("honorario"),
    receivedOn: text("received_on").notNull(),
    amountCents: integer("amount_cents").notNull(),
    paymentMethod: text("payment_method"),
    description: text("description"),
    ...meta(),
  },
  (t) => [index("receipts_date_idx").on(t.receivedOn)],
);

export const EXPENSE_GROUPS = ["marketing", "estrutura", "clientes"] as const;

export const expenseCategories = sqliteTable("expense_categories", {
  id: id(),
  group: text("group", { enum: EXPENSE_GROUPS }).notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  ...meta(),
});

export const expenses = sqliteTable(
  "expenses",
  {
    id: id(),
    categoryId: text("category_id").notNull().references(() => expenseCategories.id),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    date: text("date").notNull(), // competência / vencimento
    paidOn: text("paid_on"),
    status: text("status", { enum: ["pago", "pendente"] }).notNull().default("pendente"),
    paymentMethod: text("payment_method"),
    payer: text("payer"),
    clientId: text("client_id").references(() => clients.id),
    serviceId: text("service_id").references(() => services.id),
    maternityContributionId: text("maternity_contribution_id"),
    ...meta(),
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);

export const maternityCases = sqliteTable("maternity_cases", {
  id: id(),
  clientId: text("client_id").notNull().references(() => clients.id),
  serviceId: text("service_id").references(() => services.id),
  expectedBirth: text("expected_birth"),
  actualBirth: text("actual_birth"),
  lastPeriod: text("last_period"), // DUM
  expectedBenefitStart: text("expected_benefit_start"),
  status: text("status", {
    enum: [
      "em_acompanhamento",
      "aguardando_parto",
      "aguardando_documentacao",
      "protocolo_realizado",
      "em_analise",
      "concedido",
      "indeferido",
      "finalizado",
    ],
  })
    .notNull()
    .default("em_acompanhamento"),
  inssProtocolOn: text("inss_protocol_on"),
  requestNumber: text("request_number"),
  decisionOn: text("decision_on"),
  notes: text("notes"),
  ...meta(),
});

/** Guia de contribuição. Paga pelo escritório → gera despesa; reembolso → receipt kind=reembolso_guia. */
export const maternityContributions = sqliteTable("maternity_contributions", {
  id: id(),
  caseId: text("case_id").notNull().references(() => maternityCases.id),
  issuedOn: text("issued_on"),
  competence: text("competence"), // "AAAA-MM"
  amountCents: integer("amount_cents").notNull(),
  paidBy: text("paid_by", { enum: ["escritorio", "cliente"] }),
  paidOn: text("paid_on"),
  status: text("status", { enum: ["pendente", "paga", "em_conferencia"] }).notNull().default("pendente"),
  ...meta(),
});

/** Saldo inicial do caixa (um registro por data de abertura). */
export const cashOpenings = sqliteTable("cash_openings", {
  id: id(),
  date: text("date").notNull(),
  amountCents: integer("amount_cents").notNull(),
  notes: text("notes"),
  ...meta(),
});

/** Tabelas incluídas na exportação/importação completa (ordem respeita dependências). */
export const exportableTables = {
  settings,
  disciplines,
  topics,
  contests,
  positions,
  syllabusItems,
  attachments,
  editalImports,
  scheduleTemplateBlocks,
  activities,
  studySessions,
  mockExams,
  questionLogs,
  errorEntries,
  reviews,
  goals,
  planPhases,
  laws,
  lawArticles,
  caseLaw,
  essays,
  newsItems,
  clients,
  consultations,
  services,
  feeInstallments,
  receipts,
  expenseCategories,
  maternityCases,
  maternityContributions,
  expenses,
  cashOpenings,
  auditLog,
} as const;
