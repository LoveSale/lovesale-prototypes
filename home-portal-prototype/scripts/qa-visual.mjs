/* QA Visual e Funcional Deterministico com Playwright (zero tokens de MCP).
   Sobe servidor HTTP efemero em porta livre, testa visao usuario + ADM,
   percorre todas as estacoes e fichas da ADM, detecta erros de console/JS/404/overflow/botoes piscando duplicados
   e salva PNGs em .artifacts/qa/.
   Uso:
     node scripts/qa-visual.mjs --modulo lideres --tag atual
     node scripts/qa-visual.mjs --all --tag regressao */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import modulos from '../lib/modulos.js';
import { createStaticServer } from './serve-local.mjs';
import { createRequire } from 'node:module';

const { sessaoAdm, CHAVE: CHAVE_SESSAO } = createRequire(import.meta.url)('../tests/sessao-fixture.cjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALL_MODULES = modulos.lista.map(({ codigo }) => codigo);

function parseArgs(argv) {
  const args = { modulo: null, all: false, tag: 'atual', mobile: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--modulo' && argv[i + 1]) args.modulo = argv[++i];
    else if (argv[i] === '--tag' && argv[i + 1]) args.tag = argv[++i];
    else if (argv[i] === '--all') args.all = true;
    else if (argv[i] === '--mobile') args.mobile = true;
    else if (argv[i] === '--no-mobile') args.mobile = false;
  }
  if (!args.all && !args.modulo) args.modulo = 'lideres';
  return args;
}

async function inspectPageHealth(page) {
  return page.evaluate(() => {
    const docEl = document.documentElement;
    const horizontalOverflow = docEl.scrollWidth > window.innerWidth + 2;
    const brokenImages = Array.from(document.querySelectorAll('img'))
      .filter(img => img.offsetParent !== null && (!img.complete || img.naturalWidth === 0))
      .map(img => img.getAttribute('src') || '(sem src)');

    // Verifica linhas de grade com mais de 1 botao em destaque pulsante (regra #17)
    const multiPulseRows = [];
    document.querySelectorAll('table.gadv tbody tr').forEach((tr, idx) => {
      const pulsing = tr.querySelectorAll('.gb.proxima');
      if (pulsing.length > 1) multiPulseRows.push({ row: idx + 1, count: pulsing.length });
    });

    // Palavra partida no meio: a mesma palavra em duas linhas (Range com mais de um topo).
    const brokenWords = [];
    const tabela = document.querySelector('table.gadv');
    if (tabela) {
      const walker = document.createTreeWalker(tabela, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const texto = node.textContent;
        if (!texto || !texto.trim()) continue;
        let base = 0;
        for (const palavra of texto.match(/\S+/g) || []) {
          const ini = texto.indexOf(palavra, base);
          base = ini + palavra.length;
          const range = document.createRange();
          range.setStart(node, ini);
          range.setEnd(node, ini + palavra.length);
          const topos = new Set([...range.getClientRects()].filter(r => r.width > 0 && r.height > 0)
            .map(r => Math.round(r.top)));
          if (topos.size > 1) brokenWords.push(palavra);
        }
      }
    }

    // Botao com o rotulo maior que a area interna (56 x 56 px) e linhas de botoes por celula de Acoes.
    const clippedButtons = [];
    const actionCells = [];
    document.querySelectorAll('.gb').forEach(btn => {
      if (btn.offsetParent === null) return;
      const rotulo = btn.lastChild && btn.lastChild.nodeType === 3 ? btn.lastChild.textContent.trim() : '';
      if (!rotulo) return;
      const range = document.createRange();
      range.selectNodeContents(btn.lastChild);
      const br = btn.getBoundingClientRect();
      const tr = range.getBoundingClientRect();
      if (tr.right > br.right - 1 || tr.left < br.left + 1) clippedButtons.push(rotulo);
    });
    document.querySelectorAll('table.gadv td.acoes').forEach(td => {
      if (td.offsetParent === null) return;
      const botoes = [...td.querySelectorAll('.gb')];
      const porLinha = {};
      botoes.forEach(b => {
        const topo = Math.round(b.getBoundingClientRect().top);
        porLinha[topo] = (porLinha[topo] || 0) + 1;
      });
      const linhas = Object.values(porLinha);
      actionCells.push({ botoes: botoes.length, linhas: linhas.length, maxPorLinha: Math.max(0, ...linhas) });
    });

    // Titulo de coluna que invade a coluna vizinha
    const clippedHeaders = Array.from(document.querySelectorAll('table.gadv th'))
      .filter(th => th.offsetParent !== null && th.scrollWidth > th.clientWidth + 1)
      .map(th => th.innerText.trim());

    return {
      title: document.title,
      url: location.href,
      horizontalOverflow,
      scrollWidth: docEl.scrollWidth,
      innerWidth: window.innerWidth,
      brokenImages,
      multiPulseRows,
      clippedButtons,
      brokenWords,
      actionCells,
      clippedHeaders
    };
  });
}

async function runModuleQA(browser, baseUrl, modulo, tag, includeMobile) {
  const outDir = path.join(ROOT, '.artifacts', 'qa', modulo, tag);
  fs.mkdirSync(outDir, { recursive: true });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const screenshots = [];
  const checks = [];

  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(([chave, sessao]) => {
    localStorage.setItem(chave, sessao);
  }, [CHAVE_SESSAO, sessaoAdm()]);
  const page = await context.newPage();
  // O painel de testes (/api/testes) so existe na Vercel: responde vazio no QA local (item 40).
  await page.route('**/api/testes*', route => route.fulfill({
    status: 200, contentType: 'application/json', body: '{"itens":[]}'
  }));

  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('response', res => {
    const url = res.url();
    // Ignora chamadas externas de fontes/ViaCEP; valida todos os recursos locais
    if (url.startsWith(baseUrl) && res.status() >= 400) {
      failedRequests.push({ status: res.status(), url: url.replace(baseUrl, '') });
    }
  });

  // 1. Visao do Usuario (Full HD 1920x1080)
  await page.goto(`${baseUrl}/app/dashboard/${modulo}/index.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const userInit = await inspectPageHealth(page);
  const shot1 = path.join(outDir, '01-usuario-inicial-1920.png');
  await page.screenshot({ path: shot1, fullPage: true });
  screenshots.push(path.relative(ROOT, shot1));
  checks.push({ tela: 'usuario-inicial-1920', ...userInit });

  // Tenta avancar convite -> criar conta -> etapa 1 para validar formulario
  const btnCriar = page.locator('[data-act="bv-criar"]');
  if (await btnCriar.count()) {
    await btnCriar.first().click();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      if (window.LS && window.LS.app && typeof window.LS.app.preencher === 'function') {
        window.LS.app.preencher();
      }
    });
    const btnAceitar = page.locator('[data-act="aceitar-convite"], [data-act="criar-conta"]');
    if (await btnAceitar.count()) {
      await btnAceitar.first().click();
      await page.waitForTimeout(300);
      const userForm = await inspectPageHealth(page);
      const shot2 = path.join(outDir, '02-usuario-etapa1-1920.png');
      await page.screenshot({ path: shot2, fullPage: true });
      screenshots.push(path.relative(ROOT, shot2));
      checks.push({ tela: 'usuario-etapa1-1920', ...userForm });
    }
  }

  // 2. Visao ADM (Full HD 1920x1080, 1440x900 e 1280x800)
  await page.goto(`${baseUrl}/dashboard-adm/index.html#/${modulo}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  const admQuadros = await inspectPageHealth(page);
  const shot3 = path.join(outDir, '03-adm-quadros-1920.png');
  await page.screenshot({ path: shot3, fullPage: true });
  screenshots.push(path.relative(ROOT, shot3));
  checks.push({ tela: 'adm-quadros-1920', ...admQuadros });

  // Percorre Pendentes, Cadastrados e Recusados, todas as abas/estacoes e a primeira ficha de cada uma.
  const tamanhos = [[1920, 1080], [1440, 900], [1280, 800]];
  const fichas = new Set();
  const irPara = async rota => {
    await page.evaluate(r => { location.hash = '#/' + r; }, rota);
    await page.waitForTimeout(150);
  };
  for (const grupo of ['pendentes', 'cadastrados', 'recusados']) {
    await irPara(`${modulo}/${grupo}`);
    const abas = await page.$$eval('.abas button', l => l.map(x => x.dataset.v));
    for (const aba of abas.length ? abas : ['']) {
      if (aba) await page.evaluate(v => [...document.querySelectorAll('.abas button')].find(x => x.dataset.v === v)?.click(), aba);
      for (const [width, height] of tamanhos) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(100);
        const tela = `adm-${grupo}-${aba || 'lista'}-${width}`.replace(/[^\w-]+/g, '_');
        const arquivo = path.join(outDir, tela + '.png');
        await page.screenshot({ path: arquivo, fullPage: true });
        screenshots.push(path.relative(ROOT, arquivo));
        checks.push({ tela, ...(await inspectPageHealth(page)) });
      }
      await page.setViewportSize({ width: 1920, height: 1080 });
      const cod = await page.$$eval('table.gadv tbody .cod', l => l.map(x => x.innerText.trim()).find(t => !t.startsWith('CVL')));
      if (cod) fichas.add(cod);
    }
  }
  for (const cod of fichas) {
    await irPara(`${modulo}/ficha/${cod}`);
    const tela = `adm-ficha-${cod}-1920`;
    const arquivo = path.join(outDir, tela + '.png');
    await page.screenshot({ path: arquivo, fullPage: true });
    screenshots.push(path.relative(ROOT, arquivo));
    const saude = await inspectPageHealth(page);
    const acoes = await page.locator('.fc-acoes .gb').count();
    if (!acoes) pageErrors.push(`Ficha ${cod} sem acoes`);
    checks.push({ tela, ...saude });
  }

  // 3. Mobile 390x844 (opcional via --mobile; foco atual e PC)
  if (includeMobile) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${baseUrl}/app/dashboard/${modulo}/index.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const userMob = await inspectPageHealth(page);
    const shotMob = path.join(outDir, '07-usuario-mobile-390.png');
    await page.screenshot({ path: shotMob, fullPage: true });
    screenshots.push(path.relative(ROOT, shotMob));
    checks.push({ tela: 'usuario-mobile-390', ...userMob });
  }

  await context.close();

  const acoesComMaisDeCinco = checks.flatMap(c => (c.actionCells || [])
    .filter(a => a.maxPorLinha > 5).map(a => ({ tela: c.tela, ...a })));

  const criticalIssues =
    consoleErrors.length +
    pageErrors.length +
    failedRequests.length +
    checks.reduce((acc, c) => acc + c.brokenImages.length + c.multiPulseRows.length +
      c.clippedButtons.length + (c.brokenWords || []).length + (c.clippedHeaders || []).length, 0) +
    acoesComMaisDeCinco.length;

  const report = {
    modulo,
    tag,
    timestamp: new Date().toISOString(),
    status: criticalIssues === 0 ? 'PASS' : 'FAIL',
    summary: {
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      failedRequests: failedRequests.length,
      horizontalOverflowScreens: checks.filter(c => c.horizontalOverflow).map(c => c.tela),
      clippedButtonScreens: checks.filter(c => c.clippedButtons.length > 0).map(c => ({ tela: c.tela, buttons: c.clippedButtons })),
      clippedHeaderScreens: checks.filter(c => c.clippedHeaders.length > 0).map(c => ({ tela: c.tela, titulos: c.clippedHeaders })),
      brokenWordScreens: checks.filter(c => (c.brokenWords || []).length > 0).map(c => ({ tela: c.tela, palavras: c.brokenWords })),
      multiPulseRows: checks.flatMap(c => c.multiPulseRows.map(r => ({ tela: c.tela, ...r }))),
      actionCellsOverFive: acoesComMaisDeCinco,
      linhasDeBotoes: checks.filter(c => c.actionCells && c.actionCells.length)
        .map(c => ({ tela: c.tela, maxLinhas: Math.max(...c.actionCells.map(a => a.linhas)) }))
    },
    consoleErrors,
    pageErrors,
    failedRequests,
    screenshots,
    checks
  };

  const reportPath = path.join(outDir, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  return { report, reportPath: path.relative(ROOT, reportPath) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const targets = args.all ? ALL_MODULES : [args.modulo];
  const server = createStaticServer(ROOT);

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({ headless: true });
  let anyFail = false;

  try {
    for (const mod of targets) {
      const { report, reportPath } = await runModuleQA(browser, baseUrl, mod, args.tag, args.mobile);
      const s = report.summary;
      console.log(`[${report.status}] modulo=${mod} | consoleErr=${s.consoleErrors} pageErr=${s.pageErrors} http404=${s.failedRequests} overflow=${s.horizontalOverflowScreens.length} | report=${reportPath}`);
      if (s.horizontalOverflowScreens.length) {
        console.log(`  -> aviso overflow horizontal em: ${s.horizontalOverflowScreens.join(', ')}`);
      }
      if (s.clippedButtonScreens.length) {
        console.log(`  -> aviso botoes cortados: ${JSON.stringify(s.clippedButtonScreens)}`);
      }
      if (s.clippedHeaderScreens.length) {
        console.log(`  -> aviso titulos colados: ${JSON.stringify(s.clippedHeaderScreens)}`);
      }
      if (s.brokenWordScreens.length) {
        console.log(`  -> aviso palavras partidas: ${JSON.stringify(s.brokenWordScreens)}`);
      }
      if (s.actionCellsOverFive.length) {
        console.log(`  -> aviso mais de 5 botoes na linha: ${JSON.stringify(s.actionCellsOverFive)}`);
      }
      console.log(`  -> linhas de botoes (max): ${s.linhasDeBotoes.map(x => x.tela + '=' + x.maxLinhas).join(', ')}`);
      if (report.status !== 'PASS') anyFail = true;
    }
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(anyFail ? 1 : 0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
