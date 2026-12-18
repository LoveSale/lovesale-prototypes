/* Conta de cadastro na Home e na Área de trabalho, e validações em modo protótipo (CPF, CNPJ e telefone).
   Dados fictícios (@example.invalid). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');

// Abre a página com o localStorage já preenchido e roda os scripts locais na ordem do HTML.
function pagina(rel, armazenado = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  for (const [chave, valor] of Object.entries(armazenado)) dom.window.localStorage.setItem(chave, JSON.stringify(valor));
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return { w: dom.window, erros };
}

const advogada = {
  'ls-advogados-v2:cadastros': [{ id: 'ADV-9001', status: 'EM ANÁLISE', d: { nome: 'Ana Exemplo', email: 'ana.exemplo@example.invalid' } }],
  'ls-advogados-v2:sessao': { email: 'ana.exemplo@example.invalid', reg: 'ADV-9001' }
};

test('Home: conta de advogado logada troca Entrar e Cadastre-se pelo menu da conta', () => {
  const { w, erros } = pagina('index.html', advogada);
  const doc = w.document;
  assert.equal(doc.getElementById('entrar').hidden, true);
  assert.equal(doc.getElementById('cadastre-se').hidden, true);
  const menu = doc.getElementById('conta');
  assert.equal(menu.hidden, false);
  assert.match(menu.textContent, /Ana Exemplo/);
  assert.match(menu.textContent, /Advogado · ADV-9001/);
  assert.ok(menu.querySelector('[data-act="abrir-area-trabalho"]'));
  assert.ok(menu.querySelector('[data-act="abrir-meu-cadastro"]'));

  menu.querySelector('[data-act="sair"]').click();
  assert.equal(doc.getElementById('entrar').hidden, false);
  assert.equal(menu.hidden, true);
  assert.equal(w.localStorage.getItem('ls-advogados-v2:sessao'), null);
  assert.deepEqual(erros, []);
});

test('Home: vale para qualquer cadastro, inclusive conta criada sem cadastro enviado', () => {
  const { w } = pagina('index.html', {
    'ls-fotografos-v1:contas': { 'beto.exemplo@example.invalid': { h: 'x', erros: 0 } },
    'ls-fotografos-v1:sessao': { email: 'beto.exemplo@example.invalid' }
  });
  const menu = w.document.getElementById('conta');
  assert.equal(menu.hidden, false);
  assert.match(menu.textContent, /beto\.exemplo@example\.invalid/);
  assert.match(menu.textContent, /Fotógrafo/);
});

test('Home: sessão com registro de outro e-mail ou sem conta não entra', () => {
  const { w } = pagina('index.html', {
    'ls-advogados-v2:cadastros': advogada['ls-advogados-v2:cadastros'],
    'ls-advogados-v2:sessao': { email: 'outra.pessoa@example.invalid', reg: 'ADV-9001' },
    'ls-corretores-v1:sessao': { email: 'sem.conta@example.invalid' }
  });
  assert.equal(w.document.getElementById('conta').hidden, true);
  assert.equal(w.document.getElementById('entrar').hidden, false);
});

test('Área de trabalho: título com "· Advogado" e menu da conta para quem é advogado', () => {
  const { w, erros } = pagina('app/area-trabalho/index.html', advogada);
  const titulo = w.document.querySelector('.topo .tit h1');
  assert.equal(titulo.textContent, 'Área de trabalho · Advogado');
  assert.match(w.document.querySelector('.topo').textContent, /Ana Exemplo/);
  assert.deepEqual(erros, []);
});

test('Área de trabalho: sem conta de cadastro, o título fica como antes', () => {
  const { w } = pagina('app/area-trabalho/index.html');
  assert.equal(w.document.querySelector('.topo .tit h1').textContent, 'Área de trabalho');
  assert.equal(w.document.querySelector('.topo .um'), null);
});

test('Área de trabalho: Captação de imóveis só aparece para corretores e líderes', () => {
  const conta = (ns, email) => ({
    [ns + ':contas']: { [email]: { h: 'x', erros: 0 } },
    [ns + ':sessao']: { email }
  });
  const captacao = w => w.document.querySelector('[data-area-captacao]');
  const visivel = w => captacao(w).hidden === false;

  assert.equal(visivel(pagina('app/area-trabalho/index.html', conta('ls-corretores-v1', 'corretor.exemplo@example.invalid')).w), true);
  assert.equal(visivel(pagina('app/area-trabalho/index.html', conta('ls-lideres-v1', 'lider.exemplo@example.invalid')).w), true);
  assert.equal(visivel(pagina('app/area-trabalho/index.html', advogada).w), false);
  assert.equal(visivel(pagina('app/area-trabalho/index.html', conta('ls-fotografos-v1', 'foto.exemplo@example.invalid')).w), false);
  assert.equal(visivel(pagina('app/area-trabalho/index.html').w), false);

  // Entrar ou sair em outra aba atualiza a seção sem depender de recarregar.
  const { w } = pagina('app/area-trabalho/index.html');
  assert.equal(captacao(w).hidden, true);
  Object.entries(conta('ls-corretores-v1', 'outro.exemplo@example.invalid')).forEach(([chave, valor]) =>
    w.localStorage.setItem(chave, JSON.stringify(valor)));
  w.dispatchEvent(new w.StorageEvent('storage', { key: 'ls-corretores-v1:sessao' }));
  assert.equal(captacao(w).hidden, false);
  w.localStorage.removeItem('ls-corretores-v1:sessao');
  w.dispatchEvent(new w.StorageEvent('storage', { key: null }));
  assert.equal(captacao(w).hidden, true);
});

test('Área de trabalho: sem as seções Administradoras de imóveis e Setores', () => {
  const { w, erros } = pagina('app/area-trabalho/index.html', advogada);
  const doc = w.document;
  assert.equal(doc.getElementById('area-administradoras'), null);
  assert.equal(doc.getElementById('area-setores'), null);
  const texto = doc.body.textContent;
  assert.ok(!texto.includes('Administradoras de imóveis'));
  assert.ok(!texto.includes('Setores'));
  assert.ok(!texto.includes('Rotina e setores'));
  assert.ok(texto.includes('Minha rotina'));
  assert.ok(texto.includes('Captação de imóveis'));
  assert.deepEqual(erros, []);
});

test('modo protótipo: CPF, CNPJ e telefone aceitam quaisquer dígitos na quantidade oficial', () => {
  const { w } = pagina('app/area-trabalho/index.html');
  const v = w.LS.valido;
  assert.equal(w.LS.modoPrototipo, true);
  assert.equal(v.cpf('123.456.789-00'), true);
  assert.equal(v.cpf('111.111.111-11'), true);
  assert.equal(v.cpf('123.456.789-0'), false);
  assert.equal(v.cnpj('12.345.678/0001-00'), true);
  assert.equal(v.cnpj('12.345.678/0001-0'), false);
  assert.equal(v.tel('(00) 0000-0000'), true);
  assert.equal(v.tel('(01) 12345-6789'), true);
  assert.equal(v.tel('(11) 1234-567'), false);
  // As regras oficiais seguem guardadas para o sistema real.
  assert.equal(w.LS.validoOficial.cpf('123.456.789-00'), false);
  assert.equal(w.LS.validoOficial.cpf(w.LS.mascara('cpf', '52998224725')), true);
  assert.equal(w.LS.validoOficial.tel('(00) 0000-0000'), false);
});
