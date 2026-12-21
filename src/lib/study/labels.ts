import type { ACTIVITY_STATUS, ERROR_REASONS, GOAL_METRICS, MASTERY, REVIEW_STATUS, STUDY_METHODS, TOPIC_STATUS, TRACKS } from "@/db/schema";

export const METHOD_LABEL: Record<(typeof STUDY_METHODS)[number], string> = {
  pdf: "PDF",
  videoaula: "Videoaula",
  lei_seca: "Lei seca",
  doutrina: "Doutrina",
  jurisprudencia: "Jurisprudência",
  questoes: "Resolução de questões",
  revisao: "Revisão",
  simulado: "Simulado",
  discursiva: "Treinamento discursivo",
};

export const ACTIVITY_STATUS_LABEL: Record<(typeof ACTIVITY_STATUS)[number] | "atrasado", string> = {
  nao_iniciado: "Não iniciado",
  em_andamento: "Em andamento",
  concluido: "Concluído",
  nao_realizado: "Não realizado",
  reprogramado: "Reprogramado",
  atrasado: "Atrasado",
};

export const TOPIC_STATUS_LABEL: Record<(typeof TOPIC_STATUS)[number], string> = {
  nao_estudado: "Não estudado",
  em_andamento: "Em andamento",
  estudado: "Estudado",
  em_revisao: "Em revisão",
  dominado: "Dominado",
};

export const MASTERY_LABEL: Record<(typeof MASTERY)[number], string> = {
  nao_lembro: "Não lembro",
  lembro_parcialmente: "Lembro parcialmente",
  lembro_bem: "Lembro bem",
  dominio_completo: "Domínio completo",
};

export const TRACK_LABEL: Record<(typeof TRACKS)[number], string> = {
  tecnico: "Técnico",
  analista: "Analista",
  ambos: "Núcleo comum",
};

export const PRIORITY_LABEL: Record<number, string> = { 0: "Normal", 1: "Alta", 2: "Urgente" };

export const ERROR_REASON_LABEL: Record<(typeof ERROR_REASONS)[number], string> = {
  nao_sabia: "Não sabia o conteúdo",
  esqueci: "Esqueci a informação",
  interpretei_errado: "Interpretei incorretamente",
  confundi_conceitos: "Confundi conceitos",
  desatencao: "Desatenção",
  erro_lei: "Erro na aplicação/interpretação da lei",
  jurisprudencia: "Não conhecia/compreendi a jurisprudência",
  pegadinha: "Pegadinha da banca",
};

export const REVIEW_STATUS_LABEL: Record<(typeof REVIEW_STATUS)[number] | "atrasada", string> = {
  pendente: "Pendente",
  concluida: "Concluída",
  reagendada: "Reagendada",
  cancelada: "Cancelada",
  atrasada: "Atrasada",
};

export const REVIEW_KIND_LABEL: Record<string, string> = { automatica: "Automática", manual: "Manual", erro: "Do caderno de erros" };

export const METRIC_LABEL: Record<(typeof GOAL_METRICS)[number], string> = {
  horas: "Horas estudadas",
  questoes: "Questões resolvidas",
  revisoes: "Revisões feitas",
  assuntos_estudados: "Assuntos estudados",
  assuntos_concluidos: "Assuntos concluídos",
  percentual_acertos: "% mínimo de acertos",
  disciplinas_estudadas: "Disciplinas estudadas",
};
export const METRIC_UNIT: Record<(typeof GOAL_METRICS)[number], string> = {
  horas: "h",
  questoes: "",
  revisoes: "",
  assuntos_estudados: "",
  assuntos_concluidos: "",
  percentual_acertos: "%",
  disciplinas_estudadas: "",
};
export const PERIOD_LABEL: Record<"diaria" | "semanal" | "mensal", string> = { diaria: "Diária", semanal: "Semanal", mensal: "Mensal" };
