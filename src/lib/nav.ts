/** Menu lateral. "stage" = etapa do desenvolvimento em que o módulo fica pronto. */
export type NavItem = { href: string; label: string; icon: string; stage: number; description: string };
export type NavGroup = { title: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    title: "Estudos",
    items: [
      { href: "/", label: "Dashboard", icon: "LayoutDashboard", stage: 2, description: "Visão geral da sua evolução: horas, questões, revisões e metas." },
      { href: "/tjto", label: "TJTO", icon: "Landmark", stage: 4, description: "Trilhas de Técnico e Analista, núcleo comum, painel de aprovação e radar do concurso." },
      { href: "/cronograma", label: "Cronograma", icon: "CalendarRange", stage: 2, description: "Planejamento diário, semanal, mensal e ciclo de estudos, com reprogramação." },
      { href: "/caderno-de-erros", label: "Caderno de erros", icon: "NotebookPen", stage: 3, description: "Registro e análise das questões erradas, com motivo e reincidência." },
      { href: "/revisoes", label: "Revisões", icon: "RotateCcw", stage: 3, description: "Fila diária de revisões espaçadas (24 h, 7, 15 e 30 dias)." },
      { href: "/questoes", label: "Questões", icon: "ListChecks", stage: 3, description: "Desempenho em questões por disciplina, assunto, banca e cargo." },
      { href: "/disciplinas", label: "Disciplinas", icon: "Library", stage: 2, description: "Biblioteca de disciplinas, assuntos e subassuntos." },
      { href: "/legislacao", label: "Legislação", icon: "Scale", stage: 4, description: "Controle de lei seca por norma e por artigo." },
      { href: "/jurisprudencia", label: "Jurisprudência", icon: "Gavel", stage: 4, description: "Súmulas, teses e informativos com fonte oficial." },
      { href: "/discursivas", label: "Discursivas", icon: "PenLine", stage: 4, description: "Treino de redações e questões discursivas." },
      { href: "/simulados", label: "Simulados", icon: "ClipboardList", stage: 3, description: "Histórico e comparação de simulados e provas." },
      { href: "/concursos", label: "Concursos e editais", icon: "FileText", stage: 4, description: "Concursos, cargos, conteúdo programático e importação de editais." },
      { href: "/cronometro", label: "Cronômetro", icon: "Timer", stage: 2, description: "Sessões de estudo cronometradas, salvas automaticamente." },
      { href: "/calendario", label: "Calendário", icon: "CalendarDays", stage: 2, description: "Calendário de consistência e histórico por data." },
      { href: "/metas", label: "Metas", icon: "Target", stage: 3, description: "Metas diárias, semanais e mensais com base no realizado." },
      { href: "/relatorios", label: "Relatórios", icon: "BarChart3", stage: 3, description: "Relatórios por período, relatório semanal e exportação." },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/configuracoes", label: "Configurações", icon: "Settings", stage: 1, description: "Perfil de estudos, aparência, backup e histórico." },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((g) => g.items);

export function findNav(path: string): NavItem | undefined {
  return ALL_NAV.find((i) => i.href === path);
}
