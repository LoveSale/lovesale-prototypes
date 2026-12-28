/* Casas: o que o documento pede só para casas (sobreposta, vila e condomínio, venda ou locação) e os textos no feminino. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar, RAIZ } = require('./captacao-fixture.cjs');
const fs = require('node:fs');
const path = require('node:path');

const esperarCampos = (p, id, slug, campos, tem) => {
  p.ir('');
  p.ir('imovel/' + id + '/' + slug);
  if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
  campos.forEach(c => assert.equal(!!p.$('[data-f="' + c + '"]'), tem, slug + ' ' + c));
};

test('as perguntas do condomínio só aparecem em vila fechada ou condomínio, e o valor entra na soma mensal', t => {
  const p = abrirTipo(t, 'casas');
  const { id } = p.completa();
  const com = extra => p.api.acoes.salvar(id, 'especificacoes', { ...p.api.exemplo('especificacoes', 777), ...extra });
  com({ localizacao: 'Rua tranquila' });
  esperarCampos(p, id, 'especificacoes', ['condominio_tem', 'condominio', 'lazer'], false);
  com({ localizacao: 'Vila fechada', condominio_tem: 'Sim', condominio: 'R$ 300,00' });
  esperarCampos(p, id, 'especificacoes', ['condominio_tem', 'condominio', 'lazer'], true);
  esperarCampos(p, id, 'financeiro', ['iptu_mes'], true);
  p.digitar('iptu_mes', 'R$ 100,00');
  p.digitar('laudemio_valor', 'R$ 50,00');
  assert.match(p.$('[data-cp-calc="custo_mensal"]').textContent, /450,00/);
});

test('sobreposta: posição e quantidade de residências só aparecem para ela, e o tipo da casa vem do cadastro do imóvel', t => {
  const p = abrirTipo(t, 'casas');
  const { id } = p.api.acoes.criar();
  p.api.acoes.salvar(id, 'inicial', { ...p.api.exemplo('inicial', 700), tipo: 'Sobreposta alta' });
  p.api.acoes.salvar(id, 'proprietarios', p.api.exemplo('proprietarios', 700));
  esperarCampos(p, id, 'especificacoes', ['posicao', 'residencias'], true);
  assert.equal(p.$('.chip.on[data-f="tipo_casa"]').dataset.v, 'Sobreposta alta');
  p.clicar('.chip[data-f="tipo_casa"][data-v="Sobrado"]');
  esperarCampos(p, id, 'especificacoes', ['posicao', 'residencias'], false);
});

test('documentação vem logo depois do Financeiro e, em venda ou locação, leva de volta ao Financeiro', async t => {
  const p = abrirTipo(t, 'casas');
  assert.equal(p.api.SLUGS[p.api.SLUGS.indexOf('financeiro') + 1], 'documentacao');
  const { id } = p.completa();
  p.ir('imovel/' + id + '/documentacao');
  assert.equal(p.$('[data-act="cp-rever-locacao"]'), null);
  p.api.acoes.salvar(id, 'financeiro', { ...p.api.exemplo('financeiro', 777), finalidade: 'Venda ou locação, o que acontecer primeiro' });
  p.ir('imovel/' + id + '/documentacao');
  if (p.$('[data-act="cp-editar-etapa"]')) p.clicar('[data-act="cp-editar-etapa"]');
  p.clicar('[data-act="cp-rever-locacao"]');
  await esperar();
  assert.equal(p.carta(), p.D.CODS.locacao);
  p.clicar('#modal .lsm-carta-btn');
  await esperar();
  assert.equal(p.rota(), 'imovel/' + id + '/financeiro');
});

test('casa e sala comercial saem no feminino em telas, mensagens e termos', t => {
  for (const tipo of ['casas', 'salas']) {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    const partes = [JSON.stringify([p.D.MENSAGENS, p.D.TERMOS, p.D.GRADES, p.D.TUTORIAL])];
    for (const rota of ['', 'nova', ...p.api.SLUGS.map(s => 'imovel/' + id + '/' + s), 'imovel/' + id + '/final']) partes.push(p.ir(rota));
    p.api.acoes.finalizar(id);
    partes.push(p.ir('imovel/' + id + '/final'), p.ir('adm/1', 'ADM'), fs.readFileSync(path.join(RAIZ, 'components/dashboard', tipo, 'dados.js'), 'utf8'));
    assert.doesNotMatch(partes.join('\n'), /\b(do|o|deste|este|pelo|meu|meus|um|novo) (casa|sala)s?\b/i, tipo);
    assert.match(p.ir('', 'CRT-0001'), /Minhas captações/);
  }
});

test('a numeração dos campos de cada tipo é seguida, sem pular nem repetir', t => {
  for (const [tipo, ultimo] of [['casas', 88], ['terrenos', 94], ['galpoes', 89], ['apartamentos', 106], ['salas', 110], ['sitios', 116]]) {
    const { D } = abrirTipo(t, tipo);
    const numeros = new Set([D.NUMERO_TOTAL ?? D.dividasTotal].filter(Boolean));
    const dividas = { existe: 'Sim', n: 1, tipos: Object.keys(D.DIVIDAS_FIXAS || {}), _condominio: true };
    for (const e of D.etapas) {
      const secoes = typeof e.secoes === 'function' ? e.secoes({ n: 1, ...(e.slug === 'dividas' ? dividas : {}) }) : e.secoes;
      for (const c of secoes.flatMap(s => s.campos)) {
        // Nunca volta: na tela, cada número é o anterior ou o seguinte (o total das dívidas é calculado e fica fora da lista).
        const achou = /^(\d+)(?: \/ (\d+))?\. /.exec(c.l || '');
        if (achou) achou.slice(1).filter(Boolean).forEach(n => numeros.add(+n));
      }
    }
    assert.deepEqual([...numeros].sort((a, b) => a - b), Array.from({ length: ultimo }, (_, i) => i + 1), tipo);
  }
});
