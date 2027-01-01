/* Teste do botão "Mais..." das grades da ADM (regressão de 11/12/2026).
   Cada "Mais..." precisa abrir as ações do registro da PRÓPRIA linha. Antes, o índice era lido depois
   do push e a linha N abria as ações da linha N+1 (a última abria vazia).
   O jsdom não calcula layout: o teste simula largura de 72 px por botão e 400 px de painel. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const erros = [];
const tick = () => new Promise(resolve => setTimeout(resolve, 25));

function paginaAdm() {
  const rel = 'dashboard-adm/index.html';
  const file = path.join(raiz, rel);
  const html = fs.readFileSync(file, 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  vc.on('error', e => erros.push(String(e)));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  autenticarAdm(w);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  // Layout simulado: todo elemento mede 72 px; o painel da grade tem 400 px.
  w.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 72, height: 64, top: 0, left: 0, right: 72, bottom: 64 });
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  }
  return w;
}

async function main() {
  const w = paginaAdm();
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  await tick();
  const modulos = ['advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres']; // Locatários só tem o Abrir (01/01/2027)
  for (const modulo of modulos) {
    w.LS.ir(modulo);
    await tick();
    const botoes = [...w.document.querySelectorAll('table tbody tr [data-act="g-mais"]')];
    assert.ok(botoes.length > 0, modulo + ': a grade precisa ter pelo menos um "Mais..."');
    botoes.forEach((botao, i) => {
      const codLinha = botao.closest('.g-acoes').querySelector('[data-id]').dataset.id;
      botao.click();
      const balao = w.document.querySelector('.gb-balao');
      assert.ok(balao, modulo + ' · linha ' + (i + 1) + ': o balão abre');
      const ids = [...new Set([...balao.querySelectorAll('[data-id]')].map(el => el.dataset.id))];
      assert.ok(ids.length > 0, modulo + ' · linha ' + (i + 1) + ': o balão tem ações');
      assert.deepEqual(ids, [codLinha], modulo + ' · linha ' + (i + 1) + ': ações do próprio registro');
      w.LS.fecharBalao();
    });
  }
  assert.equal(erros.length, 0, erros.join('\n'));
  console.log('OK · "Mais..." abre as ações da própria linha nas 6 grades, inclusive a última.');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
