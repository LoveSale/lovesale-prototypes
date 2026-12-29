/* Suporte na área de trabalho (19/12/2026): página própria com o fluxo em passos na tela (opções em cima, assunto e mensagem embaixo),
   Meus pedidos (um bloco por atendimento), detalhe com RESPOSTAS e HISTÓRICO, e integração com a ADM (app/suporte/).
   Dados fictícios. Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = ms => new Promise(r => setTimeout(r, ms));
const CHAVE = 'lovesale_previa_suporte_v1';
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));

function pagina(rel, gravado = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
  Object.entries(gravado).forEach(([k, v]) => dom.window.localStorage.setItem(k, v));
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}
async function abrirSuporte(reg = 'ADV-0105') {
  const w = pagina('app/dashboard/advogados/index.html');
  const r = w.ApiAdvogados.obter(reg);
  w.ApiAdvogados.st.gravar('sessao', { email: r.d.email, reg });
  w.LS.ir('suporte');
  await espera(20);
  return w;
}
const digitar = (w, id, valor) => {
  const campo = w.document.getElementById(id);
  campo.value = valor;
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const clicar = (w, seletor) => {
  const el = w.document.querySelector(seletor);
  assert.ok(el, 'existe ' + seletor);
  el.click();
};
// Abre o módulo Suporte da ADM (app/suporte/) com o mesmo localStorage do usuário (a prévia é um navegador só).
async function abrirAdm(estadoJson) {
  const arquivo = path.join(raiz, 'app/suporte/index.html');
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/app/suporte/index.html#/adm', runScripts: 'outside-only', virtualConsole: vc });
  const w = dom.window;
  abertas.push(w);
  w.localStorage.setItem(CHAVE, estadoJson);
  w.localStorage.setItem('lovesale_previa_adm_entrada_v1', JSON.stringify({ ate: Date.now() + 600000, erros: 0 }));
  w.scrollTo = () => {};
  Object.defineProperty(w.document, 'currentScript', { configurable: true, get: () => ({ src: 'http://localhost/app/suporte/js/1-dados.js' }) });
  w.fetch = () => Promise.reject(new Error('sem rede'));
  // const/let de um eval não valem no outro: os arquivos rodam juntos, como no navegador (mesmo escopo global de scripts).
  w.eval(['../../lib/mensagens-codigos.js', '../../lib/api/suporte-area.js', 'js/mensagens.js', 'js/1-dados.js', 'js/2-telas.js', 'js/3-adm.js', 'js/4-testes.js', 'js/5-app.js'].map(rel => fs.readFileSync(path.join(raiz, 'app/suporte', rel), 'utf8')).join(String.fromCharCode(10) + ';' + String.fromCharCode(10)) + ';window.__adm = { estado: () => S, pedido, rasc };');
  await espera(30);
  return { w, erros };
}
async function admResponde(w, hash, campo, resposta, botao, id) {
  w.location.hash = hash;
  await espera(30);
  w.__adm.rasc(campo).resposta = resposta;
  if (botao === 'enviar-t8') w.__adm.rasc(campo).status = 'Respondido';
  w.document.querySelector('[data-act="' + botao + '"][data-id="' + id + '"]').click();
  await espera(30);
}

test('SUPORTE em Minhas Mensagens abre a página dentro da área de trabalho, sem ir para app/suporte', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const r = w.ApiAdvogados.obter('ADV-0105');
  w.ApiAdvogados.st.gravar('sessao', { email: r.d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  // O botão do suporte fica no pé das conversas com a rede (22/12/2026).
  w.document.querySelector('li .chat-contato[data-v="Jurídico"]').click();
  const botao = w.document.querySelector('[data-act="tm-suporte"]');
  assert.equal(botao.tagName, 'BUTTON', 'não é mais um link para a prévia');
  assert.ok(!w.document.querySelector('a[href*="app/suporte"]'), 'nenhum link para app/suporte/index.html');
  botao.click();
  await espera(20);
  assert.equal(w.LS.rota(), 'suporte');
  assert.ok(w.document.querySelector('#app .sa-layout'));
  assert.equal(w.document.querySelectorAll('[data-act="sa-tipo"]').length, 4, 'os 4 atendimentos');
  clicar(w, '[data-act="sa-voltar"]');
  await espera(20);
  assert.equal(w.LS.rota(), 'todas-mensagens', 'Voltar retorna a Minhas Mensagens');
  // Aberto pelo cartão da área, o Voltar leva para a área (26/12/2026).
  w.LS.ir('area');
  await espera(20);
  clicar(w, '.area-card[data-v="suporte"]');
  await espera(20);
  assert.equal(w.LS.rota(), 'suporte');
  clicar(w, '[data-act="sa-voltar"]');
  await espera(20);
  assert.equal(w.LS.rota(), 'area', 'Voltar retorna à área de trabalho');
});

test('Tela de envio: faixa só com Meus pedidos, opções em cima e assunto + descrição embaixo', async () => {
  const w = await abrirSuporte();
  const d = w.document;
  assert.match(d.querySelector('.tm-faixa').textContent, /SUPORTE LOVE SALE/);
  assert.ok(d.querySelector('.tm-faixa [data-act="sa-meus"]'));
  assert.ok(!d.querySelector('.tm-faixa [data-act="sa-novo"]'), 'no formulário não há Novo pedido');
  const passo1 = d.querySelectorAll('.sa-cartao-cab')[0];
  const passo2 = d.querySelectorAll('.sa-cartao-cab')[1];
  assert.match(passo1.textContent, /Passo 1 · Opções/);
  assert.match(passo2.textContent, /Passo 2 · Pedido/);
  const chip = d.querySelector('[data-act="sa-opcao"]');
  const assunto = d.getElementById('sa-assunto');
  assert.ok(chip.compareDocumentPosition(assunto) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'opções vêm antes do assunto');
  assert.ok(d.getElementById('sa-texto') && d.querySelector('[data-act="sa-limpar"]') && d.querySelector('[data-act="sa-enviar"]'));
  assert.deepEqual([...d.querySelectorAll('[data-act="sa-opcao"]')].map(b => b.dataset.v), ['E-mail', 'Área de trabalho'], 'líder sem Zap');
  for (const tipo of ['lider', 'tecnico', 'ouvidoria']) {
    clicar(w, '[data-act="sa-tipo"][data-v="' + tipo + '"]');
    await espera(10);
    assert.ok(d.getElementById('sa-arquivo'), tipo + ' tem Anexar documento');
    assert.ok(d.getElementById('modal').hidden, 'escolher o atendimento não abre pop-up');
  }
});

test('Fluxo completo nos 4 atendimentos: validação, envio, pop-up com protocolo e Meus pedidos em blocos separados', async () => {
  const w = await abrirSuporte();
  const d = w.document;
  const casos = [
    ['lider', 'E-mail', /Protocolo P-\d{4}/],
    ['tecnico', 'Propostas', /Protocolo SUP-\d{4}/],
    ['sugestao', 'App', /Protocolo P-\d{4}/],
    ['ouvidoria', 'E-mail', /Protocolo P-\d{4}/]
  ];
  for (const [tipo, opcao, protocolo] of casos) {
    clicar(w, '[data-act="sa-tipo"][data-v="' + tipo + '"]');
    await espera(10);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /opção/i, tipo + ': exige a opção');
    clicar(w, '[data-act="sa-opcao"][data-v="' + opcao + '"]');
    await espera(10);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /assunto/i);
    digitar(w, 'sa-assunto', 'Assunto ' + tipo);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /descrição/i);
    digitar(w, 'sa-texto', 'Texto do pedido ' + tipo);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(20);
    const modal = d.getElementById('modal');
    assert.equal(modal.hidden, false, tipo + ': pop-up de mensagem enviada');
    assert.match(modal.textContent, protocolo);
    modal.querySelector('.lsm-carta-btn').click();
    await espera(10);
    clicar(w, '[data-act="sa-novo"]');
    await espera(10);
  }
  clicar(w, '[data-act="sa-meus"]');
  await espera(10);
  const blocos = [...d.querySelectorAll('.sa-bloco')];
  assert.equal(blocos.length, 4, 'um bloco por atendimento, cada um na sua linha');
  assert.match(blocos[0].querySelector('h3').textContent, /LÍDER DE VENDAS/);
  assert.match(blocos[1].querySelector('h3').textContent, /SUPORTE TÉCNICO/);
  assert.match(blocos[2].querySelector('h3').textContent, /SUGESTÕES/);
  assert.match(blocos[3].querySelector('h3').textContent, /DENÚNCIAS|DENÚNCIA/);
  assert.equal(blocos[1].querySelector('thead th').textContent, 'Protocolo');
  assert.equal(blocos[2].querySelector('thead th').textContent, 'Data');
  blocos.forEach(b => assert.equal(b.querySelectorAll('tbody tr').length, 1));
  const denuncia = w.ApiSuporteArea.listar('advogados', 'ADV-0105').find(p => p.tipo === 'ouvidoria');
  assert.ok(!JSON.stringify(denuncia.historico).includes('Helena'), 'denúncia sem o nome no histórico');
});

test('Falha ao gravar: não mostra "enviada", mostra o erro e preserva o texto digitado', async () => {
  const w = await abrirSuporte();
  const d = w.document;
  clicar(w, '[data-act="sa-opcao"][data-v="E-mail"]');
  await espera(10);
  digitar(w, 'sa-assunto', 'Assunto importante');
  digitar(w, 'sa-texto', 'Texto que não pode se perder');
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) {
    if (k === CHAVE) throw new Error('QuotaExceededError');
    return original.call(this, k, v);
  };
  clicar(w, '[data-act="sa-enviar"]');
  await espera(20);
  w.Storage.prototype.setItem = original;
  assert.equal(d.getElementById('modal').hidden, true, 'nenhum pop-up de enviada');
  assert.match(d.querySelector('.sa-cartao .erro').textContent, /Nada foi enviado/);
  assert.equal(d.getElementById('sa-assunto').value, 'Assunto importante');
  assert.equal(d.getElementById('sa-texto').value, 'Texto que não pode se perder');
  assert.equal(w.ApiSuporteArea.listar('advogados', 'ADV-0105').length, 0, 'nada registrado');
  clicar(w, '[data-act="sa-enviar"]');
  await espera(20);
  assert.equal(w.ApiSuporteArea.listar('advogados', 'ADV-0105').length, 1, 'nova tentativa funciona');
});

test('Anexos: suporte técnico só print (imagem); líder e denúncia aceitam documento; limites', () => {
  const A = pagina('app/dashboard/advogados/index.html').ApiSuporteArea;
  const png = { name: 'tela.png', size: 1000, type: 'image/png' };
  const pdf = { name: 'prova.pdf', size: 1000, type: 'application/pdf' };
  assert.equal(A.validarAnexos('tecnico', [png, pdf]).aceitos.length, 1);
  assert.match(A.validarAnexos('tecnico', [pdf]).recusados[0], /só imagem/);
  assert.equal(A.validarAnexos('ouvidoria', [png, pdf]).aceitos.length, 2);
  assert.match(A.validarAnexos('tecnico', [{ ...png, size: 6 * 1024 * 1024 }]).recusados[0], /maior que 5 MB/);
  assert.equal(A.validarAnexos('lider', [png, pdf]).aceitos.length, 2);
  assert.match(A.validarAnexos('sugestao', [png]).recusados[0], /não leva anexo/);
  assert.match(A.validarAnexos('ouvidoria', [png], [png, png, png]).recusados[0], /limite/);
});

test('Integração com a ADM: líder, T.I., gestor e ouvidoria recebem, respondem e o usuário vê, lê e resolve', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const enviar = (tipo, opcao) => A.enviar('advogados', 'ADV-0105', { tipo, opcao, assunto: 'Assunto ' + tipo, texto: 'Texto ' + tipo, nome: 'Helena' }).pedido;
  const pl = enviar('lider', 'E-mail');
  const pt = enviar('tecnico', 'Cadastre-se');
  const ps = enviar('sugestao', 'Regras');
  const po = enviar('ouvidoria', 'Zap');
  assert.match(pt.protocolo, /^SUP-\d{4}$/);

  const { w: adm, erros } = await abrirAdm(w.localStorage.getItem(CHAVE));
  assert.deepEqual(erros.filter(e => !/Not implemented/i.test(e)), []);
  // A ADM enxerga os 4 pedidos nos grids certos (perfil principal gestor).
  for (const [hash, p] of [['#/adm/lider', pl], ['#/adm/ti', pt], ['#/adm/sugestoes', ps], ['#/adm/ouvidoria', po]]) {
    adm.location.hash = hash;
    await espera(30);
    assert.ok(adm.document.getElementById('app').textContent.includes('Helena') || hash === '#/adm/ouvidoria' || hash === '#/adm/ti', hash + ' lista o usuário');
    assert.ok(adm.__adm.estado().pedidos.some(x => x.id === p.id), p.id + ' no estado da ADM');
  }
  adm.location.hash = '#/adm/ouvidoria';
  await espera(30);
  assert.ok(adm.document.getElementById('app').textContent.includes('(sigiloso)'), 'ouvidoria mostra (sigiloso)');
  assert.ok(!adm.document.getElementById('app').textContent.includes('Helena'));

  await admResponde(adm, '#/adm/t6/' + pl.id, 't6-' + pl.id, 'Resposta do líder/ADM.', 'enviar-t6', pl.id);
  await admResponde(adm, '#/adm/t8/' + pt.id, 't8-' + pt.id, 'Resposta da T.I.', 'enviar-t8', pt.id);
  await admResponde(adm, '#/adm/resp/' + ps.id, 'rg-' + ps.id, 'Resposta do gestor.', 'enviar-rg', ps.id);
  await admResponde(adm, '#/adm/resp/' + po.id, 'rg-' + po.id, 'Resposta da ouvidoria.', 'enviar-rg', po.id);

  // De volta ao usuário: respostas novas, detalhe com RESPOSTAS e HISTÓRICO, Resolveu? SIM / NÃO.
  w.localStorage.setItem(CHAVE, adm.localStorage.getItem(CHAVE));
  assert.equal(A.naoLidas('advogados', 'ADV-0105'), 4);
  clicar(w, '[data-act="sa-meus"]');
  await espera(10);
  assert.equal(w.document.querySelectorAll('.sa-bloco .selo.s-vermelho').length, 4, '4 "resposta nova"');
  assert.match(w.document.querySelector('.tm-faixa').textContent, /4 respostas novas/);
  // Destaque (21/12/2026): linha respondida em destaque, selo na coluna Status e botão Meus pedidos com contador.
  assert.equal(w.document.querySelectorAll('.sa-grade tr.sa-nova .sa-c-status .sa-selo-nova').length, 4);
  assert.equal(w.document.querySelector('.tm-lado-alerta[data-act="sa-meus"] .tm-lado-num').textContent, '4');
  clicar(w, '.sa-bloco [data-act="sa-abrir"][data-id="' + pt.id + '"]');
  await espera(10);
  const det = w.document.querySelector('.sa-main').textContent;
  assert.match(det, /Respostas/);
  assert.match(det, /Resposta da T\.I\./);
  assert.match(det, /Histórico/);
  assert.match(det, /Resolveu\?/);
  assert.equal(A.naoLidas('advogados', 'ADV-0105'), 3, 'abrir o detalhe marca a resposta como vista');
  clicar(w, '.sa-main [data-act="sa-resolveu"][data-sim="1"]');
  await espera(10);
  assert.equal(A.obter('advogados', 'ADV-0105', pt.id).status, 'FECHADO');
  clicar(w, '[data-act="sa-meus"]');
  await espera(10);
  clicar(w, '.sa-bloco [data-act="sa-resolveu"][data-id="' + pl.id + '|0"]');
  await espera(10);
  const reaberto = A.obter('advogados', 'ADV-0105', pl.id);
  assert.equal(reaberto.status, 'ABERTO');
  assert.equal(reaberto.reaberto, 1);
  // A ADM vê o pedido reaberto e o histórico completo.
  const { w: adm2 } = await abrirAdm(w.localStorage.getItem(CHAVE));
  assert.ok(adm2.__adm.pedido(pl.id).historico.some(h => /NÃO/.test(h.acao)));
  assert.ok(adm2.__adm.estado().avisos.some(a => a.codigo === 'SU-10' && a.pedido_id === pt.id), 'aviso SU-10 gerado pela resposta');
});

test('Isolamento: outro usuário não vê os pedidos; sem resposta não há Resolveu?', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const p = A.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'a', texto: 'b', nome: 'Helena' }).pedido;
  assert.equal(A.listar('advogados', 'ADV-0104').length, 0);
  assert.equal(A.obter('advogados', 'ADV-0104', p.id), null);
  assert.ok(A.resolveu('advogados', 'ADV-0105', p.id, true).erro, 'sem resposta não resolve');
  assert.ok(A.resolveu('advogados', 'ADV-0104', p.id, true).erro, 'outro usuário não resolve');
});

test('Design Kit: sem hex, <dialog>, base64 ou CJK nos arquivos novos', () => {
  for (const rel of ['lib/api/suporte-area.js', 'lib/kit/ls-suporte-area.js', 'styles/kit/componentes/suporte-area.css']) {
    const t = ler(rel);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(t), rel + ' sem hex');
    assert.ok(!/<dialog/i.test(t), rel + ' sem <dialog>');
    assert.ok(!/base64/i.test(t), rel + ' sem base64');
    assert.ok(!/[぀-ヿ㐀-鿿가-힯]/.test(t), rel + ' sem CJK');
  }
  assert.ok(fs.existsSync(path.join(raiz, 'app/suporte/index.html')), 'a pasta app/suporte/ continua no repositório');
});

test('Área de trabalho para quem só fez o Básico: as 8 roles mostram Minha rotina e o atalho Continuar cadastro', async () => {
  const ROTINA = ['Agenda pessoal', 'Contas a pagar', 'Indicações', 'Reunião'];
  for (const modulo of ['administradoras', 'advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres', 'locatarios']) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    const ns = w.LS.app.modulo.ns;
    const email = 'basico.exemplo@example.invalid';
    w.localStorage.setItem(ns + ':contas', JSON.stringify({ [email]: { h: 'x', erros: 0 } }));
    w.localStorage.setItem(ns + ':sessao', JSON.stringify({ email }));
    w.LS.ir('area');
    await espera(30);
    const titulos = [...w.document.querySelectorAll('.area-grade.rotina .area-card strong')].map(s => s.textContent);
    ROTINA.forEach(t => assert.ok(titulos.includes(t), modulo + ' mostra ' + t));
    assert.ok(w.document.querySelector('.area-conteudo [data-act="ir"][data-v="cadastro"]'), modulo + ' tem Continuar cadastro');
    assert.ok(!w.document.querySelector('.area-card[data-v="mensagens"]'), modulo + ' sem Minhas mensagens antes do cadastro');
    w.document.querySelector('.area-conteudo [data-act="ir"][data-v="cadastro"]').click();
    await espera(30);
    assert.ok(w.document.querySelector('.card.form'), modulo + ': Continuar cadastro abre o formulário');
  }
});

test('SUPORTE também aparece para quem criou a conta e ainda preenche o cadastro (26/12/2026)', async () => {
  for (const [modulo, api] of [['advogados', 'ApiAdvogados'], ['fotografos', 'ApiFotografos']]) {
    const w = pagina('app/dashboard/' + modulo + '/index.html');
    const email = 'preenchendo.exemplo@example.invalid';
    await w[api].criarConta(email, 'LoveSaleTeste123!');
    w[api].st.gravar('sessao', { email });
    w.LS.ir('area');
    await espera(30);
    clicar(w, '.area-card[data-v="suporte"]');
    await espera(30);
    assert.ok(w.document.querySelector('#app .sa-layout'), modulo + ' abre o Suporte');
  }
});

test('Líder de vendas sem líder vinculado: o texto diz que vai à ADM e o pedido é visível ao principal gestor', async () => {
  const w = await abrirSuporte();
  const botao = w.document.querySelector('[data-act="sa-tipo"][data-v="lider"]');
  assert.match(botao.textContent, /sem líder vinculado: vai à ADM/);
  assert.match(w.document.querySelector('.sa-cartao-corpo .inp-trav').textContent, /Sem líder cadastrado: o pedido vai à ADM/);
  clicar(w, '[data-act="sa-opcao"][data-v="E-mail"]');
  digitar(w, 'sa-assunto', 'Dúvida');
  digitar(w, 'sa-texto', 'Pergunta ao líder');
  clicar(w, '[data-act="sa-enviar"]');
  await espera(20);
  assert.match(w.document.getElementById('modal').textContent, /não tem líder vinculado, então ele foi para a ADM/);
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  adm.location.hash = '#/adm/lider';
  await espera(30);
  assert.ok(adm.document.getElementById('app').textContent.includes('Dúvida') || adm.document.getElementById('app').textContent.includes('Pergunta ao líder'));
});

test('Denúncia: o texto diz quem vê a identidade (só o principal gestor) e o histórico fica sigiloso', async () => {
  const w = await abrirSuporte();
  clicar(w, '[data-act="sa-tipo"][data-v="ouvidoria"]');
  await espera(10);
  assert.match(w.document.querySelector('.sa-nota').textContent, /só o principal gestor vê quem enviou/);
  clicar(w, '[data-act="sa-opcao"][data-v="Zap"]');
  digitar(w, 'sa-assunto', 'Conduta');
  digitar(w, 'sa-texto', 'Relato da denúncia');
  clicar(w, '[data-act="sa-enviar"]');
  await espera(20);
  assert.match(w.document.getElementById('modal').textContent, /Só o principal gestor vê a sua identidade/);
  const p = w.ApiSuporteArea.listar('advogados', 'ADV-0105')[0];
  assert.ok(!JSON.stringify(p.historico).includes('Helena'));
});

test('Migração: pedidos da primeira versão (ls-suporte-area-v1) aparecem em Meus pedidos, sem apagar a chave antiga e sem duplicar', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const antigo = [
    { id: 'SUP-0002', tipo: 'tecnico', opcao: 'Locação', assunto: 'Antigo técnico', texto: 'Texto técnico antigo', destino: 'T.I.', sigilo: false, de: 'Helena', em: Date.now() - 5000, quando: '19/12/2026 10:00', status: 'ABERTO' },
    { id: 'SUP-0001', tipo: 'ouvidoria', opcao: 'Zap', assunto: 'Antiga denúncia', texto: 'Relato antigo', destino: 'Principal gestor', sigilo: true, de: '', em: Date.now() - 9000, quando: '19/12/2026 09:00', status: 'NOVA' }
  ];
  w.localStorage.setItem('ls-suporte-area-v1:pedidos:advogados:ADV-0105', JSON.stringify(antigo));
  const A = w.ApiSuporteArea;
  const lista = A.listar('advogados', 'ADV-0105');
  assert.equal(lista.length, 2, 'os dois pedidos antigos aparecem');
  assert.ok(lista.some(p => p.tipo === 'tecnico' && /^SUP-\d{4}$/.test(p.protocolo) && p.campos.assunto === 'Antigo técnico'));
  assert.ok(lista.some(p => p.tipo === 'ouvidoria' && p.campos.relato === 'Relato antigo'));
  assert.equal(A.listar('advogados', 'ADV-0105').length, 2, 'ler de novo não duplica');
  assert.ok(w.localStorage.getItem('ls-suporte-area-v1:pedidos:advogados:ADV-0105'), 'a chave antiga continua intacta');
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  assert.equal(adm.__adm.estado().pedidos.length, 2, 'a ADM também vê os pedidos migrados');
});

test('Corretores com o Básico enviado (status convidado) também abre Minha rotina em #/area', async () => {
  const w = pagina('app/dashboard/corretores/index.html');
  const ns = w.LS.app.modulo.ns;
  const email = 'corretor.basico@example.invalid';
  w.localStorage.setItem(ns + ':contas', JSON.stringify({ [email]: { h: 'x', erros: 0 } }));
  w.localStorage.setItem(ns + ':cadastros', JSON.stringify([{ id: 'CRT-9001', status: 'convidado', d: { email, nome: 'Corretor Exemplo' } }]));
  w.localStorage.setItem(ns + ':sessao', JSON.stringify({ email, reg: 'CRT-9001' }));
  w.LS.ir('area');
  await espera(30);
  const titulos = [...w.document.querySelectorAll('.area-grade.rotina .area-card strong')].map(s => s.textContent);
  ['Agenda pessoal', 'Contas a pagar', 'Indicações', 'Reunião'].forEach(t => assert.ok(titulos.includes(t), 'mostra ' + t));
  assert.match(w.document.querySelector('.topo').textContent, /Corretor(?!es)/);
  assert.ok(w.document.querySelector('.area-conteudo [data-act="ir"][data-v="cadastro"]'));
});

test('Migração: denúncia antiga com status ABERTO vira NOVA e a ADM consegue responder; falha de cota não duplica', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  w.localStorage.setItem('ls-suporte-area-v1:pedidos:advogados:ADV-0105', JSON.stringify([
    { id: 'SUP-0001', tipo: 'ouvidoria', opcao: 'Zap', assunto: 'Denúncia antiga', texto: 'Relato antigo', destino: 'Principal gestor', sigilo: true, de: '', em: Date.now() - 9000, quando: '19/12/2026 09:00', status: 'ABERTO' }
  ]));
  const A = w.ApiSuporteArea;
  // 1) Cota estourada na gravação: nada é gravado e nada duplica (a migração espera a gravação voltar).
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) {
    if (k === CHAVE) throw new Error('QuotaExceededError');
    return original.call(this, k, v);
  };
  assert.ok(A.listar('advogados', 'ADV-0105').length <= 1);
  assert.ok(A.listar('advogados', 'ADV-0105').length <= 1, 'leituras seguidas não duplicam');
  w.Storage.prototype.setItem = original;
  // 2) Gravação volta: migra uma vez só, com o marcador dentro do próprio estado.
  assert.equal(A.listar('advogados', 'ADV-0105').length, 1);
  assert.equal(A.listar('advogados', 'ADV-0105').length, 1);
  assert.equal(JSON.parse(w.localStorage.getItem(CHAVE)).migrado_v2, true);
  const p = A.listar('advogados', 'ADV-0105')[0];
  assert.equal(p.status, 'NOVA');
  // 3) A ADM abre a ficha da ouvidoria com campo e botão de resposta.
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  adm.location.hash = '#/adm/resp/' + p.id;
  await espera(30);
  assert.ok(adm.document.getElementById('app').querySelector('textarea'), 'campo de resposta');
  assert.ok(adm.document.querySelector('[data-act="enviar-rg"]'), 'botão ENVIAR RESPOSTA');
});

test('Base já migrada com denúncia e sugestão em ABERTO: a leitura regulariza para NOVA e a ADM aceita resposta', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const A = w.ApiSuporteArea;
  const den = A.enviar('advogados', 'ADV-0105', { tipo: 'ouvidoria', opcao: 'Zap', assunto: 'Den', texto: 'Relato', nome: 'Helena' }).pedido;
  const sug = A.enviar('advogados', 'ADV-0105', { tipo: 'sugestao', opcao: 'App', assunto: 'Sug', texto: 'Ideia', nome: 'Helena' }).pedido;
  // Simula a base importada antes da correção: marcador já gravado e status ABERTO.
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.migrado_v2 = true;
  S.pedidos.forEach(p => { p.status = 'ABERTO'; });
  w.localStorage.setItem(CHAVE, JSON.stringify(S));
  assert.equal(A.listar('advogados', 'ADV-0105').map(p => p.status).join(), 'NOVA,NOVA');
  assert.equal(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos.find(p => p.id === den.id).status, 'NOVA', 'gravado de volta');
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  for (const p of [den, sug]) {
    adm.location.hash = '#/adm/resp/' + p.id;
    await espera(30);
    assert.ok(adm.document.querySelector('[data-act="enviar-rg"]'), p.tipo + ' aceita resposta');
  }
});

test('A ADM abre primeiro: base já migrada com denúncia e sugestão em ABERTO é regularizada ao carregar e aceita resposta', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const A = w.ApiSuporteArea;
  const den = A.enviar('advogados', 'ADV-0105', { tipo: 'ouvidoria', opcao: 'Zap', assunto: 'Den', texto: 'Relato', nome: 'Helena' }).pedido;
  const sug = A.enviar('advogados', 'ADV-0105', { tipo: 'sugestao', opcao: 'App', assunto: 'Sug', texto: 'Ideia', nome: 'Helena' }).pedido;
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.migrado_v2 = true;
  S.pedidos.forEach(p => { p.status = 'ABERTO'; });
  // O usuário NÃO abre a tela: a ADM carrega direto o estado gravado.
  const { w: adm } = await abrirAdm(JSON.stringify(S));
  assert.equal(adm.__adm.estado().pedidos.map(p => p.status).join(), 'NOVA,NOVA');
  for (const p of [den, sug]) {
    adm.location.hash = '#/adm/resp/' + p.id;
    await espera(30);
    assert.ok(adm.document.querySelector('[data-act="enviar-rg"]'), p.tipo + ' aceita resposta pela ADM');
  }
});

// ---------- 24/12/2026 ----------
test('Nome do módulo com problemas técnicos: as opções são os módulos do menu e das ferramentas da homepage, mais Outro', () => {
  const A = pagina('app/dashboard/advogados/index.html').ApiSuporteArea;
  const doc = new JSDOM(ler('index.html')).window.document;
  const limpo = e => e.textContent.replace(/\s+/g, ' ').trim();
  const menu = [...doc.querySelectorAll('.landing-nav .nav-link')].map(e => limpo(e.querySelector('span:last-child') || e)).filter(n => !/ADM|Mais informações/.test(n)); // atalho interno e abre-e-fecha do menu não são módulos
  const ferramentas = [...doc.querySelectorAll('[data-ferramenta]')].map(limpo);
  assert.deepEqual([...A.MODULOS_HOME].map(n => n.toLowerCase()).sort(), [...menu, 'Suporte', ...ferramentas].map(n => n.toLowerCase()).sort());
  assert.equal(new Set(A.MODULOS_HOME).size, A.MODULOS_HOME.length, 'sem repetição');
});

test('Outro e Outra: o campo de uma linha só aparece com a opção escolhida, é exigido e vai no pedido', async () => {
  const w = await abrirSuporte();
  const d = w.document;
  for (const [tipo, opcao, normal] of [['tecnico', 'Outro', 'Propostas'], ['sugestao', 'Outra', 'App']]) {
    clicar(w, '[data-act="sa-tipo"][data-v="' + tipo + '"]');
    await espera(10);
    assert.ok(!d.getElementById('sa-outro'), tipo + ': fechado no início');
    clicar(w, '[data-act="sa-opcao"][data-v="' + opcao + '"]');
    await espera(10);
    assert.equal(d.getElementById('sa-outro').tagName, 'INPUT');
    clicar(w, '[data-act="sa-opcao"][data-v="' + normal + '"]');
    await espera(10);
    assert.ok(!d.getElementById('sa-outro'), tipo + ': some ao trocar de opção');
    clicar(w, '[data-act="sa-opcao"][data-v="' + opcao + '"]');
    await espera(10);
    digitar(w, 'sa-assunto', 'Assunto ' + tipo);
    digitar(w, 'sa-texto', 'Texto ' + tipo);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(20);
    assert.equal(d.getElementById('modal').hidden, true, tipo + ': sem o texto não envia');
    digitar(w, 'sa-outro', 'Tela de exemplo');
    clicar(w, '[data-act="sa-enviar"]');
    await espera(20);
    assert.equal(d.getElementById('modal').hidden, false);
    d.querySelector('#modal .lsm-carta-btn').click();
    await espera(10);
    const p = w.ApiSuporteArea.listar('advogados', 'ADV-0105').find(x => x.tipo === tipo);
    assert.match(JSON.stringify(p.campos), new RegExp(opcao + ' · Tela de exemplo'));
    clicar(w, '[data-act="sa-novo"]');
    await espera(10);
  }
});

test('Meus suportes: botão na área de trabalho de todas as roles, e cada conta vê só os próprios pedidos', async () => {
  for (const modulo of ['administradoras', 'advogados', 'compradores', 'correspondentes', 'corretores', 'escreventes', 'fotografos', 'investidores', 'lideres', 'locatarios']) {
    const antes = pagina('app/dashboard/' + modulo + '/index.html');
    antes.eval(ler('prototipo/contas-demo.js'));
    const papel = antes.LS.contasDemo.PAPEIS.find(p => p.codigo === modulo);
    const id = typeof papel.demo === 'function' ? 'CMP-0001' : papel.demo;
    const api = antes['Api' + modulo[0].toUpperCase() + modulo.slice(1)];
    api.st.gravar('sessao', { email: api.obter(id).d?.email, reg: id, id });
    api.st.gravar('bem-vindo-' + id, true); // a carta de boas-vindas só aparece no primeiro acesso
    const w = pagina('app/dashboard/' + modulo + '/index.html', { ...antes.localStorage }); // a tela abre já com a conta, como no site
    antes.close();
    w.LS.ir('');
    w.LS.ir('todas-mensagens');
    w.LS.ir(modulo === 'compradores' ? 'c/' + id + '/area' : 'area');
    await espera(20);
    assert.ok(w.document.querySelector('.area-card[data-v$="meus-suportes"]'), modulo + ': Meus suportes na área de trabalho');
    w.document.querySelector('.area-card[data-v$="meus-suportes"]').click();
    await espera(20);
    assert.ok(w.document.querySelector('#app .sa-layout'), modulo + ': abre a lista dos próprios pedidos');
    w.close();
  }
  const w = await abrirSuporte('ADV-0105');
  w.ApiSuporteArea.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'Só da conta 0105', texto: 'b', nome: 'Helena' });
  w.LS.ir('area');
  await espera(20);
  clicar(w, '.area-card[data-v="meus-suportes"]');
  await espera(20);
  assert.equal(w.LS.rota(), 'meus-suportes');
  assert.match(w.document.getElementById('app').textContent, /Só da conta 0105/);
  const outro = w.ApiAdvogados.obter('ADV-0104');
  w.ApiAdvogados.st.gravar('sessao', { email: outro.d.email, reg: 'ADV-0104' });
  w.LS.ir('area');
  await espera(20);
  w.LS.ir('meus-suportes');
  await espera(20);
  assert.doesNotMatch(w.document.getElementById('app').textContent, /Só da conta 0105/);
});

test('Site e área de trabalho: sem as propostas de termo 1 e 3; o técnico mostra aparelho e versão no fim', async () => {
  const { w: site } = await abrirAdm('');
  site.location.hash = '#/tecnico';
  await espera(30);
  assert.doesNotMatch(ler('app/suporte/js/2-telas.js'), /Li e aceito[\s\S]{0,200}Termo [13]\b/);
  const w = await abrirSuporte();
  clicar(w, '[data-act="sa-tipo"][data-v="tecnico"]');
  await espera(10);
  const texto = w.document.querySelector('.sa-main').textContent;
  assert.ok(texto.indexOf('Modelo do celular') > texto.indexOf('Anexar'), 'depois do anexo');
});

test('Denúncia de condutas: sem o bloco do Termo 2, e um aceite esquecido no rascunho não vai no pedido', async () => {
  const { w } = await abrirAdm('');
  for (const rota of ['#/t2', '#/t3', '#/t4', '#/t5']) {
    w.location.hash = rota;
    await espera(30);
    assert.equal(w.document.querySelector('[name^="termo_"]'), null, rota);
    assert.doesNotMatch(w.document.getElementById('app').textContent, /LI E ACEITO|PROPOSTA · ainda|Boa-fé/, rota);
  }
  assert.match(w.document.getElementById('app').textContent, /Denúncia de condutas[\s\S]*Enviar mensagem/);
  assert.doesNotMatch(ler('app/suporte/js/2-telas.js'), /termo_/);
});

test('Administração Interna, Suporte: ordem, nomes e cartão só com ícone e título', () => {
  const fonte = ler('components/modulos-adm/modulos-adm.js');
  const nomes = [...fonte.matchAll(/grupo: 'suporte', nome: '([^']+)'/g)].map(m => m[1]);
  assert.equal(nomes[0], 'Protocolos atrasados (+48 h)', 'atrasados é o primeiro da fila (28/12/2026)');
  assert.equal(nomes[1], 'Falar com o líder');
  assert.equal(nomes[2], 'Problema técnico');
  assert.equal(nomes.at(-1), 'Visão geral');
  assert.match(ler('dashboard-adm/modulos-adm.js'), /compacto: proprio\.chave === 'suporte'/);
});

test('anexo do pedido: com o arquivo guardado vira botão que abre; sem ele, fica só o nome', async () => {
  const { w } = await abrirAdm('{}');
  w.__adm.rasc('t1').anexos = [{ nome: 'novo.pdf', tam: 1, tipo: 'application/pdf', ref: 'r1' }, { nome: 'antigo.pdf', tam: 1, tipo: 'application/pdf' }];
  w.location.hash = '#/t2';
  await espera(30);
  const botoes = [...w.document.querySelectorAll('[data-act="ver-anexo"]')];
  assert.deepEqual(botoes.map(b => [b.textContent, b.dataset.ref]), [['novo.pdf', 'r1']]);
  assert.match(w.document.body.textContent, /antigo\.pdf/);
  assert.equal(await w.ApiSuporteArea.guardarAnexo(new w.File(['x'], 'a.pdf')), '', 'navegador sem guardador: o pedido segue só com o nome');
  w.open = () => ({ close() {} });
  assert.equal(await w.ApiSuporteArea.abrirAnexo('r1', 'application/pdf'), false, 'arquivo que não está neste navegador');
});

test('Menu da ADM: clicar num item do grupo Suporte não troca o grupo aberto nem recria o menu', async () => {
  const { w } = await abrirAdm(null);
  const doc = w.document;
  Object.defineProperty(doc, 'currentScript', { configurable: true, get: () => ({ src: 'http://localhost/components/modulos-adm/modulos-adm.js' }) });
  w.eval(['components/modulos-adm/moldura-shim.js', 'dashboard-adm/moldura.js', 'components/modulos-adm/modulos-adm.js', 'components/modulos-adm/moldura-modulos.js'].map(ler).join('\n;\n'));
  const menu = doc.querySelector('.db-lateral');
  const marcado = () => [doc.querySelector('.db-cat.on')?.dataset.chave, doc.querySelector('.db-cat[open]')?.dataset.chave, doc.querySelector('.db-setor.on')?.dataset.v].join(' ');
  assert.equal(marcado(), 'suporte suporte suporte-visao-geral');
  for (const v of ['suporte-lider', 'suporte-ti', 'suporte-sugestoes', 'suporte-denuncias', 'suporte-atrasados', 'suporte-visao-geral', 'suporte-denuncias']) {
    doc.querySelector('.db-setor[data-v="' + v + '"]').click();
    await espera(30);
    assert.equal(marcado(), 'suporte suporte ' + v);
    assert.equal(doc.querySelector('.db-lateral'), menu, 'é o mesmo menu na tela');
  }
  // dos Atrasados para o protocolo do T.I. (link da tela, sem passar pelo menu): o grupo Suporte continua aberto
  w.sessionStorage.setItem('previa_suporte_origem_ti', 'setor');
  w.location.hash = '#/adm/t8/qualquer';
  await espera(30);
  assert.equal(marcado(), 'suporte suporte suporte-ti');
});

test('Sugestão respondida: RESOLVER leva a observação ao setor técnico, uma vez só (28/12/2026)', async () => {
  const w = await abrirSuporte();
  const ps = w.ApiSuporteArea.enviar('advogados', 'ADV-0105', { tipo: 'sugestao', opcao: 'Regras', assunto: 'Ideia', texto: 'Texto da ideia', nome: 'Helena' }).pedido;
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const $ = s => adm.document.querySelector(s);
  adm.location.hash = '#/adm/sugestoes'; await espera(30);
  assert.ok(!$('a[href="#/adm/resolver/' + ps.id + '"]'), 'sem resposta não há Resolver');
  await admResponde(adm, '#/adm/resp/' + ps.id, 'rg-' + ps.id, 'Vamos fazer.', 'enviar-rg', ps.id);
  adm.location.hash = '#/adm/sugestoes'; await espera(30);
  assert.ok($('a[href="#/adm/resolver/' + ps.id + '"]'), 'respondida mostra Resolver');
  adm.location.hash = '#/adm/resolver/' + ps.id; await espera(30);
  assert.equal($('textarea').rows, 15);
  const antes = adm.__adm.estado().pedidos.length;
  $('[data-act="enviar-rs"]').click(); await espera(30);
  assert.equal(adm.__adm.estado().pedidos.length, antes, 'observação vazia não envia');
  adm.__adm.rasc('rs-' + ps.id).obs = 'Fazer no cadastro.';
  $('[data-act="enviar-rs"]').click(); await espera(30);
  const novo = adm.__adm.estado().pedidos.at(-1);
  assert.equal(adm.__adm.pedido(ps.id).status, 'ENVIADA AO SETOR TÉCNICO');
  assert.deepEqual([novo.tipo, novo.sugestao_id, novo.campos.obs, novo.status], ['tecnico', ps.id, 'Fazer no cadastro.', 'ABERTO']);
  assert.match(novo.protocolo, /^SUP-\d{4}$/);
  adm.location.hash = '#/adm/resolver/' + ps.id; await espera(30);
  assert.ok(!$('[data-act="enviar-rs"]'), 'não envia de novo');
  adm.location.hash = '#/adm/ti'; await espera(30);
  assert.ok($('#app').textContent.includes(novo.protocolo));
  adm.location.hash = '#/adm/t8/' + novo.id; await espera(30);
  assert.match($('#app').textContent, /Fazer no cadastro\./);
  // Quem pediu vê o protocolo, sem a observação interna do gestor.
  w.localStorage.setItem(CHAVE, adm.localStorage.getItem(CHAVE));
  clicar(w, '[data-act="sa-meus"]'); await espera(10);
  clicar(w, '[data-act="sa-abrir"][data-id="' + novo.id + '"]'); await espera(10);
  assert.match(w.document.querySelector('.sa-main').textContent, /não informado/);
  assert.doesNotMatch(w.document.querySelector('.sa-main').textContent, /Fazer no cadastro/);
  adm.location.hash = '#/adm'; await espera(30);
  assert.doesNotMatch([...adm.document.querySelectorAll('.sup-card h3')].map(x => x.textContent).join('|'), /grid|simula/i);
});

test('Pedido ao líder: o envio ao suporte técnico fica ao lado do Ver, só depois de respondido (29/12/2026)', async () => {
  const w = await abrirSuporte();
  const pl = w.ApiSuporteArea.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'Dúvida', texto: 'Texto do pedido', nome: 'Helena' }).pedido;
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const $ = s => adm.document.querySelector(s);
  const ir = async h => { adm.location.hash = h; await espera(30); };
  const envio = 'a[href="#/adm/t7/' + pl.id + '"]';
  const ver = 'a[href="#/adm/t6/' + pl.id + '"]';
  await ir('#/adm/lider');
  assert.match($(ver).textContent, /Responder/);
  assert.ok(!$(envio), 'em aberto não há envio no grid');
  await ir('#/adm/t6/' + pl.id);
  assert.ok($('[data-act="enviar-t6"]') && !$(envio), 'nem dentro do Responder');
  await ir('#/adm/t7/' + pl.id);
  assert.ok(!$('[data-act="enviar-t7"]'), 'nem pelo endereço direto');
  await admResponde(adm, '#/adm/t6/' + pl.id, 't6-' + pl.id, 'Resposta do líder.', 'enviar-t6', pl.id);
  await ir('#/adm/lider');
  assert.match($(ver).textContent, /Ver/);
  assert.equal($(ver).nextElementSibling, $(envio), 'ao lado do Ver');
  await ir('#/adm/t7/' + pl.id);
  Object.assign(adm.__adm.rasc('t7-' + pl.id), { modulo: 'ITBI', problema: 'Não abre.' });
  $('[data-act="enviar-t7"]').click(); await espera(30);
  const novo = adm.__adm.estado().pedidos.at(-1);
  assert.deepEqual([novo.tipo, novo.origem_id, novo.status], ['tecnico', pl.id, 'ABERTO']);
  assert.equal(adm.__adm.pedido(pl.id).status, 'ENCAMINHADO À T.I.');
  await ir('#/adm/lider');
  assert.ok($(ver) && !$(envio), 'enviado uma vez só');
});

// ---------- correções de 29/12/2026 ----------
const valores = w => ['sa-assunto', 'sa-texto'].map(id => w.document.getElementById(id).value);
const tipo = (w, t) => clicar(w, '[data-act="sa-tipo"][data-v="' + t + '"]');

test('Rascunho: volta ao trocar de tipo, sair e recarregar; separado por conta e apagado depois de enviar', async () => {
  const w = await abrirSuporte();
  digitar(w, 'sa-assunto', 'Tema do líder');
  digitar(w, 'sa-texto', 'Texto do líder');
  tipo(w, 'ouvidoria');
  assert.deepEqual(valores(w), ['', ''], 'cada tipo tem o seu');
  digitar(w, 'sa-texto', 'Relato sigiloso');
  tipo(w, 'lider');
  assert.deepEqual(valores(w), ['Tema do líder', 'Texto do líder']);
  tipo(w, 'ouvidoria');
  w.LS.ir('area');
  await espera(20);
  w.LS.ir('suporte');
  await espera(20);
  assert.deepEqual(valores(w), ['', 'Relato sigiloso'], 'volta no tipo em que a pessoa parou');
  assert.ok(!JSON.stringify({ ...w.localStorage }).includes('Relato sigiloso'), 'nada de rascunho fora da aba');
  const A = w.ApiSuporteArea;
  assert.equal(A.rascunho('advogados', 'ADV-0101', 'ouvidoria'), null, 'outra conta não vê');
  assert.equal(A.rascunho('corretores', 'ADV-0105', 'ouvidoria'), null, 'nem outro papel');
  clicar(w, '[data-act="sa-opcao"]');
  digitar(w, 'sa-assunto', 'Denúncia');
  clicar(w, '[data-act="sa-enviar"]');
  assert.equal(A.rascunho('advogados', 'ADV-0105', 'ouvidoria'), null, 'apagado depois do envio');
  assert.equal(A.rascunho('advogados', 'ADV-0105', 'lider').texto, 'Texto do líder', 'os outros tipos continuam');
  w.close();
});

test('Rascunho: o anexo não fica guardado e a tela diz isso em vez de mostrar o arquivo', async () => {
  const w = await abrirSuporte();
  w.ApiSuporteArea.guardarRascunho('advogados', 'ADV-0105', 'tecnico', { texto: 'Trava ao abrir', tinhaAnexo: true });
  tipo(w, 'tecnico');
  assert.equal(w.document.querySelector('.sa-anexos'), null);
  assert.match(w.document.querySelector('.sa-anexar').textContent, /não ficou guardado no rascunho/);
  w.close();
});

test('Limpar: só pergunta quando há algo escrito e apaga apenas depois de confirmar', async () => {
  const w = await abrirSuporte();
  const modal = () => w.document.getElementById('modal');
  clicar(w, '[data-act="sa-limpar"]');
  assert.ok(modal().hidden, 'nada escrito: não pergunta');
  digitar(w, 'sa-texto', 'Texto');
  clicar(w, '[data-act="sa-limpar"]');
  assert.match(modal().textContent, /Limpar o pedido\?/);
  const botao = txt => [...modal().querySelectorAll('.mpe button')].find(b => b.textContent.includes(txt));
  botao('Cancelar').click();
  assert.equal(valores(w)[1], 'Texto');
  clicar(w, '[data-act="sa-limpar"]');
  botao('Limpar').click();
  assert.deepEqual(valores(w), ['', '']);
  assert.equal(w.ApiSuporteArea.rascunho('advogados', 'ADV-0105', 'lider'), null);
  w.close();
});

test('Enviar com erro: o foco vai para o primeiro campo com erro, nos 4 tipos', async () => {
  const w = await abrirSuporte();
  for (const t of ['tecnico', 'sugestao', 'ouvidoria', 'lider']) {
    tipo(w, t);
    digitar(w, 'sa-assunto', 'A');
    digitar(w, 'sa-texto', 'B');
    clicar(w, '[data-act="sa-enviar"]');
    const campo = w.document.querySelector('.sa-main .erro').closest('.campo');
    assert.equal(w.document.activeElement, campo.querySelector('.chip'), t);
    clicar(w, '[data-act="sa-opcao"]');
    digitar(w, 'sa-assunto', '');
    clicar(w, '[data-act="sa-enviar"]');
    assert.equal(w.document.activeElement.id, 'sa-assunto', t);
  }
  w.close();
});

test('Clique duplo: o segundo clique no mesmo ponto não fecha a mensagem de enviado', async () => {
  const w = await abrirSuporte();
  const clique = (el, x) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: 300 }));
  clicar(w, '[data-act="sa-opcao"]');
  digitar(w, 'sa-assunto', 'A');
  digitar(w, 'sa-texto', 'B');
  clique(w.document.querySelector('[data-act="sa-enviar"]'), 100);
  const ok = w.document.querySelector('.lsm-carta-btn');
  clique(ok, 102);
  assert.ok(!w.document.getElementById('modal').hidden, 'a mensagem continua');
  assert.equal(w.ApiSuporteArea.listar('advogados', 'ADV-0105').length, 1);
  clique(ok, 160);
  assert.ok(w.document.getElementById('modal').hidden, 'clique de propósito fecha');
  w.close();
});

test('ADM: assunto do pedido vai no protocolo técnico, clique duplo não vira recusa e a aba antiga continua recusada', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const pl = A.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'Comissão', texto: 'Texto', nome: 'Helena' }).pedido;
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const $ = s => adm.document.querySelector(s);
  const aviso = () => $('#toast').textContent;
  const ir = async h => { adm.location.hash = h; await espera(30); };
  const duplo = async s => { const b = $(s); b.click(); b.click(); await espera(30); };
  await ir('#/adm/t6/' + pl.id);
  adm.__adm.rasc('t6-' + pl.id).resposta = 'Resposta';
  await duplo('[data-act="enviar-t6"]');
  assert.match(aviso(), /^Resposta enviada/);
  await ir('#/adm/t7/' + pl.id);
  Object.assign(adm.__adm.rasc('t7-' + pl.id), { modulo: 'ITBI', problema: 'Não abre.' });
  const antigo = $('[data-act="enviar-t7"]').cloneNode(true);
  await duplo('[data-act="enviar-t7"]');
  assert.match(aviso(), /^Protocolo SUP-/);
  const novos = adm.__adm.estado().pedidos.filter(p => p.origem_id === pl.id);
  assert.equal(novos.length, 1, 'sem duplicar');
  assert.equal(novos[0].campos.assunto, 'Comissão');
  // tela que ficou aberta desde antes do envio: depois do tempo do clique duplo, a recusa aparece
  await espera(1600);
  $('#app').append(antigo);
  antigo.click();
  assert.match(aviso(), /Só o pedido respondido vai ao suporte técnico/);
  // protocolo antigo, gravado sem assunto
  const estado = JSON.parse(adm.localStorage.getItem(CHAVE));
  delete estado.pedidos.find(p => p.origem_id === pl.id).campos.assunto;
  w.localStorage.setItem(CHAVE, JSON.stringify(estado));
  assert.equal(A.assunto(A.obter('advogados', 'ADV-0105', novos[0].id)), 'Comissão');
  clicar(w, '.tm-lado [data-act="sa-meus"]');
  assert.ok([...w.document.querySelectorAll('.sa-c-assunto')].filter(x => x.textContent === 'Comissão').length >= 2);
  clicar(w, '[data-act="sa-abrir"][data-id="' + novos[0].id + '"]');
  assert.equal(w.document.querySelector('.sa-det-topo h2').textContent, 'Comissão');
  w.close();
});

test('Visão geral do Suporte: Protocolos atrasados é o primeiro cartão', async () => {
  const w = await abrirSuporte();
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE) || JSON.stringify({ v: 1, pedidos: [], avisos: [], usuarios: {}, rascunhos: {}, notas: {}, seq_sup: 0, seq_id: 0, corretor_id: 'c1', perfil_adm: 'principal' }));
  const cartoes = [...adm.document.querySelectorAll('#app a[href^="#/adm/"]')].map(a => a.getAttribute('href')).filter(h => /atrasados|lider|\/ti$|sugestoes|ouvidoria/.test(h));
  assert.equal(cartoes[0], '#/adm/atrasados');
  w.close();
});

test('Celular: uma coluna, cabeçalho solto e Meus pedidos em cartões ficam no CSS do kit, que todas as contas carregam', () => {
  const css = ler('styles/kit/componentes/suporte-area.css');
  assert.match(css, /@media \(max-width: 860px\)[\s\S]*\.tm-layout\.sa-layout \{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /\.principal:has\(\.sa-layout\) > \.topo-fixo \{\s*position: static/);
  assert.doesNotMatch(ler('app/suporte/css/suporte.css'), /\.sa-grade \{ min-width/);
});

test('Página pública do Suporte: rascunho separado por conta e por tipo, só enquanto a aba está aberta (29/12/2026)', async () => {
  const velho = JSON.stringify({ v: 1, corretor_id: 'c1', perfil_adm: 'principal', seq_sup: 0, seq_id: 1, horas_extra: 0, avisos: [], notas: {}, usuarios: {},
    pedidos: [{ id: 'P-0001', tipo: 'lider', corretor_id: 'c1', criado_ts: Date.now(), status: 'ABERTO', campos: { assunto: 'Já enviado', pedido: 'Texto enviado' }, anexos: [{ nome: 'a.pdf', ref: 'r1' }], termos: {}, respostas: [], historico: [] }],
    rascunhos: { t1: { assunto: 'Antigo', pedido: 'Relato antigo', anexos: [{ nome: 'a.pdf', ref: 'r1' }] }, t5: { retorno: 'Zap' }, 't6-P-0001': { resposta: 'Resposta da ADM' }, 'rg-P-0001': { resposta: 'Outra' } } });
  const { w, erros } = await abrirAdm(velho);
  const S = () => w.__adm.estado();
  const local = () => w.localStorage.getItem(CHAVE);
  const campos = () => [w.document.getElementById('f-t1-assunto').value, w.document.getElementById('f-t1-pedido').value];
  const ir = async rota => {
    w.location.hash = rota;
    await espera(30);
  };
  const conta = async id => {
    const s = w.document.querySelector('[data-act="trocar-corretor"]');
    s.value = id;
    s.dispatchEvent(new w.Event('change', { bubbles: true }));
    await espera(10);
  };
  // o que tinha ficado guardado some sem aparecer; o pedido enviado e as respostas da ADM ficam
  assert.doesNotMatch(local(), /Relato antigo/);
  assert.deepEqual(Object.keys(S().rascunhos), ['t6-P-0001', 'rg-P-0001']);
  assert.equal(JSON.parse(local()).pedidos[0].anexos[0].ref, 'r1');
  await ir('#/t1');
  assert.deepEqual(campos(), ['', '']);
  // denúncia escrita na conta c1
  await ir('#/t5');
  digitar(w, 'f-t1-assunto', 'Conduta');
  digitar(w, 'f-t1-pedido', 'Relato sigiloso');
  clicar(w, '[data-act="opcao"][data-v="E-mail"]');
  await espera(300);
  assert.doesNotMatch(local(), /Relato sigiloso/);
  assert.match(w.sessionStorage.getItem('ls-suporte-rascunho:site:c1'), /Relato sigiloso/);
  await ir('#/t1');
  assert.deepEqual(campos(), ['', ''], 'outro tipo');
  await conta('c2');
  assert.deepEqual(campos(), ['', ''], 'outra conta');
  await ir('#/t5');
  assert.deepEqual(campos(), ['', ''], 'outra conta, mesmo tipo');
  await conta('c1');
  assert.deepEqual(campos(), ['Conduta', 'Relato sigiloso'], 'volta para quem escreveu');
  assert.ok(w.document.querySelector('.chip.on[data-v="E-mail"]'));
  // Limpar pergunta antes, com o mesmo texto das áreas dos usuários
  clicar(w, '[data-act="limpar"]');
  const janela = w.document.getElementById('modal').textContent;
  assert.match(janela, /Limpar o pedido\?/);
  assert.match(janela, /O que você escreveu neste pedido será apagado\. Quer limpar mesmo assim\?/);
  assert.match(ler('lib/mensagens-popups.js'), /'Limpar o pedido\?',\s*'O que você escreveu neste pedido será apagado\. Quer limpar mesmo assim\?'/);
  clicar(w, '#modal [data-act="fechar-modal"]');
  assert.deepEqual(campos(), ['Conduta', 'Relato sigiloso']);
  clicar(w, '[data-act="limpar"]');
  clicar(w, '[data-act="limpar-ok"]');
  assert.deepEqual(campos(), ['', '']);
  assert.equal(w.sessionStorage.getItem('ls-suporte-rascunho:site:c1'), null);
  // enviar apaga o rascunho daquele tipo e mantém o dos outros
  digitar(w, 'f-t1-assunto', 'Conduta');
  digitar(w, 'f-t1-pedido', 'Relato para enviar');
  clicar(w, '[data-act="opcao"][data-v="Zap"]');
  await ir('#/t4');
  digitar(w, 'f-t1-assunto', 'Ideia');
  await ir('#/t5');
  clicar(w, '[data-act="enviar-destino"]');
  await espera(30);
  assert.equal(S().pedidos.at(-1).campos.relato, 'Relato para enviar');
  const guardado = w.sessionStorage.getItem('ls-suporte-rascunho:site:c1');
  assert.doesNotMatch(guardado, /Relato para enviar/);
  assert.match(guardado, /Ideia/);
  assert.equal(S().rascunhos['t6-P-0001'].resposta, 'Resposta da ADM');
  assert.deepEqual(erros, []);
});
