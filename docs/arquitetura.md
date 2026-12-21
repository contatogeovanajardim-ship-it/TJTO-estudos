# Arquitetura

## Escolha técnica e motivos

| Camada | Escolha | Por quê |
|---|---|---|
| Aplicação | **Next.js 15 + React 19 + TypeScript** | Interface e servidor no mesmo projeto. Roda no computador e pode ser publicado (Vercel, Render, servidor próprio) sem reescrever. |
| Banco de dados | **SQLite via libSQL** | Um arquivo local (`data/tjto.db`) no uso pessoal. Para usar em vários aparelhos, o mesmo código conecta ao **Turso** (SQLite na nuvem) trocando só o `DATABASE_URL`. |
| Acesso ao banco | **Drizzle ORM** + migrações versionadas (`drizzle/`) | Tabelas tipadas e mudanças de estrutura controladas, sem perder dados. |
| Login | Conta única, senha com **bcrypt**, sessão em **cookie assinado** (JWT HS256, `httpOnly`) | O sistema é pessoal. A primeira conta criada vira a dona e o cadastro se fecha. Proteção contra tentativa e erro: 5 erros bloqueiam por 5 minutos. |
| Validação | **Zod** com mensagens em português | Toda entrada é validada no servidor, não só na tela. |
| Interface | **Tailwind CSS 4**, ícones **Lucide** | Visual sóbrio, modo claro/escuro, responsivo. |
| Testes | **Vitest** (regras e banco) + **Playwright** (navegador) | Veja `docs/testes.md`. |

**Não** se usa armazenamento do navegador (localStorage) para dados: tudo fica no banco, no servidor.

## Regras de dados

- **Nada se apaga de verdade.** Excluir marca `deleted_at`; o registro some das telas e dos cálculos, mas continua no banco e pode ser restaurado.
- **Histórico de alterações** (`audit_log`): toda criação, edição, exclusão, restauração e importação grava o estado anterior e o novo. Funções em `src/lib/records.ts`.
- **Uma fonte por número**, para não contar duas vezes:
  - Tempo estudado vem **só** de `study_sessions` (cronômetro ou lançamento manual). O "tempo realizado" de uma atividade é a soma das sessões ligadas a ela.
  - Questões resolvidas vêm **só** de `question_logs`. O caderno de erros (`error_entries`) detalha erros, mas não soma no total.
  - Assunto do **núcleo comum** existe uma única vez (`track = "ambos"`) e conta para Técnico e Analista.
  - Dinheiro **contratado** (`services`, `fee_installments`) é separado do **recebido** (`receipts`). Reembolso de guia é `receipts.kind = "reembolso_guia"`, nunca honorário.
- **Planejado ≠ realizado.** Atividades (`activities`) são planejamento. Metas só contam o que está em sessões, questões e revisões concluídas.
- **Reprogramar não apaga.** A atividade ou revisão original fica marcada como "reprogramado"/"reagendada" e a nova aponta para ela (`rescheduled_from_id`).
- **Formatos:** datas `AAAA-MM-DD` no banco e `DD/MM/AAAA` na tela; fuso de Brasília; horários em 24 h; dinheiro em **centavos** (inteiro), exibido em R$.
- **IDs únicos** (UUID) em todos os registros. CPF de cliente ativo é único.

## Modelo do banco (35 tabelas)

```
NÚCLEO
  users · settings (chave → JSON) · audit_log · attachments

CONTEÚDO
  disciplines ─< topics (assunto/subassunto via parent_id; track: tecnico|analista|ambos)

CONCURSOS
  contests ─< positions (cargos/trilhas)
  contests ─< syllabus_items >─ disciplines/topics      (conteúdo do edital ↔ biblioteca)
  edital_imports (PDF importado aguardando confirmação)

PLANEJAMENTO E TEMPO
  schedule_template_blocks (cronograma-base semanal)
  activities (planejado; rescheduled_from_id)
  study_sessions (realizado; activity_id)  ·  active_timer (cronômetro em andamento)

DESEMPENHO
  question_logs ─< error_entries ─< reviews
  goals · plan_phases · mock_exams

TJTO / JURÍDICO
  laws ─< law_articles · case_law (fonte oficial obrigatória) · essays · news_items (classificação obrigatória)

ESCRITÓRIO
  clients ─< consultations
  clients ─< services ─< fee_installments
  receipts (honorário | reembolso de guia | outra)
  expense_categories ─< expenses
  clients ─< maternity_cases ─< maternity_contributions
  cash_openings (saldo inicial)
```

O detalhe de cada campo está comentado em `src/db/schema.ts`.

## Estrutura de pastas

```
src/
  app/                 páginas (App Router)
    (app)/             área logada: layout com menu, Início, Configurações, módulos
    entrar/            criação da conta (1º acesso) e login
    api/backup/        baixar e restaurar backup
  components/          menu lateral, ícones, formulários
  db/                  schema, conexão, migração, carga inicial
  lib/                 datas, dinheiro, validação, histórico, login, configurações, backup
drizzle/               migrações SQL versionadas
tests/                 testes automáticos (Vitest) e de navegador (tests/e2e)
```

## Usar em vários aparelhos (opcional, depende de você)

Hoje o sistema roda no computador onde for instalado. Para abrir no celular e em outros aparelhos com os mesmos dados é preciso publicar:

1. Criar um banco gratuito no **Turso** e copiar a URL `libsql://…` e o token.
2. Publicar o projeto (por exemplo na **Vercel**, ligada a este repositório do GitHub).
3. Configurar as variáveis `DATABASE_URL`, `DATABASE_AUTH_TOKEN` e `AUTH_SECRET` no painel da hospedagem.
4. Rodar `npm run db:migrate` e `npm run db:seed` apontando para o banco do Turso.

Enquanto isso não for feito, **não há sincronização em nuvem**.
