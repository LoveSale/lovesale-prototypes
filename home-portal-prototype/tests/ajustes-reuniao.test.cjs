/* Ajustes da reunião de 28/12/2026 nos sete cadastros de imóveis: ordem, finalidade no cadastro 1, tipo sempre à vista e textos retirados. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { entrarNaCaptacao } = require('./sessao-fixture.cjs');
const { abrirTipo, TIPOS, RAIZ } = require('./captacao-fixture.cjs');

const COM_FINALIDADE = TIPOS.filter(x => x !== 'terrenos');

function abrirLojas(t) {
  const dir = path.join(RAIZ, 'app/dashboard/lojas');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/app/dashboard/lojas/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  const w = dom.window;
  entrarNaCaptacao(w, 'CRT-0001');
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  const $ = s => w.document.querySelector(s);
  return { w, $, api: w.ApiLojas, D: w.LojasDados,
    ir(rota) { w.history.replaceState(null, '', '#/' + rota); w.LS.render(); return $('#app').textContent; } };
}

test('Documentação vem logo depois do Financeiro; em Terrenos continua no cadastro 3, obrigatória', t => {
  const ordem = D => D.etapas.map(e => e.slug);
  for (const tipo of COM_FINALIDADE) {
    const s = ordem(abrirTipo(t, tipo).D);
    assert.equal(s.indexOf('documentacao'), s.indexOf('financeiro') + 1, tipo);
  }
  const { D } = abrirTipo(t, 'terrenos');
  assert.equal(ordem(D)[2], 'documentacao');
  assert.ok(D.etapas[2].obrigatoria);
  const s = ordem(abrirLojas(t).D);
  assert.equal(s.indexOf('documentacao'), s.indexOf('financeiro') + 1, 'lojas');
});

test('a finalidade escolhida no cadastro 1 já chega marcada no Financeiro, e a troca lá volta para o 1', t => {
  for (const tipo of COM_FINALIDADE) {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.ir('imovel/' + id + '/proprietarios');
    const opcoes = [...p.w.document.querySelectorAll('.chip[data-f="finalidade"]')].map(x => x.dataset.v);
    assert.equal(opcoes.length, 3, tipo);
    assert.equal(p.$('[data-f="valor_venda"]'), null, tipo + ': só a opção, sem valores');
    assert.ok(p.V.etapa('proprietarios', { ...p.api.exemplo('proprietarios', 300), finalidade: '' }).finalidade, tipo + ': resposta obrigatória');
    p.api.acoes.salvar(id, 'proprietarios', { ...p.api.exemplo('proprietarios', 300), finalidade: opcoes[1] });
    ['inicial', 'especificacoes'].forEach(s => p.api.acoes.salvar(id, s, { ...p.api.exemplo(s, 300), ...(s === 'inicial' && tipo === 'salas' ? { transacao: opcoes[1] } : {}) }));
    p.ir('imovel/' + id + '/financeiro');
    assert.equal(p.$('.chip.on[data-f="finalidade"]').dataset.v, opcoes[1], tipo);
    assert.ok(!p.api.salva(p.api.obter(id), 'financeiro'), tipo + ': o Financeiro continua por preencher');
    p.api.acoes.salvar(id, 'financeiro', { ...p.api.exemplo('financeiro', 300), finalidade: opcoes[2] });
    assert.equal(p.api.obter(id).dados.proprietarios.finalidade, opcoes[2], tipo);
  }
  assert.ok(!abrirTipo(t, 'terrenos').V.campos('proprietarios', { n: 1 }).some(f => f.id === 'finalidade'), 'terreno é só venda');
});

test('link enviado e campos em branco: a finalidade marcada pelo corretor não se perde', t => {
  const p = abrirTipo(t, 'casas');
  const { id } = p.api.acoes.criar();
  p.api.acoes.gerarLink(id);
  p.ir('imovel/' + id + '/proprietarios');
  p.clicar('.chip[data-f="finalidade"][data-v="Locação"]');
  p.clicar('[data-act="cp-salvar"]');
  assert.equal(p.api.obter(id).dados.financeiro.finalidade, 'Locação');
  assert.ok(!p.api.salva(p.api.obter(id), 'proprietarios'));
  p.ir('proprietario/' + p.api.obter(id).link.token, '');
  assert.equal(p.$('.chip.on[data-f="finalidade"]').dataset.v, 'Locação', 'o proprietário vê a opção já marcada');
});

test('rascunho do Financeiro acompanha a finalidade salva no cadastro 1', t => {
  const p = abrirTipo(t, 'casas');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/financeiro');
  p.clicar('[data-act="cp-editar-etapa"]');
  p.digitar('valor_venda', 'R$ 500.000,00');
  p.ir('imovel/' + id + '/proprietarios');
  if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
  p.clicar('.chip[data-f="finalidade"][data-v="Locação"]');
  p.clicar('[data-act="cp-salvar"]');
  p.ir('imovel/' + id + '/financeiro');
  if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
  assert.equal(p.$('.chip.on[data-f="finalidade"]').dataset.v, 'Locação');
});

test('o tipo do imóvel aparece no cabeçalho de todos os cadastros, sem faixa no topo', t => {
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    for (const s of [...p.api.SLUGS, 'final']) {
      p.ir('imovel/' + id + '/' + s);
      assert.equal(p.$('.lj-tipo-imovel'), null, tipo + ' ' + s);
      assert.match(p.$('#app header, #app .topo').textContent, new RegExp(p.D.MOD.nome.toUpperCase()), tipo + ' ' + s);
    }
  }
  const l = abrirLojas(t);
  for (const s of [...l.D.etapas.map(e => e.slug), 'final']) {
    l.ir('imovel/LJ-0101/' + s);
    assert.equal(l.$('.lj-tipo-imovel'), null, s);
    assert.match(l.$('#app header, #app .topo').textContent, /LOJAS COMERCIAIS/, s);
  }
});

test('textos e botões retirados não voltam, e o botão do link diz Copiar', t => {
  const fora = /ADICIONAR (OUTRA|OUTRAS|DÍVIDA)|OUTRA DÍVIDA|Documentos e observações gerais|anexar o máximo|cadastro no setor de locação, já preenchido/i;
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    p.api.acoes.salvar(id, 'financeiro', { ...p.api.exemplo('financeiro', 777), ...(tipo === 'casas' ? { finalidade: 'Venda ou locação, o que acontecer primeiro' } : {}) });
    for (const s of ['financeiro', 'dividas', 'anexos']) {
      p.ir('imovel/' + id + '/' + s);
      if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
      if (s === 'dividas') p.clicar('.chip[data-f="existe"][data-v="Sim"]');
      assert.doesNotMatch(p.$('#app').textContent, fora, tipo + ' ' + s);
    }
    p.ir('imovel/' + p.api.acoes.criar().id + '/proprietarios');
    assert.match(p.$('[data-act="cp-link-copiar"]').textContent, /Copiar link/, tipo);
  }
  const l = abrirLojas(t);
  for (const s of ['dividas', 'anexos']) assert.doesNotMatch(l.ir('imovel/LJ-0102/' + s), fora, 'lojas ' + s);
});
