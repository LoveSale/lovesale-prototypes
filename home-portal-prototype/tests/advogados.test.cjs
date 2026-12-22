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

test('mostra a mensagem de recebimento e o coração e segue direto para o cadastro completo', async t => {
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

  const registro = api.obter(api.st.ler('sessao', {}).reg);
  assert.equal(registro.status, D.ST.APROV);
  assert.equal(registro.aprovado, true, 'o cadastro básico já libera o perfil sem aprovação da ADM');
  assert.ok(!registro.oab);
  assert.match(w.document.querySelector('.mensagem-cadastro .lsm-carta').textContent, /Recebemos seu cadastro/);
  assert.equal(w.document.querySelector('.escolha'), null, 'não existe mais a escolha entre perfil e área');
  clicar('lsm-fechar');
  await telaPronta();
  assert.ok(w.document.querySelector('.cor-box'), 'mensagem do coração');
  assert.equal(w.document.querySelector('.escolha'), null);
  clicar('cor-continuar');
  await telaPronta();
  assert.equal(w.location.hash, '#/cadastro/oab');
  assert.equal(api.obter(registro.id).coracaoVisto, true, 'o coração aparece uma vez só');
  assert.equal(D.MENSAGENS.find(m => m.id === 'LS-0114'), undefined, 'a escolha depois do fundador saiu do fluxo');
  w.LS.render();
  assert.equal(w.document.querySelector('.cor-box'), null);
  w.LS.ir('area');
  await telaPronta();
  assert.match(w.document.body.textContent, /Área de trabalho · Advogado/, 'título da área de trabalho interna do advogado');
});

test('popula as estações e valida as nove etapas dos perfis avançados', t => {
  const { api, D } = modulo(t);
  const { ST } = D;
  const lista = api.lista();
  for (const [st, total] of [[ST.NOVO, 1], [ST.OK, 0], [ST.APROV, 7], [ST.COMPLETO, 2], [ST.RENOV, 2], [ST.ATIVO, 3]]) {
    assert.equal(lista.filter(r => r.status === st).length, total);
  }
  for (const r of lista.filter(r => [ST.COMPLETO, ST.RENOV, ST.ATIVO].includes(r.status))) {
    assert.equal(r.pct, 100, r.id);
    assert.ok(api.perfilCompleto(r), r.id);
  }
  const parciais = lista.filter(r => r.status === ST.APROV);
  assert.ok(parciais.every(r => r.aprovado && r.pct === api.progresso(r.d) && !api.perfilCompleto(r)));
  assert.equal(lista.filter(r => api.grupoCadastro(r) === 'recusados' && r.motivo).length, 2);
});

test('o aceite de consulta cadastral é obrigatório (etapa Profissional) e aparece na ficha da ADM', t => {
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

  // Cadastro básico unificado (18/12/2026): a autorização saiu do básico e fica na etapa Profissional.
  assert.equal(w.ValidacaoAdvogados.etapa(0, d, () => false).aceites, undefined);
  assert.ok(w.ValidacaoAdvogados.etapa(1, d, () => false).aceites, 'sem a autorização a etapa OAB não fecha');
  assert.ok(api.acoes.enviarBasico({ ...d, aceite_lgpd: false }).erro, 'o básico exige o aceite LGPD');

  const aceites = [...aceitesAnteriores, termo];
  const id = api.acoes.enviarBasico({ ...d, aceites });
  assert.match(id, /^ADV-\d+$/);
  assert.deepEqual(Array.from(api.obter(id).d.aceites), Array.from(aceites));
  assert.equal(w.ValidacaoAdvogados.etapa(1, api.obter(id).d, () => false).aceites, undefined);
  api.acoes.pedirCorrecao(id, 'Confira seus dados.');
  assert.equal(api.acoes.reenviarBasico(id, { ...d, aceites }).cod, 'LS-0102');
  assert.deepEqual(Array.from(api.obter(id).d.aceites), Array.from(aceites));

  w.LS.ir('advogados/ficha/' + id);
  w.LS.render();
  const campo = [...w.document.querySelectorAll('.fc-campo')].find(el => el.querySelector('small')?.textContent === 'Autorização de consulta');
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
  assert.ok(w.document.body.textContent.includes('Política de Privacidade'), 'o aceite LGPD do básico aparece na ficha');
  assert.ok(![...w.document.querySelectorAll('.fc-campo')].some(el => el.textContent.includes(termo)));
  assert.ok(!api.obter(id).d.aceites.includes(termo));
});

test('retenção de correções e validações de avanço', async t => {
  const { api, D, w } = modulo(t);
  const { ST } = D;
  const A = api.acoes;
  assert.equal(api.obter('ADV-0112').status, ST.APROV, 'a OAB irregular fica registrada e bloqueia a liberação');

  for (const id of ['ADV-0117', 'ADV-0114']) {
    A.pedirCorrecao(id, 'Confira a inscrição.');
    assert.equal(api.obter(id).status, ST.APROV);
    assert.equal(api.obter(id).por, w.LS.quemAdm());
    assert.match(api.obter(id).em, dataHora);
    assert.ok((await A.registrarOAB(id, { sit: 'REGULAR', conf: true, printRef })).erro);
    assert.equal(A.reenviarBasico(id, api.obter(id).d).cod, 'LS-0102');
    assert.equal(api.obter(id).status, ST.APROV);
    assert.equal(api.obter(id).aprovado, true);
    assert.equal(api.obter(id).oab, null);
    const consulta = await A.registrarOAB(id, { sit: 'REGULAR', conf: true, printRef });
    assert.equal(consulta.cod, 'LS-0103');
    assert.equal(api.obter(id).status, ST.APROV, 'a consulta da OAB não muda o status de quem já preenche o perfil');
    assert.ok(A.oabOk(api.obter(id)));
    assert.ok(A.concluirPerfil(id, api.obter(id).d).erro, 'perfil vazio não é enviado');
  }

  // O perfil completo pode ser enviado mesmo antes da consulta da OAB; a liberação continua exigindo OAB regular e documentos conferidos.
  const modelo = api.obter('ADV-0109').d;
  const novoD = {
    ...JSON.parse(JSON.stringify(modelo)),
    nome: 'Advogada Fluxo Direto',
    cpf: w.LS.cpfTeste(765432101),
    celular: '(13) 99911-2233',
    email: 'adv-fluxo-direto@example.invalid',
    oab_numero: '654321',
    oab_uf: 'SP',
    cidade: 'Santos',
    estado: 'SP'
  };
  const novoId = A.enviarBasico(novoD);
  assert.match(novoId, /^ADV-\d+$/);
  assert.equal(api.obter(novoId).status, ST.APROV);
  assert.equal(api.proximaAcaoAdm(api.obter(novoId)), 'consultar a OAB');
  assert.equal(A.concluirPerfil(novoId, novoD).cod, 'LS-0115');
  assert.equal(api.obter(novoId).status, ST.COMPLETO);
  assert.equal(api.proximaAcaoAdm(api.obter(novoId)), 'consultar a OAB');
  const docs = Object.fromEntries(A.docsEnviados(api.obter(novoId)).map(f => [f.id, { st: 'ok' }]));
  assert.equal(A.conferirDocumentos(novoId, docs), null);
  assert.ok(A.liberar(novoId).erro, 'sem OAB regular não libera');
  await A.registrarOAB(novoId, { sit: 'REGULAR', conf: true });
  assert.equal(api.obter(novoId).status, ST.COMPLETO);
  assert.equal(api.proximaAcaoAdm(api.obter(novoId)), 'gerar o contrato');
  // No lugar de Liberar: contrato de até 10 linhas, guardado no cadastro (sem o módulo de Contratos, 17/12/2026).
  assert.ok(A.gerarContrato(novoId, '  ').erro, 'contrato vazio não é gerado');
  assert.ok(A.gerarContrato(novoId, Array(11).fill('linha').join('\n')).erro, 'mais de 10 linhas não é gerado');
  const gerado = A.gerarContrato(novoId, 'Contrato de parceria fictício.\nSegunda linha.');
  assert.equal(gerado.status, ST.CONTRATO);
  assert.equal(gerado.contrato.texto, 'Contrato de parceria fictício.\nSegunda linha.');
  assert.equal(w.localStorage.getItem('lovesale_contratos_entrada_v1'), null, 'nada vai para o módulo de Contratos');
  // A ADM registra a assinatura no próprio cadastro: o advogado entra em Cadastrados (ATIVO).
  assert.equal(A.registrarAssinatura(novoId).status, ST.ATIVO);
  assert.ok(A.registrarAssinatura(novoId).erro, 'assinatura só com contrato aguardando');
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
  const { api, D, w } = modulo(t);
  const id = 'ADV-0117';
  const A = api.acoes;
  const semPrint = await A.registrarOAB(id, { sit: 'NÃO ENCONTRADO' });
  assert.equal(semPrint.cod, 'LS-0103');
  assert.equal(api.obter(id).oab.print, false);
  assert.equal(api.obter(id).oab.printRef, '');
  assert.match(api.obter(id).oab.em, dataHora);
  assert.equal(api.obter(id).oab.por, w.LS.quemAdm());
  assert.equal(api.obter(id).status, D.ST.APROV, 'a consulta não trava o preenchimento do perfil');
  assert.ok(A.oabIrregular(api.obter(id)));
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
    // 16/12/2026: Liberar virou Gerar contrato e Conferir docs ficou só na ficha.
    assert.equal(rotulos.length, 8);
    assert.deepEqual(rotulos.slice(0, 6), ['Abrir', 'Zap', 'Consultar OAB',
      'Gerar contrato', 'Renovar', 'Pedir ajuste']);
    assert.ok(['Recusar', 'Inativar', 'Encerrar'].includes(rotulos[6]));
    assert.equal(rotulos[7], 'Reabrir');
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
  w.LS.fecharModal();
  // Azul suave só depois do clique do gestor (16/12/2026), não pela etapa do fluxo; clique bloqueado não conta.
  w.LS.render();
  assert.equal(w.document.querySelectorAll('table.gadv .gb.feito').length, 0, 'nada clicado, nada azul');
  const ativo = linha('ADV-0105');
  assert.ok(!botao(ativo, 'Consultar OAB').classList.contains('feito'));
  botao(ativo, 'Zap').click();
  w.LS.fecharModal();
  w.LS.render();
  assert.ok(botao(linha('ADV-0105'), 'Zap').classList.contains('feito'), 'clicado fica azul');
  assert.ok(!botao(linha('ADV-0105'), 'Abrir').classList.contains('feito'), 'Abrir mantém o azul principal');
  assert.ok(!botao(linha('ADV-0117'), 'Renovar').classList.contains('feito'), 'bloqueado não fica azul');
  assert.ok(!botao(linha('ADV-0104') || linha('ADV-0106'), 'Zap').classList.contains('feito'), 'só a linha clicada');
  const recusado = linha('ADV-0102');
  const reabrir = botao(recusado, 'Reabrir');
  assert.ok(!reabrir.classList.contains('off'));
  assert.equal(reabrir.dataset.act, 'adv-reabrir');
});

test('conferir docs abre a ficha e a conferência mostra um documento por linha', t => {
  const { w, api } = modulo(t, '#/advogados');
  w.LS.render();
  const linha = [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === 'ADV-0109');
  // Conferir docs saiu da grade (16/12/2026): fica na ficha e leva à seção de documentos.
  assert.equal(linha.querySelector('[data-act="adv-conferir"]'), null);
  linha.querySelector('[data-act="adv-abrir"]').click();
  assert.match(w.LS.rota(), /advogados\/ficha\/ADV-0109/);
  w.LS.render();
  w.document.querySelector('[data-act="adv-conferir"]').click();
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
  assert.equal(D.ST.APROV, 'PREENCHENDO PERFIL');
  w.LS.render();
  const linha = cod => [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(tr => tr.querySelector('.cod')?.textContent.trim() === cod);
  const botao = (tr, txt) => [...tr.querySelectorAll('.gb')].find(b => b.lastChild.textContent.trim() === txt);
  const ativo = linha('ADV-0105');
  const oab = botao(ativo, 'Consultar OAB');
  assert.equal(oab.dataset.act, 'adv-oab');
  assert.equal(botao(ativo, 'Conferir docs'), undefined, 'Conferir docs só na ficha');
  oab.click();
  const modal = w.document.querySelector('#modal [role="dialog"]');
  assert.match(modal.textContent, /Consulta no CNA/);
  assert.doesNotMatch(modal.textContent, /Consultar novamente/);
  w.LS.fecharModal();
  const aprovado = linha('ADV-0111');
  assert.equal(botao(aprovado, 'Aprovar básico'), undefined, 'a ADM não aprova mais o cadastro básico');
  // Na ficha, Conferir docs nunca mostra "Ação bloqueada": vai à seção de documentos (16/12/2026).
  w.LS.ir('advogados/ficha/ADV-0111');
  w.LS.render();
  const docsFicha = w.document.querySelector('.adv-acoes [data-act="adv-conferir"]');
  assert.ok(docsFicha, 'Conferir docs na ficha');
  assert.equal(docsFicha.dataset.motivo, undefined);
  docsFicha.click();
  assert.equal(w.document.querySelector('#modal [role="dialog"]'), null, 'sem pop-up de bloqueio');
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
  assert.equal(api.grupoCadastro(api.obter('ADV-0102')), 'preenchendo', 'volta para concluir o perfil');
  assert.ok(api.obter('ADV-0102').hist.at(-1)[1].includes(w.LS.quemAdm() + ' · cadastro reaberto'), 'quem reabriu');
  assert.match(api.obter('ADV-0102').hist.at(-1)[1], /Regularizou/);
});

test('a grade não pede aprovação do cadastro básico e já mostra o advogado preenchendo o perfil', t => {
  const { api, D, w } = modulo(t, '#/advogados');
  const A = api.acoes;
  const modelo = api.obter('ADV-0117').d;
  const id = A.enviarBasico({
    ...modelo,
    nome: 'Novo Advogado Direto',
    cpf: w.LS.cpfTeste(321654987),
    celular: '(13) 99876-5432',
    email: 'adv-direto@example.invalid',
    oab_numero: '334455'
  });
  assert.equal(api.obter(id).status, D.ST.APROV);
  assert.equal(api.proximaAcaoAdm(api.obter(id)), 'consultar a OAB');
  w.LS.render();
  assert.equal(w.document.querySelectorAll('[data-act="adv-aprovar"]').length, 0);
  const tr = [...w.document.querySelectorAll('table.gadv tbody tr')]
    .find(x => x.querySelector('.cod')?.textContent.trim() === id);
  assert.ok(tr);
  assert.match(tr.textContent, /Preenchendo/);
  const rotulos = [...tr.querySelectorAll('td.acoes .gb')].map(b => b.lastChild.textContent.trim());
  assert.ok(rotulos.includes('Consultar OAB'));
  assert.ok(!rotulos.includes('Aprovar básico'));
  assert.ok(api.acoes.podeConsultarOAB(api.obter(id)), 'a ADM consulta a OAB enquanto o perfil é preenchido');
  const oab = A.registrarOAB(id, { sit: 'REGULAR', conf: true });
  return oab.then(msg => {
    assert.equal(msg.cod, 'LS-0103');
    assert.equal(api.obter(id).status, D.ST.APROV);
  });
});

test('destrava o ADV-0123 do gestor com OAB de teste repetida e gera OAB aleatória', async t => {
  const { api, D, w } = modulo(t, '#/advogados');
  const A = api.acoes;
  const base = api.obter('ADV-0114');
  const copia = (id, nome, cpf) => ({ ...JSON.parse(JSON.stringify(base)), id, demonstracao: false,
    status: D.ST.NOVO, aprovado: false, oab: null,
    d: { ...JSON.parse(JSON.stringify(base.d)), nome, cpf: w.LS.cpfTeste(cpf), oab_numero: '900000',
      email: id + '@example.invalid', celular: '(11) 9' + id.slice(4) + '-0000' } });
  api.gravarLista([...api.lista(), copia('ADV-0122', 'Outro Teste', 987650000), copia('ADV-0123', 'armando ferrari', 987650000)]);
  const r = api.obter('ADV-0123');
  assert.notEqual(r.d.oab_numero, '900000');
  assert.notEqual(r.d.cpf, w.LS.cpfTeste(987650000));
  assert.equal(api.obter('ADV-0122').d.oab_numero, '900000', 'o outro cadastro não muda');
  assert.equal(r.status, D.ST.APROV, 'o fluxo legado segue direto para o perfil depois de destravado');
  assert.equal(r.aprovado, true);
  assert.match(A.aprovar('ADV-0123').erro, /não precisa mais de aprovação/);
  const oab = api.oabTeste();
  assert.match(oab, /^\d{6}$/);
  assert.ok(!api.usado('oab', oab));
});

test('limita estado e cidades do litoral, aceita tempo de OAB numérico e trava datas coerentes', t => {
  const { api, D, w } = modulo(t);
  const basicos = D.etapas[1].secoes.flatMap(s => s.campos);
  const estado = basicos.find(f => f.id === 'estado');
  const cidade = basicos.find(f => f.id === 'cidade');
  const tempo = D.etapas[2].secoes.flatMap(s => s.campos).find(f => f.id === 'tempo_oab');
  assert.deepEqual(Array.from(estado.opcoes), ['SP']);
  assert.deepEqual(Array.from(cidade.opcoes), ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande', 'Cubatão', 'Bertioga', 'Mongaguá', 'Itanhaém', 'Peruíbe']);
  assert.equal(tempo.tipo, 'texto');
  assert.equal(tempo.mask, 'num');
  assert.equal(tempo.opcoes, undefined, 'as opções de tempo de OAB saíram');
  const base = JSON.parse(JSON.stringify(api.obter('ADV-0109').d));
  const validar = (i, d) => w.ValidacaoAdvogados.etapa(i, d, () => false);
  assert.match(validar(2, { ...base, tempo_oab: 'abc' }).tempo_oab, /apenas números/);
  assert.equal(validar(2, { ...base, tempo_oab: '10' }).tempo_oab, undefined);
  const ano = new Date().getFullYear();
  const formacao = { ...base, data_nascimento: '14/03/1985', graduacao_ano: '2014' };
  assert.equal(validar(3, formacao).graduacao_ano, undefined);
  assert.match(validar(3, { ...formacao, graduacao_ano: String(ano + 1) }).graduacao_ano, /Ano inválido/);
  assert.equal(validar(3, { ...formacao, graduacao_ano: String(ano) }).graduacao_ano, undefined);
  assert.match(validar(3, { ...formacao, graduacao_ano: '1949' }).graduacao_ano, /Ano inválido/);
  assert.match(validar(3, { ...formacao, data_nascimento: '14/03/2000', graduacao_ano: '2014' }).graduacao_ano, /compatível com a data de nascimento/);
  assert.match(validar(1, { ...base, data_nascimento: '01/01/' + (ano + 1) }).data_nascimento, /futuro/);
  assert.match(validar(1, { ...base, data_nascimento: '01/01/' + (ano - 10) }).data_nascimento, /18 anos/);
});

test('textos, especializações múltiplas, nova especialidade e fim dos horários de atendimento', t => {
  const { api, D, w } = modulo(t);
  const parte3 = D.etapas[0].secoes.find(s => /COMO CONHECEU/.test(s.titulo));
  assert.equal(parte3.sub, undefined, 'a label "Informe como conheceu a rede..." saiu');
  const aceites = D.etapas[1].secoes.flatMap(s => s.campos).find(f => f.id === 'aceites');
  assert.ok(!aceites.opcoes.some(o => /Cadastro Nacional dos Advogados/.test(o)), 'o termo de consulta no CNA saiu');
  assert.ok(aceites.opcoes.includes(D.ACEITE_CONSULTA_CADASTRAL), 'o aceite de consulta cadastral continua');

  const formacao = D.etapas[3].secoes[0].campos;
  const esp = formacao.find(f => f.id === 'especializacao');
  const areaEsp = formacao.find(f => f.id === 'especializacao_area');
  assert.equal(esp.tipo, 'checks', 'a especialização admite várias opções ao mesmo tempo');
  const base = JSON.parse(JSON.stringify(api.obter('ADV-0109').d));
  const validar = d => w.ValidacaoAdvogados.etapa(3, d, () => false);
  assert.match(validar({ ...base, especializacao: [] }).especializacao, /Escolha uma opção/);
  assert.equal(validar({ ...base, especializacao: ['Pós-graduação', 'Mestrado', 'Doutorado'] }).especializacao, undefined);
  assert.equal(w.LS.campos.visivel(areaEsp, { especializacao: ['Nenhuma'] }), false);
  assert.equal(w.LS.campos.visivel(areaEsp, { especializacao: ['Pós-graduação', 'Mestrado'] }), true);
  assert.ok(Array.isArray(api.obter('ADV-0109').d.especializacao), 'o registro legado migrou para lista');

  const secao = D.etapas[4].secoes[0];
  assert.match(secao.titulo, /\(17\)/, 'o contador acompanha a lista');
  const opcoes = secao.campos.find(f => f.id === 'especialidades').opcoes;
  assert.equal(opcoes[0], 'Todas ações do ramo imobiliário', 'a nova especialidade vem primeiro');
  assert.equal(opcoes.length, 17);

  const atend = D.etapas[6].secoes[0].campos.map(f => f.id);
  assert.ok(!atend.includes('horario_inicio'));
  assert.ok(!atend.includes('horario_fim'));
  assert.ok(!('horario_inicio' in api.obter('ADV-0109').d), 'o registro legado sai sem hora de início');
});

test('especialidades: "Todas ações" bloqueia as demais; "Outras ações" continua digitável', t => {
  const { D, w } = modulo(t);
  const campo = D.etapas[4].secoes[0].campos.find(f => f.id === 'especialidades');
  const todas = 'Todas ações do ramo imobiliário';
  assert.equal(campo.exclusivo, todas);
  const outras = D.etapas[4].secoes[0].campos.find(f => f.id === 'especialidades_outros');
  assert.equal(outras.se, undefined, 'o campo de texto não tem condição: fica sempre visível e digitável');

  const render = d => w.LS.campos.html(campo, d, {});
  const htmlTodas = render({ especialidades: [todas] });
  assert.equal((htmlTodas.match(/ disabled/g) || []).length, 16, 'as outras 16 ficam bloqueadas');
  assert.equal((htmlTodas.match(/desabilitada/g) || []).length, 16, 'as outras 16 ficam cinzas');
  assert.match(htmlTodas, new RegExp('data-v="' + todas + '" checked'), 'a exclusiva continua clicável e marcada');
  const htmlComum = render({ especialidades: ['Usucapião'] });
  assert.ok(!htmlComum.includes(' disabled') && !htmlComum.includes('desabilitada'), 'sem a exclusiva, nada fica bloqueado');
  const htmlLegado = render({ especialidades: [todas, 'Usucapião', 'Ação de despejo'] });
  assert.ok(!/data-v="Usucapião" checked/.test(htmlLegado), 'rascunho antigo com as duas: as demais aparecem desmarcadas');

  // Interação: marcar a exclusiva desmarca as demais; marcar outra tira a exclusiva; desmarcar libera tudo.
  const d = { especialidades: ['Usucapião', 'Ação de despejo'] };
  w.LS.campos.ligar(() => d, () => {});
  const caixa = w.document.createElement('div');
  caixa.innerHTML = render(d);
  w.document.body.append(caixa);
  const marcar = valor => {
    const el = caixa.querySelector('[data-v="' + valor + '"]');
    el.checked = true;
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  marcar(todas);
  assert.deepEqual([...d.especialidades], [todas], 'marcar "Todas ações" desmarca as demais');
  caixa.innerHTML = render(d);
  marcar('Usucapião');
  assert.deepEqual([...d.especialidades], ['Usucapião'], 'marcar outra opção tira a exclusiva');
  const elTodas = caixa.querySelector('[data-v="' + todas + '"]');
  elTodas.checked = false;
  elTodas.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.deepEqual([...d.especialidades], ['Usucapião'], 'desmarcar a exclusiva não mexe nas demais');
});

test('anexar documento no perfil não envia o cadastro e o modal bloqueia o avanço', async t => {
  const { api, D, w } = modulo(t);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.URL.createObjectURL = () => 'blob:teste';
  const telaPronta = () => new Promise(resolve => w.setTimeout(resolve, 20));
  const clicar = (acao, extra = '') => {
    const botao = w.document.querySelector('[data-act="' + acao + '"]' + extra);
    assert.ok(botao, acao + extra);
    botao.click();
  };
  w.LS.campos.persistirArquivo = async () => 'ref-teste';

  w.LS.ir('criar-conta');
  await telaPronta();
  await w.LS.app.preencher();
  clicar('aceitar-convite');
  await telaPronta();
  clicar('lsm-fechar');
  await w.LS.app.preencher();
  clicar('avancar');
  await telaPronta();
  clicar('lsm-fechar');
  await telaPronta();
  clicar('cor-continuar');
  await telaPronta();
  assert.equal(w.LS.rota(), 'cadastro/oab');

  for (const slug of ['oab', 'profissional', 'formacao', 'especialidades', 'servicos', 'atendimento', 'etica']) {
    assert.equal(w.LS.rota(), 'cadastro/' + slug);
    await w.LS.app.preencher();
    if (slug === 'especialidades')
      assert.ok(w.document.querySelector('.adv-espacar .checks'), 'grade de especialidades com mais folga vertical');
    clicar('avancar');
    await telaPronta();
    await telaPronta();
  }
  assert.equal(w.LS.rota(), 'cadastro/documentos');
  assert.ok(w.document.querySelector('.fot-doc-lista'), 'documentos em lista, um por linha');
  const itens = [...w.document.querySelectorAll('.fot-doc-lista .fot-doc-item')];
  assert.equal(itens.length, 5, 'cinco documentos obrigatórios para quem atua sozinho');
  assert.ok(itens.every(i => i.querySelector('button[type="button"][data-act="up-anexar"]')));
  assert.ok(itens.every(i => i.querySelector('.fot-doc-status')));
  const id = api.st.ler('sessao', {}).reg;
  assert.equal(api.obter(id).status, D.ST.APROV);

  clicar('up-anexar', '[data-f="doc_oab"]');
  const entrada = w.document.querySelector('#modal .anexo-input');
  assert.ok(entrada);
  Object.defineProperty(entrada, 'files', {
    configurable: true,
    value: [new w.File(['%PDF-1.4'], 'doc-teste.pdf', { type: 'application/pdf' })]
  });
  entrada.dispatchEvent(new w.Event('change', { bubbles: true }));
  w.document.querySelector('#modal .mpe .btn.verde').click();
  await telaPronta();
  await telaPronta();

  const registro = api.obter(id);
  assert.equal(w.LS.rota(), 'cadastro/documentos', 'anexar não muda de tela nem envia o cadastro');
  assert.equal(registro.status, D.ST.APROV, 'o perfil continua aberto para edição');
  assert.equal(registro.d.doc_oab, 'doc-teste.pdf');
  assert.equal(registro.docs, undefined);
  assert.equal(w.document.getElementById('modal').hidden, true);

  // Com o pop-up de anexo aberto, o botão de avançar da página não dispara o envio.
  clicar('up-anexar', '[data-f="doc_rg_cpf"]');
  assert.equal(w.document.getElementById('modal').hidden, false);
  clicar('avancar');
  await telaPronta();
  assert.equal(api.obter(id).status, D.ST.APROV);
  assert.equal(w.LS.rota(), 'cadastro/documentos');
  clicar('mfechar');
  await telaPronta();
  assert.equal(w.document.getElementById('modal').hidden, true);
});

// ---------- grade ADM de Advogados (pedido do Roberto, 16/12/2026) ----------
test('grade ADM: abas com Contrato enviado, busca abaixo do título, colunas ID e OAB, agrupada por status e FIFO', t => {
  const { w } = modulo(t, '#/advogados');
  w.LS.render();
  const doc = w.document;
  const abas = [...doc.querySelectorAll('.hub-card .abas button')].map(b => b.firstChild.textContent.trim());
  assert.deepEqual(abas, ['Todos', 'Preenchendo', 'Pendentes', 'Contrato enviado', 'Cadastrados', 'Recusados']);
  assert.equal(doc.querySelector('.g-desc'), null, 'sem o texto explicativo do grid');
  const busca = doc.querySelector('.g-busca-linha .g-busca');
  assert.ok(busca, 'busca em linha própria');
  assert.ok(busca.compareDocumentPosition(doc.querySelector('.hub-card .abas')) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'busca antes das abas');
  assert.ok(doc.querySelector('.g-titulo').compareDocumentPosition(busca) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'busca depois do título');
  const colunas = [...doc.querySelectorAll('table.gadv thead th')].map(th => th.textContent.trim());
  assert.deepEqual(colunas, ['ID', 'Nome', 'Indicado por', 'Etapa do fluxo', 'OAB', 'Status', 'Ações']);
  const linhas = [...doc.querySelectorAll('table.gadv tbody tr')];
  // 16/12/2026: agrupada por status (ordem do fluxo) e, dentro do status, o cadastro mais antigo primeiro.
  const st = Object.values(w.AdvogadosDados.ST);
  // 22/12/2026: quem ainda preenche o perfil (sem correção pedida) fica em Preenchendo, no fim da lista.
  const grupos = ['pendentes', 'contrato', 'cadastrados', 'recusados', 'preenchendo'];
  const grupoDe = r => grupos.indexOf(r.status === 'CONTRATO ENVIADO' ? 'contrato' : r.status === w.AdvogadosDados.ST.APROV && !r.falta ? 'preenchendo' : w.ApiAdvogados.grupoCadastro(r));
  const regs = linhas.map(tr => w.ApiAdvogados.obter(tr.querySelector('.cod').textContent.trim()));
  const num = r => Number(r.id.replace(/\D/g, ''));
  // FIFO pela data de cadastro (17/12/2026); empate, pelo código.
  const data = r => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(r.criado || '');
    return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : Infinity;
  };
  for (let i = 1; i < regs.length; i++) {
    const a = regs[i - 1];
    const b = regs[i];
    const ordem = grupoDe(a) - grupoDe(b) || st.indexOf(a.status) - st.indexOf(b.status) || (data(a) - data(b) || num(a) - num(b));
    assert.ok(ordem < 0, a.id + ' antes de ' + b.id);
  }
  for (const tr of linhas) {
    const celulas = tr.querySelectorAll('td');
    assert.match(celulas[2].textContent, /Em construção/);
    const oab = celulas[4].querySelectorAll('small');
    assert.equal(oab.length, 2, 'situação da OAB na linha de baixo');
    assert.match(oab[0].textContent, /^OAB\/[A-Z]{2} · CNA$/);
  }
  assert.equal(doc.querySelectorAll('[data-act="adv-liberar"], [data-acao="adv-liberar"]').length, 0, 'sem Liberar');
});

test('Zap e Consultar OAB sem os textos removidos', t => {
  const { w } = modulo(t, '#/advogados');
  w.LS.render();
  w.document.querySelector('table.gadv [data-act="adv-zap"]').click();
  assert.doesNotMatch(w.document.getElementById('modal').textContent, /Abre o WhatsApp com uma mensagem pronta/);
  w.LS.fecharModal();
  const oab = w.document.querySelector('table.gadv [data-act="adv-oab"]');
  if (oab) {
    oab.click();
    assert.doesNotMatch(w.document.getElementById('modal').textContent, /Carteira da OAB · O advogado envia/);
  }
});

test('ficha: contrato de até 10 linhas no lugar de Liberar, aba Contrato enviado e assinatura registrada pela ADM', async t => {
  const { w, api, D } = modulo(t, '#/advogados');
  w.scrollTo = () => {};
  const A = api.acoes;
  const id = 'ADV-0109';
  const docs = Object.fromEntries(A.docsEnviados(api.obter(id)).map(f => [f.id, { st: 'ok' }]));
  assert.equal(A.conferirDocumentos(id, docs), null);
  if (!A.oabOk(api.obter(id))) await A.registrarOAB(id, { sit: 'REGULAR', conf: true });
  assert.equal(api.obter(id).status, D.ST.COMPLETO);
  w.LS.ir('advogados/ficha/' + id);
  w.LS.render();
  const campo = w.document.getElementById('adv_contrato_' + id);
  assert.ok(campo, 'campo do contrato na ficha');
  assert.equal(campo.getAttribute('rows'), '10');
  assert.doesNotMatch(w.document.querySelector('.adv-contrato').textContent, /Contratos de Assinatura Digital/);
  campo.value = 'Contrato de parceria fictício para teste.';
  w.document.querySelector('[data-act="adv-contrato-gerar"][data-id="' + id + '"]').click();
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.equal(api.obter(id).status, D.ST.CONTRATO);
  w.LS.render();
  const codigos = [...w.document.querySelectorAll('table.gadv tbody .cod')].map(c => c.textContent.trim());
  assert.deepEqual(codigos, [id]);
  assert.match(w.document.querySelector('.hub-card .abas button.on').textContent, /Contrato enviado/);
  // Na ficha, o contrato gerado fica para leitura e a ADM registra a assinatura.
  w.LS.ir('advogados/ficha/' + id);
  w.LS.render();
  w.document.querySelector('[data-act="adv-contrato-assinar"][data-id="' + id + '"]').click();
  w.document.querySelector('#modal [data-act="mbotao"][data-i="0"]').click();
  assert.equal(api.obter(id).status, D.ST.ATIVO);
});

test('Gerar contrato explica o motivo certo para advogado ativo, recusado ou com perfil incompleto (17/12/2026)', t => {
  const { w, api, D } = modulo(t, '#/advogados');
  w.LS.render();
  const botao = st => {
    const r = api.lista().find(x => x.status === st);
    return r && w.document.querySelector('[data-acao="adv-gerar-contrato"][data-id="' + r.id + '"]');
  };
  assert.match(botao(D.ST.ATIVO).dataset.motivo, /já é parceiro ativo/);
  assert.match(botao(D.ST.APROV).dataset.motivo, /completar as nove etapas/);
  const recusado = botao(D.ST.REC) || botao(D.ST.NAOREN);
  assert.match(recusado.dataset.motivo, /recusado ou encerrado/);
});
