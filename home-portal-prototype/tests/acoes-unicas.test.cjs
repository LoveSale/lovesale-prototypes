/* Registro de ações (LS.acao): nenhuma página registra o mesmo nome duas vezes sem querer.
   Na ADM os sete cadastros dividem a página, então um nome repetido desligaria o botão de outro módulo. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');
const catalogo = require('../lib/modulos.js');

const RAIZ = path.resolve(__dirname, '..');

// Carrega a página com os scripts na ordem do HTML e devolve a janela (avisos do console ficam em silêncio).
function carregar(t, relativo) {
  const arquivo = path.join(RAIZ, relativo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/' + relativo,
    runScripts: 'outside-only',
    virtualConsole: new VirtualConsole()
  });
  autenticarAdm(dom.window);
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  }
  return dom.window;
}

test('LS.acao anota o nome repetido e aceita a troca intencional', t => {
  const w = carregar(t, 'index.html');
  const antes = w.LS.acoesDuplicadas.length;
  const primeira = () => 1;
  w.LS.acao('teste-unico', primeira);
  w.LS.acao('teste-unico', primeira);
  assert.equal(w.LS.acoesDuplicadas.length, antes, 'a mesma função não conta como repetição');
  w.LS.acao('teste-unico', () => 2);
  assert.deepEqual([...w.LS.acoesDuplicadas.slice(antes)], ['teste-unico']);
  w.LS.acao('teste-unico', () => 3, { substituir: true });
  assert.equal(w.LS.acoesDuplicadas.length, antes + 1, 'substituir: true não gera aviso');
});

test('ADM, Home, Design Kit, Testes e os sete cadastros não repetem ações', t => {
  const paginas = ['dashboard-adm/index.html', 'index.html', 'app/kit/index.html', 'testes/index.html', ...catalogo.lista.map(m => m.caminho)];
  for (const pagina of paginas) {
    const w = carregar(t, pagina);
    assert.deepEqual([...w.LS.acoesDuplicadas], [], pagina + ': ação registrada duas vezes');
  }
});
