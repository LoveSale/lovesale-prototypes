/* Tutorial por tela (lib/kit/ls-tutoriais.js): o coração do topo explica a tela aberta.
   Rode na raiz: node --test tests/tutoriais.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const ROLES = ['administradoras', 'advogados', 'compradores', 'correspondentes', 'corretores', 'despachantes', 'escreventes', 'fotografos', 'investidores', 'lideres', 'locatarios'];

function abrir(t, codigo) {
  const rel = 'app/dashboard/' + codigo + '/index.html';
  const html = ler(rel);
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(path.join(RAIZ, rel)), src), 'utf8'));
  }
  return w;
}
const entrar = (w, api, reg) => w[api].st.gravar('sessao', { email: w[api].obter(reg).d.email, reg });
function tutorial(w, rota) {
  w.location.hash = '#/' + rota;
  w.LS.render();
  w.document.querySelector('#app [data-act="tutorial"]').click();
  const modal = w.document.getElementById('modal');
  return {
    tipo: modal.querySelector('.tut-tit b').textContent,
    nome: modal.querySelector('.tut-tit small').textContent,
    secoes: modal.querySelectorAll('.tut-corpo section').length,
    texto: modal.querySelector('.tut-corpo').textContent
  };
}

test('as 11 roles e o módulo modelo carregam os tutoriais depois do kit de cadastro', () => {
  for (const rel of [...ROLES.map(r => 'app/dashboard/' + r + '/index.html'), 'starter-modulo/app/dashboard/exemplo/index.html']) {
    const html = ler(rel);
    assert.ok(html.indexOf('ls-tutoriais.js') > html.indexOf('ls-cadastro.js'), rel);
  }
});

test('cada tela abre o próprio tutorial; o cadastro continua com o do módulo', t => {
  const w = abrir(t, 'correspondentes');
  entrar(w, 'ApiCorrespondentes', 'COR-0001');
  const area = tutorial(w, 'area');
  assert.equal(area.nome, 'Área de trabalho');
  assert.match(area.texto, /Consultas de SPC: /);
  assert.match(area.texto, /Minhas mensagens: /);
  assert.match(area.texto, /Sistemas dos bancos/);
  assert.match(area.texto, /Ainda em preparação: Agenda pessoal/);
  assert.doesNotMatch(area.texto, /Meus favoritos/, 'só os botões que a pessoa vê');
  const mensagens = tutorial(w, 'todas-mensagens');
  assert.equal(mensagens.nome, 'Minhas Mensagens');
  assert.match(mensagens.texto, /conversas com pessoas da rede/);
  assert.match(tutorial(w, 'suporte').texto, /Ouvidoria/);
  assert.match(tutorial(w, 'consultas').texto, /24 horas/);
  assert.match(tutorial(w, 'meus-financiamentos').texto, /Novo financiamento/);
  assert.match(tutorial(w, 'meus-corretores').texto, /WhatsApp/);
  assert.match(tutorial(w, 'meus-dados').texto, /só para consulta/);
  w.ApiCorrespondentes.st.gravar('sessao', {});
  const convite = tutorial(w, 'convite');
  assert.equal(convite.tipo, 'TUTORIAL DO MÓDULO');
  assert.match(convite.texto, /Cadastrar, conferir e liberar correspondentes/);
});

test('tela sem texto abre em branco e o texto editado vale só para aquela tela', t => {
  const w = abrir(t, 'advogados');
  entrar(w, 'ApiAdvogados', 'ADV-0105');
  w.location.hash = '#/area';
  w.LS.render();
  w.document.querySelector('.area-trabalho-pessoal').classList.remove('area-trabalho-pessoal');
  w.LS.app._tela = { id: 'agenda-pessoal', nome: 'Agenda pessoal' };
  w.document.querySelector('#app [data-act="tutorial"]').click();
  assert.equal(w.document.querySelectorAll('#modal .tut-corpo section').length, 0);
  assert.equal(w.document.querySelector('#modal .tut-tit b').textContent, 'TUTORIAL');
  tutorial(w, 'suporte');
  w.document.querySelector('[data-act="tut-editar"]').click();
  w.document.getElementById('tut-texto').value = 'Texto novo\n- Um item';
  w.document.querySelector('[data-act="tut-salvar"]').click();
  assert.match(tutorial(w, 'suporte').texto, /Texto novo/);
  assert.doesNotMatch(tutorial(w, 'todas-mensagens').texto, /Texto novo/);
});

test('sem hex, <dialog>, base64 ou CJK', () => {
  const codigo = ler('lib/kit/ls-tutoriais.js');
  assert.doesNotMatch(codigo, /#[0-9a-fA-F]{6}\b|<dialog|base64|[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/);
});
