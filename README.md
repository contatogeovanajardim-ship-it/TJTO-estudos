# TJTO-estudos

Plataforma pessoal de gestão de estudos para o concurso do **TJTO** (Técnico e Analista Judiciário), também utilizável para outras provas, concursos e para a faculdade de Direito. A especificação completa está em [`prompt-unificado-plataforma.md`](prompt-unificado-plataforma.md).

## Situação

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1 | Arquitetura, banco de dados, login, navegação, configurações, backup | **Concluída** |
| 2 | Dashboard, cronograma, disciplinas, cronômetro, calendário | **Concluída** |
| 3 | Questões, caderno de erros, revisões, metas, simulados, relatórios | Próxima |
| 4 | TJTO: trilhas, núcleo comum, legislação, jurisprudência, editais, radar, discursivas | — |
| 5 | Diagnóstico inteligente, exportações, ajustes visuais, testes finais | — |

### Como funciona a gestão de estudos (etapa 2)

- **Tempo estudado vem só de sessões**: cronômetro ou lançamento manual. O que está no cronograma é planejado e nunca conta como estudo.
- **Sem dupla contagem**: duas sessões não podem ocupar o mesmo horário; o tempo pausado do cronômetro não conta; sessões com menos de 1 minuto são recusadas.
- **Cronômetro salvo no servidor**: pode recarregar ou fechar a página que a sessão continua.
- **Cronograma**: visões de dia, semana (com arrastar e soltar), mês, lista e ciclo semanal (cronograma-base). "Gerar semana" cria as atividades a partir do ciclo sem duplicar. Reprogramar mantém a original no histórico.
- **Atrasadas**: atividades de dias anteriores que não foram concluídas nem marcadas como não realizadas.
- **Dashboard e calendário**: calculados a partir dos registros; mostram "—" ou um aviso quando ainda não há dados.

Módulos das próximas etapas já aparecem no menu e informam em qual etapa ficam prontos. Não há botões sem função.

## Como rodar no seu computador

Requisitos: [Node.js 20 ou mais novo](https://nodejs.org).

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run build && npm start
```

Abra <http://localhost:3000>. No primeiro acesso, crie sua conta (nome, e-mail e senha). Depois disso o cadastro fica fechado e só a sua conta entra.

- `npm run setup` cria o arquivo `.env` com uma chave de sessão aleatória, cria o banco em `data/tjto.db` e faz a carga inicial. Pode rodar de novo sem duplicar nada.
- Para desenvolver com recarga automática: `npm run dev`.

**Seus dados** ficam em `data/tjto.db`. Essa pasta e o `.env` **não** vão para o GitHub. Faça backups em *Configurações → Backup e restauração*.

## O que já vem configurado

Só a estrutura que você definiu. Nenhum resultado, hora ou questão é inventado.

- Perfil: 4 h/dia, 6 dias, 24 h/semana, meta mensal de 96 h, descanso no domingo, fase pré-edital.
- Concurso principal "TJTO — próximo concurso" (banca **não confirmada**, Técnico e Analista **provisórios**) e, separado, "TJTO 2022 — referência histórica" (Técnico — Apoio Judiciário e Administrativo).
- 12 disciplinas e 45 assuntos de referência (editáveis, não são o programa do próximo edital).
- Cronograma-base de 24 blocos de 60 min (segunda a sábado).
- Metas: 4 h/dia, 24 h/semana, 96 h/mês, 300 questões/semana. Plano dos 3 primeiros meses.
- 10 normas para a lei seca (exigência a confirmar no edital).

## Documentação

- [Arquitetura e modelo do banco](docs/arquitetura.md)
- [Testes e resultados](docs/testes.md)
