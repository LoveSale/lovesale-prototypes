/* Regressões da Linha de Produção de Advogados. Usa o mesmo jsdom local dos testes de roles. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const dataHora = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;
const printRef = 'referencia-print-teste';
function modulo(t, rota = '') {
  const dir = path.resolve(__dirname, rota ? '../dashboard-adm' : '../app/dashboard/advogados');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/index.html' + rota, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(dir, src), 'utf8'));
  }
  const w = dom.window;
  w.LS.campos.carregarArquivo = async ref => ref === printRef;
  w.LS.campos.arquivo = ref => ref === printRef ? { nome: 'consulta.pdf', tipo: 'application/pdf', tamanho: 200 } : null;
  return { api: w.ApiAdvogados, D: w.AdvogadosDados, w };
}

test('envia o advogado para a área de trabalho após entregar o cadastro básico', async t => {
  const { api, D, w } = modulo(t);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  const telaPronta = () => new Promise(resolve => w.setTimeout(resolve, 20));
  const clicar = (acao, extra = '') => {
    const botao = w.document.querySelector('[data-act="' + acao + '"]' + extra);
    assert.ok(botao, acao);
    botao.click();
  };

  w.LS.ir('criar-conta');
  await telaPronta();
  await w.LS.app.preencher();
  clicar('aceitar-convite');
  await telaPronta();
  clicar('lsm-fechar');
  await w.LS.app.preencher();
  clicar('avancar');
  await telaPronta();

  assert.equal(w.location.hash, '#/area');
  const registro = api.obter(api.st.ler('sessao', {}).reg);
  assert.equal(registro.status, D.ST.NOVO);
  assert.ok(w.document.querySelector('#app > .mensagem-cadastro .lsm-carta'));
  assert.equal(w.document.querySelector('.area-trabalho-pessoal'), null);
  assert.equal(w.document.getElementById('modal').hidden, true);
  clicar('lsm-fechar');
  assert.ok(w.document.querySelector('.area-trabalho-pessoal .area-hero'));
  assert.match(w.document.querySelector('.aviso-cadastro').textContent, new RegExp(registro.id));
  clicar('dispensar-aviso-cadastro');
  assert.equal(w.document.querySelector('.aviso-cadastro').hidden, true);
  w.LS.render();
  assert.equal(w.document.querySelector('.aviso-cadastro').hidden, true, 'redesenhar não reabre o aviso');
  clicar('ir', '[data-v="acompanhar"]');
  await telaPronta();
  assert.ok(w.document.querySelector('.espera-cadastro'));
  w.LS.ir('area');
  await telaPronta();
  assert.equal(w.document.querySelector('.aviso-cadastro').hidden, false, 'voltar à área reabre o aviso em análise');
});

test('popula as estações e valida as oito etapas dos perfis avançados', t => {
  const { api, D } = modulo(t);
  const { ST } = D;
  const lista = api.lista();
  for (const [st, total] of [[ST.NOVO, 3], [ST.OK, 3], [ST.APROV, 2], [ST.COMPLETO, 2], [ST.RENOV, 2], [ST.ATIVO, 3]]) {
    assert.equal(lista.filter(r => r.status === st).length, total);
  }
  for (const r of lista.filter(r => [ST.COMPLETO, ST.RENOV, ST.ATIVO].includes(r.status))) {
    assert.equal(r.pct, 100, r.id);
    assert.ok(api.perfilCompleto(r), r.id);
  }
  const parciais = lista.filter(r => r.status === ST.APROV);
  assert.ok(parciais[0].pct < parciais[1].pct);
  assert.ok(parciais.every(r => r.pct === api.progresso(r.d) && !api.perfilCompleto(r)));
  assert.equal(lista.filter(r => api.grupoCadastro(r) === 'recusados' && r.motivo).length, 2);
});

test('o aceite de consulta cadastral é obrigatório e aparece na ficha da ADM', t => {
  const { api, D, w } = modulo(t, '#/advogados');
  const termo = D.ACEITE_CONSULTA_CADASTRAL;
  const modelo = api.obter('ADV-0117').d;
  const aceitesAnteriores = modelo.aceites.filter(aceite => aceite !== termo);
  assert.equal(modelo.aceites.length, aceitesAnteriores.length + 1);
  const d = {
    ...modelo,
    cpf: w.LS.cpfTeste(456789001),
    celular: '(11) 99938-6341',
    email: 'adv-consulta@example.invalid',
    oab_numero: '123789',
    aceites: aceitesAnteriores
  };

  assert.equal(w.ValidacaoAdvogados.etapa(0, d, () => false).aceites, 'Marque todas as opções para continuar.');
  assert.ok(api.acoes.enviarBasico(d).erro);
  assert.ok(api.acoes.enviarBasico({ ...d, aceites: [...aceitesAnteriores, aceitesAnteriores[0]] }).erro);

  const aceites = [...aceitesAnteriores, termo];
  const id = api.acoes.enviarBasico({ ...d, aceites });
  assert.match(id, /^ADV-\d+$/);
  assert.deepEqual(Array.from(api.obter(id).d.aceites), Array.from(aceites));
  api.acoes.pedirCorrecao(id, 'Confira seus dados.');
  assert.ok(api.acoes.reenviarBasico(id, d).erro);
  assert.equal(api.acoes.reenviarBasico(id, { ...d, aceites }).cod, 'LS-0102');
  assert.deepEqual(Array.from(api.obter(id).d.aceites), Array.from(aceites));

  w.LS.ir('advogados/ficha/' + id);
  w.LS.render();
  const campo = [...w.document.querySelectorAll('.fc-campo')].find(el => el.querySelector('small')?.textContent === 'Autorizações');
  assert.ok(campo);
  assert.ok(aceites.every(aceite => campo.textContent.includes(aceite)));
});

test('cadastros anteriores mantêm o fluxo sem registrar um aceite retroativo', t => {
  const id = 'ADV-0109';
  const { api, D, w } = modulo(t, '#/advogados/ficha/' + id);
  const termo = D.ACEITE_CONSULTA_CADASTRAL;
  api.atualizar(id, r => {
    r.d.aceites = r.d.aceites.filter(aceite => aceite !== termo);
  });

  assert.ok(api.perfilCompleto(api.obter(id)));
  w.LS.render();
  const campo = [...w.document.querySelectorAll('.fc-campo')].find(el => el.querySelector('small')?.textContent === 'Autorizações');
  assert.ok(campo);
  assert.ok(campo.textContent.includes('Política de Privacidade'));
  assert.ok(!campo.textContent.includes(termo));
  assert.ok(!api.obter(id).d.aceites.includes(termo));
});

test('retenção de correções e validações de avanço', async t => {
  const { api, D, w } = modulo(t);
  const { ST } = D;
  const A = api.acoes;
  assert.match(A.aprovar('ADV-0112').erro, /OAB regular/);
  assert.equal(api.obter('ADV-0112').status, ST.OK);

  for (const [id, status] of [['ADV-0117', ST.NOVO], ['ADV-0114', ST.OK]]) {
    A.pedirCorrecao(id, 'Confira a inscrição.');
    assert.equal(api.obter(id).status, status);
    assert.equal(api.obter(id).por, w.LS.quemAdm());
    assert.match(api.obter(id).em, dataHora);
    assert.ok((await A.registrarOAB(id, { sit: 'REGULAR', conf: true, printRef })).erro);
    A.reenviarBasico(id, api.obter(id).d);
    assert.equal(api.obter(id).status, status);
    assert.equal(api.obter(id).oab, null);
    assert.ok(A.aprovar(id).erro);
    await A.registrarOAB(id, { sit: 'REGULAR', conf: true, printRef });
    assert.equal(A.aprovar(id).cod, 'LS-0106');
    assert.equal(api.obter(id).status, ST.APROV);
    assert.ok(A.concluirPerfil(id, api.obter(id).d).erro);
  }

  const id = 'ADV-0109';
  const original = api.obter(id);
  const resultado = Object.fromEntries(A.docsEnviados(original).map(f => [f.id, { st: 'ok' }]));
  resultado.doc_certidao = { st: 'erro', motivo: 'Certidão vencida.' };
  assert.ok(A.conferirDocumentos(id, { doc_certidao: resultado.doc_certidao }).erro);
  assert.equal(A.conferirDocumentos(id, resultado).cod, 'LS-0119');
  const travado = api.obter(id);
  assert.equal(travado.status, ST.COMPLETO);
  assert.equal(travado.pct, 100);
  assert.equal(travado.d.doc_certidao, original.d.doc_certidao);
  assert.match(travado.falta, /Certidão da OAB/);
  assert.equal(travado.por, w.LS.quemAdm());
  assert.match(travado.em, dataHora);
  const mensagem = A.concluirPerfil(id, { ...travado.d, doc_certidao: 'nova_certidao.pdf', doc_oab: 'outra.pdf' });
  assert.equal(mensagem.cod, 'LS-0115');
  const reenviado = api.obter(id);
  assert.equal(reenviado.d.doc_oab, original.d.doc_oab);
  assert.equal(reenviado.docs.doc_oab.st, 'ok');
  assert.equal(reenviado.docs.doc_certidao, undefined);
  assert.ok(A.liberar(id).erro);
  resultado.doc_certidao = { st: 'ok' };
  assert.equal(A.conferirDocumentos(id, resultado), null);
  assert.equal(A.liberar(id).cod, 'LS-0110');
  assert.equal(api.obter(id).status, ST.ATIVO);

  api.atualizar('ADV-0107', r => { delete r.d.especialidades; });
  assert.ok(A.renovar('ADV-0107').erro);
  assert.equal(api.obter('ADV-0107').status, ST.RENOV);
});

test('migra uma trava legada para a estação 4 e recupera o motivo de encerramento', t => {
  const { api, D } = modulo(t);
  const r = api.obter('ADV-0108');
  const encerrado = api.obter('ADV-0101');
  const motivo = encerrado.motivo;
  delete encerrado.motivo;
  encerrado.hist.push(['06/12/2026 11:00', D.ST.NAOREN + ' · ADM · ' + motivo]);
  api.gravarLista([{ ...r, status: D.ST.FALTA }, encerrado]);
  assert.equal(api.obter(r.id).status, D.ST.COMPLETO);
  assert.equal(api.obter(r.id).falta, r.falta);
  assert.equal(api.obter(encerrado.id).motivo, motivo);
});


test('a consulta do CNA não guarda comprovante: só quem consultou e quando (11/12/2026)', async t => {
  const { api, w } = modulo(t);
  const id = 'ADV-0117';
  const A = api.acoes;
  const semPrint = await A.registrarOAB(id, { sit: 'NÃO ENCONTRADO' });
  assert.equal(semPrint.cod, 'LS-0103');
  assert.equal(api.obter(id).oab.print, false);
  assert.equal(api.obter(id).oab.printRef, '');
  assert.match(api.obter(id).oab.em, dataHora);
  assert.equal(api.obter(id).oab.por, w.LS.quemAdm());
  assert.ok(A.aprovar(id).erro);
  // Um anexo enviado por engano é ignorado.
  const comPrint = await A.registrarOAB(id, { sit: 'REGULAR', conf: true, printRef });
  assert.equal(comPrint.cod, 'LS-0103');
  const oab = api.obter(id).oab;
  assert.equal(oab.print, false);
  assert.equal(oab.printRef, '');
  assert.match(oab.em, dataHora);
  assert.equal(oab.por, w.LS.quemAdm());
});

test('migra a OAB incompleta e o print de demonstração salvos', t => {
  const { api } = modulo(t);
  const basico = api.obter('ADV-0115');
  basico.falta = 'Confirme o sobrenome.';
  basico.d.oab_numero = '900115';
  delete basico.por;
  delete basico.em;
  const consultado = api.obter('ADV-0114');
  consultado.oab = { sit: 'REGULAR', print: true, conf: true, em: '28/11' };
  api.gravarLista([basico, consultado]);
  assert.equal(api.obter(basico.id).d.oab_numero, '2017');
  assert.match(api.obter(basico.id).falta, /OAB incompleto/);
  assert.equal(api.obter(basico.id).por, 'Armando (ADM)');
  assert.match(api.obter(basico.id).em, dataHora);
  assert.equal(api.obter(consultado.id).oab.printArquivo, 'certidao_oab.pdf');
  assert.equal(api.obter(consultado.id).oab.printRef, 'exemplo');
  assert.match(api.obter(consultado.id).oab.em, dataHora);
});

test('abre o status da grade com decisão e motivo completo', t => {
  const { api, w } = modulo(t, '#/advogados/recusados');
  const motivo = 'Inscrição cancelada no CNA.\n' + 'Trecho integral da justificativa. '.repeat(12);
  assert.equal(api.acoes.recusar('ADV-0117', motivo).cod, 'LS-0105');
  assert.equal(api.acoes.naoRenovar('ADV-0107', motivo).cod, 'LS-0118');
  for (const id of ['ADV-0117', 'ADV-0107']) {
    assert.equal(api.obter(id).por, 'Armando (ADM)');
    assert.match(api.obter(id).em, dataHora);
  }
  w.LS.render();
  const selo = w.document.querySelector('[data-act="adv-status"][data-id="ADV-0117"]');
  assert.ok(selo);
  selo.click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.equal(modal.querySelector('.adv-motivo-completo').textContent, motivo);
  assert.match(modal.textContent, /Próximo passo/);
  assert.match(modal.textContent, /Armando \(ADM\)/);
  assert.ok(modal.textContent.includes(api.obter('ADV-0117').em));
});

test('abre o grid único em todas as rotas do módulo, sem cards e sem Linha de Produção', t => {
  for (const rota of ['#/advogados', '#/advogados/pendentes', '#/advogados/cadastrados', '#/advogados/recusados']) {
    const { w } = modulo(t, rota);
    w.LS.render();
    assert.ok(w.document.querySelector('table.gadv'), rota);
    assert.ok(w.document.querySelectorAll('table.gadv tbody tr').length > 0, rota);
    assert.equal(w.document.querySelectorAll('.dbq-grade').length, 0, rota);
    assert.equal(w.document.querySelectorAll('.adv-producao').length, 0, rota);
  }
  const { w } = modulo(t, '#/advogados');
  w.LS.render();
  assert.ok(w.document.querySelector('table.gadv [data-act="adv-abrir-oab"]'), 'CNA abre a consulta registrada');
});

test('mantém os mesmos botões, na ordem do fluxo, em todas as linhas do grid', t => {
  const { w } = modulo(t, '#/advogados');
  w.LS.render();
  const linhas = [...w.document.querySelectorAll('table.gadv tbody tr')];
  assert.ok(linhas.length >= 15);
  for (const tr of linhas) {
    const rotulos = [...tr.querySelectorAll('td.acoes .gb')].map(b => b.lastChild.textContent.trim());
    assert.equal(rotulos.length, 10);
    assert.deepEqual(rotulos.slice(0, 8), ['Abrir', 'Zap', 'Consultar OAB', 'Aprovar básico',
      'Conferir docs', 'Liberar', 'Renovar', 'Pedir ajuste']);
    assert.ok(['Recusar', 'Inativar', 'Encerrar'].includes(rotulos[8]));
    assert.equal(rotulos[9], 'Reabrir');
    assert.ok(tr.querySelectorAll('.gb.proxima').length <= 1);
  }
});

test('bloqueio mantém o aviso sem cinza e ações feitas usam o azul mais fraco', t => {
  const { w } = modulo(t, '#/advogados');
  w.LS.render();
  const linha = cod => [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const botao = (tr, txt) => [...tr.querySelectorAll('.gb')].find(b => b.lastChild.textContent.trim() === txt);
  const novo = linha('ADV-0117');
  const renovar = botao(novo, 'Renovar');
  assert.ok(!renovar.classList.contains('off'));
  assert.ok(renovar.classList.contains('feito') === false);
  assert.match(renovar.dataset.motivo, /ainda não é parceiro ativo da rede/);
  assert.equal(novo.querySelectorAll('.gb.proxima').length, 0);
  renovar.click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.ok(modal);
  assert.match(modal.textContent, /Ação bloqueada/);
  assert.match(modal.textContent, /ainda não é parceiro ativo da rede/);
  const consultado = linha('ADV-0114');
  assert.ok(botao(consultado, 'Consultar OAB').classList.contains('feito'));
  const ativo = linha('ADV-0105');
  assert.ok(botao(ativo, 'Liberar').classList.contains('feito'));
  assert.ok(botao(ativo, 'Conferir docs').classList.contains('feito'));
  assert.ok(!botao(ativo, 'Inativar').classList.contains('feito'));
  const recusado = linha('ADV-0102');
  const reabrir = botao(recusado, 'Reabrir');
  assert.ok(!reabrir.classList.contains('off'));
  assert.equal(reabrir.dataset.act, 'adv-reabrir');
  assert.ok(botao(recusado, 'Recusar').classList.contains('feito'));
});

test('conferir docs abre a ficha e a conferência mostra um documento por linha', t => {
  const { w, api } = modulo(t, '#/advogados');
  w.LS.render();
  const linha = [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === 'ADV-0109');
  linha.querySelector('[data-act="adv-conferir"]').click();
  assert.match(w.LS.rota(), /advogados\/ficha\/ADV-0109/);
  assert.equal(w.document.querySelector('#modal [role="dialog"]'), null);
  w.LS.render();
  const itens = [...w.document.querySelectorAll('.adv-doc-item')];
  assert.equal(itens.length, 5);
  assert.ok(itens.every(i => i.querySelector('[data-act="adv-doc-ok"]')));
  assert.ok(itens.every(i => i.querySelector('[data-act="adv-doc-erro"]')));
  itens[0].querySelector('[data-act="adv-doc-ok"]').click();
  assert.match(w.document.querySelector('.adv-doc-item').textContent, /Correto/);
  let botao = w.document.querySelector('.adv-doc-item:not(.ok):not(.erro) [data-act="adv-doc-ok"]');
  while (botao) {
    botao.click();
    botao = w.document.querySelector('.adv-doc-item:not(.ok):not(.erro) [data-act="adv-doc-ok"]');
  }
  const r = api.obter('ADV-0109');
  assert.equal(api.acoes.documentosOk(r), true);
  assert.ok(Object.values(r.docs).every(d => d.st === 'ok'));
});

test('recusar um documento pede motivo e mantém a conferência em andamento', t => {
  const { w } = modulo(t, '#/advogados/ficha/ADV-0109');
  w.LS.render();
  const item = w.document.querySelector('.adv-doc-item');
  item.querySelector('[data-act="adv-doc-erro"]').click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.ok(modal);
  modal.querySelector('#m_txt').value = 'Documento ilegível.';
  [...modal.querySelectorAll('.mpe button')].find(b => b.textContent.trim() === 'Recusar documento').click();
  assert.match(w.document.querySelector('.adv-doc-item').textContent, /Com erro: Documento ilegível/);
  assert.ok(w.document.querySelector('.adv-doc-item').classList.contains('erro'));
});

test('libera Consultar OAB e Conferir docs depois da aprovação e atualiza o rótulo', t => {
  const { w, D } = modulo(t, '#/advogados');
  assert.equal(D.ST.APROV, 'APROVADO, CLIENTE TERMINANDO O CADASTRO');
  w.LS.render();
  const linha = cod => [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const botao = (tr, txt) => [...tr.querySelectorAll('.gb')].find(b => b.lastChild.textContent.trim() === txt);
  const ativo = linha('ADV-0105');
  const oab = botao(ativo, 'Consultar OAB');
  const docs = botao(ativo, 'Conferir docs');
  assert.equal(oab.dataset.act, 'adv-oab');
  assert.equal(docs.dataset.act, 'adv-conferir');
  oab.click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.match(modal.textContent, /Consulta no CNA/);
  assert.doesNotMatch(modal.textContent, /Consultar novamente/);
  w.LS.fecharModal();
  docs.click();
  assert.match(w.LS.rota(), /advogados\/ficha\/ADV-0105/);
  const aprovado = linha('ADV-0111');
  const docsAprovado = botao(aprovado, 'Conferir docs');
  assert.equal(docsAprovado.dataset.act, 'g-bloq');
  assert.match(docsAprovado.dataset.motivo, /ainda não enviou documentos|concluir as oito etapas/);
});

test('voltar do grid raiz vai para Cadastros e o filtrado volta ao grid', t => {
  const raiz = modulo(t, '#/advogados');
  raiz.w.LS.render();
  const voltar = raiz.w.document.querySelector('.db-voltar');
  assert.ok(voltar);
  assert.equal(voltar.dataset.act, 'ir');
  assert.equal(voltar.dataset.v, 'setor/cadastros');
  const filtrado = modulo(t, '#/advogados/pendentes');
  filtrado.w.LS.render();
  assert.equal(filtrado.w.document.querySelector('.db-voltar').dataset.v, 'advogados');
});

test('reabrir exige motivo e recusa CPF ou OAB duplicados', t => {
  const { api, w } = modulo(t);
  const A = api.acoes;
  assert.ok(A.reabrir('ADV-0102', ' ').erro);
  const { cpf } = api.obter('ADV-0102').d;
  const original = api.obter('ADV-0117').d.cpf;
  api.atualizar('ADV-0117', r => { r.d.cpf = cpf; });
  assert.match(A.reabrir('ADV-0102', 'Regularizou a inscrição.').erro, /CPF ou OAB/);
  api.atualizar('ADV-0117', r => { r.d.cpf = original; });
  A.reabrir('ADV-0102', 'Regularizou a inscrição.');
  assert.equal(api.grupoCadastro(api.obter('ADV-0102')), 'pendentes');
  assert.ok(api.obter('ADV-0102').hist.at(-1)[1].includes(w.LS.quemAdm() + ' · cadastro reaberto'), 'quem reabriu');
  assert.match(api.obter('ADV-0102').hist.at(-1)[1], /Regularizou/);
});

test('aprovar básico com OAB duplicada mostra o motivo e trava o botão', async t => {
  const { api, w } = modulo(t, '#/advogados');
  const A = api.acoes;
  const id = 'ADV-0114';
  const outro = api.obter('ADV-0113');
  api.atualizar(id, r => { r.d.oab_numero = outro.d.oab_numero; });
  const motivo = A.bloqueioAprovar(api.obter(id));
  assert.match(motivo, /OAB já está cadastrada.*ADV-0113/);
  assert.equal(A.aprovar(id).erro, motivo);
  w.LS.render();
  assert.match(w.document.body.innerHTML, /OAB já está cadastrada na rede/, 'o motivo aparece no botão travado');
});

test('destrava o ADV-0123 do gestor com OAB de teste repetida e gera OAB aleatória', async t => {
  const { api, w } = modulo(t, '#/advogados');
  const A = api.acoes;
  const base = api.obter('ADV-0114');
  const copia = (id, nome, cpf) => ({ ...JSON.parse(JSON.stringify(base)), id, demonstracao: false,
    d: { ...JSON.parse(JSON.stringify(base.d)), nome, cpf: w.LS.cpfTeste(cpf), oab_numero: '900000',
      email: id + '@example.invalid', celular: '(11) 9' + id.slice(4) + '-0000' } });
  api.gravarLista([...api.lista(), copia('ADV-0122', 'Outro Teste', 987650000), copia('ADV-0123', 'armando ferrari', 987650000)]);
  const r = api.obter('ADV-0123');
  assert.notEqual(r.d.oab_numero, '900000');
  assert.notEqual(r.d.cpf, w.LS.cpfTeste(987650000));
  assert.equal(api.obter('ADV-0122').d.oab_numero, '900000', 'o outro cadastro não muda');
  assert.equal(A.bloqueioAprovar(r), '');
  assert.equal(A.aprovar('ADV-0123').cod, 'LS-0106');
  const oab = api.oabTeste();
  assert.match(oab, /^\d{6}$/);
  assert.ok(!api.usado('oab', oab));
});
