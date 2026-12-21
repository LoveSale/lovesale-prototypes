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
