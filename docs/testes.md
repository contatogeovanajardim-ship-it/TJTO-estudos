# Testes

## Automáticos (regras e banco)

```bash
npm test
```

Rodam em bancos temporários (não tocam nos seus dados). Cobrem (etapa 3): questões (soma, % e filtros), limite de erros enviados ao caderno, anexos, simulados (distribuição, contagem única ao editar, modelos), revisões (programação automática, fila, concluir, reagendar), metas (medição só do realizado, ritmo) e relatórios (CSV, sugestão semanal sem duplicar). Também (etapa 2): disciplinas e assuntos, sessões (sobreposição, mínimo de 1 minuto, futuro), cronômetro (pausa não conta, só um por vez), cronograma (gerar semana sem duplicar, mover, reprogramar com histórico, atrasadas), sequência de estudo, dashboard, calendário e horário de Brasília. E também (etapa 1): datas no padrão brasileiro e fuso de Brasília, percentuais, carga inicial (sem duplicar e sem resultados inventados), histórico de alterações e exclusão lógica, validação do perfil, backup completo (exportar → importar → idêntico) e assinatura da sessão de login.

## Navegador (ponta a ponta)

Use um banco separado para não misturar com seus dados:

```bash
DATABASE_URL=file:/tmp/e2e.db npx tsx src/db/migrate.ts && DATABASE_URL=file:/tmp/e2e.db npx tsx src/db/seed.ts
npm run build && DATABASE_URL=file:/tmp/e2e.db npx next start -p 3100
node tests/e2e/navegador.cjs /tmp/e2e-saida 1
# pare o servidor, suba de novo com o mesmo comando, e então:
node tests/e2e/navegador.cjs /tmp/e2e-saida 2
```

Requer Playwright (`npm i -D playwright && npx playwright install chromium`).

## Resultado da etapa 1 (21/12/2026, após retirar o módulo do escritório)

- Vitest: **13 de 13** aprovados.
- Navegador, fase 1: **26 de 26** — redireciona sem login; cria a conta; mantém o que foi digitado quando há erro; Início com 12 disciplinas, 45 assuntos e 24 blocos; banca "não confirmada"; sessões e questões em zero; 17 itens no menu, todos abrindo; 404 em página inexistente; perfil recalcula horas semanais, salva e persiste; validação em português; intervalos de revisão; modo escuro; histórico; backup baixado (23 tabelas, sem senha); arquivo inválido recusado; restauração; sair/entrar; senha errada recusada; sem erros de JavaScript.
- Navegador, fase 2 (após **reiniciar o servidor**): **6 de 6** — conta e perfil continuam salvos; no celular (iPhone 13) o menu abre pelo botão e a página não rola para os lados.

## Resultado da etapa 2 (21/12/2026)

- Vitest: **26 de 26** aprovados. `tsc` e `next build` sem erros.
- Navegador, fase 1: **53 de 53** — além dos itens da etapa 1: dashboard vazio sem números inventados; 12 disciplinas; nome repetido recusado; disciplina e assunto criados; ciclo com 24 blocos; "Gerar semana" cria 24 atividades e não duplica na segunda vez; arrastar e soltar muda a data; validação de horário da atividade mantendo o que foi digitado; cronômetro continua após recarregar, pausa não conta, menos de 1 minuto é recusado, descartar não registra; sessão manual de 50 min registrada e sessão sobreposta recusada; atividade mostra "50min / 1h30", fica em andamento e é concluída; reprogramada fica no histórico; dashboard mostra 50 min hoje e sequência de 1 dia; gráfico com visão em tabela; calendário mostra o dia com 50 min e o detalhe da sessão.
- Navegador, fase 2 (após **reiniciar o servidor**): **13 de 13** — conta, perfil e tempo estudado continuam; no celular, dashboard, cronograma (semana e mês), cronômetro, calendário e disciplinas sem rolagem lateral.

## Resultado da etapa 3 (21/12/2026)

- Vitest: **37 de 37** aprovados. `tsc` e `next build` sem erros.
- Navegador, fase 1: **80 de 80**. Além dos itens anteriores: erros calculados automaticamente e soma inválida recusada; errada enviada ao caderno com anexo (imagem abre); limite de erradas por registro; pesquisa e reincidência no caderno; concluir assunto programa 5 revisões (24 h, 7, 15, 30 e 60 dias); fila do dia; concluir exige domínio; histórico com concluída e reagendada; meta cumprida e meta repetida recusada; simulado com distribuição (20/12) conta uma vez só, mesmo após editar; modelo reutilizável; relatório com 41 questões e 50 min; CSV baixado; sugestão semanal só entra após confirmar e não se repete; dashboard mostra as metas.
- Navegador, fase 2 (após **reiniciar o servidor**): **23 de 23**, incluindo caderno e simulado preservados e as telas novas no celular sem rolagem lateral.
- Problemas achados pelos testes e corrigidos: meta com número inteiro (ex.: 10 questões) era recusada pelo navegador; a sugestão semanal podia repetir a mesma disciplina e reaparecer depois de confirmada; o ritmo das metas cobrava dias anteriores à criação da meta.
