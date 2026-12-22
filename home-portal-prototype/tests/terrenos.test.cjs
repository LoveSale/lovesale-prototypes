/* Terrenos: regras próprias do documento (autorização do proprietário, atualização, SPC com aceite, construtores e venda). */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar } = require('./captacao-fixture.cjs');

const enviado = p => {
  const r = p.completa();
  assert.deepEqual([...p.api.pendencias(r)].map(x => x.txt), []);
  assert.ok(p.api.acoes.finalizar(r.id));
  return r.id;
};

test('só entra na rede depois que o proprietário autoriza (COD 8 e termos 2 e 4)', async t => {
  const p = abrirTipo(t, 'terrenos');
  const id = enviado(p);
  assert.equal(p.api.situacao(p.api.obter(id)).tipo, 'AGUARDA');
  const anuncio = p.D.ACOES.find(a => a.anuncio).v;
  assert.match(p.api.motivoAcao(p.api.obter(id), anuncio), /autorização/);
  assert.equal(p.api.acoes.pedir(id, anuncio), null, 'anúncio bloqueado também na regra');
  p.api.acoes.pedirAutorizacao(id);
  p.api.acoes.pedirAutorizacao(id);
  const pedidos = p.api.obter(id).confirmacoes;
  assert.equal(pedidos.length, 1, 'reenviar não duplica');
  p.ir('confirmacao/' + pedidos[0].id, '');
  p.clicar('.lsm-carta-btn');
  assert.ok(p.$('.lj-carta-falta'), 'sem os termos não aceita');
  p.w.document.querySelectorAll('.lj-termo input').forEach(c => { c.checked = true; });
  p.clicar('.lsm-carta-btn');
  const r = p.api.obter(id);
  assert.ok(p.api.naRede(r) && p.api.termoAceito(r, 2) && p.api.termoAceito(r, 4));
  assert.equal(p.api.motivoAcao(r, anuncio), '');
});

test('atualização: avisa antes, encerra a exclusividade no fim e o ATUALIZAR AGORA renova', t => {
  const p = abrirTipo(t, 'terrenos');
  const id = enviado(p);
  p.api.acoes.pedirAutorizacao(id);
  p.api.acoes.responder(id, p.api.obter(id).confirmacoes[0].id, 'SIM');
  const cods = () => p.api.mensagens().filter(m => m.reg === id).map(m => m.cod);
  const { DIAS_ATUALIZACAO, DIAS_AVISO, CODS } = p.D;
  p.api.acoes.adiantarRelogio((DIAS_ATUALIZACAO - DIAS_AVISO) * 24 + 1);
  p.api.acoes.verificarPrazos();
  p.api.acoes.verificarPrazos();
  assert.equal(cods().filter(c => c === 'COD ' + CODS.atualizar).length, 1);
  p.api.acoes.confirmarAtualizacao(id);
  p.api.acoes.adiantarRelogio(DIAS_AVISO * 24);
  p.api.acoes.verificarPrazos();
  assert.ok(p.api.naRede(p.api.obter(id)), 'renovado');
  p.api.acoes.adiantarRelogio(DIAS_ATUALIZACAO * 24);
  p.api.acoes.verificarPrazos();
  assert.ok(p.api.obter(id).liberadaEm);
  assert.equal(cods()[0], 'COD ' + CODS.encerrada);
});

test('SPC só vira pedido com o aceite de cada proprietário', t => {
  const { api, D } = abrirTipo(t, 'terrenos');
  const id = enviado({ api, D, completa: () => {
    const r = api.acoes.criar();
    api.SLUGS.forEach(s => api.acoes.salvar(r.id, s, api.exemplo(s, 700)));
    return api.obter(r.id);
  } });
  api.acoes.pedirAceiteSpc(id);
  assert.equal(api.obter(id).pedidos.length, 0);
  const c = api.obter(id).confirmacoes.find(x => x.tipo === 'SPC');
  api.acoes.responder(id, c.id, 'SIM');
  assert.equal(api.obter(id).pedidos.length, 1);
  assert.doesNotMatch(api.obter(id).pedidos[0].doc, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/, 'CPF mascarado');
});

test('repetido também por matrícula + cartório e por IPTU na mesma cidade; a tentativa fica registrada uma vez', t => {
  const p = abrirTipo(t, 'terrenos');
  const dono = p.completa(777);
  const { id } = p.api.acoes.criar();
  p.api.acoes.salvar(id, 'inicial', p.api.exemplo('inicial', 888));
  const doc = p.api.exemplo('documentacao', 888);
  const comDoc = extra => ({ ...p.api.obter(id).dados, documentacao: { ...doc, ...extra } });
  assert.equal(p.api.duplicada(p.api.obter(id), comDoc({})), null);
  const igual = p.api.exemplo('documentacao', 777);
  assert.equal(p.api.duplicada(p.api.obter(id), comDoc({ matricula: igual.matricula, cartorio: igual.cartorio })).por, 'Matrícula');
  const dup = p.api.duplicada(p.api.obter(id), comDoc({ iptu: igual.iptu }));
  assert.equal(dup.por, 'IPTU');
  assert.equal(dup.r.id, dono.id);
  p.api.acoes.registrarTentativa(p.api.obter(id), dup);
  p.api.acoes.registrarTentativa(p.api.obter(id), dup);
  assert.equal(p.api.grades.repetidas().length, 1);
});

test('envio com pendências abre a COD 3 e leva ao cadastro que falta', async t => {
  const p = abrirTipo(t, 'terrenos');
  const { id } = p.completa();
  p.api.acoes.salvar(id, 'fotos', { fotos: [] });
  p.ir('imovel/' + id + '/' + p.D.etapas.at(-1).slug);
  if (p.carta()) p.w.LS.fecharModal();
  p.clicar('[data-act="cp-seguir"], [data-act="cp-salvar"]');
  await esperar();
  assert.equal(p.carta(), p.D.CODS.pendencias);
  p.clicar('#modal .lsm-carta-btn');
  assert.equal(p.rota(), 'imovel/' + id + '/fotos');
});

test('construtores: planilha CSV vira envios; vendido tira da rede', async t => {
  const p = abrirTipo(t, 'terrenos');
  const id = enviado(p);
  p.api.acoes.pedirAutorizacao(id);
  p.api.acoes.responder(id, p.api.obter(id).confirmacoes[0].id, 'SIM');
  assert.ok(p.api.acoes.enviarConstrutores(id, ['Construtora A', 'Construtora B'], ['lista.csv']));
  assert.match(p.ir('adm/' + (p.D.GRADES.findIndex(g => g.id === 'construtores') + 1), 'ADM'), /Construtora B/);
  p.api.acoes.vender(id);
  assert.ok(!p.api.naRede(p.api.obter(id)));
  assert.match(p.api.motivoAcao(p.api.obter(id), p.D.ACOES[0].v), /vendido/);
});
