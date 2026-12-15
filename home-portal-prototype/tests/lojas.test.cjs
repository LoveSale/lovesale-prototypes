/* Lojas Comerciais (captação): a página abre em todas as rotas e as regras do módulo (72 h, COD 15, link do vendedor) valem. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');

const semErros = e => assert.deepEqual(Object.keys(e), [], JSON.stringify(e));

const DIR = path.resolve(__dirname, '../app/dashboard/lojas');

function modulo(t) {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/app/dashboard/lojas/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(DIR, src), 'utf8'));
  }
  const w = dom.window;
  const abrir = rota => {
    w.history.replaceState(null, '', '#/' + rota);
    w.LS.render();
    return w.document.getElementById('app').innerHTML;
  };
  return { w, api: w.ApiLojas, D: w.LojasDados, V: w.ValidacaoLojas, abrir };
}

test('não registra ação repetida e não aparece no Cadastre-se da Home', t => {
  const { w } = modulo(t);
  assert.equal(w.LS.acoesDuplicadas.length, 0, [...w.LS.acoesDuplicadas].join(', '));
  const catalogo = require('../lib/modulos.js');
  assert.ok(!catalogo.lista.some(m => /lojas/.test(m.caminho)), 'Lojas é ferramenta do corretor, não cadastro de pessoa');
});

test('todas as telas abrem sem "undefined" e usam as peças do Design Kit', t => {
  const { api, abrir, D } = modulo(t);
  const loja = api.obter('LJ-0101');
  const rotas = [
    '', 'mensagens', 'adm/mensagens',
    ...Array.from({ length: 11 }, (_, i) => 'adm/' + (i + 1)),
    ...D.etapas.map(e => 'imovel/LJ-0101/' + e.slug),
    'imovel/LJ-0101/final', 'imovel/LJ-0095/locacao', 'imovel/LJ-0095/final', 'imovel/LJ-9999/inicial',
    'vendedor/' + api.obter('LJ-0103').linkVendedor.token, 'vendedor/token-invalido',
    'confirmacao/' + loja.confirmacoes[0].id
  ];
  for (const r of rotas) {
    const html = abrir(r);
    assert.ok(html.length > 200, r + ': tela vazia');
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, r);
  }
  assert.match(abrir(''), /class="gadv"/, 'grade padrão do kit');
  assert.match(abrir('imovel/LJ-0101/inicial'), /class="card form"/, 'formulário do kit');
  assert.match(abrir('adm/mensagens'), /lsm-carta/, 'carta de mensagem do kit');
  assert.equal((abrir('adm/mensagens').match(/class="lsmsg lsm-carta"/g) || []).length, 16, 'as 16 mensagens padrão');
});

test('captação nova: cadastros obrigatórios em ordem, prazo de 72 h e exclusividade', t => {
  const { api, D, V, w } = modulo(t);
  const loja = api.acoes.criar();
  assert.equal(loja.id, 'LJ-0104');
  assert.ok(!api.acessivel(loja, 'proprietarios'), 'cadastro 2 espera o 1');

  const d1 = { tipo_loja: D.RUA, cep: '11060-001', numero: '999', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' };
  semErros(V.etapa('inicial', d1, {}, { duplicada: (c, n) => api.duplicada(c, n, loja.id) }));
  const dupSeed = api.obter('LJ-0101').dados.inicial;
  const erroDup = V.etapa('inicial', { ...d1, cep: dupSeed.cep, numero: dupSeed.numero }, {}, { duplicada: (c, n) => api.duplicada(c, n, loja.id) });
  assert.match(erroDup.numero, /já cadastrado.*LJ-0101/);
  api.acoes.salvar(loja.id, 'inicial', d1);

  const d2 = { por_link: D.POR_LINK.NAO, qtd: '1', n: 1, p1_nome: 'Roberto Faria', p1_doc: '111.111.111-11', p1_cel: '(13) 90000-0101',
    p1_email: 'roberto@example.invalid', p1_civil: 'Solteiro(a)', contato: 'p1', destino: [] };
  assert.ok(V.etapa('proprietarios', d2).p1_doc, 'CPF inválido é recusado');
  d2.p1_doc = w.LS.cpfTeste(123456);
  semErros(V.etapa('proprietarios', d2));
  const r2 = api.acoes.salvar(loja.id, 'proprietarios', d2);
  assert.equal(r2.novasConfirmacoes, 1, 'COD 15 vai para cada proprietário');

  assert.equal(api.horasRestantes(api.obter(loja.id)), null, 'o prazo só começa no cadastro 3');
  api.acoes.salvar(loja.id, 'especificacoes', { area_priv: '72,00' });
  assert.equal(api.situacaoPrazo(api.obter(loja.id)), 'NO_PRAZO');
  assert.equal(api.horasRestantes(api.obter(loja.id)), 72);

  assert.deepEqual([...D.OBRIGATORIAS], ['inicial', 'proprietarios', 'especificacoes'], 'exclusividade pede só os cadastros 1, 2 e 3');
  assert.ok(api.obrigatoriasCompletas(api.obter(loja.id)), 'sem precisar do cadastro 4');
  const ex = api.acoes.confirmarExclusividade(loja.id, { tipo: 'EQUIPE', dias: 15 });
  assert.equal(api.situacaoRede(ex).tipo, 'SO_EQUIPE');
  assert.ok(api.termoAceito(ex, 1) && api.termoAceito(ex, 2), 'termos 1 e 2 aceitos na COD 5');
  assert.ok(api.grades.soEquipe().some(l => l.codigo === loja.id));

  api.acoes.adiantarRelogio(73);
  assert.equal(api.situacaoPrazo(api.obter(loja.id)), 'VENCIDO');
  assert.ok(api.grades.prazo().some(l => l.codigo === loja.id && l.situacao === 'VENCIDO'));
});

test('COD 15 "Não sou proprietário" trava a exclusividade até a ADM destravar', t => {
  const { api, abrir } = modulo(t);
  const loja = api.obter('LJ-0098');
  const c = loja.confirmacoes.find(x => !x.resposta);
  api.acoes.responderConfirmacao(loja.id, c.id, 'NAO_PROPRIETARIO');
  assert.ok(api.obter(loja.id).exclusividadeTravada);
  assert.ok(api.grades.confirmacoes()[0].urgente, 'urgente no topo do grid 11');
  assert.match(abrir('adm/11'), /URGENTE/);
  assert.match(abrir('imovel/LJ-0098/inicial'), /EXCLUSIVIDADE TRAVADA/);
  api.acoes.destravar(loja.id);
  assert.ok(!api.obter(loja.id).exclusividadeTravada);
});

test('link do vendedor: 7 dias, cadastros 1-2-3 e aviso COD 11 ao corretor', t => {
  const { api, abrir, w } = modulo(t);
  const loja = api.obter('LJ-0103');
  const tela = abrir('vendedor/' + loja.linkVendedor.token);
  assert.match(tela, /Termo 5/);
  assert.match(tela, /data-trava="" disabled/, 'só inicia depois de aceitar os termos 5 e 7');
  api.acoes.concluirLink(loja.id);
  const depois = api.obter(loja.id);
  assert.equal(depois.linkVendedor.situacao, 'PREENCHIDO');
  assert.ok(api.mensagens().some(m => m.cod === 'COD 11' && m.reg === loja.id));
  api.acoes.enviarLink('LJ-0101', 'Marta Santos');
  api.acoes.adiantarRelogio(24 * 8);
  assert.ok(api.linkExpirado(api.obter('LJ-0101')));
  assert.match(abrir('vendedor/' + api.obter('LJ-0101').linkVendedor.token), /venceu/);
  assert.equal(w.document.querySelectorAll('#app .lsm-carta').length, 0);
});

test('o rascunho guarda o que foi digitado e "Reiniciar" descarta só o rascunho', t => {
  const { api, abrir, w } = modulo(t);
  abrir('imovel/LJ-0101/inicial');
  w.LS.app.preencher();
  const rasc = api.st.ler('rascunhos', {});
  assert.equal(rasc['LJ-0101:inicial'].rua, 'Av. Ana Costa');
  w.LS.app.reiniciar();
  assert.ok(!('LJ-0101:inicial' in api.st.ler('rascunhos', {})));
  assert.ok(api.obter('LJ-0101').etapasSalvas.includes('inicial'), 'o cadastro salvo continua');
});

test('COD 1 pede os cadastros 1, 2 e 3; salvar o 3 abre a COD 5 e a COD 16 leva ao cadastro 4', t => {
  const { api, abrir, D, w } = modulo(t);
  assert.match(D.MENSAGENS[1].linhas[0], /cadastros 1, 2 e 3 para conseguir exclusividade/);
  const doc = w.document;
  const clicar = sel => doc.querySelector(sel).click();
  const cod = () => doc.querySelector('#modal:not([hidden]) .lsm-cod b')?.textContent;
  const loja = api.acoes.criar();
  for (const [slug, esperado] of [['inicial', '0014'], ['proprietarios', '0002'], ['especificacoes', '0005']]) {
    abrir('imovel/' + loja.id + '/' + slug);
    w.LS.app.preencher();
    clicar('[data-act="lj-salvar"]');
    assert.equal(cod(), esperado, 'mensagem depois de ' + slug);
    if (slug !== 'especificacoes') w.LS.fecharModal();
  }
  const confirmar = doc.querySelector('#modal .lsm-carta-btn');
  assert.ok(confirmar.disabled, 'CONFIRMAR espera a escolha e os dois termos');
  for (const sel of ['input[value="15"]', 'input[name="termo1"]', 'input[name="termo2"]']) clicar('#modal ' + sel);
  assert.ok(!confirmar.disabled);
  confirmar.click();
  assert.equal(cod(), '0016');
  assert.match(doc.querySelector('#modal .lsm-carta-btn').textContent, /CADASTRO 4/);
  assert.equal(api.obter(loja.id).exclusividade.dias, 15);
  assert.ok(!api.salva(api.obter(loja.id), 'chaves'));
});
