/* Sessão SuperADM: só o token gerado pelo login abre a ADM; sessão forjada no localStorage é recusada. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { sessaoAdm, CHAVE } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');

function carregar(armazenado = {}) {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  for (const [k, v] of Object.entries(armazenado)) dom.window.localStorage.setItem(k, v);
  dom.window.eval('window.LS = {};');
  for (const arquivo of ['lib/auth/sha256.js', 'lib/auth/sessao.js']) {
    dom.window.eval(fs.readFileSync(path.join(raiz, arquivo), 'utf8'));
  }
  return dom.window;
}

test('sessão forjada sem token não abre a ADM', () => {
  const forjada = JSON.stringify({ id: 'gestor', role: 'SUPERADM' });
  assert.equal(carregar({ [CHAVE]: forjada }).LS.auth.atual(), null);
  assert.equal(carregar({ 'ls-homepage-sessao-v1': forjada }).LS.auth.atual(), null);
  const tokenFalso = JSON.stringify({ id: 'gestor', role: 'SUPERADM', token: 'a'.repeat(64) });
  assert.equal(carregar({ [CHAVE]: tokenFalso }).LS.auth.atual(), null);
});

test('o token do login abre a ADM e sair encerra a sessão', () => {
  const w = carregar({ [CHAVE]: sessaoAdm() });
  assert.equal(w.LS.auth.atual()?.role, 'SUPERADM');
  w.LS.auth.sair();
  assert.equal(w.LS.auth.atual(), null);
});

test('entrar grava o token só com usuário e senha corretos', async () => {
  const w = carregar();
  const { usuario, senha } = w.LS.auth.demo;
  assert.equal(await w.LS.auth.entrar(usuario, 'senha-errada'), false);
  assert.equal(await w.LS.auth.entrar('outra-pessoa', senha), false);
  assert.equal(w.LS.auth.atual(), null);
  assert.equal(await w.LS.auth.entrar('  ' + usuario.toUpperCase() + ' ', senha), true);
  assert.equal(w.LS.auth.atual()?.id, 'gestor');
  assert.equal(w.localStorage.getItem(CHAVE), sessaoAdm());
});

// ID token falso no formato do Google (cabeçalho.miolo.assinatura), com nome acentuado.
function tokenGoogle(dados) {
  const miolo = Buffer.from(JSON.stringify(dados), 'utf8').toString('base64url');
  return 'eyJhbGciOiJSUzI1NiJ9.' + miolo + '.assinatura';
}

test('conta Google entra como SuperADM com o nome da conta', () => {
  const w = carregar();
  assert.equal(w.LS.auth.entrarGoogle(tokenGoogle({ name: 'João Exemplo', email: 'joao@example.invalid' })), true);
  const conta = w.LS.auth.atual();
  assert.equal(conta.role, 'SUPERADM');
  assert.equal(conta.nome, 'João Exemplo');
  assert.equal(conta.email, 'joao@example.invalid');
  w.LS.auth.sair();
  assert.equal(w.LS.auth.atual(), null);
});

test('token do Google ilegível ou sem nome e e-mail não entra', () => {
  const w = carregar();
  assert.equal(w.LS.auth.entrarGoogle('nao-e-um-token'), false);
  assert.equal(w.LS.auth.entrarGoogle(tokenGoogle({ sub: '123' })), false);
  assert.equal(w.LS.auth.atual(), null);
});
