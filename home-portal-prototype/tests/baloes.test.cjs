/* Balões dos botões: todo botão de Lojas e Captar Imóvel tem texto, o gestor edita pelo menu Testes,
   o texto chega a outro navegador pela API real (Blob simulado) e a área travada não aceita edição. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { entrarNaCaptacao, contaDaRota } = require('./sessao-fixture.cjs');
const { blobSimulado } = require('./blob-fixture.cjs');
const baloes = require('../lib/baloes-textos.js');

const RAIZ = path.resolve(__dirname, '..');
const LOJAS = 'app/dashboard/lojas/index.html';
const CAPTAR = 'app/captar-imovel/index.html';
const tick = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));
const importar = rel => import(require('node:url').pathToFileURL(path.join(RAIZ, rel)).href);

function abrir(t, rel, { api, travado = false } = {}) {
  const arquivo = path.join(RAIZ, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  entrarNaCaptacao(w, 'CRT-0001');
  w.fetch = async (url, opcoes = {}) => {
    const { pathname } = new URL(String(url));
    if (!api || pathname !== '/api/baloes') return new Response('', { status: 404 });
    return api.fetch(new Request('http://localhost' + pathname, { method: opcoes.method || 'GET', headers: opcoes.headers, body: opcoes.body }));
  };
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
    if (travado && src.endsWith('baloes-textos.js')) w.LS.baloesTextos.areas.lojas.travado = true;
  }
  const doc = w.document;
  const $ = s => doc.querySelector(s);
  const passar = el => {
    el.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    return $('#ls-dica')?.hidden === false ? $('#ls-dica').textContent : null;
  };
  const sair = el => el.dispatchEvent(new w.MouseEvent('mouseout', { bubbles: true }));
  const editar = () => {
    $('[data-act="ts-menu"]').click();
    $('[data-act="bl-modo"]').click();
  };
  const escrever = async texto => {
    const entrada = $('.baloes-editor textarea');
    entrada.value = texto;
    entrada.dispatchEvent(new w.Event('input', { bubbles: true }));
    $('[data-bl="salvar"]').click();
    await tick(80);
  };
  const ir = rota => {
    if (contaDaRota(rota) !== undefined) entrarNaCaptacao(w, contaDaRota(rota));
    w.history.replaceState(null, '', '#/' + rota);
    w.LS.render();
  };
  return { w, doc, $, passar, sair, editar, escrever, ir };
}

async function comApi(t) {
  const blob = blobSimulado();
  t.after(() => blob.restaurar());
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_loja_segredoteste';
  process.env.VERCEL_BLOB_API_URL = 'https://blob.simulado/api/blob';
  process.env.VERCEL_BLOB_RETRIES = '0'; // senão a falha simulada é repetida com espera crescente
  return { blob, api: (await importar('api/baloes.mjs')).default };
}
const pedir = (api, edicao) => api.fetch(new Request('http://localhost/api/baloes', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ edicao })
}));

test('todo botão das telas tem balão, e o mesmo texto vale para botões iguais', t => {
  const { w, doc, ir, $ } = abrir(t, LOJAS);
  const api = w.ApiLojas;
  const D = w.LojasDados;
  // Nomes próprios ou botões cujo texto já diz tudo: editáveis, mas sem texto inicial.
  const semTextoInicial = new Set(['um-abrir', 'mbotao-fechar', 'mbotao-cancelar']);
  const faltando = new Set();
  const conferir = onde => {
    for (const el of doc.querySelectorAll('#app button, #app a, #modal button, #modal a')) {
      const chave = w.LS.baloes.chave(el);
      if (!chave) continue;
      assert.ok(baloes.chaveValida(chave), chave);
      if (!w.LS.baloes.texto(chave) && !semTextoInicial.has(chave)) faltando.add(chave + ' (' + onde + ')');
    }
  };
  const rotas = ['', 'nova', 'mensagens', 'adm/mensagens', ...Array.from({ length: 11 }, (_, i) => 'adm/' + (i + 1)),
    ...D.etapas.flatMap(e => ['imovel/LJ-0101/' + e.slug, 'imovel/LJ-0102/' + e.slug]), 'imovel/LJ-0101/final', 'imovel/LJ-0095/locacao',
    'imovel/LJ-0095/final', 'vendedor/' + api.obter('LJ-0103').linkVendedor.token, 'confirmacao/' + api.obter('LJ-0101').confirmacoes[0].id];
  for (const rota of rotas) {
    ir(rota);
    conferir(rota);
  }
  ir('');
  for (const v of ['link', 'lista', 'exclusiva', 'matricula', 'SPC', 'CONTRATO', 'INSTAGRAM']) {
    // tela estreita: as ações saem da linha e vão para o modal
    doc.querySelectorAll('.g-acoes .gb[data-v]').forEach(b => b.remove());
    $('[data-act="lj-mais"][data-id="LJ-0101"]').click();
    conferir('MAIS INFORMAÇÕES');
    $('#modal [data-act="lj-mi"][data-v="' + v + '"]').click();
    conferir(v);
    w.LS.fecharModal();
  }
  assert.deepEqual([...faltando], []);
  for (const { textos } of Object.values(baloes.areas)) {
    for (const [chave, texto] of Object.entries(textos)) {
      assert.ok(baloes.chaveValida(chave), chave);
      assert.ok(texto && texto.length <= baloes.LIMITE_TEXTO, chave);
    }
  }
});

test('o balão aparece ao passar o mouse, some ao sair e explica também as opções do formulário', t => {
  const { $, passar, sair, ir } = abrir(t, LOJAS);
  const botao = $('[data-act="lj-mais"]');
  assert.match(passar(botao), /outras ações deste imóvel/);
  assert.match(botao.getAttribute('aria-description'), /outras ações/);
  sair(botao);
  assert.ok($('#ls-dica').hidden);
  assert.ok(!botao.hasAttribute('data-dica'));
  ir('imovel/LJ-0102/inicial');
  assert.match(passar($('.chip')), /A loja fica na rua/);
  ir('imovel/LJ-0102/anuncios');
  assert.equal(passar($('.chip')), 'Em construção Armando');
  assert.equal(passar($('.passo[data-i="10"]')), 'Em construção Armando');
  const captar = abrir(t, CAPTAR);
  for (const el of captar.doc.querySelectorAll('.captar-tipo')) assert.ok(captar.passar(el), el.textContent);
});

test('editar: o clique abre o editor, o texto vai para o servidor e aparece em outro navegador', async t => {
  const { blob, api } = await comApi(t);
  const gestor = abrir(t, LOJAS, { api });
  await gestor.w.LS.edicaoBaloes.pronto;
  gestor.editar();
  gestor.$('[data-act="lj-editar"]').click();
  assert.equal(gestor.w.location.hash, '', 'o botão não executa');
  assert.equal(gestor.$('.baloes-editor textarea').value, baloes.areas.lojas.textos['lj-editar']);
  await gestor.escrever('  Corrige <b>os dados</b>  da loja. ');
  assert.equal(gestor.$('.baloes-editor'), null);
  assert.equal(JSON.parse(blob.conteudo).lojas['lj-editar'].texto, 'Corrige <b>os dados</b> da loja.');

  const corretor = abrir(t, LOJAS, { api });
  await corretor.w.LS.edicaoBaloes.pronto;
  const botoes = corretor.doc.querySelectorAll('[data-act="lj-editar"]');
  assert.equal(corretor.passar(botoes[botoes.length - 1]), 'Corrige <b>os dados</b> da loja.', 'vale para todas as linhas');
  assert.equal(corretor.$('#ls-dica b'), null, 'o texto nunca vira HTML');

  gestor.$('[data-act="lj-editar"]').click();
  await gestor.escrever('');
  gestor.$('[data-bl="sair"]').click();
  assert.equal(gestor.passar(gestor.$('[data-act="lj-editar"]')), null, 'em branco, o botão fica sem balão');
  gestor.$('[data-act="lj-editar"]').click();
  assert.match(gestor.w.location.hash, /proprietarios/, 'fora da edição, o botão volta a funcionar');
});

test('editar dentro da mensagem COD: "Usar este botão" executa e Escape não fecha a mensagem', t => {
  const { w, $, editar } = abrir(t, LOJAS);
  editar();
  $('[data-act="lj-mi"][data-v="lista"]').click();
  $('[data-bl="usar"]').click();
  $('#modal .lsm-carta-btn').click();
  assert.ok($('#modal .lsm-carta'), 'a mensagem continua aberta');
  assert.equal($('.baloes-editor textarea').value, baloes.areas.lojas.textos['cod-10']);
  $('.baloes-editor textarea').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal($('.baloes-editor'), null);
  assert.ok($('#modal .lsm-carta'));
});

test('editar os botões de dentro do "Mais...": o balão das ações e o editor ficam abertos juntos (23/12/2026)', async t => {
  const { w, doc, $, editar, escrever } = abrir(t, LOJAS);
  await w.LS.edicaoBaloes.pronto;
  // Sem medidas no jsdom, a linha com "Mais..." é montada à mão, com a mesma ação do kit.
  const linha = doc.createElement('div');
  linha.innerHTML = '<button type="button" class="gb mais" data-act="g-mais">Mais...</button>';
  doc.body.append(linha);
  const mais = linha.firstElementChild;
  let executou = 0;
  w.LS.acao('g-mais', el => w.LS.balao({
    ancora: el, titulo: 'Mais ações',
    html: '<button type="button" class="gb" data-act="lj-vendedor">Vendedor</button><button type="button" class="gb" data-act="lj-editar">Editar</button>'
  }));
  w.LS.acao('lj-vendedor', () => executou++);
  mais.getBoundingClientRect = () => ({ left: 500, right: 572, top: 100, bottom: 164, width: 72, height: 64 });
  editar();
  mais.click();
  await tick();
  assert.ok($('.gb-balao'), 'as ações abrem');
  assert.match($('.baloes-editor .baloes-botao').textContent, /Mais/, 'com o editor do próprio Mais...');
  $('.gb-balao [data-act="lj-vendedor"]').click();
  assert.ok($('.gb-balao'), 'escolher um botão interno não fecha as ações');
  assert.equal($('.baloes-editor textarea').value, baloes.areas.lojas.textos['lj-vendedor']);
  assert.equal(executou, 0, 'o botão não executa');
  $('.baloes-editor textarea').click();
  assert.ok($('.gb-balao'), 'clicar no editor também não fecha');
  await escrever('Texto do botão interno.');
  assert.equal(w.LS.baloes.texto('lj-vendedor'), 'Texto do botão interno.');
  assert.ok($('.gb-balao'), 'depois de salvar, dá para editar o próximo');
  $('.gb-balao [data-act="lj-editar"]').click();
  $('.baloes-editor textarea').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal($('.baloes-editor'), null);
  assert.ok($('.gb-balao'), 'Escape no editor fecha só o editor');
  $('.gb-balao [data-act="lj-vendedor"]').click();
  $('[data-bl="usar"]').click();
  assert.equal(executou, 1, 'Usar este botão executa a ação');
  assert.equal($('.gb-balao'), null);
});

test('conflito: avisa o texto da outra pessoa e só troca ao salvar de novo', async t => {
  const { blob, api } = await comApi(t);
  const a = abrir(t, LOJAS, { api });
  const b = abrir(t, LOJAS, { api });
  await Promise.all([a.w.LS.edicaoBaloes.pronto, b.w.LS.edicaoBaloes.pronto]);
  for (const p of [a, b]) {
    p.editar();
    p.$('[data-act="lj-mais"]').click();
  }
  await a.escrever('Texto A');
  await b.escrever('Texto B');
  assert.match(b.$('#bl-erro').textContent, /Outra pessoa mudou.*Texto A/);
  assert.equal(JSON.parse(blob.conteudo).lojas['lj-mais'].texto, 'Texto A');
  b.$('[data-bl="salvar"]').click();
  await tick(80);
  assert.equal(JSON.parse(blob.conteudo).lojas['lj-mais'].texto, 'Texto B');
});

test('falha no servidor mantém o texto digitado; sem a API, salva só neste navegador', async t => {
  const { blob, api } = await comApi(t);
  const p = abrir(t, LOJAS, { api });
  await p.w.LS.edicaoBaloes.pronto;
  p.editar();
  p.$('[data-act="lj-mais"]').click();
  blob.falhar = true;
  await p.escrever('Não pode sumir');
  assert.match(p.$('#bl-erro').textContent, /tente de novo/);
  assert.equal(p.$('.baloes-editor textarea').value, 'Não pode sumir');

  const local = abrir(t, LOJAS);
  local.editar();
  local.$('[data-act="lj-mais"]').click();
  await local.escrever('Só aqui');
  assert.match(local.$('#toast').textContent, /só neste navegador/);
  assert.match(local.w.localStorage.getItem('ls-baloes:lojas'), /Só aqui/);
});

test('API: recusa área, chave e texto inválidos, outra origem e área travada', async t => {
  const { blob, api } = await comApi(t);
  const ok = { area: 'lojas', chave: 'lj-mais', base: '', texto: 'x' };
  for (const ruim of [{ area: 'outra' }, { area: '__proto__' }, { chave: '__proto__' }, { chave: 'a b' }, { texto: 'x'.repeat(201) }, { texto: 1 }, { base: undefined }]) {
    assert.equal((await pedir(api, { ...ok, ...ruim })).status, 400, JSON.stringify(ruim));
  }
  const outra = new Request('http://localhost/api/baloes', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://mal.test' },
    body: JSON.stringify({ edicao: ok }) });
  assert.equal((await api.fetch(outra)).status, 403);
  baloes.areas.lojas.travado = true;
  try {
    assert.equal((await pedir(api, ok)).status, 423);
  } finally {
    baloes.areas.lojas.travado = false;
  }
  assert.equal(blob.gravacoes, 0);
  assert.equal((await (await pedir(api, ok)).json()).estado, 'salvo');
});

test('travado: sem opção de editar, vale o texto do código, e o script leva os textos do site para ele', async t => {
  const p = abrir(t, LOJAS, { travado: true });
  p.$('[data-act="ts-menu"]').click();
  assert.equal(p.$('[data-act="bl-modo"]'), null);
  assert.equal(p.passar(p.$('[data-act="lj-mais"]')), baloes.areas.lojas.textos['lj-mais']);

  const { travar, escreverAreas } = await importar('scripts/travar-baloes.mjs');
  const areas = travar(baloes.areas, 'lojas', { lojas: { 'lj-mais': { texto: 'Final $& "aprovado"' }, 'um-abrir': { texto: 'Novo' } } });
  const fonte = escreverAreas(fs.readFileSync(path.join(RAIZ, 'lib/baloes-textos.js'), 'utf8'), areas);
  const modulo = { exports: {} };
  new Function('module', fonte)(modulo);
  const { lojas, 'captar-imovel': captar } = modulo.exports.areas;
  assert.equal(lojas.travado, true);
  assert.equal(lojas.textos['lj-mais'], 'Final $& "aprovado"');
  assert.equal(lojas.textos['um-abrir'], 'Novo');
  assert.equal(lojas.textos['lj-abrir'], baloes.areas.lojas.textos['lj-abrir']);
  assert.equal(captar.travado, false);
  assert.throws(() => travar(baloes.areas, 'nada', {}), /Área desconhecida/);
});

test('Contratos: com a edição ligada, o botão de arquivo e os botões sem ação própria abrem o editor, sem abrir nada (29/12/2026)', async t => {
  const rel = 'app/adm/contratos/index.html';
  const arquivo = path.join(RAIZ, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.fetch = async () => new Response('', { status: 404 });
  w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ ate: Date.now() + 600000, erros: 0 }));
  let src = '';
  Object.defineProperty(w.document, 'currentScript', { configurable: true, get: () => ({ src: new URL(src, w.location.href).href }) });
  // const/let valem entre os arquivos do módulo: eles rodam juntos, como no navegador
  const caminhos = [...html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)].map(x => x[1]);
  const ler = c => fs.readFileSync(path.resolve(path.dirname(arquivo), c), 'utf8');
  const doModulo = caminhos.filter(c => /^js\/|voltar-navegador/.test(c));
  src = doModulo[0];
  w.eval(doModulo.map(ler).join('\n;\n') + '\n;Object.assign(window, { paginaAtual, irParaPagina, render, toast });');
  for (src of caminhos.filter(c => /baloes|moldura-shim/.test(c))) w.eval(ler(src));
  w.irParaPagina('cv-cadastrar');
  w.render();

  const $ = s => w.document.querySelector(s);
  let abriu = 0; // cliques que chegam ao campo de arquivo e o navegador atenderia abrindo o seletor
  w.addEventListener('click', ev => { if (ev.target.type === 'file' && !ev.defaultPrevented) abriu++; });
  const passar = el => {
    el.dispatchEvent(new w.MouseEvent('mouseover', { bubbles: true }));
    return $('#ls-dica')?.hidden === false ? $('#ls-dica').textContent : null;
  };
  const botao = $('.cv-imp-arq label');
  botao.click();
  assert.equal(abriu, 1, 'com a edição desligada, o clique abre os arquivos');
  assert.match(passar(botao), /Abre os arquivos do computador/);

  w.LS.acoes['bl-modo']();
  const editor = () => $('.baloes-editor');
  for (const alvo of [botao, botao.querySelector('span'), $('#cv-imp-arq')]) { // o último é o Enter ou o Espaço
    alvo.click();
    assert.match(editor().textContent, /Botão: ENVIAR ARQUIVO DO CONTRATO/);
    $('[data-bl="fechar"]').click();
  }
  assert.equal(abriu, 1, 'com a edição ligada, nada abre');

  botao.click();
  $('[data-bl="usar"]').click();
  assert.equal(abriu, 2, '"Usar este botão" abre os arquivos');

  botao.click();
  const entrada = $('.baloes-editor textarea');
  entrada.value = 'Balão novo de teste.';
  entrada.dispatchEvent(new w.Event('input', { bubbles: true }));
  $('[data-bl="salvar"]').click();
  await tick(80);
  assert.equal(editor(), null);
  w.LS.acoes['bl-modo']();
  botao.dispatchEvent(new w.MouseEvent('mouseout', { bubbles: true }));
  assert.equal(passar(botao), 'Balão novo de teste.');
  botao.click();
  assert.equal(abriu, 3, 'fora da edição, volta a abrir os arquivos');

  // link com cara de botão, sem data-act
  w.LS.acoes['bl-modo']();
  w.irParaPagina('cv-formatacao');
  w.render();
  const logo = [...w.document.querySelectorAll('a.btn')].find(a => /BAIXAR LOGO/.test(a.textContent));
  const clique = new w.MouseEvent('click', { bubbles: true, cancelable: true });
  logo.dispatchEvent(clique);
  assert.ok(clique.defaultPrevented);
  assert.match(editor().textContent, /Botão: BAIXAR LOGO/);
});
