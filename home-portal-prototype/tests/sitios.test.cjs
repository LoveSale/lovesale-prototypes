/* Sítios e Chácaras: área em hectare e alqueire, zona rural ou urbana, imóvel sem número e benfeitorias. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo } = require('./captacao-fixture.cjs');

test('a área é convertida para m² e hectare a partir da unidade escolhida', t => {
  const p = abrirTipo(t, 'sitios');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/especificacoes');
  const conta = () => p.$('[data-cp-calc="area_m2"]').textContent;
  assert.match(conta(), /48\.400,00 m² = 4,84 ha/);
  p.clicar('.chip[data-f="unidade"][data-v="Hectare (10.000 m²)"]');
  p.digitar('area_total', '2,4200');
  assert.match(conta(), /24\.200,00 m² = 2,42 ha/);
  p.clicar('.chip[data-f="unidade"][data-v="m²"]');
  p.digitar('area_total', '5.000');
  assert.match(conta(), /5\.000,00 m²$/);
  assert.ok(p.V.etapa('especificacoes', { unidade: 'm²', area_total: 'grande' }).area_total);
});

test('zona rural pede CCIR, ITR e CAR; zona urbana pede IPTU; "Não sei" mostra os dois sem travar', t => {
  const p = abrirTipo(t, 'sitios');
  const { V } = p;
  const todos = _zona => V.campos('documentacao', { _zona }).map(f => f.id);
  assert.ok(['tipo', 'matricula', 'cartorio', 'ccir', 'cib', 'car'].every(c => todos('Rural').includes(c)));
  assert.ok(!todos('Rural').includes('iptu'));
  assert.ok(todos('Urbana').includes('iptu'));
  assert.ok(!todos('Urbana').includes('ccir'));
  assert.ok(todos('Não sei').includes('iptu') && todos('Não sei').includes('ccir'));

  const { id } = p.completa();
  assert.match(p.ir('imovel/' + id + '/anexos'), /CCIR/);
  assert.match(p.ir('imovel/' + id + '/financeiro'), /ITR por ano/);
  p.api.acoes.salvar(id, 'inicial', { ...p.api.exemplo('inicial', 777), zona: 'Urbana' });
  assert.doesNotMatch(p.ir('imovel/' + id + '/anexos'), /CCIR/);
  assert.match(p.ir('imovel/' + id + '/financeiro'), /IPTU mensal/);
});

test('sem número: o ponto de referência é obrigatório e o imóvel repetido é achado também pela matrícula', t => {
  const { api, V, completa } = abrirTipo(t, 'sitios');
  const semNumero = { ...api.exemplo('inicial', 1), numero: 'S/N' };
  assert.ok(V.etapa('inicial', { ...semNumero, complemento: '' }).complemento);
  const dono = completa(700);
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', { ...semNumero, complemento: 'km 9' });
  assert.equal(api.duplicada(api.obter(id)), null);
  const doc = api.exemplo('documentacao', 700);
  api.acoes.salvar(id, 'documentacao', doc);
  assert.deepEqual({ ...api.duplicada(api.obter(id)), r: '' }, { r: '', por: 'Matrícula' });
  assert.equal(api.duplicada(api.obter(id)).r.id, dono.id);
  api.acoes.salvar(dono.id, 'documentacao', { ...doc, iptu: 'Não sei' });
  api.acoes.salvar(id, 'documentacao', { tipo: doc.tipo, matricula: '1', cartorio: doc.cartorio, iptu: 'Não sei' });
  assert.equal(api.duplicada(api.obter(id)), null, '"Não sei" não é inscrição repetida');
});

test('só terra: sem casa principal, os campos da casa somem e não viram pendência', t => {
  const { api, completa, D } = abrirTipo(t, 'sitios');
  const { id } = completa();
  api.acoes.salvar(id, 'benfeitorias', { casa: 'Não' });
  assert.equal(api.pendencias(api.obter(id)).length, 0);
  assert.match(JSON.stringify(D.ficha(api.obter(id))), /Sem casa/);
});

test('dívidas: IPTU / ITR tem campo próprio, entra no total, e condomínio só aparece em chácara de condomínio', t => {
  const { api, V } = abrirTipo(t, 'sitios');
  const tipos = _condominio => V.campos('dividas', { existe: 'Sim', n: 0, _condominio }).find(f => f.id === 'tipos').opcoes;
  assert.ok(!tipos(false).includes('Condomínio atrasado') && tipos(true).includes('Condomínio atrasado'));
  assert.ok(tipos(false).includes('Multa ambiental'));
  assert.equal(api.totalDividas({ existe: 'Sim', tipos: ['IPTU / ITR atrasado'], iptu_valor: 'R$ 500,00', n: 1, d1_valor: 'R$ 250,00' }), 75000);
});
