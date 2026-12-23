// Guias de montagem de tela (23/12/2026): abrem, têm cartão e só citam função e arquivo que existem.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const KIT = 'app/kit/index.html';

function abrir(t, busca) {
  const html = fs.readFileSync(path.join(RAIZ, KIT), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + KIT + busca, runScripts: 'outside-only' });
  const w = dom.window;
  w.scrollTo = () => {};
  for (const [, src, codigo] of html.matchAll(/<script(?: src="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)) {
    w.eval(src ? fs.readFileSync(path.resolve(RAIZ, 'app/kit', src), 'utf8') : codigo);
  }
  w.LS.render();
  t.after(() => w.close());
  return w;
}

test('cada guia abre na própria página e tem cartão em Guias do Armando', t => {
  const w = abrir(t, '?secao=guias-armando');
  assert.deepEqual([...w.GuiasTelas.ids], ['montar-tela-usuario', 'montar-tela-adm', 'corrigir-modulo', 'usar-utilitarios', 'peca-nova']);
  for (const id of w.GuiasTelas.ids) {
    assert.ok(w.document.querySelector('#armando-telas a[href="index.html?secao=' + id + '"]'), id);
    assert.ok(abrir(t, '?secao=' + id).document.getElementById(id), id);
  }
});

// A moldura da ADM não carrega no Design Kit: as funções dela são conferidas pelo código.
const codigoAdm = ['moldura.js', 'app-adm.js', 'componentes-adm.js'].map(f => fs.readFileSync(path.join(RAIZ, 'dashboard-adm', f), 'utf8')).join('\n');
const naAdm = nome => new RegExp('\\bADM\\.' + nome + ' = ').test(codigoAdm);

test('os guias só citam funções do kit e arquivos que existem', t => {
  for (const id of ['montar-tela-usuario', 'montar-tela-adm', 'corrigir-modulo', 'usar-utilitarios', 'peca-nova']) {
    const w = abrir(t, '?secao=' + id);
    const texto = [...w.document.getElementById(id).querySelectorAll('code, b')].map(e => e.textContent).join('\n');
    const raizes = { LS: w.LS, UI: w.LS.ui, ADM: w.LS.adm };
    const citadas = [...texto.matchAll(/\b(LS|UI|ADM)((?:\.[a-zA-Z]+)+)/g)];
    assert.ok(citadas.length || id === 'peca-nova', id);
    for (const [nome, raiz, resto] of citadas) {
      if (nome.endsWith('.cartaoVantagem')) continue; // peça fictícia do exemplo
      if (/^LS\.app\.(podeReiniciar|podePreencher|preencher|reiniciar)$/.test(nome)) continue; // quem cria é o módulo (starter)
      const valor = resto.slice(1).split('.').reduce((o, parte) => o?.[parte], raizes[raiz]);
      assert.ok(valor !== undefined || (raiz === 'ADM' && naAdm(resto.slice(1))), id + ': ' + nome);
    }
    for (const [arquivo] of texto.matchAll(/\b(?:app|lib|styles|scripts|prototipo|dashboard-adm|tests|public)\/[\w./-]*\w/g)) {
      if (/(modulos|dashboard|api|validation|componentes)$/.test(arquivo)) continue; // seguido de <codigo> ou <peca>
      assert.ok(fs.existsSync(path.join(RAIZ, arquivo)), id + ': ' + arquivo);
    }
  }
});
