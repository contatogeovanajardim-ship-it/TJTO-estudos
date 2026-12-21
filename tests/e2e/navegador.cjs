// Teste de ponta a ponta no navegador (Playwright). Veja docs/testes.md.
// Uso: node tests/e2e/navegador.cjs <pasta-de-saida> 1   (depois reinicie o servidor e rode com 2)
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE_URL || "http://localhost:3100";
const OUT = process.argv[2];
const phase = process.argv[3] || "1";
const results = [];
const check = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const login = async (email, pw) => {
    await page.goto(BASE + "/entrar", { waitUntil: "networkidle" });
    await page.fill("#email", email); await page.fill("#password", pw);
    await page.click("button:has-text('Entrar')");
  };

  if (phase === "1") {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    check("sem login vai para /entrar", page.url().endsWith("/entrar"));
    check("primeiro acesso mostra criação de conta", await page.isVisible("text=Criar conta e entrar"));
    // validação: senhas diferentes
    await page.fill("#name", "Teste E2E"); await page.fill("#email", "teste@exemplo.com");
    await page.fill("#password", "senha-forte-123"); await page.fill("#confirm", "outra-senha-123");
    await page.click("text=Criar conta e entrar");
    await page.waitForSelector("main [role=alert]");
    { const t = await page.textContent("main [role=alert]"); check("valida confirmação de senha", t.includes("não conferem"), t); }
    check("dados digitados continuam no formulário após erro", (await page.inputValue("#email")) === "teste@exemplo.com");
    await page.fill("#confirm", "senha-forte-123");
    await page.click("text=Criar conta e entrar");
    await page.waitForURL(BASE + "/");
    check("conta criada e entrou no dashboard", await page.isVisible("h1:has-text('Dashboard')"));
    const body = await page.textContent("main");
    check("dashboard sem registros avisa que não há estudo", body.includes("Ainda não há estudo registrado"));
    check("dashboard não inventa números (0min hoje, 0 questões)", body.replace(/\s/g, "").includes("Estudadohoje0min") && body.replace(/\s/g, "").includes("Questõesresolvidas0"));
    check("dashboard mostra banca não confirmada", body.includes("banca não confirmada"));
    await page.screenshot({ path: `${OUT}/dashboard-vazio.png`, fullPage: true });

    // todas as páginas do menu
    const links = await page.$$eval("aside nav a", (as) => as.map((a) => ({ href: a.getAttribute("href"), text: a.textContent.trim() })));
    check("menu tem 17 itens (16 estudos + configurações)", links.length === 17, String(links.length));
    let bad = [];
    for (const l of links) {
      const r = await page.goto(BASE + l.href);
      const h1 = await page.textContent("h1").catch(() => "");
      if (r.status() !== 200 || !h1) bad.push(`${l.href} ${r.status()}`);
    }
    check("todas as páginas do menu abrem", bad.length === 0, bad.join(", "));
    const r404 = await page.goto(BASE + "/nao-existe");
    check("página inexistente dá 404", r404.status() === 404);

    // configurações: perfil
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    await page.fill("#dailyHours", "5");
    check("horas por semana recalculam (5 × 6 = 30)", (await page.textContent("form >> text=(calculado)").catch(()=>"")) !== null && (await page.locator("text=30 h").count()) > 0);
    await page.fill("#monthlyHours", "120");
    await page.click("text=Salvar perfil");
    await page.waitForSelector("text=Perfil salvo.");
    await page.reload({ waitUntil: "networkidle" });
    check("perfil persistiu após recarregar", (await page.inputValue("#dailyHours")) === "5" && (await page.inputValue("#monthlyHours")) === "120");
    // validação: todos os dias como descanso → erro
    for (const d of ["Segunda","Terça","Quarta","Quinta","Sexta","Sábado"]) await page.click(`label:has-text('${d}')`);
    await page.click("text=Salvar perfil");
    await page.waitForSelector("main [role=alert]");
    check("valida perfil sem dias de estudo", (await page.textContent("main [role=alert]")).length > 0, await page.textContent("main [role=alert]"));
    await page.reload({ waitUntil: "networkidle" });

    // intervalos
    await page.click("text=+ Intervalo");
    await page.locator("input[name=days]").last().fill("60");
    await page.click("text=Salvar intervalos");
    await page.waitForSelector("text=Intervalos salvos.");
    await page.reload({ waitUntil: "networkidle" });
    check("intervalo de 60 dias salvo", (await page.locator("input[name=days]").count()) === 5);

    // tema escuro
    await page.click("label:has-text('Escuro')");
    await page.click("text=Salvar aparência");
    await page.waitForSelector("text=Aparência salva.");
    await page.reload({ waitUntil: "networkidle" });
    check("modo escuro aplicado", (await page.getAttribute("html", "class"))?.includes("dark"));
    await page.screenshot({ path: `${OUT}/configuracoes-escuro.png`, fullPage: true });
    await page.click("label:has-text('Claro')"); await page.click("text=Salvar aparência"); await page.waitForSelector("text=Aparência salva.");

    // histórico
    await page.reload({ waitUntil: "networkidle" });
    check("histórico registra as alterações", (await page.locator("section:has-text('Histórico') tbody tr").count()) >= 3);
    await page.screenshot({ path: `${OUT}/configuracoes-claro.png`, fullPage: true });

    // backup: baixar
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("text=Baixar backup completo")]);
    const file = `${OUT}/backup.json`; await dl.saveAs(file);
    const bk = JSON.parse(fs.readFileSync(file, "utf8"));
    check("backup baixado com todas as tabelas", bk.format === "tjto-estudos-backup" && Object.keys(bk.tables).length === 23, `${Object.keys(bk.tables).length} tabelas`);
    check("backup não contém senha", !JSON.stringify(bk).includes("password"));

    // restaurar sem confirmação correta → bloqueado pelo navegador; com arquivo inválido → erro
    fs.writeFileSync(`${OUT}/invalido.json`, '{"foo":1}');
    await page.setInputFiles("input[type=file]", `${OUT}/invalido.json`);
    await page.fill("input[name=confirmacao]", "SUBSTITUIR");
    await page.click("text=Restaurar backup");
    await page.waitForSelector("main [role=alert]");
    check("rejeita arquivo de backup inválido", (await page.textContent("main [role=alert]")).includes("backup"));
    // muda o perfil e restaura o backup → volta para 5 h
    await page.fill("#dailyHours", "3"); await page.click("text=Salvar perfil"); await page.waitForSelector("text=Perfil salvo.");
    await page.setInputFiles("input[type=file]", file);
    await page.fill("input[name=confirmacao]", "SUBSTITUIR");
    await page.click("text=Restaurar backup");
    await page.waitForSelector("text=Backup restaurado");
    await page.reload({ waitUntil: "networkidle" });
    check("restauração devolveu os dados do backup (5 h/dia)", (await page.inputValue("#dailyHours")) === "5");


    // ───────── Etapa 2: gestão de estudos ─────────
    page.on("dialog", (d) => d.accept());
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const nowBr = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(new Date()));
    // disciplinas
    await page.goto(BASE + "/disciplinas", { waitUntil: "networkidle" });
    check("disciplinas: 12 cadastradas", (await page.locator("main a[href^='/disciplinas/']").count()) === 12);
    await page.click("button:has-text('Nova disciplina')");
    await page.fill("#d-name", "direito constitucional");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("dialog[open] [role=alert]");
    check("disciplinas: recusa nome repetido", (await page.textContent("dialog[open] [role=alert]")).includes("Já existe"));
    await page.fill("#d-name", "Direito Eleitoral E2E");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("main a:has-text('Direito Eleitoral E2E')");
    check("disciplinas: nova disciplina criada", true);
    await page.click("main a:has-text('Direito Eleitoral E2E')");
    await page.waitForSelector("h1:has-text('Direito Eleitoral E2E')");
    await page.click("main button:has-text('Novo assunto')");
    await page.fill("#t-name", "Partidos políticos");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("main td:has-text('Partidos políticos')");
    check("disciplinas: assunto criado e listado", true);
    await page.screenshot({ path: `${OUT}/disciplina-detalhe.png`, fullPage: true });

    // ciclo semanal
    await page.goto(BASE + "/cronograma?view=ciclo", { waitUntil: "networkidle" });
    check("ciclo: 24 blocos do cronograma-base", (await page.locator("main section ol > li").count()) === 24);
    await page.screenshot({ path: `${OUT}/cronograma-ciclo.png`, fullPage: true });

    // semana: gerar a partir do cronograma-base (sem duplicar)
    await page.goto(BASE + "/cronograma", { waitUntil: "networkidle" });
    await page.click("button:has-text('Gerar semana do cronograma-base')");
    await page.waitForSelector("main [role=status]:has-text('atividades criadas'), main :text('atividades criadas')");
    const cards1 = await page.locator("[data-testid=activity-card]").count();
    check("semana: atividades geradas", cards1 > 0, `${cards1} atividades`);
    await page.click("button:has-text('Gerar semana do cronograma-base')");
    await page.waitForSelector("main :text('nada foi duplicado')");
    check("semana: gerar de novo não duplica", (await page.locator("[data-testid=activity-card]").count()) === cards1);

    // arrastar uma atividade futura para outro dia
    const days = page.locator("main section[aria-label]");
    const nDays = await days.count();
    let moved = false;
    for (let i = 0; i < nDays - 1 && !moved; i++) {
      const sec = days.nth(i);
      const label = await sec.getAttribute("aria-label");
      const card = sec.locator("[data-testid=activity-card][draggable=true]").first();
      if (!(await card.count())) continue;
      const dateTxt = label.split(" ")[1];
      const [dd, mm] = dateTxt.split("/");
      if (`${today.slice(0, 4)}-${mm}-${dd}` <= today) continue;
      const before = await days.nth(i + 1).locator("[data-testid=activity-card]").count();
      await card.dragTo(days.nth(i + 1));
      await page.waitForSelector("main :text('Movida para')", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(500);
      moved = (await days.nth(i + 1).locator("[data-testid=activity-card]").count()) === before + 1;
    }
    check("semana: arrastar e soltar muda a data da atividade", moved);

    // nova atividade hoje
    await page.click("main button:has-text('Nova atividade')");
    await page.fill("#af-date", today);
    await page.fill("#af-start", "06:00"); await page.fill("#af-end", "05:00");
    await page.selectOption("#af-disc", { label: "Direito Constitucional" });
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("dialog[open] [role=alert]");
    check("atividade: valida horário final antes do inicial", (await page.textContent("dialog[open] [role=alert]")).includes("depois do inicial"));
    check("atividade: dados continuam no formulário após erro", (await page.inputValue("#af-start")) === "06:00");
    await page.fill("#af-end", "07:30");
    await page.fill("#af-sub", "Teste E2E — controle de constitucionalidade");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.goto(BASE + "/cronograma?view=dia", { waitUntil: "networkidle" });
    const myCard = page.locator("[data-testid=activity-card]:has-text('controle de constitucionalidade')");
    check("atividade: criada no dia com previsto de 1h30", (await myCard.count()) === 1 && (await myCard.textContent()).includes("0min / 1h30"));

    // cronômetro: inicia, sobrevive ao recarregar, pausa e descarta
    await page.goto(BASE + "/cronometro", { waitUntil: "networkidle" });
    await page.selectOption("#st-disc", { label: "Direito Penal" });
    await page.click("main button:has-text('Iniciar')");
    await page.waitForSelector("[data-testid=timer-display]");
    await page.waitForTimeout(2200);
    await page.reload({ waitUntil: "networkidle" });
    const t1 = await page.textContent("[data-testid=timer-display]");
    check("cronômetro: continua contando após recarregar", t1 >= "00:00:02", t1);
    await page.click("main button:has-text('Pausar')");
    await page.waitForSelector("main :text('Pausado')");
    const p1 = await page.textContent("[data-testid=timer-display]");
    await page.waitForTimeout(1500);
    check("cronômetro: pausado não conta", (await page.textContent("[data-testid=timer-display]")) === p1);
    await page.click("main button:has-text('Finalizar e salvar')");
    await page.waitForSelector("main [role=alert]");
    check("cronômetro: recusa sessão com menos de 1 minuto", (await page.textContent("main [role=alert]")).length > 0, await page.textContent("main [role=alert]"));
    await page.click("main button:has-text('Descartar')");
    await page.waitForSelector("main button:has-text('Iniciar')");
    check("cronômetro: descartar não registra tempo", await page.isVisible("text=Nenhuma sessão registrada ainda."));

    // sessão manual ligada à atividade de hoje
    const h0 = Math.max(0, Math.min(nowBr - 1, 22));
    const hh = (n) => String(n).padStart(2, "0");
    await page.click("main button:has-text('Lançar sessão manual')");
    await page.fill("#ms-date", today);
    await page.fill("#ms-start", `${hh(h0)}:00`); await page.fill("#ms-end", `${hh(h0)}:50`);
    await page.selectOption("#ms-disc", { label: "Direito Constitucional" });
    await page.selectOption("#ms-act", { label: (await page.locator("#ms-act option", { hasText: "controle de constitucionalidade" }).first().textContent()).trim() });
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("main li:has-text('Direito Constitucional')");
    check("sessão manual: registrada (50min)", (await page.textContent("main section:has-text('Sessões dos últimos')")).includes("50min"));
    await page.click("main button:has-text('Lançar sessão manual')");
    await page.fill("#ms-date", today);
    await page.fill("#ms-start", `${hh(h0)}:30`); await page.fill("#ms-end", `${hh(h0)}:59`);
    await page.selectOption("#ms-disc", { label: "Direito Penal" });
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("dialog[open] [role=alert]");
    check("sessão manual: recusa horário sobreposto (sem contar duas vezes)", (await page.textContent("dialog[open] [role=alert]")).includes("duas vezes"));
    await page.click("dialog[open] button[aria-label=Fechar]");
    await page.screenshot({ path: `${OUT}/cronometro.png`, fullPage: true });

    // cronograma mostra o realizado e permite concluir
    await page.goto(BASE + "/cronograma?view=dia", { waitUntil: "networkidle" });
    check("atividade: realizado aparece (50min / 1h30)", (await myCard.textContent()).includes("50min / 1h30"));
    check("atividade: ficou em andamento após a sessão", (await myCard.textContent()).includes("Em andamento"));
    await myCard.locator("button[title=Concluir]").click();
    await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=activity-card]")].some((c) => c.textContent.includes("controle de constitucionalidade") && c.textContent.includes("Concluído")));
    check("atividade: concluída", true);
    await page.screenshot({ path: `${OUT}/cronograma-dia.png`, fullPage: true });
    // reprogramar outra atividade aberta de hoje (se houver)
    const other = page.locator("[data-testid=activity-card]:not(:has-text('controle de constitucionalidade')):has(button[title=Reprogramar])").first();
    if (await other.count()) {
      await other.locator("button[title=Reprogramar]").click();
      const tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
      await page.fill("#rp-date", tomorrow);
      await page.fill("#rp-reason", "teste e2e");
      await page.click("dialog[open] button:has-text('Reprogramar')");
      await page.goto(BASE + "/cronograma?view=lista", { waitUntil: "networkidle" });
      check("reprogramar: original fica no histórico como reprogramada", (await page.locator("main td span:has-text('Reprogramado')").count()) >= 1);
    }
    await page.goto(BASE + "/cronograma", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/cronograma-semana.png`, fullPage: true });
    await page.goto(BASE + "/cronograma?view=mes", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/cronograma-mes.png`, fullPage: true });

    // dashboard e calendário refletem a sessão
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    { const b = (await page.textContent("main")).replace(/\s/g, "");
      check("dashboard: estudado hoje = 50min", b.includes("Estudadohoje50min"));
      check("dashboard: sequência de 1 dia", b.includes("Sequênciadeestudo1dia"));
      check("dashboard: gráfico de horas por dia aparece", !b.includes("Semestudoregistradonosúltimos30dias")); }
    await page.screenshot({ path: `${OUT}/dashboard.png`, fullPage: true });
    await page.click("main button:has-text('Ver tabela') >> nth=0");
    check("dashboard: gráfico tem visão em tabela", await page.isVisible("main table"));
    await page.goto(BASE + "/calendario", { waitUntil: "networkidle" });
    check("calendário: detalhe do dia mostra a sessão", (await page.textContent("aside[aria-label='Detalhes do dia']")).includes("Direito Constitucional"));
    check("calendário: dia de hoje com 50min", (await page.locator(`[data-testid=cal-day][aria-label^='${today.split("-").reverse().join("/")}']`).textContent()).includes("50min"));
    await page.screenshot({ path: `${OUT}/calendario.png`, fullPage: true });
    // modo escuro no dashboard
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    await page.click("label:has-text('Escuro')"); await page.click("text=Salvar aparência"); await page.waitForSelector("text=Aparência salva.");
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/dashboard-escuro.png`, fullPage: true });
    await page.goto(BASE + "/calendario", { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/calendario-escuro.png`, fullPage: true });
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    await page.click("label:has-text('Claro')"); await page.click("text=Salvar aparência"); await page.waitForSelector("text=Aparência salva.");

    // ───────── Etapa 3: desempenho ─────────
    const flat = async () => (await page.textContent("main")).replace(/\s/g, "");
    // salvo = janela fechou, ou mostrou a confirmação (formulários que ficam abertos para o próximo registro)
    const closed = async () => {
      await page.waitForTimeout(300); await page.waitForLoadState("networkidle");
      await page.waitForFunction(() => !document.querySelector("dialog[open]") || document.querySelector("dialog[open] [role=status], dialog[open] [role=alert]"));
      const err = await page.$("dialog[open] [role=alert]");
      if (err) throw new Error("erro ao salvar: " + (await err.textContent()));
      if (await page.$("dialog[open]")) { await page.keyboard.press("Escape"); await page.waitForSelector("dialog[open]", { state: "detached" }); }
      await page.waitForLoadState("networkidle");
    };
    // questões: soma validada, erros automáticos
    await page.goto(BASE + "/questoes", { waitUntil: "networkidle" });
    await page.click("main button:has-text('Registrar questões')");
    await page.selectOption("#qf-disc", { label: "Direito Constitucional" });
    await page.fill("#qf-board", "FGV");
    await page.fill("#qf-total", "20"); await page.fill("#qf-correct", "12");
    check("questões: erros calculados automaticamente (20 − 12 = 8)", (await page.inputValue("#qf-wrong")) === "8");
    await page.fill("#qf-wrong", "9");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("dialog[open] [role=alert]");
    check("questões: recusa acertos + erros diferente da quantidade", (await page.textContent("dialog[open] [role=alert]")).length > 0, await page.textContent("dialog[open] [role=alert]"));
    await page.fill("#qf-wrong", "8");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("main td:has-text('12/20')");
    check("questões: registro salvo com 60% de acerto", (await page.textContent("main tr:has-text('12/20')")).includes("60%"));
    // enviar errada ao caderno, com anexo
    fs.writeFileSync(`${OUT}/anexo.png`, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
    await page.click("main button[title^='Enviar errada ao caderno']");
    await page.fill("#ef-statement", "Questão E2E sobre mandado de segurança");
    await page.selectOption("#ef-reason", { index: 1 });
    await page.setInputFiles("#ef-files", `${OUT}/anexo.png`);
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("main button[title*='faltam 7']");
    check("caderno: errada enviada, contador cai para 7 restantes", true);
    // limite: registro com 1 errada só aceita 1 envio
    await page.click("main button:has-text('Registrar questões')");
    await page.selectOption("#qf-disc", { label: "Língua Portuguesa" });
    await page.fill("#qf-total", "1"); await page.fill("#qf-correct", "0");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("main button[title*='faltam 1']");
    await page.click("main button[title*='faltam 1']");
    await page.fill("#ef-ref", "Q-E2E-2");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("main button[title='Todas as erradas já estão no caderno']");
    check("caderno: não envia mais erradas do que o registro tem", await page.isDisabled("main button[title='Todas as erradas já estão no caderno'] >> nth=0"));
    await page.screenshot({ path: `${OUT}/questoes.png`, fullPage: true });
    await page.goto(BASE + "/caderno-de-erros", { waitUntil: "networkidle" });
    check("caderno: 2 erros listados", (await page.locator("[data-testid=error-card]").count()) === 2);
    await page.click("[data-testid=error-card] button:has-text('anexo')");
    { const href = await page.getAttribute("main a[href^='/api/anexos/']", "href");
      const r = await page.request.get(BASE + href);
      check("caderno: anexo salvo e aberto (imagem)", r.status() === 200 && (r.headers()["content-type"] || "").startsWith("image/png")); }
    await page.fill("input[name=q]", "mandado");
    await page.click("main button:has-text('Aplicar')"); await page.waitForLoadState("networkidle");
    check("caderno: pesquisa no enunciado filtra", (await page.locator("[data-testid=error-card]").count()) === 1);
    await page.click("[data-testid=error-card] button[title^='Errei de novo']");
    await page.waitForSelector("[data-testid=error-card]:has-text('1 reincidência'), [data-testid=error-card]:has-text('Reincidência')");
    check("caderno: reincidência registrada", true);
    await page.screenshot({ path: `${OUT}/caderno-de-erros.png`, fullPage: true });

    // revisões automáticas ao concluir assunto
    await page.goto(BASE + "/disciplinas", { waitUntil: "networkidle" });
    await page.click("main a:has-text('Direito Eleitoral E2E')");
    await page.waitForSelector("main td:has-text('Partidos políticos')");
    await page.click("main tr:has-text('Partidos políticos') button[title='Concluir assunto']");
    await page.waitForSelector("main [role=status]:has-text('revisões programadas')");
    check("revisões: concluir assunto programa as revisões", true, await page.textContent("main [role=status]"));
    await page.goto(BASE + "/revisoes?aba=proximas", { waitUntil: "networkidle" });
    { const n = await page.locator("[data-testid=review-item]:has-text('Partidos políticos')").count();
      check("revisões: 5 revisões automáticas (1, 7, 15, 30 e 60 dias)", n === 5, String(n)); }
    // revisão manual para hoje → fila → concluir
    await page.click("main button:has-text('Nova revisão')");
    await page.selectOption("#nr-disc", { label: "Direito Constitucional" });
    await page.fill("#nr-due", today);
    await page.click("dialog[open] button:has-text('Criar revisão')"); await closed();
    await page.goto(BASE + "/revisoes", { waitUntil: "networkidle" });
    check("revisões: revisão de hoje aparece na fila do dia", (await page.locator("[data-testid=review-item]").count()) >= 1);
    await page.screenshot({ path: `${OUT}/revisoes.png`, fullPage: true });
    await page.click("[data-testid=review-item] button:has-text('Concluir') >> nth=0");
    await page.click("dialog[open] button:has-text('Concluir revisão')");
    check("revisões: exige o nível de domínio para concluir", await page.isVisible("dialog[open]"));
    await page.check("dialog[open] input[name=mastery][value=lembro_bem]");
    await page.click("dialog[open] button:has-text('Concluir revisão')"); await closed();
    // reagendar a primeira próxima
    await page.goto(BASE + "/revisoes?aba=proximas", { waitUntil: "networkidle" });
    await page.click("[data-testid=review-item] button[title=Reagendar] >> nth=0");
    await page.fill("dialog[open] input[type=date]", (() => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); })());
    await page.click("dialog[open] button:has-text('Reagendar')"); await closed();
    await page.goto(BASE + "/revisoes?aba=historico", { waitUntil: "networkidle" });
    { const t = await page.textContent("main");
      check("revisões: histórico tem a concluída e a reagendada", t.includes("Concluída") && t.includes("Reagendada")); }

    // metas
    await page.goto(BASE + "/metas", { waitUntil: "networkidle" });
    await page.click("main button:has-text('Nova meta')");
    await page.selectOption("#gf-period", "diaria"); await page.selectOption("#gf-metric", "questoes"); await page.fill("#gf-target", "10");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("main :text('Cumprida')");
    check("metas: meta de 10 questões no dia aparece cumprida (21 feitas)", true);
    await page.click("main button:has-text('Nova meta')");
    await page.selectOption("#gf-period", "diaria"); await page.selectOption("#gf-metric", "questoes"); await page.fill("#gf-target", "30");
    await page.click("dialog[open] button:has-text('Salvar')");
    await page.waitForSelector("dialog[open] [role=alert]");
    check("metas: recusa segunda meta ativa igual", true, await page.textContent("dialog[open] [role=alert]"));
    await page.keyboard.press("Escape");
    await page.screenshot({ path: `${OUT}/metas.png`, fullPage: true });

    // simulados: distribuição conta uma vez só
    await page.goto(BASE + "/simulados", { waitUntil: "networkidle" });
    await page.click("main button:has-text('Registrar simulado')");
    await page.fill("#mf-name", "Simulado E2E 1");
    await page.click("dialog[open] button:has-text('Adicionar disciplina')");
    await page.click("dialog[open] button:has-text('Adicionar disciplina')");
    await page.selectOption("dialog[open] select[name=distDiscipline] >> nth=0", { label: "Direito Constitucional" });
    await page.fill("dialog[open] input[name=distQuestions] >> nth=0", "10"); await page.fill("dialog[open] input[name=distCorrect] >> nth=0", "7");
    await page.selectOption("dialog[open] select[name=distDiscipline] >> nth=1", { label: "Língua Portuguesa" });
    await page.fill("dialog[open] input[name=distQuestions] >> nth=1", "10"); await page.fill("dialog[open] input[name=distCorrect] >> nth=1", "5");
    check("simulados: total e acertos somados da distribuição (20 / 12)", (await page.inputValue("#mf-total")) === "20" && (await page.inputValue("#mf-correct")) === "12");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.waitForSelector("[data-testid=mock-row]:has-text('12/20')");
    check("simulados: registrado com 12/20", true);
    await page.click("[data-testid=mock-row] button[title=Editar]");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    await page.goto(BASE + "/questoes?periodo=7d", { waitUntil: "networkidle" });
    { const b = await flat(); check("simulados: questões entram uma vez só, mesmo após editar (41)", b.includes("Questões41") || b.includes("Questõesresolvidas41"), b.match(/Questões\D{0,12}\d+/)?.[0]); }
    await page.goto(BASE + "/simulados", { waitUntil: "networkidle" });
    await page.click("main button:has-text('Novo modelo')");
    await page.fill("#mf-name", "Modelo E2E");
    await page.fill("#mf-total", "60");
    await page.click("dialog[open] button:has-text('Salvar')"); await closed();
    check("simulados: modelo criado", (await page.locator("[data-testid=mock-template]").count()) === 1);
    await page.click("[data-testid=mock-template] button[title='Usar este modelo']");
    check("simulados: usar modelo preenche o formulário", (await page.inputValue("#mf-total")) === "60");
    await page.keyboard.press("Escape");
    await page.screenshot({ path: `${OUT}/simulados.png`, fullPage: true });

    // relatórios
    await page.goto(BASE + "/relatorios?periodo=7d", { waitUntil: "networkidle" });
    { const b = await flat(); check("relatório: questões do período (41) e horas (50min)", b.includes("Questões41") && b.includes("Horasestudadas50min")); }
    await page.screenshot({ path: `${OUT}/relatorio.png`, fullPage: true });
    { const [dl] = await Promise.all([page.waitForEvent("download"), page.click("main a:has-text('Exportar CSV')")]);
      const csv = fs.readFileSync(await dl.path(), "utf8");
      check("relatório: CSV baixado com o resumo", csv.includes("Relatório de estudos") && csv.includes(";"), dl.suggestedFilename()); }
    await page.goto(BASE + `/relatorios?aba=semanal&semana=${today}`, { waitUntil: "networkidle" });
    await page.screenshot({ path: `${OUT}/relatorio-semanal.png`, fullPage: true });
    check("relatório semanal: tem sugestão para a próxima semana", await page.isVisible("main button:has-text('Confirmar e incluir no cronograma')"));
    await page.click("main button:has-text('Confirmar e incluir no cronograma')");
    await page.waitForSelector("main :text('Já incluídas no cronograma')");
    check("relatório semanal: sugestão só entra após confirmar", true);
    await page.reload({ waitUntil: "networkidle" });
    check("relatório semanal: após confirmar, não sugere de novo (sem duplicar)", !(await page.isVisible("main button:has-text('Confirmar e incluir no cronograma')")) && (await page.textContent("main")).includes("Já incluídas no cronograma"));
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    check("dashboard: mostra as metas cadastradas", (await page.textContent("main")).includes("Ver todas as metas"));

    // sair e entrar
    await page.click("aside button[title=Sair]");
    await page.waitForURL(BASE + "/entrar");
    check("sair encerra a sessão", page.url().endsWith("/entrar") && await page.isVisible("button:has-text('Entrar')"));
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    check("após sair, páginas protegidas pedem login", page.url().endsWith("/entrar"));
    await login("teste@exemplo.com", "senha-errada");
    await page.waitForSelector("main [role=alert]");
    check("senha errada é recusada", (await page.textContent("main [role=alert]")).includes("incorretos"));
    await login("teste@exemplo.com", "senha-forte-123");
    await page.waitForURL(BASE + "/");
    check("entrar com a senha certa", await page.isVisible("h1:has-text('Dashboard')"));
    await ctx.storageState({ path: `${OUT}/state.json` });
  } else {
    // fase 2: após reiniciar o servidor
    await login("teste@exemplo.com", "senha-forte-123");
    await page.waitForURL(BASE + "/");
    check("após reiniciar o servidor, a conta continua existindo", await page.isVisible("h1:has-text('Dashboard')"));
    { const b = (await page.textContent("main")).replace(/\s/g, "");
      check("após reiniciar, o tempo estudado continua (50min hoje)", b.includes("Estudadohoje50min"), b.slice(0, 0)); }
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    check("após reiniciar, o perfil salvo continua (5 h/dia)", (await page.inputValue("#dailyHours")) === "5");
    await page.goto(BASE + "/caderno-de-erros", { waitUntil: "networkidle" });
    check("após reiniciar, o caderno de erros continua (2 erros)", (await page.locator("[data-testid=error-card]").count()) === 2);
    await page.goto(BASE + "/simulados", { waitUntil: "networkidle" });
    check("após reiniciar, o simulado continua", (await page.locator("[data-testid=mock-row]").count()) === 1);
    // celular
    const m = await browser.newContext({ ...require("playwright").devices["iPhone 13"], storageState: undefined });
    const mp = await m.newPage();
    await mp.goto(BASE + "/entrar");
    await mp.fill("#email", "teste@exemplo.com"); await mp.fill("#password", "senha-forte-123");
    await mp.click("button:has-text('Entrar')"); await mp.waitForURL(BASE + "/");
    const sidebarHidden = await mp.evaluate(() => document.querySelector("aside").getBoundingClientRect().right <= 0);
    check("celular: menu lateral escondido até tocar", sidebarHidden);
    await mp.screenshot({ path: `${OUT}/dashboard-celular.png`, fullPage: true });
    await mp.click("button[aria-label='Abrir menu']");
    await mp.waitForTimeout(400);
    check("celular: botão abre o menu", await mp.evaluate(() => document.querySelector("aside").getBoundingClientRect().left >= 0));
    await mp.screenshot({ path: `${OUT}/menu-celular.png` });
    await mp.click("aside a:has-text('Configurações')");
    await mp.waitForURL(BASE + "/configuracoes");
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check("celular: configurações sem rolagem horizontal", !overflow);
    for (const path of ["/", "/cronograma", "/cronograma?view=mes", "/cronometro", "/calendario", "/disciplinas", "/questoes", "/caderno-de-erros", "/revisoes", "/revisoes?aba=proximas", "/metas", "/simulados", "/relatorios", "/relatorios?aba=semanal"]) {
      await mp.goto(BASE + path, { waitUntil: "networkidle" });
      const ov = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(`celular: ${path} sem rolagem horizontal`, !ov);
    }
    await mp.goto(BASE + "/cronograma", { waitUntil: "networkidle" });
    await mp.screenshot({ path: `${OUT}/cronograma-celular.png`, fullPage: true });
    for (const [path, f] of [["/caderno-de-erros", "caderno"], ["/simulados", "simulados"], ["/relatorios", "relatorio"]]) { await mp.goto(BASE + path, { waitUntil: "networkidle" }); await mp.screenshot({ path: `${OUT}/${f}-celular.png`, fullPage: true }); }
    await m.close();
  }
  check("sem erros de JavaScript na página", errors.length === 0, errors.join(" | "));
  await browser.close();
  console.log(results.join("\n"));
  if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
})().catch((e) => { console.log(results.join("\n")); console.error(e); process.exit(1); });
