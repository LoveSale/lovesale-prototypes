// Comando npm run conferir (23/12/2026): acha o que está fora do Design Kit, não acusa o que está certo e não muda arquivo.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const catalogo = require('../lib/modulos.js');

const carregar = () => import('../scripts/conferir-padrao.mjs');

test('acha cada tipo de erro, com a linha certa', async () => {
  const { conferirTexto } = await carregar();
  const nomes = (texto, arquivo) => conferirTexto(texto, arquivo).map(a => a.nivel + ' ' + a.nome + ' ' + a.linha);
  assert.deepEqual(nomes('/* #fff\n */\n.meu-quadro {\n  color: #1A3A8F;\n}', 'a.css'), ['ERRO Cor fora dos tokens 4']);
  assert.deepEqual(nomes(".btn {\n  color: var(--ls-azul);\n}", 'a.css'), ['AVISO Muda uma classe do kit 1']);
  assert.deepEqual(nomes("// alert('x')\nalert('oi');", 'a.js'), ['ERRO Aviso do navegador 2']);
  assert.deepEqual(nomes("const h = '<button onclick=\"x()\">';", 'a.js'), ['ERRO Clique escrito no HTML 1']);
  assert.deepEqual(nomes("const h = '<dialog>';", 'a.js'), ['ERRO Pop-up fora do kit 1']);
  assert.deepEqual(nomes('ADM.gb({})', 'dashboard-adm/modulos/x.js'), ['ERRO Botão antigo do GRID 1']);
  assert.deepEqual(nomes('<!doctype html>\n<html></html>', 'a.html'), ['ERRO Página sem o Design Kit 1']);
});

test('não acusa código certo', async () => {
  const { conferirTexto } = await carregar();
  const certo = "LS.confirmar({ titulo: 'T' });\nLS.ir('#/area');\nconst a = 'index.html#cad';\nUI.gb({});\nconst w = '<i style=\"width:' + n + '%\"></i>';";
  assert.deepEqual(conferirTexto(certo, 'components/x/app.js'), []);
});

test('os cadastros do catálogo, Compradores e o módulo modelo passam sem erro', async () => {
  const { conferir } = await carregar();
  for (const alvo of [...catalogo.lista.map(m => m.codigo), 'compradores', 'starter-modulo']) {
    const { arquivos, achados } = conferir([alvo]);
    assert.ok(arquivos.length, alvo);
    const erros = achados.filter(a => a.nivel === 'ERRO').map(a => path.basename(a.arquivo) + ':' + a.linha + ' ' + a.nome);
    assert.deepEqual(erros, [], alvo);
  }
});

test('acha pelo nome os módulos que não estão no catálogo', async () => {
  const { conferir } = await carregar();
  const pastas = {
    visitas: ['app/dashboard/visitas'],
    lojas: ['app/dashboard/lojas', 'components/dashboard/lojas', 'lib/api/lojas.js'],
    compradores: ['components/dashboard/compradores', 'lib/api/compradores.js', 'dashboard-adm/compradores-adm.js'],
    captacao: ['app/captar-imovel', 'lib/api/captacao.js'],
    contratos: ['app/adm/contratos'],
    suporte: ['app/suporte']
  };
  for (const [nome, esperadas] of Object.entries(pastas)) {
    const arquivos = conferir([nome]).arquivos.map(a => a.replace(/\\/g, '/'));
    for (const pasta of esperadas) assert.ok(arquivos.some(a => a.includes('/' + pasta)), nome + ': ' + pasta);
  }
  assert.deepEqual(conferir(['nao-existe']).arquivos, []);
});
