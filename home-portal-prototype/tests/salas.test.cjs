/* Salas Comerciais: prédio e condomínio como em Apartamentos, com transação de venda e locação juntas. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo } = require('./captacao-fixture.cjs');

test('a transação do cadastro 2 já escolhe a finalidade no Financeiro', t => {
  const p = abrirTipo(t, 'salas');
  for (const [i, transacao] of ['Venda', 'Locação', 'Venda e locação'].entries()) {
    const { id } = p.api.acoes.criar();
    ['proprietarios', 'especificacoes'].forEach(s => p.api.acoes.salvar(id, s, p.api.exemplo(s, 900 + i)));
    p.api.acoes.salvar(id, 'inicial', { ...p.api.exemplo('inicial', 900 + i), transacao });
    assert.equal(p.api.obter(id).dados.proprietarios.finalidade, transacao, 'os três cadastros dizem o mesmo');
    p.ir('imovel/' + id + '/financeiro');
    assert.equal(p.$('.chip.on[data-f="finalidade"]').dataset.v, transacao);
    assert.equal(!!p.$('[data-f="valor_venda"]'), transacao !== 'Locação');
    assert.equal(!!p.$('[data-f="aluguel"]'), transacao !== 'Venda');
  }
});

test('outra sala do mesmo prédio não é repetida e aproveita as facilidades do edifício', t => {
  const p = abrirTipo(t, 'salas');
  const dono = p.completa(700);
  const { id } = p.api.acoes.criar();
  p.api.acoes.salvar(id, 'inicial', { ...p.api.exemplo('inicial', 700), complemento: 'sala 305' });
  ['proprietarios', 'especificacoes'].forEach(s => p.api.acoes.salvar(id, s, p.api.exemplo(s, 700)));
  assert.equal(p.api.duplicada(p.api.obter(id)), null);
  assert.match(p.ir('imovel/' + id + '/facilidades'), new RegExp('Outra sala comercial deste condomínio já está na rede \\(' + dono.id));
  p.clicar('[data-act="cp-reaproveitar"]');
  assert.equal(p.$('.chip.on[data-f="horario"]').dataset.v, '24 horas, todos os dias');
});

test('financeiro: entrada, comissão e custo da locação com IPTU e condomínio', t => {
  const p = abrirTipo(t, 'salas');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/financeiro');
  p.clicar('[data-act="cp-editar-etapa"]');
  p.clicar('.chip[data-f="finalidade"][data-v="Venda e locação"]');
  assert.match(p.$('[data-cp-calc="valor_entrada"]').textContent, /76\.000,00/);
  p.clicar('[data-act="cp-ver"]');
  assert.match(p.$('[data-cp-calc="comissao"]').textContent, /6%.*22\.800,00/);
  p.digitar('aluguel', 'R$ 2.000,00');
  assert.match(p.$('[data-cp-calc="custo"]').textContent, /2\.930,00/);
});
