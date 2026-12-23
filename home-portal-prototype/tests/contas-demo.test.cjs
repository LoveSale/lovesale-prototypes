/* Contas demo da prévia (prototipo/contas-demo.js) e botão "Quem sou eu" (21/12/2026).
   Todo cadastro do catálogo precisa de uma conta demo completa; entrar troca a conta sem senha. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');

// Dashboard ADM (todos os módulos já na página) + contas-demo.js.
function pagina() {
  const rel = 'dashboard-adm/index.html';
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  // Aberta de dentro do portal: de fora, o link da ADM trocaria a conta (LS.linkDemo).
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, referrer: 'http://localhost/index.html', runScripts: 'outside-only', virtualConsole: vc });
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  dom.window.eval(fs.readFileSync(path.join(raiz, 'prototipo/contas-demo.js'), 'utf8'));
  return { w: dom.window, erros };
}

test('Contas demo: todo cadastro do catálogo tem conta demo completa, com e-mail, na semente', () => {
  const { w, erros } = pagina();
  const D = w.LS.contasDemo;
  const codigos = D.PAPEIS.map(p => p.codigo);
  for (const m of w.LS.modulos.lista) {
    assert.ok(codigos.includes(m.codigo), 'Falta a conta demo de ' + m.codigo + ' em prototipo/contas-demo.js');
    const p = D.obter(m.codigo);
    const r = w[p.api].obter(p.demo);
    assert.ok(r, m.codigo + ': registro demo ' + p.demo + ' não está na semente');
    assert.ok(r.d.email, m.codigo + ': conta demo sem e-mail');
  }
  assert.ok(codigos.includes('adm') && codigos.includes('compradores'));
  assert.deepEqual(erros, []);
});

test('Contas demo: entrar troca a conta sem senha e mantém uma conta por navegador', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  const url = await D.entrar('advogados');
  assert.equal(url, 'http://localhost/index.html');
  assert.equal(JSON.parse(w.localStorage.getItem('ls-advogados-v2:sessao')).reg, 'ADV-0105');
  assert.equal(D.atual().papel.codigo, 'advogados');

  await D.entrar('corretores', 'CRT-0021');
  assert.equal(w.localStorage.getItem('ls-advogados-v2:sessao'), null);
  assert.equal(D.atual().reg, 'CRT-0021');

  const adm = await D.entrar('adm');
  assert.match(adm, /dashboard-adm\/index\.html#\/$/);
  assert.equal(w.localStorage.getItem('ls-corretores-v1:sessao'), null);
  assert.equal(D.atual().papel.codigo, 'adm');

  const cmp = await D.entrar('compradores');
  assert.equal(cmp, 'http://localhost/index.html');
  assert.equal(D.atual().papel.codigo, 'compradores');
  assert.equal(w.LS.contaUnica.admLogada(), false);
  D.sairDeTudo();
  assert.equal(D.atual(), null);
});

test('Contas demo do líder: equipe com aceite pendente (48 h), sem duplicar, e compradores da equipe', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  await D.entrar('lideres');
  await D.entrar('lideres');
  const C = w.ApiCorretores;
  const fila = C.paraAceitar('LID-0001');
  assert.equal(fila.filter(c => !c.prazo.atrasado).length, 1);
  const situacoes = new Set(C.lista().filter(c => c.lider_id === 'LID-0001').map(c => c.status));
  for (const st of ['aguardando_lider', 'aprovado', 'completo', 'ativo', 'inativo']) assert.ok(situacoes.has(st), 'equipe sem ' + st);
  assert.ok(w.ApiCompradores.lista().some(r => r.lider?.id === 'LID-0001' && !r.corretor));
  assert.equal(D.atual().reg, 'LID-0001');
});

test('Contas demo 100% finalizadas: abrem direto na área de trabalho, sem boas-vindas pendentes', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  await D.entrar('fotografos');
  const fot = w.ApiFotografos.obter('FOT-0001');
  assert.equal(fot.coracaoVisto, true, 'fotógrafo demo já viu o coração e a escolha (LS-0321/LS-0322)');
  await D.entrar('locatarios');
  assert.equal(w.ApiLocatarios.st.ler('bem-vindo-LOC-0005', false), true, 'locatário demo já viu o coração (LS-0225)');
  // Área de trabalho do comprador com o mesmo estilo das outras roles.
  const html = fs.readFileSync(path.join(raiz, 'app/dashboard/compradores/index.html'), 'utf8');
  assert.match(html, /styles\/home\/area-trabalho\.css/);
});

test('Quem sou eu: botão acima do Testes, com todas as roles e a página de todas as situações', () => {
  const { w, erros } = pagina();
  w.eval(fs.readFileSync(path.join(raiz, 'prototipo/quem-sou-eu.js'), 'utf8'));
  const doc = w.document;
  const fab = doc.querySelector('#prototipo-quem-sou-eu .qse-fab');
  assert.ok(fab);
  assert.ok(doc.body.classList.contains('com-quem-sou-eu'));
  fab.click();
  const links = [...doc.querySelectorAll('.qse-menu a')].map(a => a.href);
  assert.equal(links.filter(h => h.includes('entrar-como.html?papel=')).length, w.LS.contasDemo.PAPEIS.length);
  assert.ok(links.some(h => /entrar-como\.html\?de=/.test(h)));
  assert.match(doc.querySelector('.qse-eu').textContent, /Visitante/);
  // Pedido de 21/12/2026: só ícone e nome em cada role, sem "Sair de todas as contas".
  assert.equal(doc.querySelectorAll('.qse-menu a span').length, 0);
  assert.doesNotMatch(doc.querySelector('.qse-menu').textContent, /Sair de todas as contas/);
  assert.deepEqual(erros, []);
});

test('Quem sou eu (22/12/2026): ADM abre o Dashboard ADM e todas as outras roles abrem a Home', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  const HOME = 'http://localhost/index.html';
  // Antes de mudar o endereço: os scripts da página são reconhecidos pelo caminho relativo.
  await D.carregar();
  for (const p of D.PAPEIS) {
    // A página em que a conta estava antes não muda o destino.
    w.history.pushState({}, '', '/app/dashboard/advogados/index.html#/meus-dados');
    w.dispatchEvent(new w.Event('pagehide'));
    const esperado = p.codigo === 'adm' ? 'http://localhost/dashboard-adm/index.html#/' : HOME;
    assert.equal(await D.entrar(p.codigo), esperado, p.codigo);
    assert.equal(await D.entrar(p.codigo), esperado, p.codigo + ' de novo');
    assert.equal(D.atual().papel.codigo, p.codigo);
  }
  // "Todas as situações" segue a mesma regra e nada fica guardado sobre a última página.
  assert.equal(await D.entrar('corretores', 'CRT-0021'), HOME);
  assert.equal(w.localStorage.getItem('ls-contas-demo:ultima-pagina'), null);
});

test('Sair da conta (22/12/2026): todo módulo encerra a sessão e vai para a Home', () => {
  const pasta = path.join(raiz, 'components/dashboard');
  const arquivos = fs.readdirSync(pasta).map(m => path.join(pasta, m, 'app.js')).filter(a => fs.existsSync(a));
  arquivos.push(path.join(raiz, 'components/site/topo-publico.js'), path.join(raiz, 'starter-modulo/components/dashboard/exemplo/app.js'));
  let total = 0;
  for (const arquivo of arquivos) {
    const acao = fs.readFileSync(arquivo, 'utf8').match(/LS\.acao\('sair', \(\) => \{([\s\S]*?)\n {2}\}\);/);
    if (!acao) continue;
    total++;
    assert.match(acao[1], /LS\.irHome\(\);\s*$/, arquivo);
  }
  assert.ok(total >= 12, 'módulos com Sair da conta: ' + total);
});

test('Quem sou eu e Preencher (21/12/2026): na área de trabalho aparece o Quem sou eu e some o Preencher; na tela de cadastro, o contrário', async () => {
  const fsP = require('node:fs');
  const html = rel => fsP.readFileSync(path.join(raiz, rel), 'utf8');
  const { JSDOM: J, VirtualConsole: VC } = require('jsdom');
  const abrir = async (hash, comConta) => {
    const rel = 'app/dashboard/advogados/index.html';
    const dom = new J(html(rel), { url: 'http://localhost/' + rel + hash, runScripts: 'outside-only', virtualConsole: new VC() });
    const w = dom.window;
    w.scrollTo = () => {};
    w.HTMLElement.prototype.scrollIntoView = () => {};
    if (comConta) w.localStorage.setItem('ls-advogados-v2:sessao', JSON.stringify({ email: 'x', reg: 'ADV-0105' }));
    for (const s of html(rel).matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
      if (/gsi\/client|^https?:/.test(s[1])) continue;
      w.eval(fsP.readFileSync(path.resolve(path.dirname(path.join(raiz, rel)), s[1].split('?')[0]), 'utf8'));
    }
    if (comConta) w.ApiAdvogados.st.gravar('sessao', { email: w.ApiAdvogados.obter('ADV-0105').d.email, reg: 'ADV-0105' });
    for (const f of ['prototipo/contas-demo.js', 'prototipo/quem-sou-eu.js']) if (!w.document.getElementById('prototipo-quem-sou-eu') || f.endsWith('contas-demo.js')) w.eval(fsP.readFileSync(path.join(raiz, f), 'utf8'));
    w.LS.render();
    await new Promise(r => setTimeout(r, 20));
    return w.document;
  };
  const area = await abrir('#/area', true);
  assert.equal(area.getElementById('prototipo-quem-sou-eu').hidden, false, 'Quem sou eu na área de trabalho');
  assert.equal(area.querySelector('[data-act="pt-preencher"]'), null, 'sem Preencher na área de trabalho');
  const cadastro = await abrir('#/criar-conta', false);
  assert.equal(cadastro.getElementById('prototipo-quem-sou-eu').hidden, true, 'Quem sou eu escondido na tela de cadastro');
  assert.ok(cadastro.querySelector('[data-act="pt-preencher"]'), 'Preencher na tela de cadastro');
});

test('Link de uma role aberto de fora (23/12/2026): entra na conta demo e volta para a mesma tela', () => {
  const { w } = pagina();
  w.eval(fs.readFileSync(path.join(raiz, 'prototipo/prototipo.js'), 'utf8'));
  const base = 'http://localhost/app/dashboard/';
  const link = (endereco, origem = '') => {
    const r = w.LS.linkDemo(base + endereco, origem);
    const q = r && new URL(r).searchParams;
    return r && q.get('papel') + ' > ' + q.get('ir');
  };
  for (const m of w.LS.modulos.lista) {
    const tela = m.codigo + '/index.html#/todas-mensagens';
    assert.equal(link(tela), m.codigo + ' > app/dashboard/' + tela);
    for (const aberta of ['', '#/', '#/entrar', '#/criar-conta', '#/cadastro/basico', '#/resumo', '#/correcao']) {
      assert.equal(link(m.codigo + '/index.html' + aberta), '', m.codigo + ' ' + aberta);
    }
  }
  const advogado = 'advogados/index.html#/todas-mensagens';
  assert.ok(link(advogado, 'https://web.whatsapp.com/'));
  assert.equal(link(advogado, 'http://localhost/index.html'), '', 'navegação dentro do portal não troca a conta');
  assert.equal(link('advogados/index.html?ref=CRT-0001#/area'), '', 'convite');
  assert.equal(link('visitas/index.html#/area'), '', 'página que não é de uma role');
  // Compradores: grids do corretor e do líder, e área do comprador.
  assert.match(link('compradores/index.html#/meus'), /^corretores > /);
  assert.match(link('compradores/index.html#/lider'), /^lideres > /);
  assert.match(link('compradores/index.html#/c/CMP-0044/area'), /^compradores > /);
  assert.equal(link('compradores/index.html#/c/CMP-0044/basico'), '');
  assert.equal(link('compradores/index.html#/link?por=CRT-0001'), '');
  // ADM (23/12/2026): qualquer tela do Dashboard ADM, sem trocar quem já está na ADM.
  const adm = (tela, origem = '') => w.LS.linkDemo('http://localhost/dashboard-adm/' + tela, origem);
  for (const tela of ['', 'index.html', 'index.html#/advogados/pendentes']) {
    const q = new URL(adm(tela)).searchParams;
    assert.equal(q.get('papel') + ' > ' + q.get('ir'), 'adm > dashboard-adm/' + tela);
  }
  assert.equal(adm('index.html#/', 'http://localhost/app/dashboard/corretores/index.html'), '', 'de dentro do portal, pede o Login');
  w.LS.auth = { atual: () => ({ role: 'SUPERADM' }) };
  assert.equal(adm('index.html#/'), '');
  // Outra conta aberta: troca. Conta da própria role: fica como está.
  w.LS.store('ls-corretores-v1').gravar('sessao', { email: 'a@example.invalid', reg: 'CRT-0002' });
  assert.ok(link(advogado));
  w.LS.store('ls-advogados-v2').gravar('sessao', { email: 'b@example.invalid', reg: 'ADV-0106' });
  assert.equal(link(advogado), '');
});
