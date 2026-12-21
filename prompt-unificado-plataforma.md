PAPEL: Você é um engenheiro de software full stack e designer de produto, com experiência em sistemas de gestão, produtividade, preparação para concursos públicos e controle financeiro de escritórios de advocacia.

CONTEXTO:
Sou estudante/profissional de Direito. Preciso de UMA plataforma única, funcional e de uso diário, com duas áreas independentes e acessíveis pelo mesmo menu:

ÁREA A — ESTUDOS (prioridade principal): central de preparação para o concurso do Tribunal de Justiça do Estado do Tocantins (TJTO), estudando simultaneamente para Técnico Judiciário e Analista Judiciário. Também deve servir para outras provas, concursos e para a faculdade de Direito.

ÁREA B — ESCRITÓRIO: gestão do escritório que estou estruturando (clientes, atendimentos, serviços jurídicos, processos, honorários, despesas, fluxo de caixa e resultados).

Não quero planilha, agenda, protótipo visual ou apenas um planejamento. Quero uma aplicação real, com banco de dados persistente, módulos interligados, cálculos automáticos, gráficos e histórico.

Situação do concurso TJTO (considerar inicialmente, sujeita a confirmação oficial):
- Concurso autorizado; comissão de planejamento formada; contratação da banca em andamento; banca não confirmada.
- Cargos, especialidades, requisitos e conteúdos do próximo edital ainda não confirmados.
- Fase atual: pré-edital.
- Referência histórica: edital de 2022, especialmente Técnico Judiciário — Apoio Judiciário e Administrativo.
- Não presumir que o próximo concurso repetirá a banca FGV, o conteúdo, a distribuição de questões ou o formato de 2022.
- Analista Judiciário: criar trilha provisória de aprofundamento jurídico, com especialidade, requisitos e conteúdo configuráveis após publicação oficial.
- Não confundir o cargo de Contador/Distribuidor do edital de 2022 com Analista Judiciário da área jurídica.

Perfil inicial de estudos (tudo editável em Configurações):
- Disponibilidade: 4 h/dia, 6 dias/semana = 24 h semanais; meta mensal inicial de 96 h.
- Descanso: domingo.
- Português brasileiro; fuso de Brasília; datas DD/MM/AAAA; horários em 24 h; valores em R$.

TAREFA:
Projete, desenvolva, conecte e teste a plataforma completa, seguindo as partes abaixo.

==================================================
PARTE 0 — ARQUITETURA E DADOS (fazer primeiro)
==================================================
1. Antes de codificar, avalie e justifique a arquitetura técnica. Requisitos:
   - Banco de dados persistente (não usar apenas armazenamento temporário do navegador como solução definitiva).
   - Salvamento automático; dados preservados ao fechar o navegador.
   - Possibilidade de acesso em diferentes dispositivos e autenticação de usuário.
   - Backup, exportação e importação completa dos dados.
   - Validação de campos, tratamento de erros e histórico de alterações importantes.
   - Layout responsivo (computador, tablet e celular).
   - Estrutura preparada para crescer e receber manutenção.
2. Apresente o modelo do banco de dados (entidades e relacionamentos) antes dos módulos.
3. Use identificadores únicos em todos os registros e regras que impeçam duplicidade.
4. Edições não podem apagar o histórico: alterações de planejamento, reprogramações, reagendamentos e mudanças financeiras devem preservar a versão anterior.
5. Se forem necessários serviços externos (hospedagem, banco em nuvem, IA para correção de textos, extração de PDF, busca de notícias), explique quais são, por que e o que eu preciso configurar.
6. Não afirme que existe sincronização em nuvem, acesso à internet ou integração que não tenha sido implementada.

==================================================
ÁREA A — ESTUDOS E PREPARAÇÃO TJTO
==================================================

PARTE 1 — DASHBOARD PRINCIPAL (página inicial)
Cards com números grandes, títulos objetivos e indicadores de evolução, organizados em grupos:
- Produtividade: horas hoje, na semana, no mês e desde o início; média diária; total de dias estudados; sequência atual de dias; % da meta semanal; tempo planejado x realizado.
- Desempenho: questões resolvidas, acertos, erros, % geral de acertos; melhor disciplina; disciplina com menor desempenho; quantidade e média dos simulados.
- Organização: atividades de hoje, concluídas, pendentes e atrasadas; revisões de hoje, pendentes e atrasadas; assuntos não estudados.
- Evolução: % do edital concluído; evolução dos acertos nos últimos 30 dias; assuntos dominados.
- TJTO: progresso de Técnico, de Analista e do Núcleo Comum; % do edital de referência estudado; questões para o TJTO; desempenho por cargo; conteúdos prioritários; dias para a prova (somente com data oficial).

Gráficos: horas por dia; evolução do % de acertos; certas x erradas; desempenho por disciplina; distribuição das horas por matéria; evolução semanal e mensal; progresso do conteúdo programático; Técnico x Analista; histórico de cumprimento de metas.

Informações rápidas abaixo dos cards: cronograma do dia, calendário semanal, próximas revisões, últimos erros, metas pendentes, disciplinas que precisam de atenção, assuntos com mais erros, próximas atividades e próxima prova cadastrada.

Filtros: período, disciplina, concurso e cargo. Tudo deve atualizar automaticamente a partir dos registros reais.

O dashboard deve responder rapidamente: o que estudar hoje, o que está atrasado, o que revisar, quanto estudei, quantas questões resolvi, qual meu % de acertos, onde evoluo, onde tenho dificuldade, como estou para Técnico e para Analista, quanto do conteúdo concluí e o que priorizar na próxima semana.

PARTE 2 — CRONOGRAMA E PLANEJAMENTO
Visualizações: diária, semanal, mensal, ciclo de estudos e lista.
Campos de cada atividade: disciplina, assunto, subassunto, concurso, cargo (Técnico / Analista / Ambos), data, horário inicial e final, tempo planejado, tempo efetivamente estudado, método, prioridade, status, observações.
Métodos: PDF, videoaula, lei seca, doutrina, jurisprudência, resolução de questões, revisão, simulado, treinamento discursivo.
Status: não iniciado, em andamento, concluído, não realizado, reprogramado. Atividades vencidas e não concluídas devem aparecer como atrasadas.
Funções: adicionar, editar, excluir, arrastar/reorganizar e reprogramar para outra data mantendo o registro original; registrar quando não cumpri o planejado; comparar planejado x realizado.
Cronograma inteligente: distribuir atividades entre Núcleo Comum, específicos de Técnico e específicos de Analista; priorizar o Núcleo Comum no pré-edital sem abandonar o aprofundamento; permitir alterar a distribuição de horas.

Cronograma inicial a cadastrar (blocos de 60 minutos, editáveis):
| Dia     | Bloco 1         | Bloco 2        | Bloco 3          | Bloco 4           |
|---------|-----------------|----------------|------------------|-------------------|
| Segunda | Português       | Constitucional | Administrativo   | Questões          |
| Terça   | Civil           | Processo Civil | Português        | Legislação TJTO   |
| Quarta  | Penal           | Processo Penal | Administrativo   | Questões          |
| Quinta  | Constitucional  | Processo Civil | Civil            | Legislação TJTO   |
| Sexta   | Português       | Administração  | Penal            | Questões          |
| Sábado  | Processo Penal  | Processo Civil | Caderno de erros | Simulado/questões |
| Domingo | Descanso        | —              | —                | —                 |

Metodologia sugerida por bloco (editável): 30 min de teoria, 10 min de lei seca (quando aplicável), 15 min de questões, 5 min de registro de erros. Blocos de questões, simulado ou revisão podem usar todo o tempo na atividade.

PARTE 3 — CRONÔMETRO E SESSÕES
- Iniciar, pausar, retomar e finalizar; selecionar disciplina, assunto, método e concurso; registrar observações.
- Ao finalizar, salvar automaticamente: data, início, término, tempo total, disciplina, assunto e concurso.
- Vincular a sessão à atividade do cronograma, quando houver, sem contar o tempo duas vezes.
- Preservar a sessão em andamento se a página for atualizada ou fechada inesperadamente.
- As sessões alimentam dashboard, metas, calendário e relatórios.

PARTE 4 — DISCIPLINAS E CONTEÚDO PROGRAMÁTICO
Biblioteca editável (criar, editar, excluir) de disciplinas → assuntos → subassuntos.
Cadastrar inicialmente: Língua Portuguesa, Direito Constitucional, Direito Administrativo, Direito Civil, Direito Processual Civil, Direito Penal, Direito Processual Penal, Administração Pública, Legislação Institucional, Informática, Raciocínio Lógico e Outras. Permitir incluir Direito do Trabalho, Direito Previdenciário e qualquer outra matéria.

Assuntos iniciais (referência editável, NÃO é o programa definitivo do próximo TJTO):
- Constitucional: princípios fundamentais; direitos e garantias fundamentais; direitos sociais; organização do Estado; Administração Pública; Poder Legislativo; Poder Executivo; Poder Judiciário; funções essenciais à Justiça; controle de constitucionalidade.
- Administrativo: princípios; organização administrativa; atos; poderes; agentes públicos; responsabilidade civil do Estado; licitações; contratos; serviços públicos; controle da Administração.
- Processo Civil: normas fundamentais; jurisdição; competência; sujeitos do processo; atos processuais; tutela provisória; procedimento comum; provas; sentença; recursos; execução.
- Penal: aplicação da lei penal; teoria do crime; tipicidade; ilicitude; culpabilidade; concurso de pessoas; penas.
- Processo Penal: inquérito policial; ação penal; provas; prisões; medidas cautelares; procedimentos; recursos.

Cada assunto indica a trilha (Técnico / Analista / Ambos) e mostra: status (não estudado, em andamento, estudado, em revisão, dominado), data do primeiro estudo, última revisão, nº de revisões, nº de questões, % de acertos, nível de domínio e observações — calculados a partir dos registros.

PARTE 5 — DESEMPENHO EM QUESTÕES
Campos: data, disciplina, assunto, banca, concurso, cargo, plataforma, quantidade, acertos, erros, % (automático), tempo gasto, observações. Validar que acertos + erros = quantidade.
Relatórios e gráficos por disciplina, assunto, banca, concurso, cargo e período; evolução semanal e mensal; comparação entre períodos; disciplinas mais fortes e mais fracas; assuntos com alto erro e baixo domínio.
Ao registrar erros, oferecer envio das questões ao Caderno de Erros sem duplicar a contagem.

PARTE 6 — CADERNO DE ERROS
Campos: data, disciplina, assunto, subassunto, banca, concurso, cargo, nº/identificação da questão, enunciado, alternativa marcada, alternativa correta, explicação, fundamentação legal, artigo relacionado, jurisprudência/doutrina relacionada, observação pessoal; anexos (imagens, PDFs, links).
Motivo do erro: não sabia o conteúdo; esqueci a informação; interpretei incorretamente; confundi conceitos; desatenção; erro de aplicação/interpretação da lei; não conhecia/compreendi a jurisprudência; pegadinha da banca.
Funções: pesquisar; filtrar por disciplina, assunto, banca, concurso, motivo e período; marcar como revisado; registrar reincidência; criar revisão a partir do erro; ranking dos assuntos com mais erros; indicador das maiores dificuldades.

PARTE 7 — REVISÕES INTELIGENTES
- Ao concluir um assunto, programar revisões automáticas em 24 h, 7, 15 e 30 dias, com intervalos personalizados e datas editáveis.
- Campos: disciplina, assunto, data do estudo original, data prevista, tipo, tempo gasto, nível de domínio (não lembro / lembro parcialmente / lembro bem / domínio completo), status, observações.
- Revisão não feita fica pendente ou atrasada (destacada); reagendar preserva o histórico.
- Fila diária priorizada: 1) atrasadas; 2) baixo domínio; 3) muitos erros no caderno; 4) importantes para o edital; 5) periódicas normais.
- Revisões aparecem no dashboard e no calendário.

PARTE 8 — METAS
- Diárias: horas, questões, revisões, assuntos estudados.
- Semanais: horas, questões, % mínimo de acertos, disciplinas estudadas, revisões.
- Mensais: horas acumuladas, questões, assuntos concluídos, evolução do desempenho.
- Barras de progresso, % de cumprimento e alertas. Considerar SOMENTE o que foi efetivamente realizado, nunca o planejado.
- Plano inicial de 3 meses (editável):
  Mês 1 — Construção da base: conhecer os conteúdos, iniciar as disciplinas, criar o caderno de erros, estabelecer revisões, 300 questões/semana.
  Mês 2 — Consolidação: aprofundar conteúdos, aumentar questões conforme desempenho, revisar o mês 1, identificar dificuldades.
  Mês 3 — Aperfeiçoamento: intensificar questões, simulados, revisar legislação, treinar discursivas, comparar resultados.

PARTE 9 — SIMULADOS E PROVAS
- Campos: nome, concurso, cargo, banca, data, quantidade de questões, disciplinas e distribuição, tempo de prova/utilizado, acertos, erros, % (automático), nota, observações.
- Simulados personalizados com distribuição de disciplinas e tempo configuráveis.
- Modelos TJTO: Técnico — Apoio Judiciário e Administrativo (base histórica 2022), outras especialidades quando cadastradas, e Analista (trilha provisória). Identificar a distribuição histórica como referência, nunca como confirmada; atualizar modelos com novo edital só após minha confirmação.
- Histórico comparativo, gráfico de evolução das notas, disciplinas com maior dificuldade; enviar questões erradas ao caderno de erros.

PARTE 10 — CONCURSOS E EDITAIS
- Cadastro de vários concursos simultâneos: nome, instituição, cargo, especialidade, banca, escolaridade, situação, data de inscrição, data da prova, disciplinas, conteúdo programático, pesos, nº de questões, etapas, observações.
- Cada item do edital vinculado a uma disciplina/assunto do sistema; mostrar conteúdos não estudados, em andamento, concluídos, revisados e % total concluído.
- Importação de edital em PDF: extrair conteúdo programático, separar disciplinas, organizar assuntos e subassuntos, identificar etapas e pesos, gerar checklist. Sempre apresentar o resultado para minha revisão antes de salvar.
- Comparação de editais (anterior x novo, Técnico x Analista): disciplinas comuns, conteúdos novos, retirados ou alterados, pesos, quantidade de questões, etapas.
- Antes de alterar cronograma ou prioridades, mostrar as mudanças e aguardar minha confirmação.

PARTE 11 — MÓDULO TJTO (integrado, sem duplicar dados)
1. Duas trilhas independentes e integradas:
   - Técnico Judiciário — referência 2022 (Língua Portuguesa, Legislação Específica, Noções de Direito Constitucional, Administrativo, Civil, Processual Civil, Penal, Processual Penal e Noções de Administração).
   - Analista Judiciário — trilha provisória: Constitucional e Administrativo aprofundados, Civil, Processual Civil, Penal, Processual Penal, legislação institucional, jurisprudência, doutrina, discursivas e outros específicos.
2. NÚCLEO COMUM: assunto equivalente é cadastrado uma única vez e conta para as duas trilhas, sem duplicar horas, questões ou revisões. Diferenças de profundidade geram atividades complementares por cargo.
3. Painel comparativo/aprovação: % de cada trilha e do edital, compartilhados concluídos, exclusivos pendentes, horas por trilha, questões e % de acertos por cargo, legislação estudada, jurisprudência revisada, simulados e evolução das notas, conteúdos prioritários e contagem regressiva (só com data oficial).
4. Modos de preparação:
   - Pré-edital: base teórica, ciclo de estudos, lei seca, questões, revisões, jurisprudência, discursivas.
   - Pós-edital: importação do edital definitivo, comparação, reorganização das prioridades (com confirmação), contagem regressiva, intensificação de revisões e simulados, controle de pendências.
5. Radar do concurso: autorização, comissão, contratação/escolha da banca, edital, retificações, inscrições, cronograma, provas, resultados, convocações. Cada registro com data, fonte, link e classificação (oficial / notícia jornalística / expectativa / especulação). Priorizar portal do TJTO, Diário da Justiça, Diário Oficial e site da banca. Não criar notícias. Se não houver acesso à internet ou integração, informar a limitação e permitir atualização manual.
6. Análise de bancas: assuntos mais cobrados, frequência, dificuldade, estilo, % de acertos por assunto e tipos de erro por banca; comparar meu desempenho entre bancas. FGV apenas como referência histórica.
7. Uma questão, erro ou sessão registrada no TJTO alimenta também o desempenho geral e o caderno de erros.

PARTE 12 — LEGISLAÇÃO (LEI SECA)
- Cadastrar: CF, Constituição do Tocantins, Código Civil, CPC, Código Penal, CPP, Lei de Licitações, legislação administrativa, Regime Jurídico dos Servidores Públicos Civis do Tocantins, Regimento Interno do TJTO, Código de Ética do Poder Judiciário do Tocantins e demais normas do edital (não presumir que todas serão exigidas).
- Por norma: artigos estudados, pendentes, revisados e com dificuldade; alterações legislativas; data da última leitura; nº de revisões; % de domínio.
- Painel de progresso da lei seca.

PARTE 13 — JURISPRUDÊNCIA E INFORMATIVOS
- Campos: tipo (súmula vinculante, súmula STF, súmula STJ, repercussão geral, recurso repetitivo, informativo, precedente), tribunal, tema, nº do processo/identificação, tese, data de julgamento e de publicação, relator, disciplina, legislação relacionada, importância para a prova, link da fonte oficial, data de atualização, status de estudo, data de revisão.
- Não inventar teses, decisões ou números: todo conteúdo jurídico precisa de referência verificável inserida por mim ou obtida de fonte oficial.

PARTE 14 — TREINAMENTO DISCURSIVO
- Campos: tema, disciplina, data, texto produzido, linhas, tempo, nota, critérios de correção, erros gramaticais, erros jurídicos, pontos de melhoria; anexos (PDF/imagens das correções).
- Histórico de evolução da escrita.
- Correção assistida opcional com critérios configuráveis, sempre identificada como avaliação não oficial.

PARTE 15 — CALENDÁRIO E HISTÓRICO
- Calendário interativo com dias e horas estudados, atividades, revisões, simulados, provas e metas.
- Mapa de intensidade estilo GitHub, diferenciando: sem estudo, pouco estudo, meta parcial, meta cumprida.
- Consultar tudo o que foi estudado em qualquer data.

PARTE 16 — RELATÓRIOS
- Por período escolhido: horas totais e média diária; disciplinas mais e menos estudadas (negligenciadas); questões e % por disciplina; assuntos com mais erros; revisões feitas, pendentes e atrasadas; evolução mensal; cumprimento de metas e do cronograma; produtividade semanal; progresso por cargo.
- Exportar em PDF e Excel/CSV (quando tecnicamente disponível).
- Relatório estratégico semanal (todo sábado), respondendo: horas estudadas; questões; % de acertos; melhores e piores matérias; assuntos com mais erros; revisões feitas; atividades pendentes; conteúdos que precisam de reforço; sugestão de organização da próxima semana. Gerar cronograma sugerido que só é aplicado após minha confirmação.

PARTE 17 — DIAGNÓSTICO INTELIGENTE
- Classificar matérias em fortes, medianas e fracas; identificar assuntos esquecidos, erros recorrentes, disciplinas pouco estudadas, baixo desempenho, revisões negligenciadas; comparar tempo dedicado x desempenho.
- Exibir recomendações práticas, ex.: "Direito Processual Penal apresenta baixo percentual de acertos e aumento de erros recorrentes. Recomenda-se priorizar a revisão dos assuntos com maior incidência de erros."
- Usar apenas dados reais e avisar quando não houver dados suficientes.

==================================================
ÁREA B — GESTÃO DO ESCRITÓRIO
==================================================

PARTE 18 — DASHBOARD DO ESCRITÓRIO
- Cards: faturamento do mês, honorários recebidos, honorários pendentes, despesas do mês, lucro líquido, clientes ativos, novos clientes, serviços em andamento, contratos fechados, ticket médio.
- Gráficos: evolução mensal do faturamento, receitas x despesas, receitas por área, despesas por categoria, evolução do lucro.
- Filtros: mês, trimestre e ano.

PARTE 19 — CLIENTES E ATENDIMENTOS
- Cliente: nome, CPF (validado), telefone, e-mail, nascimento, endereço, data do primeiro atendimento, origem (indicação, Instagram, tráfego pago, prospecção, outros), área, serviço, honorários, forma de pagamento, status (novo, em atendimento, contratado, em andamento, finalizado, inativo), observações.
- Ficha individual com histórico de atendimentos, serviços, pagamentos, documentos e observações.
- Atendimentos (inclusive não convertidos): cliente, data, tipo, assunto, área, responsável, origem, resumo, próxima providência, data de retorno, status (aguardando retorno, em negociação, contratado, não contratado, finalizado). Indicador de taxa de conversão.

PARTE 20 — SERVIÇOS JURÍDICOS E PROCESSOS
- Previdenciário: um único total nos indicadores financeiros, com detalhamento por modalidade (salário-maternidade, aposentadoria, auxílio por incapacidade temporária, BPC/LOAS, pensão por morte, outros).
- Trabalhista reclamante: cliente, empresa reclamada, tipo de demanda, data de contratação, honorários, forma de pagamento, fase, status, observações.
- Trabalhista empresarial: consultoria, contratos, aditivos, escalas, regimentos internos, análise de documentos, adequação trabalhista, assessoria mensal, outros; valor por serviço e mensalidade de assessoria.

PARTE 21 — SALÁRIO-MATERNIDADE DE CONTRIBUIÇÃO ÚNICA
- Dados: nome, CPF, telefone, nascimento, data prevista e efetiva do parto, meses de gestação (calculado), DUM quando informada, previsão de início do benefício.
- Contribuição: emissão da guia, competência, valor, quem pagou (escritório ou cliente), data do pagamento, comprovante, status (pendente, paga, em conferência).
- Serviço: contratação, honorários, recebido, pendente, status (em acompanhamento, aguardando parto, aguardando documentação, protocolo realizado, em análise, concedido, indeferido, finalizado), data do protocolo no INSS, nº do requerimento, data da decisão, observações.
- Guia paga pelo escritório = despesa/investimento operacional; reembolso = entrada de recuperação, separada dos honorários.
- Indicadores: casos ativos, gestantes em acompanhamento, partos previstos nos próximos meses, guias pagas pelo escritório, total investido em contribuições, honorários contratados, recebidos e pendentes, quanto cada cliente deve.

PARTE 22 — FINANCEIRO, DESPESAS E FLUXO DE CAIXA
- Receitas: cliente, serviço, área, descrição, valor contratado, valor recebido, data, forma de pagamento, parcelas, parcela atual, próximo vencimento, status (recebido, pendente, atrasado, parcialmente recebido). Separar por: previdenciário (total), trabalhista reclamante, trabalhista empresarial, consultorias e assessorias, outros. Mostrar contratado separado do efetivamente recebido.
- Despesas: categoria, descrição, valor, data, forma de pagamento, responsável, cliente/serviço relacionado, comprovante, status (pago, pendente). Categorias:
  Marketing e prospecção (tráfego pago, anúncios, impulsionamentos, viagens de prospecção, alimentação, hospedagem, combustível, parcerias, influenciadores);
  Estrutura e operação (aluguel, internet, energia, materiais, equipamentos, softwares, assinaturas, terceirizados);
  Custos com clientes (guias previdenciárias pagas pelo escritório, deslocamentos, documentos, taxas, outros).
  Mostrar custo de captação, custo de operação e custo por cliente.
- Fluxo de caixa: saldo inicial, entradas e saídas realizadas, saldo final, contas a pagar e a receber, previsão de recebimentos e despesas — separando claramente previsto de realizado.
- Relatórios: faturamento por área, despesas por categoria, lucro mensal, novos clientes por mês, conversão, honorários médios por serviço, clientes que mais geram receita, CAC e retorno do marketing (quando houver dados), comparação entre meses, total investido no escritório.
- Ao cadastrar um honorário no cliente/serviço, ele deve aparecer automaticamente no financeiro, sem lançamento duplicado.

==================================================
PARTE 23 — CONFIGURAÇÕES
==================================================
Personalizar: nome do sistema, perfil de estudos, metas, disciplinas, categorias, intervalos de revisão, concursos, cargos, preferências de visualização, modo claro/escuro; exportar/importar todos os dados; remover dados de demonstração.

FORMATO:
- Visual moderno, minimalista e elegante (referências: Notion, Linear, Todoist), não infantil nem excessivamente colorido.
- Fundo claro com modo escuro; cores sóbrias; tipografia limpa; cards com cantos arredondados; gráficos limpos; ícones discretos; espaçamento confortável; boa hierarquia visual; tabelas organizadas; busca e filtros em todas as listas; botões de adicionar, editar e excluir em todos os módulos.
- Menu lateral com submenus:
  ESTUDOS: 1. Dashboard · 2. TJTO · 3. Cronograma · 4. Caderno de erros · 5. Revisões · 6. Questões · 7. Disciplinas · 8. Legislação · 9. Jurisprudência · 10. Discursivas · 11. Simulados · 12. Concursos e editais · 13. Cronômetro · 14. Calendário · 15. Metas · 16. Relatórios
  ESCRITÓRIO: Dashboard · Clientes · Atendimentos · Serviços e processos · Salário-maternidade · Receitas · Despesas · Fluxo de caixa · Relatórios
  17. Configurações
- O Dashboard de Estudos é a página inicial.

ORDEM DE DESENVOLVIMENTO:
1. Estrutura: arquitetura, banco de dados, autenticação, navegação, configurações iniciais.
2. Gestão de estudos: dashboard, cronograma, disciplinas, cronômetro, calendário.
3. Desempenho: questões, caderno de erros, revisões, metas, relatórios.
4. TJTO: trilhas, núcleo comum, legislação, jurisprudência, editais, radar, simulados.
5. Escritório: clientes, atendimentos, serviços, salário-maternidade, financeiro, despesas, fluxo de caixa, relatórios.
6. Aperfeiçoamento: diagnóstico inteligente, exportações, melhorias visuais, testes finais.
Priorize funcionalidade e persistência; depois o design.

REGRAS:
1. Todos os módulos interligados. Exemplos: sessão do cronômetro → horas e relatórios; questão errada → caderno de erros; erro → revisão; assunto concluído → progresso do edital; revisão feita → histórico; simulado → desempenho; conteúdo do núcleo comum → duas trilhas; honorário cadastrado → financeiro.
2. Nunca duplicar horas, questões, revisões, resultados ou lançamentos nos indicadores.
3. Cálculos automáticos (percentuais, horas, metas, saldo, lucro).
4. Planejado nunca conta como realizado; honorário contratado nunca conta como recebido; despesas nunca se misturam com receitas.
5. Não inventar dados, resultados, notícias, teses ou valores. Dados de demonstração, se usados, devem ser identificados claramente e removíveis.
6. Não presumir banca, conteúdo, cargos ou formato do próximo concurso; mudanças baseadas em edital só após minha confirmação.
7. Nenhum botão sem funcionalidade.
8. Interface 100% em português brasileiro, datas DD/MM/AAAA, horários 24 h, valores em R$.

TESTES OBRIGATÓRIOS (antes de considerar concluído, corrigindo os erros encontrados):
Cadastro de disciplinas e assuntos; criação e reprogramação do cronograma; cronômetro (incluindo recarregar a página no meio da sessão); cálculo de horas, acertos e metas; registro de erros; criação de revisões; atualização do dashboard; núcleo comum sem duplicidade; lançamentos financeiros (contratado x recebido, guia x reembolso); persistência após fechar e reabrir; exportação; importação; responsividade em diferentes telas.

ENTREGA FINAL:
Apresente um resumo com: (1) o que foi efetivamente implementado; (2) o que foi testado e o resultado; (3) o que ficou pendente ou limitado; (4) configurações e dependências que ainda dependem de mim; (5) como abrir e usar o sistema no dia a dia.

EXEMPLO:
Ao abrir o sistema numa terça-feira, vejo nos cards "Hoje: 0h de 4h", "Revisões de hoje: 3 (1 atrasada)", "Acertos 30 dias: 68% ↑4 p.p.", e a lista do dia com Civil, Processo Civil, Português e Legislação TJTO — todos com valores calculados a partir dos meus registros reais, nunca de dados inventados.
