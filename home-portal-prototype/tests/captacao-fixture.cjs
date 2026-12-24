/* Abre a página de um tipo de imóvel (todos menos Lojas) em jsdom, já com a conta certa, para os testes de captação. */
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { entrarNaCaptacao } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');

function abrirTipo(t, codigo, { conta = 'CRT-0001', rota = '' } = {}) {
  const rel = 'app/dashboard/' + codigo + '/index.html';
  const html = fs.readFileSync(path.join(RAIZ, rel), 'utf8');
  const erros = [];
  const console_ = new VirtualConsole();
  console_.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) erros.push(e.message); });
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + (rota && '#/' + rota), runScripts: 'outside-only', virtualConsole: console_,
    pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.structuredClone = v => w.JSON.parse(JSON.stringify(v));
  w.fetch = async () => new Response('', { status: 404 });
  entrarNaCaptacao(w, conta);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(RAIZ, 'app/dashboard', codigo, src), 'utf8'));
  }
  const $ = s => w.document.querySelector(s);
  const p = {
    w, erros, $, api: w.ApiCaptacao, D: w.CaptacaoDados, V: w.ValidacaoCaptacao, K: w.CaptacaoComum,
    ir(caminho, quem) {
      if (quem !== undefined) entrarNaCaptacao(w, quem);
      w.history.replaceState(null, '', '#/' + caminho);
      w.LS.render();
      return $('#app').innerHTML;
    },
    clicar(s) {
      const el = typeof s === 'string' ? $(s) : s;
      if (!el) throw new Error('não achei ' + s);
      el.click();
    },
    digitar(campo, valor) {
      const el = $('[data-f="' + campo + '"]');
      el.value = valor;
      el.dispatchEvent(new w.Event('input', { bubbles: true }));
      el.dispatchEvent(new w.Event('change', { bubbles: true }));
    },
    carta: () => Number($('#modal:not([hidden]) .lsm-carta .lsm-cod b')?.textContent || 0),
    rota: () => w.location.hash.slice(2),
    // Uma captação nova com todos os cadastros de exemplo salvos (endereço próprio, para não repetir o de outra).
    completa(n = 777) {
      const { id } = p.api.acoes.criar();
      p.api.SLUGS.forEach(s => p.api.acoes.salvar(id, s, p.api.exemplo(s, n)));
      return p.api.obter(id);
    },
    // Envia, a ADM aprova e, quando o tipo pede, o proprietário autoriza a venda.
    publicar(id) {
      p.api.acoes.finalizar(id);
      p.api.acoes.aprovar(id);
      return p.autorizar(id);
    },
    autorizar(id) {
      const pedido = p.api.obter(id).confirmacoes.find(c => c.tipo === 'AUTORIZACAO');
      if (pedido) p.api.acoes.responder(id, pedido.id, 'SIM');
      return p.api.obter(id);
    },
    DONO: 'roberto.nogueira@example.invalid',
    entrarComoDono() {
      entrarNaCaptacao(w, '');
      w.localStorage.setItem('ls-proprietarios-v1:sessao', JSON.stringify({ email: p.DONO, reg: 'PR-0001' }));
    }
  };
  return p;
}
const esperar = (ms = 60) => new Promise(r => setTimeout(r, ms));

module.exports = { abrirTipo, esperar, RAIZ, TIPOS: ['terrenos', 'apartamentos', 'galpoes', 'casas', 'salas', 'sitios'] };
