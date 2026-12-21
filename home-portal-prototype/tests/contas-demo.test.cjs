/* Contas demo da prévia (prototipo/contas-demo.js) e botão "Quem sou eu" (pedido do Roberto, 21/12/2026).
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
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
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
    assert.equal(p.destino, m.caminho + '#/area');
  }
  assert.ok(codigos.includes('adm') && codigos.includes('compradores'));
  assert.deepEqual(erros, []);
});

test('Contas demo: entrar troca a conta sem senha e mantém uma conta por navegador', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  const url = await D.entrar('advogados');
  assert.match(url, /app\/dashboard\/advogados\/index\.html#\/area$/);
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
  assert.match(cmp, /compradores\/index\.html#\/c\/CMP-\d{4}\/area$/);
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
  // Pedido do Roberto (21/12/2026): só ícone e nome em cada role, sem "Sair de todas as contas".
  assert.equal(doc.querySelectorAll('.qse-menu a span').length, 0);
  assert.doesNotMatch(doc.querySelector('.qse-menu').textContent, /Sair de todas as contas/);
  assert.deepEqual(erros, []);
});

test('Quem sou eu guarda a última página de cada role e volta para ela (item 51, Roberto, 21/12/2026)', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  // Sem página guardada: destino padrão da role.
  assert.match(await D.entrar('advogados'), /advogados\/index\.html#\/area$/);
  // Advogado navega até a Home e troca para a ADM.
  w.history.pushState({}, '', '/index.html#/inicio');
  D.lembrarPagina();
  assert.match(await D.entrar('adm'), /dashboard-adm\/index\.html#\/$/);
  w.history.pushState({}, '', '/dashboard-adm/index.html#/advogados');
  D.lembrarPagina();
  // Volta para advogado: abre a Home onde estava; e a ADM volta para a tela da ADM onde estava.
  assert.equal(await D.entrar('advogados'), 'http://localhost/index.html#/inicio');
  assert.equal(await D.entrar('adm'), 'http://localhost/dashboard-adm/index.html#/advogados');
  // Outra conta da mesma role (Todas as situações) não herda a página: destino padrão.
  assert.match(await D.entrar('advogados', 'ADV-0101'), /advogados\/index\.html#\/area$/);
  // A página de troca e o login não são guardados.
  w.history.pushState({}, '', '/prototipo/entrar-como.html');
  D.lembrarPagina();
  assert.match(await D.entrar('fotografos'), /fotografos\/index\.html#\/area$/);
  assert.equal(D.ultimaPagina('advogados', 'ADV-0105'), 'http://localhost/index.html#/inicio');
});

test('Última página por role e conta: visitar outra situação da role não apaga a página da conta demo', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  await D.entrar('corretores');
  w.history.pushState({}, '', '/app/dashboard/corretores/index.html#/compradores');
  D.lembrarPagina();
  await D.entrar('corretores', 'CRT-0021');
  w.history.pushState({}, '', '/app/dashboard/corretores/index.html#/meus-dados');
  D.lembrarPagina();
  assert.equal(await D.entrar('corretores'), 'http://localhost/app/dashboard/corretores/index.html#/compradores');
  assert.equal(await D.entrar('corretores', 'CRT-0021'), 'http://localhost/app/dashboard/corretores/index.html#/meus-dados');
});

test('Última página com duas abas: a aba antiga não grava a URL dela na conta trocada por outra aba (achado do Testador, item 51)', async () => {
  const { w } = pagina();
  const D = w.LS.contasDemo;
  // Aba do advogado em Meus dados.
  await D.entrar('advogados');
  w.history.pushState({}, '', '/app/dashboard/advogados/index.html#/meus-dados');
  D.lembrarPagina();
  assert.equal(D.ultimaPagina('advogados', 'ADV-0105'), 'http://localhost/app/dashboard/advogados/index.html#/meus-dados');
  // Outra aba troca para a ADM (sessões mudam no localStorage e chega o aviso 'storage').
  w.localStorage.removeItem('ls-advogados-v2:sessao');
  w.localStorage.setItem('ls-homepage-sessao-v2', JSON.stringify({ usuario: 'SuperADM' }));
  w.dispatchEvent(new w.StorageEvent('storage', { key: 'ls-homepage-sessao-v2' }));
  // A aba antiga redesenha e depois é fechada: nada vai para a chave da ADM.
  w.dispatchEvent(new w.CustomEvent('ls:render'));
  await new Promise(r => setTimeout(r, 10));
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(D.ultimaPagina('adm', 'SuperADM'), '', 'URL do advogado não vai para a ADM');
  assert.equal(D.ultimaPagina('advogados', 'ADV-0105'), 'http://localhost/app/dashboard/advogados/index.html#/meus-dados');
});

test('Quem sou eu e Preencher (Roberto, 21/12/2026): na área de trabalho aparece o Quem sou eu e some o Preencher; na tela de cadastro, o contrário', async () => {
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
