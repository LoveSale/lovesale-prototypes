/* Lojas Comerciais (captação): a página abre em todas as rotas e as regras do módulo (72 h, COD 15, link do vendedor) valem. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm, entrarNaCaptacao, contaDaRota, PESSOAS } = require('./sessao-fixture.cjs');

const semErros = e => assert.deepEqual(Object.keys(e), [], JSON.stringify(e));

const DIR = path.resolve(__dirname, '../app/dashboard/lojas');

// conta: quem está logado; sem ela, cada rota abre com a conta certa (ADM nas grades, corretora CRT-0001 no resto).
function modulo(t, rota = '', conta) {
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/app/dashboard/lojas/index.html' + (rota && '#/' + rota), runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  entrarNaCaptacao(dom.window, conta ?? 'CRT-0001');
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(DIR, src), 'utf8'));
  }
  const w = dom.window;
  const abrir = rota => {
    const quem = conta === undefined ? contaDaRota(rota) : undefined;
    if (quem !== undefined) entrarNaCaptacao(w, quem);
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
    '', 'nova', 'mensagens', 'adm/mensagens',
    ...Array.from({ length: 14 }, (_, i) => 'adm/' + (i + 1)),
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
  assert.equal((abrir('adm/mensagens').match(/class="lsmsg lsm-carta"/g) || []).length, 18, 'as 18 mensagens padrão');
});

test('captação nova: cadastros obrigatórios em ordem, prazo de 72 h e exclusividade', t => {
  const { api, D, V, w } = modulo(t);
  const loja = api.acoes.criar();
  assert.equal(loja.id, 'LJ-0104');
  assert.ok(!api.acessivel(loja, 'inicial'), 'cadastro 2 espera o 1');

  const d1 = { tipo_loja: D.RUA, cep: '11060-001', numero: '999', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' };
  semErros(V.etapa('inicial', d1, {}, { duplicada: (c, n) => api.duplicada(c, n, loja.id) }));
  const dupSeed = api.obter('LJ-0101').dados.inicial;
  const erroDup = V.etapa('inicial', { ...d1, cep: dupSeed.cep, numero: dupSeed.numero }, {}, { duplicada: (c, n) => api.duplicada(c, n, loja.id) });
  assert.match(erroDup.numero, /já cadastrado.*LJ-0101/);
  api.acoes.salvar(loja.id, 'inicial', d1);

  const d2 = { finalidade: D.FIN.VENDA, por_link: D.POR_LINK.NAO, qtd: '1', n: 1, p1_nome: 'Roberto Faria', p1_doc: '111.111.111-11', p1_cel: '(13) 90000-0101',
    p1_email: 'roberto@example.invalid', p1_civil: 'Solteiro(a)', contato: 'p1', destino: [] };
  assert.ok(D.DADOS_LIVRES, 'fase de teste: CPF e e-mail livres (pedido do gestor)');
  semErros(V.etapa('proprietarios', { ...d2, p1_email: 'qualquer coisa' }));
  semErros(V.etapa('proprietarios', { ...d2, p1_doc: '', p1_email: '' }));
  d2.p1_doc = w.LS.cpfTeste(123456);
  semErros(V.etapa('proprietarios', d2));
  const r2 = api.acoes.salvar(loja.id, 'proprietarios', d2);
  assert.equal(r2.novasConfirmacoes, 1, 'COD 15 vai para cada proprietário');

  assert.equal(api.horasRestantes(api.obter(loja.id)), null, 'o prazo só começa no cadastro 3');
  api.acoes.salvar(loja.id, 'especificacoes', { area_priv: '72,00' });
  assert.equal(api.situacaoPrazo(api.obter(loja.id)), 'NO_PRAZO');
  assert.equal(api.horasRestantes(api.obter(loja.id)), 72);

  assert.deepEqual([...D.OBRIGATORIAS], ['proprietarios', 'inicial', 'especificacoes'], 'exclusividade pede só os cadastros 1, 2 e 3');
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
  const iniciar = () => w.document.querySelector('#app .lsm-carta-btn[data-trava]').click();
  iniciar();
  assert.match(w.document.querySelector('.lj-carta-falta').textContent, /marque os 2 termos/, 'só inicia depois de aceitar os termos 5 e 7');
  for (const n of [5, 7]) w.document.querySelector('#app input[name="termo' + n + '"]').click();
  w.scrollTo = () => {};
  iniciar();
  assert.match(w.document.getElementById('app').innerHTML, /data-act="lj-vend-salvar"/);
  assert.ok(!w.document.querySelector('.lj-anuncio'), 'o link do anúncio externo é só do corretor');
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
  const rua = w.document.querySelector('[data-f="rua"]');
  rua.value = '';
  rua.dispatchEvent(new w.Event('input', { bubbles: true }));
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
  const cod = () => doc.querySelector('#modal:not([hidden]) .lsm-carta')?.dataset.cod;
  const loja = api.acoes.criar();
  for (const [slug, esperado] of [['proprietarios', undefined], ['inicial', '2'], ['especificacoes', '5']]) {
    abrir('imovel/' + loja.id + '/' + slug);
    w.LS.app.preencher();
    clicar('[data-act="lj-salvar"]');
    assert.equal(cod(), esperado, 'mensagem depois de ' + slug);
    if (slug !== 'especificacoes') w.LS.fecharModal();
  }
  const azuis = [...doc.querySelectorAll('#modal .lj-azul')].map(x => x.textContent);
  assert.deepEqual(azuis, ['para toda a rede', 'quando estiver na rede disponível a todos os corretores.', 'exclusividade PERMANENTE na rede.']);
  assert.doesNotMatch(doc.getElementById('modal').textContent, /\^\^/);
  const confirmar = doc.querySelector('#modal .lsm-carta-btn');
  confirmar.click();
  assert.equal(cod(), '5', 'sem a escolha e os dois termos, continua na mensagem');
  assert.match(doc.querySelector('.lj-carta-falta').textContent, /escolha uma opção e marque os 2 termos/);
  for (const sel of ['input[value="15"]', 'input[name="termo1"]', 'input[name="termo2"]']) clicar('#modal ' + sel);
  assert.equal(doc.querySelector('.lj-carta-falta'), null, 'o aviso some ao responder');
  confirmar.click();
  assert.equal(cod(), '16');
  assert.match(doc.querySelector('#modal .lsm-carta-btn').textContent, /CADASTRO 4/);
  assert.equal(api.obter(loja.id).exclusividade.dias, 15);
  assert.equal(api.obter(loja.id).aceites.filter(a => a.termo < 3).map(a => a.versao).join(), 'v1,v2', 'o termo 2 mudou de texto');
  assert.ok(!api.salva(api.obter(loja.id), 'chaves'));
});

// ---------- correções de 15/12/2026 ----------
const digitar = (w, el, valor) => {
  el.value = valor;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const endereco = D => ({ tipo_loja: D.RUA, cep: '11060-001', numero: '999', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' });
const doisDonos = (D, w) => Object.assign(
  { finalidade: D.FIN.VENDA, por_link: D.POR_LINK.NAO, qtd: '2', n: 2, contato: 'p1', destino: [] },
  ...['Dono Um', 'Dono Dois'].map((nome, k) => {
    const p = 'p' + (k + 1) + '_';
    return { [p + 'nome']: nome, [p + 'doc']: w.LS.cpfTeste(500 + k), [p + 'cel']: '(13) 90000-0101',
      [p + 'email']: 'dono' + k + '@example.invalid', [p + 'civil']: 'Solteiro(a)' };
  })
);

test('valor da dívida: digitar atualiza o total sem trocar o campo (não perde o foco)', t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  api.acoes.salvar('LJ-0102', 'dividas', { existe: 'Sim', n: 1, tipos: ['Outra'], d1_tipo: 'Outra' });
  api.acoes.salvar('LJ-0102', 'financeiro', { finalidade: 'Venda', valor_entrada: 'R$ 100,00' });
  abrir('imovel/LJ-0102/dividas');
  doc.querySelector('[data-act="lj-editar-etapa"]').click();
  const campo = doc.querySelector('[data-f="d1_valor"]');
  campo.focus();
  for (const tecla of '500000') digitar(w, campo, campo.value + tecla);
  assert.equal(campo.value, 'R$ 5.000,00');
  assert.ok(campo.isConnected && doc.activeElement === campo, 'o campo continua na tela e com o foco');
  assert.match(doc.getElementById('lj-total-dividas').textContent, /R\$ 5\.000,00.*passa do valor de entrada/);
});

test('navegador sem espaço: avisa, guarda o rascunho e não segue como se tivesse salvo', t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  abrir('imovel/LJ-0103/inicial');
  digitar(w, doc.querySelector('[data-f="numero"]'), '777');
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) {
    if (k.endsWith(':cadastros')) throw new w.DOMException('cheio', 'QuotaExceededError');
    return original.call(this, k, v);
  };
  doc.querySelector('[data-act="lj-salvar"]').click();
  assert.match(doc.getElementById('toast').textContent, /Não foi possível salvar/);
  assert.ok(doc.getElementById('modal').hidden, 'sem a mensagem COD 14');
  assert.equal(api.st.ler('rascunhos', {})['LJ-0103:inicial'].numero, '777');
  assert.equal(api.acoes.criar(), null);
  assert.equal(api.acoes.finalizar('LJ-0102'), null);
  assert.ok(!api.mensagens().some(m => m.cod === 'COD 13'), 'sem aviso do que não foi gravado');
});

test('remover um proprietário não passa a resposta da COD 15 nem as certidões para o outro', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  const arquivo = nome => ({ nome, tamanho: 1, em: api.iso() });
  api.acoes.salvar(id, 'certidoes', { pessoais: { 'p1:CIVEL': arquivo('um.pdf'), 'p2:CNDT': arquivo('dois.pdf') }, imovel: {}, termo4: true });
  api.acoes.responderConfirmacao(id, api.obter(id).confirmacoes[0].id, 'NAO_PROPRIETARIO');
  abrir('imovel/' + id + '/proprietarios');
  doc.querySelector('[data-act="lj-rem-dono"][data-v="1"]').click();
  doc.querySelector('[data-act="lj-salvar"]').click();

  const conf = [...api.grades.confirmacoes()].filter(c => c.codigo === id);
  assert.deepEqual(conf.map(c => [c.proprietario, c.respondida]), [['Dono Um (removido do cadastro)', true], ['Dono Dois', false]]);
  const certidoes = [...api.grades.documentos()].filter(l => l.codigo === id && l.ok && l.pessoa !== '—');
  assert.deepEqual(certidoes.map(l => [l.pessoa, l.documento]), [['Dono Dois', 'Justiça do Trabalho (CNDT)']]);
  assert.match(abrir('adm/11'), new RegExp('data-act="lj-destravar"[^>]*' + id), 'a ADM ainda consegue destravar');
});

test('proprietário novo recebe identificação própria, sem herdar a do que saiu', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  abrir('imovel/' + id + '/proprietarios');
  doc.querySelector('[data-act="lj-rem-dono"][data-v="1"]').click();
  doc.querySelector('[data-act="lj-add-dono"]').click();
  const d = api.st.ler('rascunhos', {})[id + ':proprietarios'];
  const uids = api.proprietarios(d).map(p => p.uid);
  assert.equal(uids[0], 'p2');
  assert.ok(!['p1', 'p2'].includes(uids[1]), uids.join());
});

test('CEP: consulta de novo em outra loja e depois de uma falha, sem falso erro', async t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const abrirNova = () => {
    const { id } = api.acoes.criar();
    api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
    abrir('imovel/' + id + '/inicial');
  };
  let consultas = 0;
  let falhar = false;
  w.fetch = async () => {
    consultas++;
    if (falhar) throw new Error('sem rede');
    return { ok: true, json: async () => ({ logradouro: 'Av. Ana Costa', bairro: 'Gonzaga', localidade: 'Santos', uf: 'SP' }) };
  };
  const buscar = async () => {
    digitar(w, doc.querySelector('[data-f="cep"]'), '11060-00');
    digitar(w, doc.querySelector('[data-f="cep"]'), '11060-001');
    await new Promise(r => setTimeout(r, 20));
  };
  for (let i = 1; i <= 2; i++) {
    abrirNova();
    await buscar();
    assert.equal(doc.querySelector('[data-f="rua"]').value, 'Av. Ana Costa', 'loja ' + i);
    assert.equal(consultas, i);
  }
  abrirNova();
  falhar = true;
  await buscar();
  assert.match(doc.getElementById('app').textContent, /Não foi possível consultar o CEP/);
  falhar = false;
  await buscar();
  assert.match(doc.getElementById('app').textContent, /Endereço encontrado/);
});

test('exclusividade travada ou liberada: não dá para confirmar a COD 5 e a tela final não mostra exclusividade', t => {
  const { api, abrir } = modulo(t);
  const status = id => /<small>Status<\/small><b>([^<]*)/.exec(abrir('imovel/' + id + '/final'))[1];
  assert.match(abrir('imovel/LJ-0098/inicial'), /data-act="lj-cod5"/);
  api.acoes.responderConfirmacao('LJ-0098', api.obter('LJ-0098').confirmacoes[0].id, 'NAO_PROPRIETARIO');
  assert.doesNotMatch(abrir('imovel/LJ-0098/inicial'), /data-act="lj-cod5"/);
  assert.equal(api.acoes.confirmarExclusividade('LJ-0098', { tipo: 'REDE', dias: 0 }).exclusividade, null);
  api.acoes.destravar('LJ-0098');
  assert.match(abrir('imovel/LJ-0098/inicial'), /data-act="lj-cod5"/);

  api.acoes.destravar('LJ-0102');
  assert.match(status('LJ-0102'), /exclusividade de Mariana Alves Ribeiro/);
  api.acoes.adiantarRelogio(73);
  api.acoes.liberar('LJ-0102');
  assert.equal(status('LJ-0102'), 'Exclusividade liberada pela ADM');
  assert.ok(!api.grades.soEquipe().some(l => l.codigo === 'LJ-0102'));
});

test('grid 4 mostra o aluguel quando o imóvel é só para locação', t => {
  const { api, D } = modulo(t);
  api.acoes.salvar('LJ-0101', 'financeiro', { finalidade: D.FIN.LOCACAO, aluguel: 'R$ 5.000,00' });
  assert.equal(api.grades.naRede().find(l => l.codigo === 'LJ-0101').valor, 'R$ 5.000,00 / mês');
});

test('esperando o vendedor: o corretor segue até o fim e finaliza com os cadastros em branco', async t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  w.scrollTo = () => {};
  abrir('imovel/LJ-0103/chaves');
  for (const e of w.LojasDados.etapas.slice(3)) {
    assert.equal(w.location.hash, '#/imovel/LJ-0103/' + e.slug);
    const bt = doc.querySelector('[data-act="lj-salvar"]');
    if (e.slug === 'anuncios') assert.match(bt.textContent, /FINALIZAR CADASTRO/);
    bt.click();
    await new Promise(r => setTimeout(r, 20));
    if (e.slug !== 'anuncios') doc.querySelector('#modal:not([hidden]) .lsm-carta-btn')?.click();
    await new Promise(r => setTimeout(r, 20));
  }
  assert.ok(api.obter('LJ-0103').finalizadoEm, 'finaliza mesmo com cadastros em branco');
  const botoes = [...doc.querySelectorAll('#modal .lsm-carta-btn')];
  assert.deepEqual(botoes.map(b => b.textContent), ['👉 CONCLUIR'], 'sem "ver botões de acesso"');
  botoes[0].click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(w.location.hash, '#/');
  assert.ok(doc.getElementById('modal').hidden);
});

test('botão Testes: aparece em Lojas, registra por tela e a página de testes e a API aceitam o módulo', async t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  assert.ok(doc.querySelector('#prototipo-testes .testes-fab'), 'o botão aparece');
  abrir('imovel/LJ-0101/dividas');
  const tela = w.LS.testes.telaAtual();
  assert.equal(tela.area, 'lojas');
  assert.equal(tela.pagina, 'app/dashboard/lojas/index.html#/imovel/LJ-0101/dividas');
  assert.ok(w.LS.testes.criar(tela, 'Conferir o total das dívidas'));
  assert.equal(w.LS.testes.naPagina(tela.pagina).length, 1);
  assert.ok(w.LS.testes.linkTela(tela.pagina), 'a página de testes volta para a tela');
  doc.querySelector('[data-act="ts-menu"]').click();
  assert.match(doc.querySelector('.testes-menu a').href, /testes\/index\.html\?m=lojas/);

  // As áreas do navegador e da API precisam ser as mesmas: área desconhecida é recusada pelo servidor.
  const fonte = fs.readFileSync(path.resolve(__dirname, '../api/testes.mjs'), 'utf8');
  for (const [area, { caminho }] of Object.entries(w.LS.testes.telas)) {
    const noCatalogo = require('../lib/modulos.js').obter(area);
    assert.ok(noCatalogo?.caminho === caminho || fonte.includes("'" + caminho + "'"), area);
  }
});

test('acesso: Home › Captar Imóvel inicia o cadastro, a Área de trabalho mostra Minhas captações e a ADM abre direto as captações', async t => {
  const raiz = path.resolve(__dirname, '..');
  const home = new JSDOM(fs.readFileSync(path.join(raiz, 'index.html'), 'utf8')).window.document;
  const menu = [...home.querySelectorAll('.landing-nav .nav-link')].map(a => [a.textContent.trim(), a.getAttribute('href')]);
  assert.ok(!menu.some(([nome]) => nome === 'Vender'));
  assert.equal(new Map(menu).get('Captar Imóvel'), 'app/captar-imovel/index.html');
  const captar = new JSDOM(fs.readFileSync(path.join(raiz, 'app/captar-imovel/index.html'), 'utf8'), { url: 'http://localhost/app/captar-imovel/index.html' });
  const tipos = [...captar.window.document.querySelectorAll('.captar-tipo')];
  assert.deepEqual(tipos.filter(x => x.href).map(x => [x.querySelector('strong').textContent, x.href]),
    [['Casas', 'casas'], ['Apartamentos', 'apartamentos'], ['Lojas comerciais', 'lojas'], ['Galpões', 'galpoes'], ['Salas comerciais', 'salas'],
      ['Terrenos', 'terrenos'], ['Sítios e chácaras', 'sitios']].map(([nome, codigo]) =>
      [nome, 'http://localhost/app/dashboard/' + codigo + '/index.html#/nova']));
  assert.ok(tipos.every(x => x.href && !/Em breve/.test(x.textContent)), 'todos os tipos têm cadastro');

  const html = fs.readFileSync(path.join(raiz, 'dashboard-adm/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/dashboard-adm/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const adm = dom.window;
  t.after(() => adm.close());
  autenticarAdm(adm);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    adm.eval(fs.readFileSync(path.resolve(raiz, 'dashboard-adm', src), 'utf8'));
  }
  adm.history.replaceState(null, '', '#/setor/clientes-e-negocios');
  adm.LS.render();
  const cards = [...adm.document.querySelectorAll('.qcard')];
  const captacao = cards.findIndex(c => c.querySelector('.dbq-tit').textContent === 'Captação de imóveis');
  assert.equal(captacao, 3, 'logo depois de Compradores, Locatários e Distribuir Cliente (29/12/2026)');
  cards[captacao].click();
  assert.equal(adm.location.hash, '#/setor/clientes-e-negocios', 'não passa pela tela de tipos: sai direto para o módulo');

  // Área de trabalho única (19/12/2026): Minhas captações vive na área da role (corretores e líderes), coberta em contas-cadastro.test.cjs.
  const kit = fs.readFileSync(path.join(raiz, 'lib/kit/ls-cadastro.js'), 'utf8');
  assert.ok(kit.includes("app/dashboard/lojas/index.html") && kit.includes('Minhas captações'), 'a área da role abre as captações do corretor');

  const { abrir, api, w } = modulo(t);
  const voltar = rota => {
    abrir(rota);
    return w.document.querySelector('.topo-voltar').href;
  };
  assert.equal(voltar(''), w.LS.raiz + 'app/area-trabalho/index.html');
  assert.equal(voltar('adm/1'), w.LS.raiz + 'dashboard-adm/index.html#/setor/clientes-e-negocios');

  const total = api.lista().length;
  assert.equal(voltar('nova'), w.LS.raiz + 'app/captar-imovel/index.html?de=lojas');
  assert.equal(api.lista().length, total, 'abrir a tela não cria captação');
  w.document.querySelector('#app [data-act="lj-carta-pagina"][data-i="0"]').click();
  assert.equal(api.lista().length, total + 1);
  assert.equal(w.location.hash, '#/imovel/' + api.lista()[0].id + '/proprietarios');
  await new Promise(r => setTimeout(r, 20));
  assert.equal(w.document.querySelector('#modal:not([hidden]) .lsm-carta').dataset.cod, '14', 'a mensagem dos proprietários abre antes do cadastro 1');
});

// ---------- testes do gestor de 15/12/2026 ----------
test('proprietários: cada novo entra na própria página, sem limite de pessoas e sem dados do cônjuge', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  abrir('imovel/' + id + '/proprietarios');
  const adicionar = () => doc.querySelector('[data-act="lj-add-dono"]').click();
  adicionar();
  assert.ok(doc.getElementById('modal').hidden, 'sem modal de estado civil');
  assert.equal(doc.activeElement.dataset.f, 'p3_nome');
  doc.querySelector('[data-f="p3_civil"][data-v="Casado(a)"]').click();
  assert.ok(!doc.querySelector('[data-f^="p3_conj"]'), 'casado(a) não pede dados do cônjuge');
  for (let i = 0; i < 12; i++) adicionar();
  assert.equal(api.proprietarios(api.st.ler('rascunhos', {})[id + ':proprietarios']).length, 15);
});

test('cadastro 3: medidas em metros, vagas livres e sem o campo de área total', t => {
  const { api, abrir, D, V, w } = modulo(t);
  const doc = w.document;
  for (const [entrada, saida] of [['3', '3 metros'], ['1', '1 metro'], ['4,5', '4,50 metros'], ['6,00', '6 metros'], ['3 metros', '3 metros'], ['abc', 'abc'], ['', '']]) {
    assert.equal(D.metros(entrada), saida);
  }
  abrir('imovel/LJ-0101/especificacoes');
  const frente = doc.querySelector('[data-f="frente"]');
  digitar(w, frente, '3');
  frente.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.equal(frente.value, '3 metros');
  assert.equal(api.st.ler('rascunhos', {})['LJ-0101:especificacoes'].frente, '3 metros');
  assert.ok(!doc.querySelector('[data-f="area_total"]'));
  assert.ok(doc.querySelector('[data-f="estacionamento_obs"]'));
  const d = { termo10: true, termo11: true, _tipo_loja: D.RUA, area_priv: '80,00', frente: '3 metros', situacao: 'Vaga', vagas: '2 cobertas e 1 descoberta' };
  semErros(V.etapa('especificacoes', d));
  assert.ok(V.etapa('especificacoes', { ...d, frente: 'abc' }).frente);
  api.acoes.salvar('LJ-0101', 'especificacoes', d);
  assert.match(abrir('imovel/LJ-0101/final'), /80 m² · vagas: 2 cobertas e 1 descoberta/);
});

test('cadastro 1: link do anúncio externo abre só endereço http(s)', t => {
  const { abrir, V, w } = modulo(t);
  const doc = w.document;
  assert.equal(V.urlAnuncio('www.olx.com.br/loja'), 'https://www.olx.com.br/loja');
  for (const ruim of ['', 'loja', 'javascript:alert(1)', 'data:text/html,x', 'ftp://site.com.br']) assert.equal(V.urlAnuncio(ruim), '', ruim);
  abrir('imovel/LJ-0101/inicial');
  assert.match(w.LS.baloes.texto('lj-anuncio'), /facilitar sua captação/);
  doc.querySelector('[data-act="lj-anuncio"]').click();
  digitar(w, doc.querySelector('[data-f="link_anuncio"]'), 'javascript:alert(1)');
  const abertos = [];
  w.open = (...a) => abertos.push(a[0]);
  doc.querySelector('[data-act="lj-anuncio-ver"]').click();
  assert.deepEqual(abertos, []);
  doc.querySelector('[data-act="lj-salvar"]').click();
  assert.match(doc.querySelector('.lj-anuncio .erro').textContent, /Link inválido/);
});

test('cadastro 6: 6% calculado ao digitar e COD 17 antes do campo 62', t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  api.acoes.salvar('LJ-0102', 'financeiro', { finalidade: 'Venda' });
  abrir('imovel/LJ-0102/financeiro');
  doc.querySelector('[data-act="lj-editar-etapa"]').click();
  assert.equal(doc.getElementById('lj-comissao').textContent, '🔒 6% (fixo)');
  digitar(w, doc.querySelector('[data-f="valor_venda"]'), '15000000');
  assert.equal(doc.getElementById('lj-comissao').textContent, '🔒 6% (fixo) = R$ 9.000,00');
  const bonus = doc.querySelector('[data-f="bonus"]');
  bonus.focus();
  assert.equal(doc.querySelector('#modal .lsm-carta').dataset.cod, '17');
  doc.querySelector('#modal .lsm-carta-btn').click();
  assert.ok(doc.getElementById('modal').hidden, 'a mensagem não volta na sequência');
  assert.equal(doc.activeElement, bonus);
});

test('cadastro 8: sem nº do processo e com a soma depois das dívidas; senha do box visível ao digitar', t => {
  const { api, abrir } = modulo(t);
  api.acoes.salvar('LJ-0102', 'dividas', { existe: 'Sim', n: 2, tipos: ['Outra'], d1_tipo: 'Outra', d1_valor: 'R$ 10,00', d2_tipo: 'Outra', d2_valor: 'R$ 5,50' });
  const html = abrir('imovel/LJ-0102/dividas');
  assert.doesNotMatch(html, /71\. |_processo/);
  assert.ok(html.indexOf('Total das dívidas') > html.indexOf('d2_valor'));
  assert.doesNotMatch(html, /72\. Total|aviso azulbox">[^<]*Total das dívidas/, 'sem o número e fora do card');
  assert.match(html, /R\$ 15,50/);
  assert.match(abrir('imovel/LJ-0102/chaves'), /data-f="senha_box" type="text"/);
});

test('os cadastros não mostram mais a faixa "Cadastro obrigatório"', t => {
  const { abrir, D } = modulo(t);
  for (const e of D.etapas) assert.doesNotMatch(abrir('imovel/LJ-0101/' + e.slug), /Cadastro <b>(não )?obrigatório/, e.slug);
  for (const r of [...D.etapas.map(e => e.slug), 'final']) assert.doesNotMatch(abrir('imovel/LJ-0101/' + r), /MAIS INFORMAÇÕES|data-act="lj-mais"/, r);
});

// ---------- ajustes da reunião de 16/12/2026 ----------
test('cadastro 3: área vira m², data com dia, ponto com forma de pagamento e as duas declarações', t => {
  const { api, abrir, D, V, w } = modulo(t);
  const doc = w.document;
  for (const [entrada, saida] of [['80', '80 m²'], ['80,5', '80,50 m²'], ['80,00', '80 m²'], ['80 m²', '80 m²'], ['80m2', '80 m²'], ['abc', 'abc'], ['', '']]) {
    assert.equal(D.metrosQuadrados(entrada), saida);
  }
  abrir('imovel/LJ-0102/especificacoes');
  const area = doc.querySelector('[data-f="area_priv"]');
  assert.match(area.closest('.campo').textContent, /Área construída térreo \(m²\)/);
  digitar(w, area, '80');
  area.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.equal(area.value, '80 m²');
  const d = { _tipo_loja: D.RUA, area_priv: '80 m²', frente: '3 metros', situacao: 'Alugada', ponto: 'Sim', valor_ponto: 'R$ 10.000,00' };
  const campos = V.campos('especificacoes', d);
  const rotulo = id => campos.find(f => f.id === id).l;
  assert.equal(rotulo('situacao'), '27. Situação atual da loja');
  assert.ok(campos.some(f => f.l === '28. Aluguel atual mensal'));
  assert.equal(rotulo('valor_ponto'), '32. Valor do ponto');
  assert.equal(rotulo('ponto_pagamento'), 'Descreva a forma de pagamento do ponto');
  assert.equal(rotulo('estacionamento_obs'), 'Detalhes do estacionamento (clientes)');
  assert.equal(campos.find(f => /Fim do contrato/.test(f.l)).mask, 'data');
  const html = id => campos.find(f => f.id === id).html;
  assert.match(html('termo10'), /^Declaro que todas as informações/);
  assert.match(html('termo11'), /^Li e aceito a Política de Privacidade \(LGPD\) · <button[^>]+data-termo="lojas:lgpd">VER TERMO<\/button>$/);
  const erros = V.etapa('especificacoes', d);
  assert.ok(erros.termo10 && erros.termo11, 'sem marcar as declarações não salva');
  assert.ok(V.etapa('especificacoes', { ...d, area_priv: '0' }).area_priv);
  api.acoes.salvar('LJ-0102', 'especificacoes', { ...d, termo10: true, termo11: true });
  assert.ok(api.termoAceito(api.obter('LJ-0102'), 10) && api.termoAceito(api.obter('LJ-0102'), 11), 'o aceite fica registrado');
});

test('complemento: lojas diferentes do mesmo número não são duplicadas', t => {
  const { api, V, D } = modulo(t);
  const { id } = api.acoes.criar();
  const { cep, numero } = api.obter('LJ-0101').dados.inicial;
  assert.equal(api.duplicada(cep, numero, id, 'Loja 2').id, 'LJ-0101', 'a outra não tem complemento: pode ser a mesma');
  api.acoes.salvar('LJ-0101', 'inicial', { ...api.obter('LJ-0101').dados.inicial, complemento: 'Loja 1' });
  assert.equal(api.duplicada(cep, numero, id, 'Loja 2'), null);
  assert.equal(api.duplicada(cep, numero, id, ' loja  1 ').id, 'LJ-0101');
  assert.match(api.enderecoCompleto(api.obter('LJ-0101').dados.inicial), /, Loja 1/);
  assert.ok(V.campos('inicial', { tipo_loja: D.RUA }).some(f => f.id === 'complemento' && f.req === false));
});

test('cadastro 1: o formulário já vem aberto e o link é opcional; gera e copia o link com o nome do corretor, e reaproveita o mesmo', async t => {
  const { api, abrir, D, w } = modulo(t);
  const copiados = [];
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async v => copiados.push(v) } });
  const { id } = api.acoes.criar();
  abrir('imovel/' + id + '/proprietarios');
  const doc = w.document;
  assert.ok(doc.querySelector('[data-f="p1_nome"]') && !doc.querySelector('[data-f="por_link"]'), 'sem a pergunta de quem preenche');
  assert.match(doc.getElementById('app').textContent, /Prefere que o proprietário preencha\?/);
  doc.querySelector('[data-act="lj-salvar"]').click();
  assert.ok(doc.querySelector('.tem-erro [data-f="p1_nome"]'), 'sem link enviado, os campos são obrigatórios');
  doc.querySelector('[data-act="lj-link-copiar"]').click();
  await new Promise(r => setTimeout(r));
  assert.match(copiados[0], /#\/vendedor\/mariana-alves-ribeiro-/);
  assert.match(w.document.getElementById('app').textContent, /Link com o nome de Mariana Alves Ribeiro/);
  w.document.querySelector('[data-act="lj-link-copiar"]').click();
  await new Promise(r => setTimeout(r));
  assert.equal(copiados[1], copiados[0]);
  assert.ok(doc.querySelector('[data-f="p1_nome"]'), 'o formulário continua aberto depois de copiar');
  doc.querySelector('[data-act="lj-salvar"]').click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(w.location.hash, '#/imovel/' + id + '/inicial', 'em branco com o link enviado: segue');
  assert.ok(!doc.querySelector('.lj-link-dono'), 'o link fica só no cadastro 1');
  assert.ok(api.viaLink(api.obter(id)) && !api.salva(api.obter(id), 'proprietarios'));
  w.LS.fecharModal();
  assert.match(abrir(copiados[0].split('#/')[1]), /Preencher|cadastro/i);
  // o corretor desiste de esperar e preenche ele mesmo
  abrir('imovel/' + id + '/proprietarios');
  w.LS.app.preencher();
  doc.querySelector('[data-act="lj-salvar"]').click();
  assert.ok(!api.viaLink(api.obter(id)) && api.salva(api.obter(id), 'proprietarios'));
});

test('opcionais: continuar sem preencher deixa a bolinha clara; Meus Anúncios não entra na conta', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  assert.equal(D.etapas.at(-1).slug, 'anuncios', 'é o último cadastro');
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  api.acoes.salvar(id, 'especificacoes', { area_priv: '80 m²', frente: '3 metros', situacao: 'Vaga', termo10: true, termo11: true });
  const pct = api.percentual(api.obter(id));
  const bolinha = slug => doc.querySelector('.passo[data-i="' + (D.cad(slug) - 1) + '"]').classList.contains('ok');
  for (const slug of ['anuncios', 'chaves', 'documentacao']) api.acoes.salvar(id, slug, { obs: '' });
  abrir('imovel/' + id + '/fotos');
  assert.ok(bolinha('inicial') && !bolinha('anuncios') && !bolinha('chaves') && !bolinha('documentacao'));
  assert.equal(api.percentual(api.obter(id)), pct);
  api.acoes.salvar(id, 'anuncios', { canais: [...D.OPCOES.anuncios] });
  assert.equal(api.percentual(api.obter(id)), pct);
  api.acoes.salvar(id, 'chaves', { local: 'Proprietário' });
  abrir('imovel/' + id + '/fotos');
  assert.ok(bolinha('anuncios') && bolinha('chaves'));
  assert.ok(api.percentual(api.obter(id)) > pct);
  assert.ok(!doc.querySelector('.passos-leg'), 'sem a legenda do progresso');
  assert.equal(api.percentual(api.obter('LJ-0101')), 100);
});

test('compra de outro imóvel: marca a captação e avisa o corretor e a ADM uma vez', t => {
  const { api, abrir, D, w } = modulo(t);
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  const avisos = () => api.mensagens().filter(m => m.titulo === 'Nova oportunidade de negócio' && m.reg === id);
  api.acoes.salvar(id, 'proprietarios', { ...doisDonos(D, w), destino: ['Bolsa'] });
  assert.equal(avisos().length, 0);
  for (let i = 0; i < 2; i++) api.acoes.salvar(id, 'proprietarios', { ...doisDonos(D, w), destino: [D.COMPRA_OUTRO] });
  assert.equal(avisos().map(m => m.para).join(), 'corretor');
  const linha = html => [...new w.DOMParser().parseFromString(html, 'text/html').querySelectorAll('tbody tr')].find(tr => tr.textContent.includes(id));
  assert.match(linha(abrir('')).textContent, /Quer comprar outro imóvel/);
  assert.match(linha(abrir('adm/1')).textContent, /Quer comprar outro imóvel/);
  assert.match(w.document.querySelector('[role="status"]').textContent, new RegExp('Nova oportunidade.*' + id));
});

test('grade das captações: mesmas colunas no corretor e na ADM, Abrir leva ao formulário e Ações fica sempre na linha', t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  const colunas = ['Cód.', 'Tipo', 'Cidade', 'Bairro', 'Endereço', 'Proprietário', 'Status', 'Cadastro', 'Líder', 'Corretor', 'Ações'];
  for (const [rota, titulo] of [['', 'Minhas captações'], ['adm/1', 'Captações']]) {
    const html = abrir(rota);
    assert.deepEqual([...doc.querySelectorAll('.gadv th')].map(th => th.textContent), colunas);
    assert.equal(doc.querySelector('.card h3').textContent, titulo);
    assert.doesNotMatch(html, /Origem: Cadastro 1|GRID PADRÃO/);
    const acoes = doc.querySelector('.g-acoes');
    assert.match(acoes.firstElementChild.textContent, /Abrir/);
    assert.match(acoes.lastElementChild.textContent, /Ações/);
  }
  abrir('');
  assert.equal(doc.querySelectorAll('main .card').length, 1, 'só a grade');
  // o modal traz só o que não está na linha, seja qual for a largura da tela
  const linha = () => doc.querySelector('.g-acoes');
  const valores = raiz => [...raiz.querySelectorAll('[data-v]')].map(b => b.dataset.v);
  const abrirModal = () => {
    linha().querySelector('[data-act="lj-mais"]').click();
    return valores(doc.querySelector('#modal.lj-modal-acoes'));
  };
  const todas = valores(linha());
  assert.deepEqual(todas.slice(0, 2), ['exclusiva', 'SPC'], 'os primeiros ficam na linha também na tela menor');
  assert.deepEqual(abrirModal(), []);
  assert.match(doc.getElementById('modal').textContent, /já estão na linha/);
  [...linha().querySelectorAll('[data-v]')].slice(3).forEach(b => b.remove());
  assert.deepEqual(abrirModal().sort(), todas.slice(3).sort());
  for (const [codigo, slug] of [['LJ-0101', 'proprietarios'], ['LJ-0095', 'proprietarios']]) {
    abrir('adm/1');
    doc.querySelector('[data-act="lj-abrir"][data-id="' + codigo + '"]').click();
    assert.equal(w.location.hash, '#/imovel/' + codigo + '/' + slug, 'nunca cai na tela final');
  }
});

test('fotos: até 3 da fachada e 20 do imóvel; foto antiga de anúncio externo continua aparecendo', async t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  assert.deepEqual([...D.CATEGORIAS_FOTO].map(c => [c.v, c.max]), [['FACHADA', 3], ['IMOVEL', 20], ['PLANILHA', 20]]);
  const foto = (id, cat) => ({ id, cat, nome: id + '.jpg', url: 'data:image/png;base64,AA==', alertas: [] });
  api.acoes.salvar('LJ-0102', 'fotos', { fotos: [foto('a', 'FACHADA'), foto('b', 'FACHADA'), foto('c', 'FACHADA'), foto('d', 'ANUNCIO')] });
  const html = abrir('imovel/LJ-0102/fotos');
  assert.match(html, /Fachada<\/b><small>3 de 3 fotos/);
  assert.match(html, /Fotos do imóvel<\/b><small>1 de 20 fotos/);
  assert.doesNotMatch(html, /ANÚNCIO EXTERNO|Envie várias|O app coloca/i);
  doc.querySelector('[data-act="lj-editar-etapa"]').click();
  const entrada = doc.querySelector('input[data-lj-foto="FACHADA"]');
  Object.defineProperty(entrada, 'files', { value: [new w.File(['x'], 'quarta.jpg', { type: 'image/jpeg' })] });
  entrada.dispatchEvent(new w.Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  assert.match(doc.getElementById('app').textContent, /Fachada: no máximo 3/);
});

test('documentos do proprietário vêm antes dos do imóvel, com CNH, inventário e procuração; certidões só uma a uma', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const anexos = abrir('imovel/LJ-0102/anexos');
  const titulos = [...doc.querySelectorAll('.sec-t')].map(x => x.textContent);
  assert.deepEqual(titulos.slice(0, 2), ['PARTE 1 · DOCUMENTOS DO PROPRIETÁRIO', 'PARTE 2 · DOCUMENTOS DO IMÓVEL']);
  assert.doesNotMatch(anexos, /Prévia: o arquivo não sai/);
  assert.doesNotMatch(abrir('imovel/LJ-0102/certidoes'), /prazo de validade; elas|é obrigatória para enviar/);
  assert.ok(!doc.querySelector('[data-act="lj-lote"]'));
  assert.doesNotMatch(doc.getElementById('app').textContent, /em um só local/);
  for (const nome of ['CNH', 'Inventário', 'Procuração pública']) {
    assert.ok(anexos.includes(nome), nome);
    assert.ok(api.grades.documentos().some(l => l.codigo === 'LJ-0102' && l.documento === nome && !l.ok), 'pendente na ADM: ' + nome);
  }
  assert.match(anexos, /Documentos do\(s\) proprietário\(s\) e do imóvel/);
  assert.match(D.MENSAGENS[10].linhas[1], /CNH.*inventário e procuração pública/, 'a lista enviada ao vendedor pede os mesmos documentos');
});

test('Enter vai ao próximo campo, não marca opções, não quebra texto longo e termina no botão principal', t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  const enter = () => {
    const ev = new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    doc.activeElement.dispatchEvent(ev);
    return ev.defaultPrevented;
  };
  const foco = () => doc.activeElement.dataset.f;
  abrir('imovel/LJ-0098/inicial');
  doc.querySelector('[data-f="cep"]').focus();
  for (const id of ['numero', 'complemento', 'rua']) {
    assert.ok(enter());
    assert.equal(foco(), id);
  }
  abrir('imovel/LJ-0102/especificacoes');
  doc.querySelector('[data-f="area_priv"]').focus();
  digitar(w, doc.activeElement, '80');
  const vistos = [];
  for (let i = 0; i < 40 && doc.activeElement.tagName !== 'TEXTAREA'; i++) {
    enter();
    vistos.push(foco());
  }
  assert.ok(vistos.includes('mezanino') && vistos.includes('situacao'), vistos.join());
  assert.equal(new Set(vistos).size, vistos.length, 'cada pergunta recebe o foco uma vez');
  assert.ok(!enter(), 'texto longo continua quebrando linha');
  doc.querySelector('[data-f="termo11"]').focus();
  enter();
  assert.equal(doc.activeElement.dataset.act, 'lj-salvar');

  // lista pelo teclado: o foco entra na lista aberta, as setas andam e a escolha devolve o foco ao campo
  abrir('imovel/LJ-0102/dividas');
  doc.querySelector('[data-f="existe"][data-v="Sim"]').click();
  doc.querySelector('[data-f="tipos"]').click();
  doc.querySelector('.dd-btn').focus();
  const lista = foco();
  doc.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  doc.activeElement.click(); // o navegador aciona o botão com a barra de espaço
  const primeira = doc.activeElement;
  assert.equal(primeira.dataset.act, 'dd-op');
  primeira.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
  assert.equal(doc.activeElement.dataset.act, 'dd-op');
  assert.notEqual(doc.activeElement.dataset.v, primeira.dataset.v);
  doc.activeElement.click();
  assert.ok(doc.activeElement.matches('.dd-btn.ok'));
  assert.equal(foco(), lista);
});

// ---------- ajustes de 21/12/2026 ----------
test('cadastro 3: tipo de garagem aparece ao digitar as vagas, sem tirar o foco, e "Outros" abre um texto', t => {
  const { api, abrir, D, V, w } = modulo(t);
  const doc = w.document;
  for (const [vagas, tem] of [['', false], ['0', false], ['0 vagas', false], ['não', false], ['Nenhuma', false], ['sem vaga', false],
    ['1', true], ['10', true], ['2 cobertas e 1 descoberta', true]]) assert.equal(D.temVaga({ vagas }), tem, vagas);
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  abrir('imovel/' + id + '/especificacoes');
  const vagas = doc.querySelector('[data-f="vagas"]');
  const garagem = () => [...doc.querySelectorAll('[data-f="tipo_garagem"]')].map(b => b.textContent);
  assert.deepEqual(garagem(), []);
  vagas.focus();
  digitar(w, vagas, '2');
  digitar(w, vagas, '2 cobertas');
  assert.deepEqual(garagem(), ['Demarcada', 'Livre', 'Quem chega primeiro'], 'uma vez só');
  assert.equal(doc.activeElement, vagas);
  digitar(w, vagas, '0');
  assert.deepEqual(garagem(), []);
  digitar(w, vagas, '2');
  doc.querySelector('[data-f="tipo_garagem"][data-v="Livre"]').click();
  assert.ok(!doc.querySelector('[data-f="itens_outros"]'));
  doc.querySelector('[data-f="itens"][data-v="Outros"]').click();
  assert.ok(doc.querySelector('[data-f="itens_outros"]'));
  const d = { termo10: true, termo11: true, _tipo_loja: D.RUA, area_priv: '80 m²', frente: '3 metros', situacao: 'Vaga', vagas: '2', tipo_garagem: 'Livre', itens: ['Outros'] };
  assert.deepEqual(Object.keys(V.etapa('especificacoes', d)), ['itens_outros']);
  api.acoes.salvar(id, 'especificacoes', { ...d, itens_outros: 'Câmeras' });
  assert.match(abrir('imovel/' + id + '/final'), /80 m² · 2 vagas \(Livre\)/);
});

test('cadastro 3: o fim do contrato de aluguel não pode ser antes de hoje', t => {
  const { api, D, V } = modulo(t);
  const data = dias => {
    const x = new Date(api.agora());
    x.setDate(x.getDate() + dias);
    return [String(x.getDate()).padStart(2, '0'), String(x.getMonth() + 1).padStart(2, '0'), x.getFullYear()].join('/');
  };
  const erro = (fim, situacao = 'Alugada') => V.etapa('especificacoes', { _tipo_loja: D.RUA, situacao, fim_contrato: fim }).fim_contrato;
  assert.match(erro(data(-1)), /anterior a hoje/);
  assert.equal(erro(data(0)), undefined);
  assert.equal(erro(data(400)), undefined);
  assert.equal(erro(''), undefined, 'continua opcional');
  assert.equal(erro(data(-1), 'Vaga'), undefined, 'só vale para loja alugada');
  assert.ok(V.campos('especificacoes', {}).some(f => f.id === 'garantia_atual' && f.se({ situacao: 'Alugada' }) && !f.se({ situacao: 'Vaga' })));
});

test('COD 17 abre pelo botão "Ver sobre comissões", também com o cadastro travado, e não repete no campo', t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  const cod = () => doc.querySelector('#modal:not([hidden]) .lsm-carta')?.dataset.cod;
  abrir('imovel/LJ-0101/financeiro');
  assert.ok(doc.querySelector('fieldset.lj-trava'), 'cadastro salvo');
  // o .click() do jsdom ignora até links dentro de fieldset travado; no navegador o clique vale
  doc.querySelector('[data-act="lj-ver-comissoes"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(cod(), '17');
  doc.querySelector('#modal .lsm-carta-btn').click();
  assert.equal(cod(), undefined);
  doc.querySelector('[data-act="lj-editar-etapa"]').click();
  doc.querySelector('[data-f="bonus"]').focus();
  assert.equal(cod(), undefined);
  const html = abrir('imovel/LJ-0101/financeiro');
  assert.ok(html.indexOf('data-f="valor_entrada"') < html.indexOf('data-f="obs_venda"') && html.indexOf('data-f="obs_venda"') < html.indexOf('data-f="aceita_veiculo"'));
});

test('Meus Anúncios é o último: as certidões levam até ele e ele envia o cadastro', async t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  w.scrollTo = () => {};
  const salvar = async slug => {
    abrir('imovel/LJ-0102/' + slug);
    w.LS.app.preencher();
    const texto = doc.querySelector('[data-act="lj-salvar"]').textContent;
    doc.querySelector('[data-act="lj-salvar"]').click();
    await new Promise(r => setTimeout(r, 20));
    return texto;
  };
  assert.match(await salvar('certidoes'), /CONTINUAR PARA O CADASTRO 11/);
  assert.equal(w.location.hash, '#/imovel/LJ-0102/anuncios');
  assert.ok(!api.obter('LJ-0102').finalizadoEm);
  // salvo antes da mudança de ordem (era o cadastro 4): o botão do cadastro travado também envia
  api.acoes.salvar('LJ-0102', 'anuncios', { canais: ['Faça meu anúncio automático no Instagram'] });
  abrir('imovel/LJ-0102/anuncios');
  const enviar = doc.querySelector('[data-act="lj-seguir"]');
  assert.match(enviar.textContent, /FINALIZAR CADASTRO/);
  enviar.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(w.location.hash, '#/imovel/LJ-0102/final');
  assert.ok(api.obter('LJ-0102').finalizadoEm);
});

test('garantia "Outros" pede o texto e aparece no cadastro de locação', t => {
  const { api, D, V } = modulo(t);
  const d = { finalidade: D.FIN.AMBOS, garantias: ['Fiadores', 'Outros'] };
  assert.deepEqual(Object.keys(V.etapa('financeiro', d)), ['garantias_outros']);
  semErros(V.etapa('financeiro', { ...d, finalidade: D.FIN.VENDA }));
  const loja = api.acoes.salvar('LJ-0095', 'financeiro', { ...d, garantias_outros: 'Título de capitalização' }).loja;
  assert.equal(api.espelhoLocacao(loja).find(c => /Garantia/.test(c.rotulo)).valor, 'Fiadores, Título de capitalização');
});

test('dívida sem situação, planilha sem contagem e sem o botão de rever a locação', t => {
  const { api, abrir } = modulo(t);
  api.acoes.salvar('LJ-0102', 'dividas', { existe: 'Sim', n: 1, tipos: ['Outra'], d1_tipo: 'Outra', d1_valor: 'R$ 10,00' });
  const html = abrir('imovel/LJ-0102/dividas');
  assert.doesNotMatch(html, /Situação da dívida|d1_situacao/);
  assert.match(html, /grid-column: span 3"><div class="rot">78\. Detalhes/);
  assert.match(abrir('imovel/LJ-0102/fotos'), /Anexar planilha<\/b><small>Nenhuma planilha</);
  for (const tela of ['anuncios', 'certidoes', 'final']) assert.doesNotMatch(abrir('imovel/LJ-0095/' + tela), /REVER CADASTRO DE LOCAÇÃO/, tela);
});

test('grade da ADM: "Venda exclusiva" abre o módulo Contratos Digitáveis; para o corretor continua a COD 6', t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  const abertos = [];
  w.open = url => abertos.push(url);
  const bt = () => doc.querySelector('.g-acoes [data-v="exclusiva"]');
  abrir('adm/1');
  assert.match(bt().textContent, /Venda exclusiva/);
  bt().click();
  assert.deepEqual(abertos, [w.LS.raiz + 'app/adm/contratos/index.html']);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../app/adm/contratos/index.html')));
  assert.match(doc.querySelector('.g-acoes [data-v="credito"]').textContent, /Análise de crédito/);
  assert.ok(doc.querySelector('tbody .lj-tipo'));
  abrir('');
  bt().click();
  assert.equal(doc.querySelector('#modal .lsm-carta').dataset.cod, '6');
  assert.equal(abertos.length, 1);
});

test('Voltar: as telas internas voltam para a lista de onde o imóvel foi aberto', t => {
  const topoDe = w => {
    const a = w.document.querySelector('.topo-voltar');
    return a && [a.getAttribute('href'), a.textContent.replace(/^\W+/, '').trim()];
  };
  // vendedor e proprietário abrem pelo link do zap, sem conta: funciona e não mostra saída para as telas internas
  for (const rota of ['confirmacao/seed-c-0098', 'vendedor/seed-link-0103']) {
    const { w } = modulo(t, rota, '');
    assert.equal(topoDe(w), null, rota);
    assert.doesNotMatch(w.document.getElementById('app').textContent, /Entre para captar|não encontrad/i, rota);
  }

  for (const [conta, lista, hash, rotulo] of [['CRT-0001', '', '#/', 'Minhas captações'], ['ADM', 'adm/5', '#/adm/5', 'ADM · Locação'], ['ADM', '', '#/adm/1', 'ADM · Captações']]) {
    const { abrir, w } = modulo(t, '', conta);
    const voltar = (tela, act) => {
      abrir(lista);
      abrir(tela);
      w.document.querySelector('main [data-act="' + act + '"]').click();
      return w.location.hash;
    };
    for (const tela of ['imovel/LJ-0101/inicial', 'imovel/LJ-0101/financeiro', 'imovel/NADA', 'confirmacao/nao-existe', 'vendedor/nao-existe']) {
      abrir(lista);
      abrir(tela);
      assert.deepEqual(topoDe(w), [hash, rotulo], conta + ' ' + lista + ' > ' + tela);
    }
    for (const [tela, act] of [['imovel/LJ-0101/proprietarios', 'voltar-etapa'], ['imovel/NADA', 'lj-voltar']]) {
      assert.equal(voltar(tela, act), hash, conta + ' ' + lista + ' > ' + tela);
    }
    // Na tela final, o topo e o botão do cartão voltam para a tela anterior (history.back).
    abrir(lista);
    abrir('imovel/LJ-0101/final');
    assert.deepEqual(topoDe(w), ['#', 'Voltar'], conta + ' topo da tela final');
    assert.equal(w.document.querySelector('main [data-act="lj-voltar-final"]').textContent.trim(), '← Voltar');
    let voltou = 0;
    w.history.back = () => { voltou++; };
    w.document.querySelector('.topo-voltar').click();
    w.document.querySelector('main [data-act="lj-voltar-final"]').click();
    assert.equal(voltou, 2, 'os dois botões usam history.back()');
    assert.equal(voltar('imovel/LJ-0101/inicial', 'voltar-etapa'), '#/imovel/LJ-0101/proprietarios', 'entre cadastros, volta um passo');
    if (conta === 'ADM') {
      assert.equal(voltar('imovel/LJ-0095/locacao', 'lj-voltar'), hash);
      assert.equal(voltar('adm/mensagens', 'lj-voltar'), hash);
    }
  }
});

// ---------- contas do "Quem sou eu" (21/12/2026) ----------
const codigosDe = tabela => [...(tabela?.querySelectorAll('tbody tr td:first-child') || [])].map(td => td.textContent);
const gradeDe = (w, id) => w.document.querySelector('table[data-lj-grade="' + id + '"]');
const textoDe = w => w.document.getElementById('app').textContent;

test('contas: cada um vê as próprias captações, o líder também as da equipe e a ADM, todas', t => {
  for (const [conta, minhas, equipe] of [['CRT-0001', ['LJ-0103', 'LJ-0102', 'LJ-0101'], null], ['CRT-0002', ['LJ-0098', 'LJ-0094'], null],
    ['LID-0001', null, ['LJ-0103', 'LJ-0102', 'LJ-0101', 'LJ-0098', 'LJ-0094']], ['LID-0002', ['LJ-0095'], null]]) {
    const { w } = modulo(t, '', conta);
    if (minhas) assert.deepEqual(codigosDe(gradeDe(w, 'minhas')), minhas, conta);
    if (equipe) assert.deepEqual(codigosDe(gradeDe(w, 'equipe')), equipe, conta);
    assert.equal(!!gradeDe(w, 'equipe') || /Captações da minha equipe/.test(textoDe(w)), conta.startsWith('LID'), conta);
    assert.match(w.document.querySelector('.um-nome').textContent, new RegExp(PESSOAS[conta][0] + '.*' + conta));
  }
  const { w } = modulo(t, '', 'ADM');
  assert.equal(codigosDe(gradeDe(w, 'g1')).length, 6, 'a ADM cai direto na grade de todas');
  const lider = [...gradeDe(w, 'g1').querySelectorAll('tbody tr')].map(tr => tr.children[8].textContent);
  assert.deepEqual([...new Set(lider)].sort(), ['Marcelo Tavares Lima', 'Renata Lopes Andrade'], 'o líder vem do cadastro do corretor');
});

test('contas: telas de outra conta mostram o cartão de acesso, sem dados do imóvel', t => {
  for (const [conta, rota, titulo] of [
    ['', '', /Entre para captar imóveis/], ['', 'adm/1', /Entre para captar imóveis/], ['', 'imovel/LJ-0101/proprietarios', /Entre para captar/],
    ['ADV-0105', '', /Captação só para corretores e líderes/], ['ADV-0105', 'adm/1', /Você está como Advogado/],
    ['CRT-0001', 'adm/1', /Grades só para a ADM/], ['CRT-0001', 'adm/mensagens', /Grades só para a ADM/], ['LID-0001', 'adm/11', /Grades só para a ADM/],
    ['CRT-0001', 'imovel/LJ-0098/proprietarios', /Captação de outro corretor/], ['LID-0001', 'imovel/LJ-0095/final', /Captação de outro corretor/],
    ['CRT-0018', 'nova', /ainda não libera a captação/], ['ADM', 'nova', /A ADM acompanha as captações/]
  ]) {
    const { w } = modulo(t, rota, conta);
    const onde = (conta || 'visitante') + ' > ' + rota;
    assert.match(textoDe(w), titulo, onde);
    assert.doesNotMatch(textoDe(w), /fictíci/, onde);
    assert.ok(!w.document.querySelector('.gadv, .card.form'), onde);
  }
});

test('contas: líder consulta a equipe sem alterar; corretor não ativo também só consulta', t => {
  const { abrir, api, w } = modulo(t, '', 'LID-0001');
  const doc = w.document;
  assert.deepEqual([...gradeDe(w, 'equipe').querySelector('.g-acoes').children].map(b => b.dataset.act), ['lj-abrir']);
  const antes = JSON.stringify(api.lista());
  for (const e of w.LojasDados.etapas) {
    abrir('imovel/LJ-0102/' + e.slug);
    assert.ok(!doc.querySelector('[data-act="lj-salvar"], [data-act="lj-editar-etapa"], [data-act="lj-cod5"]'), e.slug);
    assert.ok(doc.querySelector('fieldset.lj-trava[disabled]'), e.slug);
    assert.match(textoDe(w), /Só consulta: captação de Mariana Alves Ribeiro/);
  }
  doc.querySelector('[data-act="lj-seguir"]').click();
  assert.equal(w.location.hash, '#/imovel/LJ-0102/final', 'no último cadastro vai para a tela final, sem enviar');
  assert.equal(JSON.stringify(api.lista()), antes);
  assert.equal(w.LS.app.podePreencher(), false);

  const inativa = modulo(t, '', 'CRT-0018');
  assert.match(textoDe(inativa.w), /ainda não está ativo na rede/);
  assert.equal(inativa.api.podeEditar(inativa.w.LS.captacao.conta(), { captadorId: 'CRT-0018' }), false);
});

test('contas: a captação nova sai no nome de quem está logado e as mensagens são só dele', t => {
  const { abrir, api, w } = modulo(t, 'nova', 'LID-0001');
  w.document.querySelector('#app [data-act="lj-carta-pagina"][data-i="0"]').click();
  const nova = api.lista()[0];
  assert.deepEqual([nova.captadorId, nova.captador], ['LID-0001', 'Marcelo Tavares Lima']);
  abrir('');
  assert.deepEqual(codigosDe(gradeDe(w, 'minhas')), [nova.id]);
  api.acoes.avisarPrazo('LJ-0098');
  for (const [conta, vezes] of [['LID-0001', 0], ['CRT-0001', 0], ['CRT-0002', 1]]) {
    entrarNaCaptacao(w, conta);
    abrir('mensagens');
    assert.equal((textoDe(w).match(/imóvel LJ-0098/g) || []).length > 0, vezes > 0, conta);
  }
});

test('contas: captações guardadas antes, só com o nome antigo, passam para as contas demo', t => {
  const { api, w } = modulo(t);
  const antigas = api.lista().map(({ captadorId, ...l }) => {
    const nome = ['LJ-0095', 'LJ-0098'].includes(l.id) ? 'Renata Silva' : 'Carlos Mendes';
    return { ...l, captador: nome, historico: [{ em: l.criadoEm, por: nome, texto: 'Captação criada' }] };
  });
  w.localStorage.setItem('ls-lojas-v1:cadastros', JSON.stringify(antigas));
  w.eval(fs.readFileSync(path.resolve(__dirname, '../lib/api/lojas.js'), 'utf8'));
  const donos = Object.fromEntries(w.ApiLojas.lista().map(l => [l.id, l.captadorId + ' ' + l.captador + ' ' + l.historico[0].por]));
  assert.equal(donos['LJ-0101'], 'CRT-0001 Mariana Alves Ribeiro Mariana Alves Ribeiro');
  assert.equal(donos['LJ-0098'], 'CRT-0002 Rafael Martins Vieira Rafael Martins Vieira');
  assert.equal(donos['LJ-0095'], 'LID-0002 Renata Lopes Andrade Renata Lopes Andrade');
});

test('contas: os captadores de exemplo existem na semente de Corretores e Líderes e podem captar', t => {
  const html = fs.readFileSync(path.resolve(__dirname, '../dashboard-adm/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/dashboard-adm/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(__dirname, '../dashboard-adm', src), 'utf8'));
  }
  const { D } = modulo(t);
  for (const c of Object.values(D.CAPTADORES)) {
    const r = dom.window[c.id.startsWith('CRT') ? 'ApiCorretores' : 'ApiLideres'].obter(c.id);
    assert.equal(r?.d.nome_completo, c.nome, c.id);
    assert.ok(['ativo', 'verificado'].includes(r.status), c.id);
    if (c.id.startsWith('CRT')) assert.equal(r.lider_id, c.lider, c.id);
  }
});

test('Captar Imóvel: corretor ativo e líder escolhem o tipo na própria página; os outros veem o cartão de acesso', t => {
  const rel = 'app/captar-imovel/index.html';
  const arquivo = path.resolve(__dirname, '..', rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  for (const [conta, texto] of [['CRT-0001', null], ['LID-0002', null], ['', /Entre para captar imóveis/], ['ADM', /A ADM acompanha/],
    ['CRT-0018', /ainda não libera a captação/], ['ADV-0105', /Captação só para corretores e líderes/]]) {
    const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
    t.after(() => dom.window.close());
    entrarNaCaptacao(dom.window, conta);
    for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
      dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
    }
    const doc = dom.window.document;
    assert.equal(doc.documentElement.dataset.areaDestino, undefined, 'não manda quem tem conta para a Área de trabalho');
    assert.equal(!!doc.querySelector('.captar-tipo'), !texto, conta);
    if (texto) assert.match(doc.querySelector('main').textContent, texto, conta);
  }
});

test('fotos: até 20 planilhas; certidões em branco não cobram o termo 4', async t => {
  const { abrir, w, V } = modulo(t);
  const doc = w.document;
  abrir('imovel/LJ-0102/fotos');
  const campo = doc.querySelector('input[data-lj-foto="PLANILHA"]');
  const arquivos = Array.from({ length: 22 }, (_, i) => new w.File(['x'], 'planilha-' + i + '.xlsx'));
  Object.defineProperty(campo, 'files', { value: arquivos });
  campo.dispatchEvent(new w.Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  assert.equal(doc.querySelectorAll('.lj-planilha').length, 20);
  assert.match(doc.querySelector('.secao .errbox').textContent, /no máximo 20/);
  semErros(V.etapa('certidoes', { pessoais: {}, imovel: {} }));
  assert.ok(V.etapa('certidoes', { pessoais: {}, imovel: { ONUS: { nome: 'a.pdf' } } }).termo4);
});

test('cadastro 3 mostra só a parte do tipo de loja marcado no cadastro 2, mesmo antes de salvar', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const partes = () => {
    abrir('imovel/LJ-0102/especificacoes');
    return [...doc.querySelectorAll('.sec-t')].map(x => x.textContent).filter(x => /LOJA DE/.test(x)).join();
  };
  const marcar = tipo => {
    abrir('imovel/LJ-0102/inicial');
    [...doc.querySelectorAll('.chip[data-f="tipo_loja"]')].find(b => b.dataset.v === tipo).click();
  };
  assert.equal(partes(), 'PARTE 2 · LOJA DE SHOPPING');
  assert.match(doc.querySelector('.form-top').textContent, /Loja de shopping/);
  marcar(D.RUA);
  assert.equal(api.obter('LJ-0102').dados.inicial.tipo_loja, D.SHOPPING, 'ainda não salvou o cadastro 2');
  assert.equal(partes(), 'PARTE 2 · LOJA DE RUA');
  assert.ok(!doc.querySelector('[data-f="shopping"]') && doc.querySelector('[data-f="movimento"]'));
  marcar(D.SHOPPING);
  assert.equal(partes(), 'PARTE 2 · LOJA DE SHOPPING');
  marcar(D.RUA);
  partes();
  w.LS.app.preencher();
  doc.querySelector('[data-act="lj-salvar"]').click();
  assert.equal(api.obter('LJ-0102').dados.inicial.tipo_loja, D.RUA, 'salvar o 3 grava o tipo junto');
});

test('Minhas captações: "Nova captação" leva à escolha do tipo e não aparece para quem só consulta', t => {
  const { w } = modulo(t, '', 'CRT-0001');
  const bt = w.document.querySelector('.lj-topo-lista > .btn.verm');
  assert.match(bt.textContent, /Nova captação/);
  assert.equal(bt.href, w.LS.raiz + 'app/captar-imovel/index.html?de=lojas');
  assert.doesNotMatch(w.document.getElementById('app').textContent, /NOVA LOJA/);
  for (const [rota, conta] of [['', 'CRT-0018'], ['adm/1', 'ADM']]) {
    assert.equal(modulo(t, rota, conta).w.document.querySelector('.lj-topo-lista > .btn'), null, conta);
  }
});

test('quem entrou pela Home volta para a Home; ao passar por Minhas captações, volta para ela', t => {
  const { abrir, w } = modulo(t, '', 'CRT-0001');
  const topo = () => w.document.querySelector('.topo-voltar');
  w.LS.captacao.marcarEntrada('home');
  for (const tela of ['inicial', 'financeiro']) {
    abrir('imovel/LJ-0101/' + tela);
    assert.equal(topo().href, w.LS.raiz + 'index.html', tela);
    assert.match(topo().textContent, /Voltar para home/);
  }
  abrir('imovel/LJ-0101/final');
  assert.equal(topo().getAttribute('data-voltar-atras'), '', 'tela final volta pela tela de origem');
  abrir('');
  abrir('imovel/LJ-0101/inicial');
  assert.equal(topo().getAttribute('href'), '#/');
  // A escolha do tipo guarda por onde a pessoa entrou.
  const arquivo = path.resolve(__dirname, '../app/captar-imovel/index.html');
  const html = fs.readFileSync(arquivo, 'utf8');
  for (const [busca, entrada, destino] of [['', 'home', 'index.html'], ['?de=terrenos', 'terrenos', 'app/dashboard/terrenos/index.html#/'], ['?de=x', 'home', 'index.html']]) {
    const dom = new JSDOM(html, { url: 'http://localhost/app/captar-imovel/index.html' + busca, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
    t.after(() => dom.window.close());
    entrarNaCaptacao(dom.window, 'CRT-0001');
    for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
      dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
    }
    assert.equal(dom.window.LS.captacao.entrada(), entrada);
    assert.equal(dom.window.document.querySelector('.topo-voltar').href, dom.window.LS.raiz + destino);
  }
});

test('Preencher completa só o que falta e Reiniciar volta ao convite, como nos outros módulos', t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
  const botao = act => doc.querySelector('#prototipo [data-act="' + act + '"]');
  const { id } = api.acoes.criar({ id: 'CRT-0001', nome: 'Mariana Alves Ribeiro' });
  api.acoes.salvar(id, 'proprietarios', doisDonos(w.LojasDados, w));
  abrir('imovel/' + id + '/inicial');
  const campo = c => doc.querySelector('[data-f="' + c + '"]');
  assert.equal(botao('pt-reiniciar').textContent, 'Reiniciar');
  campo('numero').value = '77';
  campo('numero').dispatchEvent(new w.Event('input', { bubbles: true }));
  botao('pt-preencher').click();
  assert.notEqual(campo('rua').value, '');
  assert.equal(campo('numero').value, '77');
  botao('pt-reiniciar').click();
  assert.match(doc.getElementById('modal').textContent, /Voltar ao convite/);
  [...doc.querySelectorAll('#modal button')].find(b => b.textContent.trim() === 'Reiniciar').click();
  assert.equal(w.location.hash, '#/nova');
  assert.ok(api.obter(id) && !(id + ':inicial' in api.st.ler('rascunhos', {})));
});

test('MAIS INFORMAÇÕES: a ação bloqueada tem a aparência normal e o clique explica o motivo', t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  abrir('');
  const linha = [...doc.querySelectorAll('.g-acoes')].find(l => l.querySelector('[data-act="g-bloq"]'));
  [...linha.querySelectorAll('[data-v]')].forEach(b => b.remove());
  linha.querySelector('[data-act="lj-mais"]').click();
  assert.equal(doc.querySelector('#modal button:disabled'), null);
  doc.querySelector('#modal .lj-acessos [data-act="g-bloq"]').click();
  assert.match(doc.getElementById('modal').textContent, /Ação bloqueada.*Libera depois de FINALIZAR CADASTRO/s);
});

// ---------- ajustes do gestor de 28/12/2026 ----------
test('ordem nova: Proprietários é o 1, Imóvel é o 2, com a numeração dos campos seguida', t => {
  const { D, V } = modulo(t);
  assert.deepEqual([...D.etapas].slice(0, 4).map(e => e.nome), ['Proprietários', 'Imóvel', 'Especificações', 'Chaves']);
  assert.ok(D.etapas.some(e => e.nome === 'Foto & Vídeo'));
  const numeros = D.etapas.flatMap(e => V.campos(e.slug, { n: 1, existe: 'Sim' })).map(c => +(/^(\d+)\. /.exec(c.l || '') || [])[1]).filter(Boolean);
  assert.deepEqual([...numeros], Array.from({ length: 81 }, (_, i) => i + 1));
  assert.doesNotMatch(JSON.stringify(V.campos('proprietarios', { n: 1 })), /CNPJ|razão social/i);
});

test('vaga na escritura, permuta e confissão de dívidas', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const tem = c => !!doc.querySelector('[data-f="' + c + '"]');
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  api.acoes.salvar(id, 'inicial', endereco(D));
  abrir('imovel/' + id + '/especificacoes');
  assert.ok(!tem('vaga_escritura'));
  digitar(w, doc.querySelector('[data-f="vagas"]'), '2');
  assert.ok(tem('vaga_escritura') && tem('tipo_garagem'));
  digitar(w, doc.querySelector('[data-f="vagas"]'), '0');
  assert.ok(!tem('vaga_escritura') && !tem('tipo_garagem'));
  w.LS.app.preencher();
  doc.querySelector('[data-act="lj-salvar"]').click();
  abrir('imovel/' + id + '/financeiro');
  assert.ok(!tem('permuta_cidade') && tem('confissao'), 'a finalidade já vem do cadastro 1');
  const permuta = v => doc.querySelector('.chip[data-f="permuta"][data-v="' + v + '"]').click();
  permuta('Sim');
  assert.ok(tem('permuta_cidade') && tem('permuta_valor'));
  permuta('Não');
  assert.ok(!tem('permuta_cidade') && !tem('permuta_valor'));
  assert.equal(doc.querySelector('.chip.on[data-f="finalidade"]').dataset.v, 'Venda');
  assert.deepEqual([...doc.querySelectorAll('[data-f="confissao"]')].map(b => b.dataset.v), ['Sim', 'Não', 'Não sei']);
  assert.equal(doc.querySelector('[data-f="confissao_obs"]').rows, 2);
});

test('a confirmação do proprietário só sai com o endereço salvo', t => {
  const { api, D, w } = modulo(t);
  const { id } = api.acoes.criar();
  assert.equal(api.acoes.salvar(id, 'proprietarios', doisDonos(D, w)).novasConfirmacoes, 0);
  assert.equal(api.acoes.salvar(id, 'inicial', endereco(D)).novasConfirmacoes, 2);
  assert.equal(api.acoes.salvar(id, 'inicial', endereco(D)).novasConfirmacoes, 0, 'salvar de novo não repete');
});
