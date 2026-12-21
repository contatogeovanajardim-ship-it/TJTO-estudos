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
    check("conta criada e entrou", await page.isVisible("h1:has-text('Início')"));
    const body = await page.textContent("main");
    check("início mostra 12 disciplinas / 45 assuntos / 24 blocos", /Disciplinas12/.test(body.replace(/\s/g,"")) && /Assuntos45/.test(body.replace(/\s/g,"")) && /cronograma-base24/.test(body.replace(/\s/g,"")));
    check("início mostra banca não confirmada", body.includes("Banca: não confirmada"));
    check("sessões e questões em zero", /Sessõesdeestudo0/.test(body.replace(/\s/g,"")) && /Registrosdequestões0/.test(body.replace(/\s/g,"")));
    await page.screenshot({ path: `${OUT}/inicio-desktop.png`, fullPage: true });

    // todas as páginas do menu
    const links = await page.$$eval("aside nav a", (as) => as.map((a) => ({ href: a.getAttribute("href"), text: a.textContent.trim() })));
    check("menu tem 26 itens (16 estudos + 9 escritório + configurações)", links.length === 26, String(links.length));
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
    check("backup baixado com todas as tabelas", bk.format === "tjto-estudos-backup" && Object.keys(bk.tables).length === 33, `${Object.keys(bk.tables).length} tabelas`);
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
    check("entrar com a senha certa", await page.isVisible("h1:has-text('Início')"));
    await ctx.storageState({ path: `${OUT}/state.json` });
  } else {
    // fase 2: após reiniciar o servidor
    await login("teste@exemplo.com", "senha-forte-123");
    await page.waitForURL(BASE + "/");
    check("após reiniciar o servidor, a conta continua existindo", await page.isVisible("h1:has-text('Início')"));
    await page.goto(BASE + "/configuracoes", { waitUntil: "networkidle" });
    check("após reiniciar, o perfil salvo continua (5 h/dia)", (await page.inputValue("#dailyHours")) === "5");
    // celular
    const m = await browser.newContext({ ...require("playwright").devices["iPhone 13"], storageState: undefined });
    const mp = await m.newPage();
    await mp.goto(BASE + "/entrar");
    await mp.fill("#email", "teste@exemplo.com"); await mp.fill("#password", "senha-forte-123");
    await mp.click("button:has-text('Entrar')"); await mp.waitForURL(BASE + "/");
    const sidebarHidden = await mp.evaluate(() => document.querySelector("aside").getBoundingClientRect().right <= 0);
    check("celular: menu lateral escondido até tocar", sidebarHidden);
    await mp.screenshot({ path: `${OUT}/inicio-celular.png`, fullPage: true });
    await mp.click("button[aria-label='Abrir menu']");
    await mp.waitForTimeout(400);
    check("celular: botão abre o menu", await mp.evaluate(() => document.querySelector("aside").getBoundingClientRect().left >= 0));
    await mp.screenshot({ path: `${OUT}/menu-celular.png` });
    await mp.click("aside a:has-text('Configurações')");
    await mp.waitForURL(BASE + "/configuracoes");
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check("celular: configurações sem rolagem horizontal", !overflow);
    await m.close();
  }
  check("sem erros de JavaScript na página", errors.length === 0, errors.join(" | "));
  await browser.close();
  console.log(results.join("\n"));
  if (results.some((r) => r.startsWith("FAIL"))) process.exit(1);
})().catch((e) => { console.log(results.join("\n")); console.error(e); process.exit(1); });
