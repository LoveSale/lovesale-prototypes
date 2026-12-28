/* Galpões: regras próprias do documento (metragem, link do proprietário, alerta de dívidas). */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar } = require('./captacao-fixture.cjs');

test('o m² do terreno é calculado e a unidade entra ao sair do campo', t => {
  const p = abrirTipo(t, 'galpoes');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/especificacoes');
  p.clicar('[data-act="cp-editar-etapa"]');
  p.clicar('.chip[data-f="irregular"][data-v="Não"]');
  p.digitar('frente', '10');
  p.digitar('profundidade', '30,5');
  assert.equal(p.$('[data-f="frente"]').value, '10 metros');
  assert.match(p.$('[data-cp-calc="metragem"]').textContent, /305/);
});

test('o proprietário preenche os cadastros 1 e 2 pelo link, que vale 7 dias e só uma vez', async t => {
  const p = abrirTipo(t, 'galpoes');
  const { id } = p.api.acoes.criar();
  p.api.acoes.gerarLink(id);
  const { token } = p.api.obter(id).link;
  p.ir('proprietario/' + token, '');
  Object.entries(p.api.exemplo('proprietarios', 555)).forEach(([k, v]) => { if (p.$('input[data-f="' + k + '"]')) p.digitar(k, v); });
  p.clicar('.chip[data-f="finalidade"][data-v="Locação"]');
  p.clicar('.chip[data-f="p1_civil"][data-v="Solteiro(a)"]');
  const destino = p.$('.chip[data-f="destino"]');
  if (destino) p.clicar(destino);
  p.clicar('[data-act="cp-prop-salvar"]');
  p.w.LS.app.preencher();
  p.clicar('[data-act="cp-prop-salvar"]');
  await esperar();
  assert.equal(p.$('.tem-erro'), null, p.$('.tem-erro')?.textContent);
  assert.match(p.$('#app').textContent, /Obrigado/);
  assert.ok(p.api.obter(id).link.preenchido);
  assert.equal(p.api.obter(id).dados.financeiro.finalidade, 'Locação', 'a resposta do proprietário já chega no Financeiro');
  assert.ok(!p.api.salva(p.api.obter(id), 'proprietarios'), 'o corretor confere e salva');
  assert.match(p.ir('imovel/' + id + '/proprietarios', 'CRT-0001'), /preencheu os cadastros 1 e 2 pelo link/);
  assert.equal(p.$('[data-f="p1_nome"]').value, 'Roberto Faria (fictício)');

  p.api.acoes.gerarLink(id);
  p.api.acoes.adiantarRelogio(8 * 24);
  assert.match(p.ir('proprietario/' + p.api.obter(id).link.token, ''), /venceu/);
});

test('avisa quando as dívidas passam de 20% do valor de venda', t => {
  const { D } = abrirTipo(t, 'galpoes');
  const dados = { financeiro: { finalidade: 'Venda', valor_venda: 'R$ 1.000.000,00' } };
  assert.equal(D.ALERTA.dividas({}, dados, 20000000), '');
  assert.match(D.ALERTA.dividas({}, dados, 20000001), /20%/);
});

test('documento do proprietário é só CPF: CNPJ não é aceito nem cria campos de empresa', async t => {
  for (const tipo of ['galpoes', 'terrenos']) {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.ir('imovel/' + id + '/proprietarios');
    for (const n of '11222333000181') {
      const el = p.$('[data-f="p1_doc"]');
      el.value += n;
      el.dispatchEvent(new p.w.Event('input', { bubbles: true }));
      await esperar(5);
    }
    assert.equal(p.w.LS.dig(p.$('[data-f="p1_doc"]').value).length, 11, tipo);
    assert.ok(p.$('[data-f="p1_civil"]') && !p.$('[data-f="p1_rep_nome"]'), tipo);
    assert.doesNotMatch(p.$('#app').textContent, /CNPJ|razão social/i, tipo);
    assert.ok(p.V.etapa('proprietarios', { ...p.api.exemplo('proprietarios', 5), p1_doc: '11.222.333/0001-81' }).p1_doc, tipo);
  }
});
