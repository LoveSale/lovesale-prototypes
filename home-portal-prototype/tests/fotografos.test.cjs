/* Regressões da esteira ADM de Fotógrafos. Usa o jsdom do frontend vizinho, como os outros testes DOM do repo. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const dataHora = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;
function modulo(t, rota = '#/fotografos/pendentes') {
  const dir = path.resolve(__dirname, '../dashboard-adm');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/dashboard-adm/index.html' + rota, runScripts: 'outside-only'
  });
  autenticarAdm(dom.window);
  t.after(() => dom.window.close());
  const apiJs = fs.readFileSync(path.resolve(dir, '../lib/api/fotografos.js'), 'utf8');
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  }
  return { w: dom.window, api: dom.window.ApiFotografos, recarregarApi: () => dom.window.eval(apiJs) };
}

function conferir(api, id, extra) {
  const resultado = Object.fromEntries(api.acoes.docsEnviados(api.obter(id)).map(d => [d.id, { st: 'ok' }]));
  return api.acoes.conferirDocumentos(id, { ...resultado, ...extra });
}

test('semente cobre os três destinos da esteira e as duas grades finais', t => {
  const { w, api } = modulo(t);
  const registros = api.lista();
  const em = nome => registros.filter(r => api.estacao(r) === nome);
  assert.deepEqual(['g1', 'g2', 'g3'].map(nome => em(nome).length), [3, 3, 2]);
  assert.equal(em('g1').filter(r => api.droneSemSisant(r.d)).length, 1);
  const trava = em('g1').find(r => r.correcao);
  assert.equal(trava.correcao.por, 'Armando (ADM)');
  assert.match(trava.correcao.em, dataHora);
  assert.match(trava.docs.documento_identidade.motivo, /ilegível/);
  assert.deepEqual([...trava.blocos], [6]);
  assert.equal(em('g2').filter(r => r.recusaLider).length, 1);
  assert.ok(em('g3').every(r => r.lider && api.acoes.documentosOk(r)));
  const ativos = registros.filter(r => api.grupoCadastro(r) === 'cadastrados');
  const recusados = registros.filter(r => api.grupoCadastro(r) === 'recusados');
  assert.equal(ativos.length, 3);
  assert.equal(recusados.length, 2);
  for (const r of [...em('g2'), ...ativos]) {
    assert.equal(r.docsPor, 'Armando (ADM)');
    assert.match(r.docsEm, dataHora);
    assert.ok(api.acoes.documentosOk(r));
  }
  for (const r of recusados) {
    assert.ok(r.decisao.motivo);
    assert.equal(r.decisao.por, 'Armando (ADM)');
    assert.match(r.decisao.em, dataHora);
  }
  for (const { d, id } of registros) {
    assert.match(d.email, /@example\.invalid$/);
    assert.match(d.whatsapp, /^\((11|13)\) 9\d{4}-\d{4}$/);
    for (let i = 0; i < w.FotografosDados.N; i++) {
      assert.deepEqual(Object.keys(w.ValidacaoFotografos.etapa(i, d, () => false)), [], id + ' · etapa ' + (i + 1));
    }
  }
});

test('abre o grid único em todas as rotas, sem cards e sem Linha de Produção', t => {
  for (const rota of ['#/fotografos', '#/fotografos/pendentes', '#/fotografos/cadastrados', '#/fotografos/recusados']) {
    const { w } = modulo(t, rota);
    w.LS.render();
    assert.ok(w.document.querySelector('table.gadv'), rota);
    assert.ok(w.document.querySelectorAll('table.gadv tbody tr').length > 0, rota);
    assert.equal(w.document.querySelectorAll('.dbq-grade').length, 0, rota);
    assert.equal(w.document.querySelectorAll('.adv-producao').length, 0, rota);
  }
});

test('mantém os mesmos botões, na ordem cronológica, em todas as linhas', t => {
  const { w } = modulo(t, '#/fotografos');
  w.LS.render();
  const linhas = [...w.document.querySelectorAll('table.gadv tbody tr')];
  assert.ok(linhas.length >= 13);
  for (const tr of linhas) {
    const rotulos = [...tr.querySelectorAll('td.acoes .gb')].map(b => b.lastChild.textContent.trim());
    // Conferir docs saiu do grid (16/12/2026): fica só na ficha.
    assert.equal(rotulos.length, 9);
    assert.deepEqual(rotulos.slice(0, 8), ['Abrir', 'Zap', 'Para líder', 'Retomar',
      'Aprovar', 'Pedir ajuste', 'Recusar', 'Inativar']);
    assert.ok(['Reabrir', 'Reativar'].includes(rotulos[8]));
    assert.ok(tr.querySelectorAll('.gb.proxima').length <= 1);
  }
});

test('sem pulso e sem cinza: bloqueio explica no clique e ação feita usa o azul médio', t => {
  const { w } = modulo(t, '#/fotografos');
  w.LS.render();
  const linha = cod => [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const botao = (tr, txt) => [...tr.querySelectorAll('.gb')].find(b => b.lastChild.textContent.trim() === txt);
  const pendente = linha('FOT-0005');
  const inativar = botao(pendente, 'Inativar');
  assert.ok(!inativar.classList.contains('off'));
  assert.match(inativar.dataset.motivo, /ainda não está ativo na rede/);
  const retomar = botao(pendente, 'Retomar');
  assert.match(retomar.dataset.motivo, /não está com o líder da região/);
  const aprovar = botao(pendente, 'Aprovar');
  assert.match(aprovar.dataset.motivo, /conferir todos os documentos e o portfólio/);
  assert.equal(pendente.querySelectorAll('.gb.proxima').length, 0);
  assert.equal(botao(pendente, 'Conferir docs'), undefined, 'Conferir docs só na ficha');
  inativar.click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.ok(modal);
  assert.match(modal.textContent, /Ação bloqueada/);
  assert.match(modal.textContent, /ainda não está ativo na rede/);
  const ativo = linha('FOT-0001');
  // Azul suave só depois do clique do gestor (16/12/2026), não pela etapa do fluxo.
  assert.ok(!botao(ativo, 'Inativar').classList.contains('feito'));
  const semSisant = linha('FOT-0004');
  assert.equal(semSisant.querySelectorAll('.gb.proxima').length, 0);
  const recusado = linha('FOT-0012');
  assert.ok(!botao(recusado, 'Recusar').classList.contains('feito'));
  assert.equal(botao(recusado, 'Reabrir').dataset.act, 'fot-reabrir');
  const inativo = linha('FOT-0013');
  assert.ok(!botao(inativo, 'Inativar').classList.contains('feito'));
  assert.equal(botao(inativo, 'Reativar').dataset.act, 'fot-reativar');
  const pendenteInfo = linha('FOT-0003');
  assert.equal(botao(pendenteInfo, 'Conferir docs'), undefined, 'Conferir docs só na ficha (16/12/2026)');
});

test('conferência exige pareceres completos, bloqueia Drone sem SISANT e remove o destaque ao avançar', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'FOT-0005';
  assert.ok(A.aprovar(id).erro);
  assert.ok(A.enviarLider(id, 'LID-0002').erro);
  assert.ok(A.conferirDocumentos(id, { foto_perfil: { st: 'ok' } }).erro);
  assert.match(conferir(api, 'FOT-0004').erro, /Falta o SISANT/);
  assert.equal(api.estacao(api.obter('FOT-0004')), 'g1');
  assert.equal(conferir(api, id), null);
  const r = api.obter(id);
  assert.equal(api.estacao(r), 'g2');
  assert.equal(r.docsPor, 'Armando (ADM)');
  assert.match(r.docsEm, dataHora);
  assert.equal(r.novo, false);
  assert.ok(conferir(api, id).erro);
  assert.equal(A.aprovar(id).cod, 'LS-0317');
  assert.equal(api.grupoCadastro(api.obter(id)), 'cadastrados');
  assert.ok(A.aprovar(id).erro);
});

test('erro documental e pedido de ajuste travam a primeira estação até o reenvio', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const id = 'FOT-0005';
  assert.ok(conferir(api, id, { portfolio: { st: 'erro', motivo: ' ' } }).erro);
  assert.equal(conferir(api, id, { portfolio: { st: 'erro', motivo: 'Fotos fora de foco.' } }).cod, 'LS-0312');
  const r = api.obter(id);
  assert.equal(api.estacao(r), 'g1');
  assert.equal(r.correcao.motivo, 'Portfólio de fotografias: Fotos fora de foco.');
  assert.equal(r.correcao.por, 'Armando (ADM)');
  assert.match(r.correcao.em, dataHora);
  assert.deepEqual([...r.blocos], [3]);
  assert.ok(conferir(api, id).erro);
  assert.equal(A.reenviarCorrecao(id, r.d).cod, 'LS-0314');
  assert.equal(api.estacao(api.obter(id)), 'g1');
  assert.equal(conferir(api, id), null);
  assert.equal(A.pedirCorrecao(id, [2], 'Confira o nome do favorecido.').cod, 'LS-0312');
  assert.equal(api.estacao(api.obter(id)), 'g1');
  assert.ok(A.aprovar(id).erro);
});

test('encaminha, registra parecer do líder e exige motivo para a recusa final', t => {
  const { api, w } = modulo(t);
  const A = api.acoes;
  const id = 'FOT-0006';
  const nomeLider = w.ApiLideres.obter('LID-0002').d.nome_completo;
  assert.ok(A.liderRecusou(id, 'O portfólio não atende à região.').erro);
  assert.match(A.enviarLider(id, 'LID-0004').erro, /verificado ou ativo/);
  assert.equal(A.enviarLider(id, 'LID-0002').cod, 'LS-0310');
  const encaminhado = api.obter(id);
  assert.equal(api.estacao(encaminhado), 'g3');
  assert.equal(encaminhado.encaminhamento.por, 'Armando (ADM)');
  assert.match(encaminhado.encaminhamento.em, dataHora);
  assert.ok(A.aprovar(id).erro);
  assert.ok(A.pedirCorrecao(id, [3], 'Confira as imagens do portfólio.').erro);
  assert.equal(A.aprovar('FOT-0009', 'Líder ' + nomeLider).cod, 'LS-0317');
  const motivo = 'O portfólio não atende à região.';
  assert.equal(A.liderRecusou(id, motivo).cod, 'LS-0315');
  const sugerido = api.obter(id);
  assert.equal(api.estacao(sugerido), 'g2');
  assert.equal(sugerido.recusaLider, motivo);
  assert.equal(sugerido.parecerLider.por, 'Líder ' + nomeLider);
  assert.match(sugerido.parecerLider.em, dataHora);
  assert.ok(A.recusar(id, ' ').erro);
  assert.equal(A.recusar(id, motivo).cod, 'LS-0316');
  const recusado = api.obter(id);
  assert.equal(api.grupoCadastro(recusado), 'recusados');
  assert.equal(recusado.decisao.motivo, motivo);
  assert.equal(recusado.decisao.por, 'Armando (ADM)');
  assert.match(recusado.decisao.em, dataHora);
});

test('migra exemplos antigos e preserva IDs manuais, sessões e exemplos já movimentados', t => {
  const { w, api, recarregarApi } = modulo(t);
  const antigos = api.lista().filter(r => Number(r.id.slice(4)) <= 5).map(r => {
    const { docsPor, docsEm, exemplo, correcao, ...antigo } = r;
    antigo.hist = antigo.hist.slice(0, 1);
    if (r.id === 'FOT-0001') delete antigo.docs.portfolio;
    if (r.id === 'FOT-0005') {
      antigo.status = w.FotografosDados.ST.ANALISE;
      antigo.hist.push(['06/12/2026 15:05', 'Cadastro aberto']);
    }
    return antigo;
  });
  const manual = { ...antigos[0], id: 'FOT-0006', d: { ...antigos[0].d, email: 'manual@example.invalid', nome_completo: 'Marta Lopes Cruz' } };
  api.st.gravar('esteiraAdm', false);
  api.st.gravar('seq', 6);
  api.st.gravar('sessao', { reg: manual.id });
  api.gravarLista([...antigos, manual]);
  recarregarApi();
  const atual = w.ApiFotografos;
  const registros = atual.lista();
  assert.equal(registros.length, 14);
  assert.equal(new Set(registros.map(r => r.id)).size, registros.length);
  assert.equal(new Set(registros.map(r => r.d.email)).size, registros.length);
  assert.equal(JSON.stringify(atual.obter(manual.id)), JSON.stringify(manual));
  assert.equal(atual.st.ler('sessao').reg, manual.id);
  assert.equal(atual.obter('FOT-0005').hist.length, 2);
  assert.ok(atual.acoes.documentosOk(atual.obter('FOT-0001')));
  assert.equal(atual.obter('FOT-0003').correcao.por, 'Armando (ADM)');
  recarregarApi();
  assert.equal(JSON.stringify(w.ApiFotografos.lista()), JSON.stringify(registros));
  assert.ok(Number(w.ApiFotografos.proximoCodigo().slice(4)) > Math.max(...registros.map(r => Number(r.id.slice(4)))));
});

test('documento ou foto sem conteúdo não pode ser aprovado', t => {
  const { api } = modulo(t);
  const id = 'FOT-0005';
  assert.match(conferir(api, id, { foto_perfil: { st: 'ok', disponivel: false } }).erro, /sem conteúdo/);
  // Cadastro real (fora da demonstração) sem referência de anexo.
  api.atualizar(id, r => {
    r.exemplo = false;
    r.d.anexos = Object.fromEntries(api.acoes.docsEnviados(r).map(d => [d.id, 'ref-' + d.id]));
    r.d.anexos.portfolio = { [r.d.portfolio[0]]: 'ref-foto' };
  });
  assert.match(conferir(api, id).erro, /sem conteúdo/, 'todas as fotos precisam de conteúdo');
  api.atualizar(id, r => { r.d.anexos.portfolio = Object.fromEntries(r.d.portfolio.map(nome => [nome, 'ref-' + nome])); });
  assert.equal(conferir(api, id), null);
});

test('o link Portfólio da grade abre a galeria do fotógrafo', async t => {
  const { w } = modulo(t, '#/fotografos');
  w.LS.render();
  w.document.querySelector('[data-act="fot-galeria"][data-id="FOT-0005"]').click();
  await new Promise(resolve => setTimeout(resolve, 80));
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.ok(modal);
  assert.match(modal.textContent, /Portfólio de fotografias/);
});

test('a ficha libera Confirmar do portfólio só depois de abrir todas as fotos', async t => {
  const { w, api } = modulo(t, '#/fotografos/ficha/FOT-0005');
  w.LS.render();
  const portfolioOk = () => w.document.querySelector('[data-act="fot-doc-ok"][data-k="portfolio"]');
  portfolioOk().click();
  let modal = w.document.querySelector('#modal [role="dialog"]');
  assert.match(modal.textContent, /Abra as 4 fotos/);
  w.LS.fecharModal();
  w.document.querySelector('[data-act="fot-galeria"][data-id="FOT-0005"]').click();
  await new Promise(resolve => setTimeout(resolve, 60));
  const total = api.obter('FOT-0005').d.portfolio.length;
  for (let i = 0; i < total; i++) w.document.querySelector('[data-act="pf-ir"][data-v="' + i + '"]').click();
  w.LS.fecharModal();
  portfolioOk().click();
  const item = w.document.querySelector('.adv-doc-item.ok');
  assert.ok(item);
  assert.match(item.textContent, /Correto/);
});

test('voltar do grid raiz vai para Cadastros e o filtrado volta ao grid', t => {
  const raiz = modulo(t, '#/fotografos');
  raiz.w.LS.render();
  const voltar = raiz.w.document.querySelector('.db-voltar');
  assert.ok(voltar);
  assert.equal(voltar.dataset.act, 'ir');
  assert.equal(voltar.dataset.v, 'setor/cadastros');
  const filtrado = modulo(t, '#/fotografos/pendentes');
  filtrado.w.LS.render();
  assert.equal(filtrado.w.document.querySelector('.db-voltar').dataset.v, 'fotografos');
});

test('reabrir e reativar exigem motivo e não aceitam CPF duplicado', t => {
  const { api } = modulo(t);
  const A = api.acoes;
  const motivo = 'O profissional apresentou um novo portfólio.';
  assert.ok(A.reativar('FOT-0013', ' ').erro);
  A.reativar('FOT-0013', motivo);
  assert.equal(api.grupoCadastro(api.obter('FOT-0013')), 'cadastrados');
  assert.ok(A.reabrir('FOT-0012', '').erro);
  const { cpf_cnpj } = api.obter('FOT-0012').d;
  const original = api.obter('FOT-0005').d.cpf_cnpj;
  api.atualizar('FOT-0005', r => { r.d.cpf_cnpj = cpf_cnpj; });
  assert.match(A.reabrir('FOT-0012', motivo).erro, /CPF ou CNPJ/);
  api.atualizar('FOT-0005', r => { r.d.cpf_cnpj = original; });
  A.reabrir('FOT-0012', motivo);
  assert.match(api.obter('FOT-0012').hist.at(-1)[1], /Armando \(ADM\).*novo portfólio/);
});
