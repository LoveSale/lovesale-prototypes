/* Lojas Comerciais (captação): a página abre em todas as rotas e as regras do módulo (72 h, COD 15, link do vendedor) valem. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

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
    '', 'nova', 'mensagens', 'adm/mensagens',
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
  assert.equal((abrir('adm/mensagens').match(/class="lsmsg lsm-carta"/g) || []).length, 17, 'as 17 mensagens padrão');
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
  confirmar.click();
  assert.equal(cod(), '0005', 'sem a escolha e os dois termos, continua na mensagem');
  assert.match(doc.querySelector('.lj-carta-falta').textContent, /escolha uma opção e marque os 2 termos/);
  for (const sel of ['input[value="15"]', 'input[name="termo1"]', 'input[name="termo2"]']) clicar('#modal ' + sel);
  assert.equal(doc.querySelector('.lj-carta-falta'), null, 'o aviso some ao responder');
  confirmar.click();
  assert.equal(cod(), '0016');
  assert.match(doc.querySelector('#modal .lsm-carta-btn').textContent, /CADASTRO 4/);
  assert.equal(api.obter(loja.id).exclusividade.dias, 15);
  assert.ok(!api.salva(api.obter(loja.id), 'chaves'));
});

// ---------- correções de 15/12/2026 ----------
const digitar = (w, el, valor) => {
  el.value = valor;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const endereco = D => ({ tipo_loja: D.RUA, cep: '11060-001', numero: '999', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' });
const doisDonos = (D, w) => Object.assign(
  { por_link: D.POR_LINK.NAO, qtd: '2', n: 2, contato: 'p1', destino: [] },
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
  doc.querySelector('[data-act="lj-add-dono-civil"]').click();
  const d = api.st.ler('rascunhos', {})[id + ':proprietarios'];
  const uids = api.proprietarios(d).map(p => p.uid);
  assert.equal(uids[0], 'p2');
  assert.ok(!['p1', 'p2'].includes(uids[1]), uids.join());
});

test('CEP: consulta de novo em outra loja e depois de uma falha, sem falso erro', async t => {
  const { api, abrir, w } = modulo(t);
  const doc = w.document;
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
    abrir('imovel/' + api.acoes.criar().id + '/inicial');
    await buscar();
    assert.equal(doc.querySelector('[data-f="rua"]').value, 'Av. Ana Costa', 'loja ' + i);
    assert.equal(consultas, i);
  }
  abrir('imovel/' + api.acoes.criar().id + '/inicial');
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
  assert.match(status('LJ-0102'), /exclusividade de Carlos Mendes/);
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

test('esperando o vendedor: salvar o cadastro 4 volta ao início, sem abrir tela bloqueada', async t => {
  const { abrir, w } = modulo(t);
  const doc = w.document;
  w.scrollTo = () => {};
  for (const slug of ['especificacoes', 'chaves']) {
    abrir('imovel/LJ-0103/' + slug);
    w.LS.app.preencher();
    doc.querySelector('[data-act="lj-salvar"]').click();
    await new Promise(r => setTimeout(r, 20));
  }
  assert.equal(w.location.hash, '#/');
  assert.match(doc.getElementById('toast').textContent, /quando o vendedor preencher o link/);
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

test('acesso: Home › Captar Imóvel inicia o cadastro, a Área de trabalho mostra Minhas captações e a ADM abre as grades', t => {
  const raiz = path.resolve(__dirname, '..');
  const home = new JSDOM(fs.readFileSync(path.join(raiz, 'index.html'), 'utf8')).window.document;
  const menu = [...home.querySelectorAll('.landing-nav .nav-link')].map(a => [a.textContent.trim(), a.getAttribute('href')]);
  assert.ok(!menu.some(([nome]) => nome === 'Vender'));
  assert.equal(new Map(menu).get('Captar Imóvel'), 'app/captar-imovel/index.html');
  const captar = new JSDOM(fs.readFileSync(path.join(raiz, 'app/captar-imovel/index.html'), 'utf8'), { url: 'http://localhost/app/captar-imovel/index.html' });
  const tipos = [...captar.window.document.querySelectorAll('.captar-tipo')];
  assert.deepEqual(tipos.filter(x => x.href).map(x => [x.querySelector('strong').textContent, x.href]),
    [['Lojas comerciais', 'http://localhost/app/dashboard/lojas/index.html#/nova']]);
  assert.ok(tipos.filter(x => !x.href).every(x => x.dataset.act === 'area-em-breve' && /Em breve/.test(x.textContent)));

  const html = fs.readFileSync(path.join(raiz, 'dashboard-adm/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/dashboard-adm/index.html', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const adm = dom.window;
  t.after(() => adm.close());
  autenticarAdm(adm);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    adm.eval(fs.readFileSync(path.resolve(raiz, 'dashboard-adm', src), 'utf8'));
  }
  adm.history.replaceState(null, '', '#/setor/captacao-de-imoveis');
  adm.LS.render();
  const cards = [...adm.document.querySelectorAll('.qcard')];
  assert.deepEqual(cards.map(c => c.querySelector('.dbq-tit').textContent), ['Lojas Comerciais']);
  assert.equal(cards[0].dataset.act, 'ir-link');
  assert.equal(cards[0].dataset.href, adm.LS.raiz + 'app/dashboard/lojas/index.html#/adm/1');

  const area = new JSDOM(fs.readFileSync(path.join(raiz, 'app/area-trabalho/index.html'), 'utf8'), { url: 'http://localhost/app/area-trabalho/index.html' });
  const card = area.window.document.querySelector('[aria-labelledby="area-captacao"] .area-card');
  assert.equal(card.href, 'http://localhost/app/dashboard/lojas/index.html', 'abre na visão do corretor');
  assert.match(card.textContent, /Minhas captações/);

  const { abrir, api, w } = modulo(t);
  const voltar = rota => {
    abrir(rota);
    return w.document.querySelector('.topo-voltar').href;
  };
  for (const rota of ['', 'mensagens', 'imovel/LJ-0101/inicial', 'imovel/LJ-0101/final']) {
    assert.equal(voltar(rota), w.LS.raiz + 'app/area-trabalho/index.html', rota);
  }
  for (const rota of ['adm/1', 'adm/mensagens']) {
    assert.equal(voltar(rota), w.LS.raiz + 'dashboard-adm/index.html#/setor/captacao-de-imoveis', rota);
  }

  const total = api.lista().length;
  assert.equal(voltar('nova'), w.LS.raiz + 'app/captar-imovel/index.html');
  assert.equal(api.lista().length, total, 'abrir a tela não cria captação');
  w.document.querySelector('#app [data-act="lj-carta-pagina"][data-i="0"]').click();
  assert.equal(api.lista().length, total + 1);
  assert.equal(w.location.hash, '#/imovel/' + api.lista()[0].id + '/inicial');
});

// ---------- testes do gestor de 15/12/2026 ----------
test('proprietários: cada novo começa pelo estado civil e não há limite de pessoas', t => {
  const { api, abrir, D, w } = modulo(t);
  const doc = w.document;
  const { id } = api.acoes.criar();
  api.acoes.salvar(id, 'inicial', endereco(D));
  api.acoes.salvar(id, 'proprietarios', doisDonos(D, w));
  abrir('imovel/' + id + '/proprietarios');
  const adicionar = civil => {
    doc.querySelector('[data-act="lj-add-dono"]').click();
    doc.querySelector('[data-act="lj-add-dono-civil"][data-v="' + civil + '"]').click();
  };
  adicionar('Casado(a)');
  assert.ok(doc.querySelector('[data-f="p3_conj_nome"]'), 'casado(a) já abre o cônjuge');
  for (let i = 0; i < 12; i++) adicionar('Solteiro(a)');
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
  const d = { _tipo_loja: D.RUA, area_priv: '80,00', frente: '3 metros', situacao: 'Vaga', vagas: '2 cobertas e 1 descoberta' };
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
  assert.match(doc.querySelector('[data-act="lj-anuncio"]').title, /facilitar sua captação/);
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
  assert.equal(doc.querySelector('#modal .lsm-cod b').textContent, '0017');
  doc.querySelector('#modal .lsm-carta-btn').click();
  assert.ok(doc.getElementById('modal').hidden, 'a mensagem não volta na sequência');
  assert.equal(doc.activeElement, bonus);
});

test('cadastro 8: sem nº do processo e com a soma depois das dívidas; senha do box visível ao digitar', t => {
  const { api, abrir } = modulo(t);
  api.acoes.salvar('LJ-0102', 'dividas', { existe: 'Sim', n: 2, tipos: ['Outra'], d1_tipo: 'Outra', d1_valor: 'R$ 10,00', d2_tipo: 'Outra', d2_valor: 'R$ 5,50' });
  const html = abrir('imovel/LJ-0102/dividas');
  assert.doesNotMatch(html, /71\. |_processo/);
  assert.ok(html.indexOf('72. Total das dívidas') > html.indexOf('d2_valor'));
  assert.match(html, /R\$ 15,50/);
  assert.match(abrir('imovel/LJ-0102/chaves'), /data-f="senha_box" type="text"/);
});

test('os cadastros não mostram mais a faixa "Cadastro obrigatório"', t => {
  const { abrir, D } = modulo(t);
  for (const e of D.etapas) assert.doesNotMatch(abrir('imovel/LJ-0101/' + e.slug), /Cadastro <b>(não )?obrigatório/, e.slug);
});
