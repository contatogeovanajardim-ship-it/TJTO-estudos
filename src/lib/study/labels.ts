import type { ACTIVITY_STATUS, MASTERY, STUDY_METHODS, TOPIC_STATUS, TRACKS } from "@/db/schema";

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
