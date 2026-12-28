/* Apartamentos: regras próprias do documento (COD 8, comissão, facilidades do condomínio, dívidas e prazo de 72 h). */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar } = require('./captacao-fixture.cjs');

test('exclusividade com os cadastros 1 e 2, avisos de 24 h e 6 h, vencimento e liberação pela ADM', t => {
  const { api, ir, $, clicar } = abrirTipo(t, 'apartamentos');
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', api.exemplo('inicial', 555));
  assert.equal(api.horasRestantes(api.obter(id)), null, 'o prazo espera o cadastro 2');
  assert.ok(api.acoes.salvar(id, 'proprietarios', api.exemplo('proprietarios', 555)).ganhou);
  assert.equal(api.horasRestantes(api.obter(id)), 72);
  const cods = () => api.mensagens().filter(m => m.reg === id).map(m => m.cod);
  assert.deepEqual([...cods()], ['COD 2']);
  api.acoes.adiantarRelogio(49);
  api.acoes.verificarPrazos();
  api.acoes.verificarPrazos();
  assert.deepEqual([...cods()], ['COD 3', 'COD 2'], 'um aviso só em 24 h');
  api.acoes.adiantarRelogio(18);
  api.acoes.verificarPrazos();
  assert.equal(cods().filter(c => c === 'COD 3').length, 2, 'e outro em 6 h');
  api.acoes.adiantarRelogio(6);
  api.acoes.verificarPrazos();
  assert.equal(cods()[0], 'COD 4');
  assert.equal(api.situacaoPrazo(api.obter(id)), 'VENCIDO');

  const outro = api.acoes.criar({ id: 'CRT-0002', nome: 'Rafael' });
  api.acoes.salvar(outro.id, 'inicial', api.exemplo('inicial', 555));
  assert.equal(api.duplicada(api.obter(outro.id)), null, 'vencido: outro corretor pode cadastrar');
  assert.match(ir('adm/4', 'ADM'), new RegExp(id));
  clicar('[data-act="cp-liberar"][data-id="' + id + '"]');
  [...$('#modal').querySelectorAll('button')].find(b => /Confirmar/.test(b.textContent)).click();
  assert.ok(api.obter(id).liberadaEm);
});

test('mesmo prédio com outro apartamento não é repetido', t => {
  const { api, completa } = abrirTipo(t, 'apartamentos');
  completa(700);
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', { ...api.exemplo('inicial', 700), complemento: 'apto 91 · bloco A' });
  assert.equal(api.duplicada(api.obter(id)), null);
  assert.ok(api.mesmoPredio(api.obter(id)), 'e oferece as facilidades do condomínio');
});

test('CPF com dígito errado abre a COD 8 e não salva', async t => {
  const p = abrirTipo(t, 'apartamentos');
  const { id } = p.api.acoes.criar();
  p.api.acoes.salvar(id, 'inicial', p.api.exemplo('inicial', 555));
  p.ir('imovel/' + id + '/proprietarios');
  p.w.LS.app.preencher();
  p.digitar('p1_doc', '123.456.789-00');
  await esperar();
  assert.equal(p.carta(), 8);
  p.clicar('#modal .lsm-carta-btn');
  p.clicar('[data-act="cp-salvar"]');
  await esperar();
  assert.equal(p.carta(), 8);
  assert.ok(!p.api.salva(p.api.obter(id), 'proprietarios'));
});

test('financeiro: entrada de 20%, comissão de 6% em VER, permuta e custo da locação', t => {
  const p = abrirTipo(t, 'apartamentos');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/financeiro');
  p.clicar('[data-act="cp-editar-etapa"]');
  p.digitar('valor_venda', 'R$ 500.000,00');
  assert.match(p.$('[data-cp-calc="valor_entrada"]').textContent, /100\.000,00/);
  assert.doesNotMatch(p.$('[data-cp-calc="comissao"]').textContent, /30\.000/);
  p.clicar('[data-act="cp-ver"]');
  assert.match(p.$('[data-cp-calc="comissao"]').textContent, /6%.*30\.000,00/);
  assert.equal(p.$('[data-f="permuta_cidade"]'), null);
  p.clicar('.chip[data-f="permuta"][data-v="Sim"]');
  assert.ok(p.$('[data-f="permuta_cidade"]'));
  p.clicar('.chip[data-f="finalidade"][data-v="Locação"]');
  assert.equal(p.$('[data-f="valor_venda"]'), null);
  p.digitar('aluguel', 'R$ 3.000,00');
  assert.match(p.$('[data-cp-calc="custo"]').textContent, /4\.150,00/);
});

test('dívidas: condomínio e IPTU têm campos próprios e o total soma tudo', t => {
  const { api, D } = abrirTipo(t, 'apartamentos');
  const [cond, iptu] = Object.keys(D.DIVIDAS_FIXAS);
  assert.equal(api.totalDividas({ existe: 'Sim', tipos: [cond, iptu], cond_valor: 'R$ 1.000,00', iptu_valor: 'R$ 500,00', n: 1, d1_valor: 'R$ 250,00' }), 175000);
  assert.equal(api.totalDividas({ existe: 'Sim', tipos: [cond], cond_valor: 'R$ 1.000,00', iptu_valor: 'R$ 500,00', n: 0 }), 100000, 'tipo desmarcado não soma');
  assert.equal(api.totalDividas({ existe: 'Não', tipos: [cond], cond_valor: 'R$ 1.000,00' }), 0);
});

test('envio com pendências lista o que falta em vermelho; tela final abre os botões com QUERO ISSO!', async t => {
  const p = abrirTipo(t, 'apartamentos');
  const { id } = p.completa();
  p.api.acoes.salvar(id, 'fotos', { fotos: [] });
  p.ir('imovel/' + id + '/anuncios');
  p.clicar(p.$('[data-act="cp-seguir"]') || '[data-act="cp-salvar"]');
  assert.match(p.$('#modal .cp-pendencias').textContent, /fachada/i);
  assert.ok(!p.api.obter(id).finalizadoEm);
  p.api.acoes.salvar(id, 'fotos', p.api.exemplo('fotos', 1));
  assert.ok(p.api.acoes.finalizar(id));
  p.ir('imovel/' + id + '/final');
  assert.equal(p.$('.lj-acessos'), null);
  p.clicar('[data-act="cp-quero"]');
  assert.equal(p.w.document.querySelectorAll('.lj-acessos button').length, 7);
  p.clicar('#app [data-act="cp-acao"][data-v="SPC"]');
  const termo = p.$('#modal .lj-termo input');
  if (termo) termo.checked = true;
  [...p.w.document.querySelectorAll('#modal button')].find(b => /Confirmar pedido/.test(b.textContent)).click();
  assert.equal(p.api.obter(id).pedidos.length, 1);
});
