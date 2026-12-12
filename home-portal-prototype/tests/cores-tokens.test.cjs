/* Cores dos desenhos (documentos de exemplo e fotos de teste): só por tokens de styles/kit/tokens.css.
   Os SVG usam o marcador cor:<nome>, resolvido por LS.resolverCores; o canvas usa LS.cor('--ls-...'). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const DESENHOS = [
  'lib/kit/ls-campos.js',
  'components/dashboard/advogados/documentos-exemplo.js',
  'components/dashboard/fotografos/documentos-exemplo.js',
  'components/dashboard/fotografos/app.js'
];
const tokens = new Set([...ler('styles/kit/tokens.css').matchAll(/(--ls-[a-z0-9-]+)\s*:/g)].map(m => m[1]));

test('os desenhos não têm cor hex solta', () => {
  for (const rel of DESENHOS) {
    const hex = ler(rel).match(/#[0-9A-Fa-f]{6}\b|['"]#[0-9A-Fa-f]{3}['"]|="#[0-9A-Fa-f]{3}"/g) || [];
    assert.deepEqual(hex, [], rel + ': use cor:<token> ou LS.cor');
  }
});

test('todo marcador cor:<nome> e todo LS.cor apontam para um token existente', () => {
  const faltando = [];
  for (const rel of DESENHOS) {
    const texto = ler(rel);
    for (const [, nome] of texto.matchAll(/cor:([a-z0-9-]+)/g)) {
      if (!tokens.has('--ls-' + nome)) faltando.push(rel + ': cor:' + nome);
    }
    for (const [, token] of texto.matchAll(/(--ls-[a-z0-9-]+)/g)) {
      if (!tokens.has(token)) faltando.push(rel + ': ' + token);
    }
  }
  assert.deepEqual(faltando, []);
});
