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
// Espera a tela chegar aonde o teste quer, em vez de um tempo fixo: com o computador ocupado, a tela muda mais tarde.
async function ate(condicao, oQue) {
  const limite = Date.now() + 10000;
  while (!condicao()) {
    assert.ok(Date.now() < limite, 'a tela não mudou: ' + oQue);
    await espera(5);
  }
}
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
  // o núcleo do kit acha a raiz do portal pelo próprio endereço; aqui os arquivos entram juntos, então ela é dita
  const RAIZ_NO_TESTE = ';LS.raiz="http://localhost/";';
  // const/let de um eval não valem no outro: os arquivos rodam juntos, como no navegador (mesmo escopo global de scripts).
  w.eval(['../../lib/mensagens-codigos.js', '../../lib/api/suporte-area.js', 'js/mensagens.js', '../../lib/kit/ls-base.js', '../../lib/mensagens-popups.js', 'js/1-dados.js', 'js/2-telas.js', 'js/3-adm.js', 'js/4-testes.js', 'js/5-app.js'].map(rel => fs.readFileSync(path.join(raiz, 'app/suporte', rel), 'utf8') + (rel.endsWith('ls-base.js') ? RAIZ_NO_TESTE : '')).join(String.fromCharCode(10) + ';' + String.fromCharCode(10)) + ';window.__adm = { estado: () => S, pedido, rasc, btPagina, btNomeTela, concluir, mensagemAoLider, responder, render };');
  await espera(30);
  return { w, erros };
}
// botão do pop-up do kit (LS.modal), pelo texto
const botaoDaJanela = (w, txt) => [...w.document.querySelectorAll('#modal .mpe button')].find(b => b.textContent === txt);
// clique de mouse, com o ponto da tela: dois no mesmo lugar são um clique duplo
const clicarNoPonto = (w, el, x = 200, y = 300) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));
async function admResponde(w, hash, campo, resposta, botao, id) {
  w.location.hash = hash;
  await espera(30);
  w.__adm.rasc(campo).resposta = resposta;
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
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /^Escolha/, tipo + ': exige a opção');
    clicar(w, '[data-act="sa-opcao"][data-v="' + opcao + '"]');
    await espera(10);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /assunto/i);
    digitar(w, 'sa-assunto', 'Assunto ' + tipo);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    assert.match(d.querySelector('.sa-cartao .erro').textContent, /^Descreva o seu pedido/);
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

test('Integração com a ADM: líder, T.I., gestor e ouvidoria recebem, respondem e o usuário vê, lê e responde', async () => {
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

  // De volta ao usuário: respostas novas, conversa e HISTÓRICO.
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
  assert.match(det, /Conversa/);
  assert.match(det, /Resposta da T\.I\./);
  assert.match(det, /Histórico/);
  assert.doesNotMatch(det, /Resolveu\?/);
  assert.equal(A.naoLidas('advogados', 'ADV-0105'), 3, 'abrir o detalhe marca a resposta como vista');
  digitar(w, 'sa-resposta', 'Continua com erro.');
  clicar(w, '[data-act="sa-responder"]');
  assert.equal(A.obter('advogados', 'ADV-0105', pt.id).status, 'ABERTO');
  // A ADM vê o pedido aberto de novo e a resposta de quem pediu.
  const { w: adm2 } = await abrirAdm(w.localStorage.getItem(CHAVE));
  assert.equal(adm2.__adm.pedido(pt.id).respostas.at(-1).texto, 'Continua com erro.');
  assert.ok(adm2.__adm.estado().avisos.some(a => a.codigo === 'SU-10' && a.pedido_id === pt.id), 'aviso SU-10 gerado pela resposta');
});

test('Isolamento: outro usuário não vê os pedidos; nem responde neles', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const p = A.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'a', texto: 'b', nome: 'Helena' }).pedido;
  assert.equal(A.listar('advogados', 'ADV-0104').length, 0);
  assert.equal(A.obter('advogados', 'ADV-0104', p.id), null);
  assert.ok(A.responder('advogados', 'ADV-0104', p.id, 'Oi').erro, 'outro usuário não responde');
  assert.equal(A.obter('advogados', 'ADV-0105', p.id).respostas.length, 0);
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
  const ROTINA = ['Agenda pessoal', 'CONTAS', 'Indicações', 'Reunião'];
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
  ['Agenda pessoal', 'CONTAS', 'Indicações', 'Reunião'].forEach(t => assert.ok(titulos.includes(t), 'mostra ' + t));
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
  w.requestAnimationFrame = fn => w.setTimeout(fn, 0);
  w.cancelAnimationFrame = id => w.clearTimeout(id);
  w.eval(['components/modulos-adm/moldura-shim.js', 'dashboard-adm/moldura.js', 'components/modulos-adm/modulos-adm.js', 'components/modulos-adm/moldura-modulos.js'].map(ler).join('\n;\n'));
  const menu = doc.querySelector('.db-lateral');
  const marcado = () => [doc.querySelector('.db-cat.on')?.dataset.chave, doc.querySelector('.db-cat[open]')?.dataset.chave, doc.querySelector('.db-setor.on')?.dataset.v].join(' ');
  assert.equal(marcado(), 'suporte suporte suporte-visao-geral');
  // O endereço muda, a tela é redesenhada sem o cabeçalho e a moldura o põe de volta no quadro seguinte. Com o computador ocupado,
  // um tempo fixo podia vencer no meio disso: aqui a conferência só começa com o endereço trocado e o cabeçalho na tela.
  const trocarTela = async mudar => {
    let trocou = false;
    w.addEventListener('hashchange', () => { trocou = true; }, { once: true });
    mudar();
    const limite = Date.now() + 5000;
    const ate = async (pronto, erro) => { while (!pronto()) { assert.ok(Date.now() < limite, erro); await espera(5); } };
    await ate(() => trocou, 'o endereço não mudou');
    await espera(30); // o que mudar logo depois da troca também é conferido
    await ate(() => doc.querySelector('.previa-cab-suporte'), 'o cabeçalho com a trilha não apareceu em ' + w.location.hash);
  };
  for (const v of ['suporte-lider', 'suporte-ti', 'suporte-sugestoes', 'suporte-denuncias', 'suporte-atrasados', 'suporte-visao-geral', 'suporte-denuncias']) {
    await trocarTela(() => doc.querySelector('.db-setor[data-v="' + v + '"]').click());
    assert.equal(marcado(), 'suporte suporte ' + v);
    assert.equal(doc.querySelector('.db-lateral'), menu, 'é o mesmo menu na tela');
  }
  // endereço direto, sem passar pelo menu: menu e trilha no grupo Suporte, com o nome do menu (29/12/2026)
  const trilha = () => [...doc.querySelectorAll('.db-trilha > button:not(.db-voltar), .db-trilha > b')].map(x => x.textContent);
  const titulo = () => doc.querySelector('.cab h1').textContent;
  for (const [hash, item, nome] of [['lider', 'suporte-lider', 'Falar com o líder'], ['ti', 'suporte-ti', 'Problema técnico'], ['sugestoes', 'suporte-sugestoes', 'Sugestões de melhorias'],
    ['ouvidoria', 'suporte-denuncias', 'Denúncias de condutas'], ['atrasados', 'suporte-atrasados', 'Protocolos atrasados (+48 h)']]) {
    await trocarTela(() => { w.location.hash = '#/adm/' + hash; });
    assert.equal(marcado(), 'suporte suporte ' + item);
    assert.deepEqual(trilha(), ['Administração Interna', 'Suporte', nome]);
    assert.equal(titulo(), nome, 'título igual ao menu');
  }
  // o chamado aberto marca a lista dele: a sugestão não marca Denúncias
  for (const [hash, item, nome] of [['resp/P-0005?ver=1', 'suporte-sugestoes', 'Sugestões de melhorias'], ['resp/P-0006?ver=1', 'suporte-denuncias', 'Denúncias de condutas'],
    ['t8/P-0004', 'suporte-ti', 'Problema técnico'], ['t8/P-0004?de=atrasados', 'suporte-atrasados', 'Protocolos atrasados (+48 h)'], ['t6/P-0001', 'suporte-lider', 'Falar com o líder']]) {
    await trocarTela(() => { w.location.hash = '#/adm/' + hash; });
    assert.equal(marcado(), 'suporte suporte ' + item, hash);
    assert.deepEqual(trilha().slice(0, 3), ['Administração Interna', 'Suporte', nome], hash);
  }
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

test('Pedido ao líder: o envio ao suporte técnico fica na lista, só depois de respondido (29/12/2026)', async () => {
  const w = await abrirSuporte();
  const pl = w.ApiSuporteArea.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'E-mail', assunto: 'Dúvida', texto: 'Texto do pedido', nome: 'Helena' }).pedido;
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const $ = s => adm.document.querySelector(s);
  const ir = async h => { adm.location.hash = h; await espera(30); };
  const envio = 'a[href="#/adm/t7/' + pl.id + '"]';
  const responder = 'a[href="#/adm/t6/' + pl.id + '?responder=1"]';
  await ir('#/adm/lider');
  assert.match($(responder).textContent, /Responder/);
  assert.ok(!$(envio), 'em aberto não há envio no grid');
  await ir('#/adm/t6/' + pl.id);
  assert.ok($('[data-act="enviar-t6"]') && !$(envio), 'nem dentro do Responder');
  await ir('#/adm/t7/' + pl.id);
  assert.ok(!$('[data-act="enviar-t7"]'), 'nem pelo endereço direto');
  await admResponde(adm, '#/adm/t6/' + pl.id, 't6-' + pl.id, 'Resposta do líder.', 'enviar-t6', pl.id);
  await ir('#/adm/lider');
  assert.equal($(responder).nextElementSibling, $(envio), 'ao lado do Responder');
  await ir('#/adm/t7/' + pl.id);
  Object.assign(adm.__adm.rasc('t7-' + pl.id), { modulo: 'ITBI', problema: 'Não abre.' });
  $('[data-act="enviar-t7"]').click(); await espera(30);
  const novo = adm.__adm.estado().pedidos.at(-1);
  assert.deepEqual([novo.tipo, novo.origem_id, novo.status], ['tecnico', pl.id, 'ABERTO']);
  assert.equal(adm.__adm.pedido(pl.id).status, 'ENCAMINHADO À T.I.');
  await ir('#/adm/lider');
  assert.ok($(responder) && !$(envio), 'enviado uma vez só');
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
  assert.equal(w.document.querySelector('.sa-det-topo h2').textContent, '🛠️ Comissão');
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
  assert.match(janela, /CÓD\s*0446/, 'a mesma mensagem da área, com o número');
  botaoDaJanela(w, 'Cancelar').click();
  assert.deepEqual(campos(), ['Conduta', 'Relato sigiloso']);
  clicar(w, '[data-act="limpar"]');
  botaoDaJanela(w, 'Limpar').click();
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

test('ADM do Suporte: sem "grid padrão" nem "grid 1" a "grid 6" nas telas, no aviso e no histórico já gravado (29/12/2026)', async () => {
  const marca = /grid padr[aã]o|\bgrid [1-6]\b/i;
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const enviar = (tipo, opcao) => A.enviar('advogados', 'ADV-0105', { tipo, opcao, assunto: 'Assunto', texto: 'Texto', nome: 'Helena' }).pedido;
  const lider = enviar('lider', 'E-mail');
  const tecnico = enviar('tecnico', 'Cadastre-se');
  const sugestao = enviar('sugestao', 'Regras');
  const denuncia = enviar('ouvidoria', 'Zap');
  const gravado = JSON.parse(w.localStorage.getItem(CHAVE));
  const antiga = 'Passou de 48 h · SU-11 à T.I. e ADM (grid 6)';
  const alvo = gravado.pedidos.find(p => p.id === tecnico.id);
  alvo.historico.push({ ts: Date.now(), quem: 'Sistema', acao: antiga });
  Object.assign(gravado.pedidos.find(p => p.id === lider.id), { status: 'RESPONDIDO' });
  w.localStorage.setItem(CHAVE, JSON.stringify(gravado));

  const { w: adm } = await abrirAdm(JSON.stringify(gravado));
  const texto = () => adm.document.getElementById('app').textContent;
  const telas = ['', '/lider', '/t6/' + lider.id, '/t7/' + lider.id, '/ti', '/t8/' + tecnico.id, '/t8/nao-existe', '/sugestoes', '/ouvidoria', '/resp/' + sugestao.id, '/resp/' + denuncia.id, '/atrasados', '/avisos'];
  for (const tela of telas) {
    adm.location.hash = '#/adm' + tela;
    await espera(20);
    assert.ok(texto().length > 100, tela);
    assert.doesNotMatch(texto(), marca, tela);
    if (tela === '/t8/' + tecnico.id) {
      assert.match(texto(), /SU-11 à T\.I\. e ADM/);
      assert.doesNotMatch(texto(), /tela \d de 8|Os dados já cadastrados/);
    }
  }
  assert.ok(adm.__adm.pedido(tecnico.id).historico.some(h => h.acao === antiga), 'o dado gravado não muda');

  adm.location.hash = '#/adm/t7/' + lider.id;
  await espera(20);
  Object.assign(adm.__adm.rasc('t7-' + lider.id), { modulo: 'ITBI', problema: 'Não abre.' });
  adm.document.querySelector('[data-act="enviar-t7"]').click();
  await espera(20);
  assert.match(adm.document.getElementById('toast').textContent, /^Protocolo SUP-\d{4} aberto na T\.I\./);

  // o usuário vê o mesmo histórico na área de trabalho
  clicar(w, '.tm-lado [data-act="sa-meus"]');
  clicar(w, '[data-act="sa-abrir"][data-id="' + tecnico.id + '"]');
  const hist = w.document.querySelector('.sa-hist').textContent;
  assert.match(hist, /SU-11 à T\.I\. e ADM/);
  assert.doesNotMatch(hist, marca);
  // trilha do cabeçalho das telas da ADM
  assert.doesNotMatch(ler('components/modulos-adm/moldura-modulos.js'), /nome: 'Grid [1-6]/);
  w.close();
});

test('Protocolos atrasados: Abrir vem antes de Cobrar em todos os perfis, e o gestor abre só para ler (29/12/2026)', async () => {
  const w = await abrirSuporte();
  const p = w.ApiSuporteArea.enviar('advogados', 'ADV-0105', { tipo: 'tecnico', opcao: 'Cadastre-se', assunto: 'Assunto', texto: 'Texto', nome: 'Helena' }).pedido;
  const st = JSON.parse(w.localStorage.getItem(CHAVE));
  st.horas_extra = 72;
  for (const [perfil, esperado] of [['principal', ['Abrir', 'Cobrar']], ['ti', ['Abrir', 'Cobrar']], ['gestor', ['Abrir', 'Cobrar']]]) {
    const { w: adm } = await abrirAdm(JSON.stringify({ ...st, perfil_adm: perfil }));
    adm.location.hash = '#/adm/atrasados';
    await espera(20);
    const botoes = [...adm.document.querySelector('td.acoes').querySelectorAll('.gb')];
    assert.deepEqual(botoes.map(b => b.textContent.replace(/[^A-Za-z]/g, '')), esperado, perfil);
    assert.equal(botoes.at(-1).className, 'gb');
    assert.equal(botoes[0].className, 'gb prim');
    adm.location.hash = botoes[0].getAttribute('href');
    await espera(20);
    const tela = adm.document.querySelector('.sup-chamado');
    assert.match(tela.querySelector('.sa-conversa').textContent, /Texto/, perfil);
    assert.equal(tela.querySelector('[data-voltar]').getAttribute('href'), '#/adm/atrasados', perfil);
    const le = perfil === 'gestor';
    assert.equal(!!tela.querySelector('textarea, .chip, [data-act="concluir"], [data-act="enviar-t8"]'), !le, perfil);
    if (!le) continue;
    // nem pela função: o botão posto à mão na página não responde, e concluir recusa
    const atual = () => adm.__adm.pedido(p.id);
    const antes = JSON.stringify(atual());
    assert.equal(adm.__adm.concluir(atual()), false);
    adm.__adm.rasc('t8-' + p.id).resposta = 'Do gestor';
    adm.document.getElementById('app').insertAdjacentHTML('beforeend', '<button data-act="enviar-t8" data-id="' + p.id + '"></button>');
    adm.document.querySelector('[data-act="enviar-t8"]').click();
    assert.equal(JSON.stringify(atual()), antes);
    // a lista do suporte técnico e os protocolos no prazo continuam fechados, também pelo endereço
    adm.location.hash = '#/adm/ti';
    await espera(20);
    assert.ok(!adm.document.querySelector('table'));
    adm.__adm.estado().horas_extra = 0;
    for (const fim of ['', '?de=atrasados', '?ver=1', '?responder=1']) {
      adm.location.hash = '#/adm/t8/' + p.id + fim;
      await espera(20);
      assert.ok(!adm.document.querySelector('.sup-chamado'), 'no prazo não abre: ' + fim);
    }
  }
  w.close();
});

test('Painel de testes do Suporte: nomes sem "Grid N", com a mesma chave, inclusive em teste já gravado (29/12/2026)', async () => {
  const w = await abrirSuporte();
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE) || JSON.stringify({ v: 1, pedidos: [], avisos: [], usuarios: {}, rascunhos: {}, notas: {}, seq_sup: 0, seq_id: 0, corretor_id: 'c1', perfil_adm: 'principal' }));
  adm.location.hash = '#/adm/ti';
  await espera(20);
  const pagina = adm.__adm.btPagina();
  assert.deepEqual([pagina.chave, pagina.rotulo], ['sup-grid2', 'Problema técnico']);
  assert.equal(adm.__adm.btNomeTela('ADM · Grid 2 · Suporte técnico (padrão)'), 'ADM · Suporte técnico');
  w.close();
});

// ---------- conversa do chamado (29/12/2026) ----------
const TIPOS_CONVERSA = [
  { tipo: 'lider', opcao: 'E-mail', rota: 't6', k: 't6-', botao: 'enviar-t6', respondido: 'RESPONDIDO', aberto: 'ABERTO' },
  { tipo: 'tecnico', opcao: 'Cadastre-se', rota: 't8', k: 't8-', botao: 'enviar-t8', respondido: 'RESPONDIDO', aberto: 'ABERTO' },
  { tipo: 'sugestao', opcao: 'Regras', rota: 'resp', k: 'rg-', botao: 'enviar-rg', respondido: 'RESPONDIDA', aberto: 'NOVA' },
  { tipo: 'ouvidoria', opcao: 'Zap', rota: 'resp', k: 'rg-', botao: 'enviar-rg', respondido: 'RESPONDIDA', aberto: 'NOVA' }
];
const nova = (A, c) => A.enviar('advogados', 'ADV-0105', { tipo: c.tipo, opcao: c.opcao, assunto: 'Assunto ' + c.tipo, texto: 'Pedido ' + c.tipo, nome: 'Helena' }).pedido;
const textos = w => [...w.document.querySelectorAll('.sa-conversa p')].map(p => p.textContent);
const passar = (de, para) => para.localStorage.setItem(CHAVE, de.localStorage.getItem(CHAVE));
// a outra "aba" grava e o navegador avisa a ADM
function avisarAdm(w, adm) {
  passar(w, adm);
  adm.dispatchEvent(new adm.StorageEvent('storage', { key: CHAVE }));
}
// Passa o tempo do clique duplo sem esperar de verdade.
function passarCliqueDuplo(adm) {
  const real = adm.Date.now;
  adm.Date.now = () => real() + 2000;
}
async function irAdm(adm, hash) {
  const antes = adm.location.hash;
  adm.location.hash = hash;
  // a troca de endereço chega depois: com o computador ocupado, um tempo fixo podia acabar antes dela
  if (adm.location.hash !== antes) await new Promise(pronto => { adm.addEventListener('hashchange', pronto, { once: true }); });
  await espera(30);
}
async function ate(pronto, erro) {
  const limite = Date.now() + 5000;
  while (!pronto()) { assert.ok(Date.now() < limite, erro); await espera(5); }
}
async function concluirNaTela(adm) {
  clicar(adm, '[data-act="concluir"]');
  assert.match(adm.document.getElementById('modal').textContent, /Concluir o chamado\?/);
  botaoDaJanela(adm, 'Concluir').click();
  await espera(10);
}

test('Conversa: idas e voltas nos quatro tipos, na ordem, com nome, papel e data, até concluir', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  for (const c of TIPOS_CONVERSA) {
    const p = nova(A, c);
    const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
    const esperado = ['Pedido ' + c.tipo];
    for (const volta of [1, 2, 3]) {
      await admResponde(adm, '#/adm/' + c.rota + '/' + p.id, c.k + p.id, 'Equipe ' + volta, c.botao, p.id);
      esperado.push('Equipe ' + volta);
      if (volta === 1) {
        await admResponde(adm, '#/adm/' + c.rota + '/' + p.id, c.k + p.id, 'Equipe de novo', c.botao, p.id);
        assert.equal(adm.__adm.pedido(p.id).respostas.length, 1, 'o clique repetido na mesma hora não envia duas vezes');
      }
      assert.equal(adm.__adm.pedido(p.id).status, c.respondido, c.tipo);
      passar(adm, w);
      assert.equal(A.naoLidas('advogados', 'ADV-0105'), 1, 'aviso de resposta nova');
      clicar(w, '.tm-lado [data-act="sa-meus"]');
      clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
      assert.deepEqual(textos(w), esperado, c.tipo);
      digitar(w, 'sa-resposta', 'Helena ' + volta);
      clicar(w, '[data-act="sa-responder"]');
      esperado.push('Helena ' + volta);
      assert.deepEqual(textos(w), esperado, c.tipo);
      assert.equal(A.obter('advogados', 'ADV-0105', p.id).status, c.aberto, c.tipo);
      avisarAdm(w, adm);
      passarCliqueDuplo(adm);
      await irAdm(adm, '#/adm');
      await irAdm(adm, '#/adm/' + c.rota + '/' + p.id);
      assert.deepEqual(textos(adm), esperado, 'ADM ' + c.tipo);
    }
    const linhas = [...adm.document.querySelectorAll('.sa-conversa li')];
    assert.ok(linhas[0].matches('.sa-pedinte') && linhas[1].matches('.sa-equipe'), 'os dois lados são diferentes');
    assert.match(linhas[0].textContent, /^HelenaAdvogadoPedido original\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
    assert.ok(adm.document.querySelector('.sa-conversa').compareDocumentPosition(adm.document.querySelector('textarea')) & 4, 'o campo fica depois da conversa');
    await concluirNaTela(adm);
    const fim = adm.__adm.pedido(p.id);
    assert.equal(fim.status, 'CONCLUÍDO');
    assert.equal(fim.historico.at(-1).acao, 'Chamado concluído');
    assert.match(fim.historico.at(-1).quem, /Armando/);
    assert.ok(fim.historico.at(-1).ts > 0);
    assert.ok(!adm.document.querySelector('.sup-pagina textarea, [data-act="concluir"]'), 'sem campo e sem botão');
    // nem pela tela, nem pela função
    const antes = fim.respostas.length;
    assert.equal(adm.__adm.responder(fim, 'Gestor', 'X', 'Depois'), false);
    assert.equal(adm.__adm.concluir(fim), false);
    passar(adm, w);
    assert.match(A.responder('advogados', 'ADV-0105', p.id, 'Depois').erro, /foi concluído/);
    assert.equal(A.obter('advogados', 'ADV-0105', p.id).respostas.length, antes);
    clicar(w, '.tm-lado [data-act="sa-meus"]');
    clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
    assert.ok(!w.document.getElementById('sa-resposta'));
    assert.match(w.document.querySelector('.sa-main').textContent, /CONCLUÍDO/);
  }
  w.close();
});

test('Problema técnico: sem o campo Status; abrir, responder, resposta de quem pediu e concluir mudam o status sozinhos', async () => {
  const w = await abrirSuporte();
  const p = nova(w.ApiSuporteArea, TIPOS_CONVERSA[1]);
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.pedidos[0].prazo_desde -= 60 * 3600000;
  S.perfil_adm = 'ti';
  const { w: adm } = await abrirAdm(JSON.stringify(S));
  await irAdm(adm, '#/adm/t8/' + p.id);
  const selo = () => adm.document.querySelector('.sa-det-topo .selo').textContent;
  assert.equal(adm.document.querySelectorAll('.sup-chamado .chip, .sup-chamado [data-act="opcao"], .sup-chamado select:not([data-act="trocar-perfil"])').length, 0);
  assert.ok(![...adm.document.querySelectorAll('.sup-chamado label, .sup-chamado legend')].some(x => /status/i.test(x.textContent)));
  assert.equal(selo(), 'EM ATENDIMENTO', 'abrir já marca, na tela e no que fica gravado');
  assert.equal(JSON.parse(adm.localStorage.getItem(CHAVE)).pedidos[0].status, 'EM ATENDIMENTO');
  assert.match(adm.document.getElementById('app').textContent, /passou de 48 h/, 'abrir não zera nem para as 48 h');
  digitar(adm, 'f-t8-' + p.id + '-resposta', 'Estamos vendo.');
  clicar(adm, '[data-act="enviar-t8"]');
  assert.equal(adm.__adm.pedido(p.id).status, 'RESPONDIDO');
  assert.equal(selo(), 'RESPONDIDO');
  passar(adm, w);
  assert.ok(w.ApiSuporteArea.responder('advogados', 'ADV-0105', p.id, 'Mais um detalhe.').pedido);
  avisarAdm(w, adm);
  assert.equal(adm.__adm.pedido(p.id).status, 'ABERTO', 'a resposta chegou com o chamado na tela: fica ABERTO até alguém abrir de novo');
  assert.equal(selo(), 'ABERTO');
  assert.match(adm.document.getElementById('app').textContent, /aberto há 0 h/);
  await irAdm(adm, '#/adm/ti');
  await irAdm(adm, '#/adm/t8/' + p.id);
  assert.equal(selo(), 'EM ATENDIMENTO');
  await concluirNaTela(adm);
  assert.equal(selo(), 'CONCLUÍDO');
  assert.equal(adm.__adm.pedido(p.id).historico.at(-1).quem, 'T.I.', 'a T.I. conclui o protocolo dela');
  w.close();
});

test('Problema técnico: só quem pode responder marca EM ATENDIMENTO, por qualquer botão, e ele continua nos atrasados', async () => {
  const { w: base } = await abrirAdm('{}');
  const exemplo = JSON.stringify(base.__adm.estado());
  // P-0004 está ABERTO há 60 h, nos atrasados
  for (const [perfil, fim, marca] of [['ti', '', true], ['ti', '?responder=1', true], ['ti', '?de=atrasados', true], ['principal', '', true],
    ['gestor', '?de=atrasados', false], ['lider:L1', '', false]]) {
    const caso = perfil + ' ' + fim;
    const { w: adm } = await abrirAdm(JSON.stringify({ ...JSON.parse(exemplo), perfil_adm: perfil }));
    const p = () => adm.__adm.pedido('P-0004');
    await irAdm(adm, '#/adm/ti'); // a lista não marca nada
    assert.equal(p().status, 'ABERTO', caso);
    const { prazo_desde: prazo, su11_ts: cobrado } = p();
    const passos = p().historico.length;
    await irAdm(adm, '#/adm/t8/P-0004' + fim);
    assert.equal(p().status, marca ? 'EM ATENDIMENTO' : 'ABERTO', caso);
    assert.equal(p().historico.length, passos + (marca ? 1 : 0), caso + ': uma linha no histórico, só quando marca');
    assert.deepEqual([p().prazo_desde, p().su11_ts], [prazo, cobrado], caso + ': o prazo não muda');
    assert.equal(p().respostas.length, 0);
    if (!marca) continue;
    assert.match(p().historico.at(-1).acao, /EM ATENDIMENTO$/);
    await irAdm(adm, '#/adm/atrasados');
    const linha = [...adm.document.querySelectorAll('#app tbody tr')].find(x => x.textContent.includes('SUP-0003'));
    assert.match(linha.textContent, /12 h.*EM ATENDIMENTO/s, caso + ': continua nos atrasados');
    // F5 e abrir de novo não repetem a linha do histórico
    const { w: outra } = await abrirAdm(adm.localStorage.getItem(CHAVE));
    await irAdm(outra, '#/adm/t8/P-0004' + fim);
    assert.equal(outra.__adm.pedido('P-0004').historico.length, passos + 1, caso);
    // sem resposta da equipe, a mensagem de quem pediu volta para ABERTO, mas não recomeça as 48 h
    outra.ApiSuporteArea.receberResposta(outra.__adm.estado(), outra.__adm.pedido('P-0004'), 'E então?', 'Carla Mendes', Date.now());
    assert.equal(outra.__adm.pedido('P-0004').status, 'ABERTO');
    assert.equal(outra.__adm.pedido('P-0004').prazo_desde, prazo);
  }
  // abrir só para ver um já respondido ou concluído não muda nada, nem pela página pública
  for (const status of ['RESPONDIDO', 'CONCLUÍDO', 'FECHADO', 'EM ATENDIMENTO']) {
    const S = JSON.parse(exemplo);
    S.pedidos.find(p => p.id === 'P-0004').status = status;
    S.pedidos.find(p => p.id === 'P-0004').su11_ts = Date.now();
    const { w: adm } = await abrirAdm(JSON.stringify(S));
    const antes = JSON.stringify(adm.__adm.pedido('P-0004'));
    await irAdm(adm, '#/adm/t8/P-0004');
    assert.equal(JSON.stringify(adm.__adm.pedido('P-0004')), antes, status);
  }
  await irAdm(base, '#/pedido/P-0004');
  assert.equal(base.__adm.pedido('P-0004').status, 'ABERTO', 'quem pediu não marca');
});

// Decisão do Endio (30/12/2026): o pedido ao líder muda sozinho, com a mesma regra do problema técnico.
test('Pedido ao líder: abrir ou responder marca EM ATENDIMENTO, e o status segue sozinho até concluir, nos dois lados', async () => {
  for (const fim of ['?responder=1', '']) {
    const w = await abrirSuporte();
    const A = w.ApiSuporteArea;
    const p = nova(A, TIPOS_CONVERSA[0]);
    const S = JSON.parse(w.localStorage.getItem(CHAVE));
    S.perfil_adm = 'principal';
    const { w: adm } = await abrirAdm(JSON.stringify(S));
    const selo = () => adm.document.querySelector('.sa-det-topo .selo').textContent;
    const doOutroLado = () => { passar(adm, w); return A.obter('advogados', 'ADV-0105', p.id); };
    const abertos = async () => { await irAdm(adm, '#/adm'); return adm.document.querySelector('#app a[href="#/adm/lider"]').closest('.sup-card').querySelector('.sup-num').textContent; };
    assert.equal(await abertos(), '1');
    await irAdm(adm, '#/adm/lider');
    assert.equal(adm.__adm.pedido(p.id).status, 'ABERTO', 'a lista não marca');
    for (const vez of [1, 2]) {
      const antes = adm.__adm.pedido(p.id).historico.length;
      await irAdm(adm, '#/adm/t6/' + p.id + fim);
      assert.equal(selo(), 'EM ATENDIMENTO', fim + ' vez ' + vez);
      assert.ok(adm.document.querySelector('.sa-det-topo .selo').matches('.s-amarelo'), 'a mesma cor do técnico');
      const h = adm.__adm.pedido(p.id).historico;
      assert.deepEqual([h.length, h.at(-1).acao, h.at(-1).quem], [antes + 1, 'Aberto para atendimento · EM ATENDIMENTO', 'Armando Ferrari Neto']);
      assert.equal(doOutroLado().status, 'EM ATENDIMENTO', 'quem pediu vê o mesmo');
      assert.ok(doOutroLado().historico.some(x => /EM ATENDIMENTO/.test(x.acao)));
      assert.equal(await abertos(), '1', 'em atendimento continua contando como em aberto');
      await irAdm(adm, '#/adm/atrasados');
      assert.ok(!adm.document.querySelector(`#app a[href*="${p.id}"]`), 'pedido ao líder não tem prazo de 48 h');
      await irAdm(adm, '#/adm/t6/' + p.id + fim);
      assert.equal(adm.__adm.pedido(p.id).historico.length, antes + 1, 'abrir de novo não repete o histórico');
      if (vez === 2) await espera(1600); // dois envios em menos de 1,5 s contam como clique duplo
      digitar(adm, 'f-t6-' + p.id + '-resposta', 'Resposta ' + vez);
      clicar(adm, '[data-act="enviar-t6"]');
      assert.equal(selo(), 'RESPONDIDO');
      assert.equal(doOutroLado().status, 'RESPONDIDO');
      assert.equal(await abertos(), '0');
      assert.equal(A.responder('advogados', 'ADV-0105', p.id, 'Mais um detalhe ' + vez).pedido.status, 'ABERTO');
      avisarAdm(w, adm);
      assert.equal(adm.__adm.pedido(p.id).status, 'ABERTO', 'quem pediu respondeu: volta para a equipe');
    }
    await irAdm(adm, '#/adm/t6/' + p.id + fim);
    assert.equal(selo(), 'EM ATENDIMENTO');
    assert.equal(adm.document.querySelectorAll('.sup-chamado .chip, .sup-chamado select:not([data-act="trocar-perfil"])').length, 0, 'ninguém escolhe o status');
    await concluirNaTela(adm);
    assert.equal(selo(), 'CONCLUÍDO');
    assert.equal(doOutroLado().status, 'CONCLUÍDO');
    w.close();
  }
});

test('Pedido ao líder: só o líder da equipe e o principal gestor marcam EM ATENDIMENTO; respondido, encaminhado e concluído não mudam', async () => {
  const { w: base } = await abrirAdm('{}');
  const exemplo = JSON.stringify(base.__adm.estado());
  for (const [perfil, marca] of [['lider:L1', 'Líder Marcos Lima'], ['principal', 'Armando Ferrari Neto'], ['lider:L2', ''], ['ti', ''], ['gestor', '']]) {
    const { w: adm } = await abrirAdm(JSON.stringify({ ...JSON.parse(exemplo), perfil_adm: perfil }));
    await irAdm(adm, '#/adm/t6/P-0001?responder=1');
    const p = adm.__adm.pedido('P-0001');
    assert.equal(p.status, marca ? 'EM ATENDIMENTO' : 'ABERTO', perfil);
    if (marca) assert.equal(p.historico.at(-1).quem, marca);
  }
  for (const status of ['RESPONDIDO', 'ENCAMINHADO À T.I.', 'CONCLUÍDO', 'EM ATENDIMENTO']) {
    const S = JSON.parse(exemplo);
    S.pedidos.find(p => p.id === 'P-0001').status = status;
    const { w: adm } = await abrirAdm(JSON.stringify(S));
    const antes = JSON.stringify(adm.__adm.pedido('P-0001'));
    await irAdm(adm, '#/adm/t6/P-0001');
    assert.equal(JSON.stringify(adm.__adm.pedido('P-0001')), antes, status);
  }
  await irAdm(base, '#/pedido/P-0001');
  assert.equal(base.__adm.pedido('P-0001').status, 'ABERTO', 'quem pediu não marca');
  await semGravar(base, async () => {
    await irAdm(base, '#/adm/t6/P-0001');
    assert.equal(base.__adm.pedido('P-0001').status, 'ABERTO');
    assert.match(base.document.getElementById('toast').textContent, /não foi marcado como EM ATENDIMENTO/);
  });
});

test('Suporte: nenhuma tela mostra nota interna de quem construiu', async () => {
  const nota = /ORIGEM DO GRID|DE DESTINO:|\?\?\?|pend[êe]ncia \d|n[ãa]o criar|\(tela \d|regra \d|reuni[ãa]o de|provis[óo]ri|se[çc][ãa]o \d|PDF v\d/i;
  const { w: base } = await abrirAdm('{}');
  const exemplo = base.__adm.estado();
  for (const perfil of ['principal', 'gestor', 'ti', 'lider:L1']) {
    const { w: adm } = await abrirAdm(JSON.stringify({ ...exemplo, perfil_adm: perfil }));
    for (const tela of ['#/adm', '#/adm/lider', '#/adm/ti', '#/adm/sugestoes', '#/adm/ouvidoria', '#/adm/atrasados', '#/adm/avisos', '#/adm/t6/P-0001', '#/adm/t8/P-0004', '#/adm/resp/P-0005', '#/adm/resp/P-0006', '#/t1', '#/t3', '#/t5', '#/meus', '#/pedido/P-0001', '#/tutorial', '#/testes']) {
      await irAdm(adm, tela);
      const visto = adm.document.getElementById('app').textContent.match(nota);
      assert.equal(visto && visto[0], null, perfil + ' ' + tela);
    }
  }
  assert.doesNotMatch(ler('app/suporte/js/2-telas.js').match(/const TXT_SOBRE = .*/)[0], nota, 'janela Sobre o módulo');
});

test('Problema técnico: o navegador não grava ao abrir: continua ABERTO, avisa uma vez e a abertura seguinte marca', async () => {
  const { w } = await abrirAdm(null);
  const aviso = w.document.getElementById('toast');
  const antes = JSON.stringify(w.__adm.pedido('P-0004'));
  await semGravar(w, async () => {
    await irAdm(w, '#/adm/t8/P-0004');
    assert.equal(JSON.stringify(w.__adm.pedido('P-0004')), antes);
    assert.match(aviso.textContent, /Não foi possível gravar.*não foi marcado como EM ATENDIMENTO/);
    assert.equal(w.document.querySelector('.sa-det-topo .selo').textContent, 'ABERTO');
    aviso.textContent = '';
    w.__adm.render();
    assert.equal(aviso.textContent, '', 'redesenhar não repete o aviso');
  });
  await irAdm(w, '#/adm/ti');
  await irAdm(w, '#/adm/t8/P-0004');
  assert.equal(w.__adm.pedido('P-0004').status, 'EM ATENDIMENTO');
});

test('Enviar resposta grava sempre RESPONDIDO: rascunho antigo com "Em atendimento" e status passado à função não valem', async () => {
  const { w: antiga } = await abrirAdm('{}');
  Object.assign(antiga.__adm.rasc('t8-P-0004'), { resposta: 'Texto guardado antes', status: 'Em atendimento' });
  const { w: adm } = await abrirAdm(JSON.stringify(antiga.__adm.estado()));
  await irAdm(adm, '#/adm/t8/P-0004');
  assert.equal(adm.document.getElementById('f-t8-P-0004-resposta').value, 'Texto guardado antes', 'o texto do rascunho continua');
  assert.equal(adm.__adm.rasc('t8-P-0004').status, 'Em atendimento');
  clicar(adm, '[data-act="enviar-t8"]');
  assert.equal(adm.__adm.pedido('P-0004').status, 'RESPONDIDO');
  assert.match(adm.__adm.pedido('P-0004').historico.at(-1).acao, /status RESPONDIDO/);
  assert.doesNotMatch(adm.localStorage.getItem(CHAVE), /"status":"Em atendimento"/, 'o rascunho sai junto com o envio');
  // nem pela função, nos quatro tipos
  for (const [id, certo] of [['P-0001', 'RESPONDIDO'], ['P-0002', 'RESPONDIDO'], ['P-0005', 'RESPONDIDA'], ['P-0006', 'RESPONDIDA']]) {
    assert.ok(adm.__adm.responder(adm.__adm.pedido(id), 'T.I.', 'Teste', 'Oi', 'EM ATENDIMENTO'));
    assert.equal(adm.__adm.pedido(id).status, certo, id);
  }
});

test('Concluir: líder e corretor não concluem, nem chamando a função; gestor e T.I. só no que já podem ver', async () => {
  const w = await abrirSuporte();
  const { w: base } = await abrirAdm('{}'); // pedidos de exemplo
  const exemplo = JSON.stringify(base.__adm.estado());
  const ids = { lider: 'P-0001', tecnico: 'P-0004', sugestao: 'P-0005', ouvidoria: 'P-0006' };
  const pode = { 'lider:L1': [], 'lider:L2': [], ti: ['tecnico'], gestor: ['sugestao'], principal: ['lider', 'tecnico', 'sugestao', 'ouvidoria'] };
  for (const [perfil, tipos] of Object.entries(pode)) {
    const { w: adm } = await abrirAdm(JSON.stringify({ ...JSON.parse(exemplo), perfil_adm: perfil }));
    for (const c of TIPOS_CONVERSA) {
      const id = ids[c.tipo];
      await irAdm(adm, '#/adm/' + c.rota + '/' + id);
      assert.equal(!!adm.document.querySelector('[data-act="concluir"]'), tipos.includes(c.tipo), perfil + ' · botão em ' + c.tipo);
      assert.equal(adm.__adm.concluir(adm.__adm.pedido(id)), tipos.includes(c.tipo), perfil + ' · função em ' + c.tipo);
    }
  }
  // corretor: página pública e área de trabalho
  for (const id of ['P-0001', 'P-0003']) {
    await irAdm(base, '#/pedido/' + id);
    assert.ok(base.document.querySelector('[data-act="responder-site"]'));
    assert.ok(!base.document.querySelector('[data-act="concluir"]'));
    assert.equal(base.__adm.concluir(base.__adm.pedido(id)), false, 'fora da ADM a função recusa, qualquer que seja o perfil gravado');
  }
  assert.ok(!Object.keys(w.ApiSuporteArea).some(k => /^concluir|resolveu/i.test(k)), 'quem pediu não tem como concluir');
  w.close();
});

test('Falar com o líder: só o ADMIN escreve, o líder lê e quem pediu nunca vê', async () => {
  const segredo = 'Marcos, confira a comissão antes de responder.';
  const { w: adm } = await abrirAdm('{}');
  const id = 'P-0001';
  const p = () => adm.__adm.pedido(id);
  await irAdm(adm, '#/adm/t6/' + id); // abrir já marca EM ATENDIMENTO; daqui em diante, a mensagem ao líder não muda nada
  assert.equal(p().status, 'EM ATENDIMENTO');
  const antes = JSON.stringify([p().status, p().historico, p().respostas, adm.__adm.estado().avisos]);
  assert.equal(adm.document.querySelector('[data-act="falar-lider"]').nextElementSibling, adm.document.querySelector('[data-act="enviar-t6"]'), 'ao lado do Enviar resposta');
  clicar(adm, '[data-act="falar-lider"]');
  clicar(adm, '[data-act="enviar-lider"]');
  assert.match(adm.document.querySelector('.campo.tem-erro').textContent, /Escreva a mensagem ao líder/);
  digitar(adm, 'f-fl-' + id + '-mensagem', segredo);
  clicar(adm, '[data-act="enviar-lider"]');
  assert.equal(p().mensagens_lider.length, 1);
  assert.match(adm.document.getElementById('app').textContent, new RegExp(segredo));
  assert.equal(JSON.stringify([p().status, p().historico, p().respostas, adm.__adm.estado().avisos]), antes, 'status, histórico, conversa e avisos não mudam');
  // corretor na página pública
  for (const rota of ['#/meus', '#/pedido/' + id]) {
    await irAdm(adm, rota);
    assert.doesNotMatch(adm.document.getElementById('app').textContent, /confira a comissão|Mensagens ao líder/, rota);
  }
  // o líder lê, mas não tem o botão; a T.I. e o outro líder não abrem o pedido
  const gravado = JSON.parse(adm.localStorage.getItem(CHAVE));
  for (const [perfil, ve] of [['lider:L1', true], ['lider:L2', false], ['ti', false], ['gestor', false]]) {
    const { w: x } = await abrirAdm(JSON.stringify({ ...gravado, perfil_adm: perfil }));
    await irAdm(x, '#/adm/t6/' + id);
    assert.equal(x.document.getElementById('app').textContent.includes(segredo), ve, perfil);
    assert.ok(!x.document.querySelector('[data-act="falar-lider"]'), perfil + ' sem o botão');
    assert.equal(x.__adm.mensagemAoLider(x.__adm.pedido(id), 'Outra'), false, perfil + ' recusado na função');
  }
  // área de trabalho: a lista nem sai da API
  const w = await abrirSuporte();
  const meu = nova(w.ApiSuporteArea, TIPOS_CONVERSA[0]);
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.pedidos.find(x => x.id === meu.id).mensagens_lider = [{ ts: Date.now(), quem: 'Armando', papel: 'Gestor', texto: segredo }];
  w.localStorage.setItem(CHAVE, JSON.stringify(S));
  assert.doesNotMatch(JSON.stringify([w.ApiSuporteArea.listar('advogados', 'ADV-0105'), w.ApiSuporteArea.obter('advogados', 'ADV-0105', meu.id)]), /confira a comissão/);
  assert.doesNotMatch(JSON.stringify(w.ApiSuporteArea.responder('advogados', 'ADV-0105', meu.id, 'Oi')), /confira a comissão/);
  assert.equal(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos.find(x => x.id === meu.id).mensagens_lider.length, 1, 'a resposta de quem pediu não apaga a mensagem ao líder');
  // sem líder responsável: o botão explica
  const { w: outra } = await abrirAdm(w.localStorage.getItem(CHAVE));
  await irAdm(outra, '#/adm/t6/' + meu.id);
  clicar(outra, '[data-act="falar-lider"]');
  assert.match(outra.document.getElementById('toast').textContent, /não tem líder responsável/);
  // o que vai do líder à T.I. também não leva a mensagem
  await admResponde(adm, '#/adm/t6/' + id, 't6-' + id, 'Resposta.', 'enviar-t6', id);
  await irAdm(adm, '#/adm/t7/' + id);
  Object.assign(adm.__adm.rasc('t7-' + id), { modulo: 'ITBI', problema: 'Não abre.' });
  clicar(adm, '[data-act="enviar-t7"]');
  assert.doesNotMatch(JSON.stringify(adm.__adm.estado().pedidos.at(-1)), /confira a comissão/);
  w.close();
});

test('Pedidos antigos: FECHADO e FECHADA aparecem como CONCLUÍDO, com a conversa, sem mudar o que está gravado', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const criados = TIPOS_CONVERSA.map(c => nova(A, c));
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.pedidos.forEach((p, i) => {
    p.status = i < 2 ? 'FECHADO' : 'FECHADA';
    p.resolvido = 'sim';
    p.respostas = [{ ts: p.criado_ts + 1, quem: 'Líder Marcos Lima', papel: 'Líder', texto: 'Resposta antiga ' + i }];
    p.historico.push({ ts: p.criado_ts + 2, quem: 'Helena', acao: 'Resolveu? NÃO · pedido reaberto pelo usuário' }, { ts: p.criado_ts + 3, quem: 'Helena', acao: 'Resolveu? SIM · pedido fechado pelo usuário' });
  });
  const antigo = JSON.stringify(S.pedidos);
  w.localStorage.setItem(CHAVE, JSON.stringify(S));
  const { w: adm } = await abrirAdm(JSON.stringify(S));
  for (const [i, p] of criados.entries()) {
    clicar(w, '.tm-lado [data-act="sa-meus"]');
    assert.doesNotMatch(w.document.querySelector('.sa-main').textContent, /FECHAD|Resolveu/);
    clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
    await irAdm(adm, '#/adm/' + TIPOS_CONVERSA[i].rota + '/' + p.id + '?ver=1');
    for (const tela of [w.document.querySelector('.sa-main'), adm.document.getElementById('app')]) {
      assert.match(tela.textContent, /CONCLUÍDO/);
      assert.match(tela.textContent, new RegExp('Resposta antiga ' + i));
      assert.match(tela.textContent, /Pedido fechado pelo usuário/);
      assert.doesNotMatch(tela.textContent, /FECHAD|Resolveu/);
      assert.ok(!tela.querySelector('textarea'), 'não recebe resposta');
    }
    assert.ok(A.responder('advogados', 'ADV-0105', p.id, 'Oi').erro);
  }
  assert.equal(JSON.stringify(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos), antigo);
  assert.equal(JSON.stringify(adm.__adm.estado().pedidos), antigo);
  w.close();
});

test('Página pública: o corretor responde, o rascunho da resposta é da conta e do pedido, e a denúncia segue sigilosa', async () => {
  const { w, erros } = await abrirAdm('{}');
  const local = () => w.localStorage.getItem(CHAVE);
  const campo = id => 'f-rp-' + id + '-resposta';
  w.__adm.estado().corretor_id = 'c2';
  await irAdm(w, '#/pedido/P-0006');
  clicar(w, '[data-act="responder-site"]');
  assert.match(w.document.querySelector('.campo.tem-erro').textContent, /Escreva a sua resposta/);
  digitar(w, campo('P-0006'), 'Tenho mais uma prova.');
  await espera(300);
  assert.doesNotMatch(local(), /Tenho mais uma prova/, 'rascunho só nesta aba');
  await irAdm(w, '#/pedido/P-0002');
  assert.equal(w.document.getElementById(campo('P-0002')).value, '', 'outro pedido');
  await irAdm(w, '#/pedido/P-0006');
  assert.equal(w.document.getElementById(campo('P-0006')).value, 'Tenho mais uma prova.');
  clicar(w, '[data-act="responder-site"]');
  const p = w.__adm.pedido('P-0006');
  assert.equal(p.status, 'NOVA');
  assert.equal(p.respostas.at(-1).quem, '(sigiloso)');
  assert.doesNotMatch(JSON.stringify([p.respostas, p.historico]), /Paulo/);
  assert.equal(w.document.getElementById(campo('P-0006')).value, '', 'campo limpo');
  // outra conta não abre o pedido
  w.__adm.estado().corretor_id = 'c1';
  await irAdm(w, '#/meus');
  await irAdm(w, '#/pedido/P-0006');
  assert.ok(!w.document.querySelector('[data-act="responder-site"]'));
  assert.deepEqual(erros, []);
});

test('Um protocolo técnico por vez: a conversa continua sem permitir envio repetido à T.I.', async () => {
  const { w } = await abrirAdm('{}');
  const id = 'P-0005';
  const link = () => w.document.querySelector('a[href="#/adm/resolver/' + id + '"]');
  await admResponde(w, '#/adm/resp/' + id, 'rg-' + id, 'Vamos fazer.', 'enviar-rg', id);
  await irAdm(w, '#/adm/resolver/' + id);
  w.__adm.rasc('rs-' + id).obs = 'Fazer.';
  clicar(w, '[data-act="enviar-rs"]');
  const novo = w.__adm.estado().pedidos.at(-1);
  passarCliqueDuplo(w);
  await admResponde(w, '#/adm/resp/' + id, 'rg-' + id, 'Já está com a T.I.', 'enviar-rg', id);
  await irAdm(w, '#/adm/sugestoes');
  assert.equal(w.__adm.pedido(id).status, 'RESPONDIDA');
  assert.ok(!link(), 'o protocolo ainda está aberto');
  await irAdm(w, '#/adm/t8/' + novo.id);
  await concluirNaTela(w);
  await irAdm(w, '#/adm/sugestoes');
  assert.ok(link(), 'protocolo concluído: pode enviar outro');
});

test('Outra aba aberta não devolve ao campo o texto já enviado: o envio e o rascunho são gravados juntos', async () => {
  const { w } = await abrirAdm('{}');
  const casos = [['t6', 't6-', 'P-0001', 'enviar-t6', 'resposta'], ['t8', 't8-', 'P-0004', 'enviar-t8', 'resposta'], ['resp', 'rg-', 'P-0005', 'enviar-rg', 'resposta'], ['t6', 'fl-', 'P-0001', 'enviar-lider', 'mensagem']];
  for (const [rota, k, id, botao, campo] of casos) {
    await irAdm(w, '#/adm/' + rota + '/' + id);
    if (k === 'fl-') clicar(w, '[data-act="falar-lider"]');
    const texto = 'Texto enviado por ' + botao;
    digitar(w, 'f-' + k + id + '-' + campo, texto);
    const gravados = [];
    const original = w.Storage.prototype.setItem;
    w.Storage.prototype.setItem = function (chave, valor) {
      if (chave === CHAVE) gravados.push(JSON.parse(valor));
      return original.call(this, chave, valor);
    };
    clicar(w, '[data-act="' + botao + '"]');
    await espera(300); // passa também a gravação automática do rascunho
    w.Storage.prototype.setItem = original;
    assert.ok(gravados.length, botao);
    for (const S of gravados) {
      assert.match(JSON.stringify(S.pedidos), new RegExp(texto));
      assert.doesNotMatch(JSON.stringify(S.rascunhos), new RegExp(texto), botao);
    }
  }
});

// ---------- uma tela de chamado só (29/12/2026) ----------
const listaDoTipo = { lider: 'lider', tecnico: 'ti', sugestao: 'sugestoes', ouvidoria: 'ouvidoria' };
const nomesDosBotoes = linha => [...linha.querySelectorAll('.gb')].map(b => b.textContent.replace(/[^A-Za-zÀ-ú. ]/g, '').trim());

test('Chamado na ADM: a mesma tela nos quatro tipos, com a estrutura da tela de quem pediu', async () => {
  const w = await abrirSuporte();
  const criados = TIPOS_CONVERSA.map(c => nova(w.ApiSuporteArea, c));
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const partes = raizTela => [...raizTela.querySelectorAll('.sa-cartao')].map(c => (c.querySelector('.sa-det-topo') ? 'topo' : c.querySelector('h2').textContent));
  clicar(w, '.tm-lado [data-act="sa-meus"]');
  for (const [i, p] of criados.entries()) {
    const c = TIPOS_CONVERSA[i];
    clicar(w, '.tm-lado [data-act="sa-meus"]');
    clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
    await irAdm(adm, '#/adm/' + c.rota + '/' + p.id); // endereço antigo
    const tela = adm.document.querySelector('.sup-chamado');
    assert.deepEqual(partes(tela), partes(w.document.querySelector('.sa-main')), c.tipo);
    const topo = tela.querySelector('.sa-det-topo');
    assert.match(topo.querySelector('h1').textContent, new RegExp('Assunto ' + c.tipo));
    assert.ok(topo.textContent.includes(p.protocolo || p.id));
    assert.match(topo.textContent, /Aberto em \d{2}\/\d{2}\/\d{4}/);
    assert.ok(topo.lastElementChild.querySelector('.selo'), 'status à direita');
    const caixas = [...tela.querySelectorAll('.sa-metas > .sa-meta')].map(x => x.textContent);
    assert.match(caixas[0], /^Quem pediu.*Helena/);
    assert.equal(tela.querySelectorAll('.sa-meta').length, caixas.length, 'nenhuma caixa solta de largura inteira');
    assert.equal(caixas.some(x => /^Anexos/.test(x)), c.tipo !== 'sugestao');
    const conversa = tela.querySelectorAll('.sa-cartao')[1];
    assert.equal(conversa.querySelector('.sa-conversa').nextElementSibling, conversa.querySelector('textarea[name="resposta"]').closest('.campo'), 'o campo vem logo depois da conversa');
    assert.doesNotMatch(tela.textContent, /Os dados já cadastrados|tela \d de 8/);
    assert.equal(!!tela.querySelector('[data-act="falar-lider"]'), c.tipo === 'lider');
    assert.ok(tela.querySelector('[data-act="concluir"]') && tela.querySelector('[data-act="' + c.botao + '"]'));
    if (c.tipo === 'ouvidoria') {
      assert.match(caixas[0], /sigiloso/);
      assert.doesNotMatch(adm.document.title, /Assunto/, 'o assunto da denúncia não vai para o título da aba');
    }
  }
  // a denúncia continua fechada para os outros perfis
  const estado = JSON.parse(w.localStorage.getItem(CHAVE));
  for (const perfil of ['gestor', 'ti', 'lider:L1']) {
    const { w: x } = await abrirAdm(JSON.stringify({ ...estado, perfil_adm: perfil }));
    await irAdm(x, '#/adm/resp/' + criados[3].id + '?responder=1');
    assert.ok(!x.document.querySelector('.sup-chamado'), perfil);
    assert.doesNotMatch(x.document.getElementById('app').textContent, /Pedido ouvidoria|Helena/, perfil);
  }
  w.close();
});

test('Listas da ADM: só Abrir é azul e vem primeiro; os outros botões da linha ficam brancos', async () => {
  const w = await abrirSuporte();
  const criados = TIPOS_CONVERSA.map(c => nova(w.ApiSuporteArea, c));
  const estado = JSON.parse(w.localStorage.getItem(CHAVE));
  estado.horas_extra = 72; // o pedido técnico entra nos atrasados
  // respondidos: a linha mostra também Enviar ao suporte técnico e Resolver
  for (const p of estado.pedidos) if (p.id === criados[0].id) p.status = 'RESPONDIDO'; else if (p.id === criados[2].id) p.status = 'RESPONDIDA';
  const { w: adm } = await abrirAdm(JSON.stringify(estado));
  const vistos = new Set();
  for (const lista of [...Object.values(listaDoTipo), 'atrasados']) {
    await irAdm(adm, '#/adm/' + lista);
    const linhas = [...adm.document.querySelectorAll('td.acoes')];
    assert.ok(linhas.length, lista);
    for (const linha of linhas) {
      const nomes = nomesDosBotoes(linha);
      assert.equal(nomes[0], 'Abrir', lista);
      nomes.forEach(n => vistos.add(n));
      assert.deepEqual([...linha.querySelectorAll('.gb')].map(b => b.className), nomes.map((_, i) => (i ? 'gb' : 'gb prim')), lista + ': ' + nomes);
    }
  }
  assert.deepEqual([...vistos].sort(), ['Abrir', 'Cobrar', 'Enviar ao suporte técnico', 'Resolver', 'Responder']);
  w.close(); adm.close();
});

test('Mensagens ao líder: bloco próprio, fora do cartão da conversa', async () => {
  const { w } = await abrirAdm('{}');
  await irAdm(w, '#/adm/t6/P-0001');
  clicar(w, '[data-act="falar-lider"]');
  digitar(w, 'f-fl-P-0001-mensagem', 'Só para o líder.');
  clicar(w, '[data-act="enviar-lider"]');
  const cartoes = [...w.document.querySelectorAll('.sup-chamado .sa-cartao')];
  assert.match(cartoes[2].querySelector('h2').textContent, /Mensagens ao líder/);
  assert.match(cartoes[2].textContent, /Só para o líder\./);
  assert.doesNotMatch(cartoes[1].textContent, /Só para o líder\./);
});

test('Listas da ADM: Abrir é o primeiro botão em qualquer status; Responder só no que aceita resposta', async () => {
  const w = await abrirSuporte();
  const status = {
    lider: ['ABERTO', 'RESPONDIDO', 'ENCAMINHADO À T.I.', 'CONCLUÍDO', 'FECHADO'],
    tecnico: ['ABERTO', 'EM ATENDIMENTO', 'RESPONDIDO', 'CONCLUÍDO', 'FECHADO'],
    sugestao: ['NOVA', 'EM ANÁLISE', 'RESPONDIDA', 'ENVIADA AO SETOR TÉCNICO', 'CONCLUÍDO', 'FECHADA'],
    ouvidoria: ['NOVA', 'EM ANÁLISE', 'RESPONDIDA', 'CONCLUÍDO', 'FECHADA']
  };
  const casos = TIPOS_CONVERSA.flatMap(c => status[c.tipo].map(s => ({ c, s, id: nova(w.ApiSuporteArea, c).id })));
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  casos.forEach(x => { S.pedidos.find(p => p.id === x.id).status = x.s; });
  const { w: adm } = await abrirAdm(JSON.stringify(S));
  for (const { c, s, id } of casos) {
    await irAdm(adm, '#/adm/' + listaDoTipo[c.tipo]);
    const linha = adm.document.querySelector('a[href^="#/adm/' + c.rota + '/' + id + '"]').closest('tr');
    const fim = /CONCLUÍDO|FECHAD/.test(s);
    const extra = c.tipo === 'lider' && s === 'RESPONDIDO' ? ['Enviar ao suporte técnico'] : s === 'RESPONDIDA' && c.tipo === 'sugestao' ? ['Resolver'] : [];
    assert.deepEqual(nomesDosBotoes(linha), ['Abrir', ...(fim ? [] : ['Responder']), ...extra], c.tipo + ' ' + s);
    await irAdm(adm, linha.querySelector('.gb').getAttribute('href'));
    assert.ok(adm.document.querySelector('.sup-chamado .sa-conversa'), c.tipo + ' ' + s);
    assert.equal(!!adm.document.querySelector('textarea[name="resposta"]'), !fim, 'Abrir já permite responder: ' + c.tipo + ' ' + s);
    assert.notEqual(adm.document.activeElement.tagName, 'TEXTAREA', 'Abrir começa do topo');
    if (fim) continue;
    await irAdm(adm, '#/adm/' + listaDoTipo[c.tipo]);
    await irAdm(adm, '#/adm/' + c.rota + '/' + id + '?responder=1');
    for (let i = 0; i < 50 && adm.document.activeElement.name !== 'resposta'; i++) await espera(20);
    assert.equal(adm.document.activeElement.name, 'resposta', 'Responder vai ao campo: ' + c.tipo);
  }
  w.close();
});

test('Depois de enviar: fica no chamado, campo limpo, mensagem no fim e status novo; Voltar vai para a lista certa', async () => {
  const w = await abrirSuporte();
  for (const c of TIPOS_CONVERSA) {
    const p = nova(w.ApiSuporteArea, c);
    const S = JSON.parse(w.localStorage.getItem(CHAVE));
    if (c.tipo === 'tecnico') S.horas_extra = 72;
    const { w: adm } = await abrirAdm(JSON.stringify(S));
    const rolagens = [];
    adm.scrollTo = x => rolagens.push(x);
    const endereco = '#/adm/' + c.rota + '/' + p.id + '?responder=1';
    await irAdm(adm, '#/adm/' + listaDoTipo[c.tipo]);
    // ao abrir para responder, a tela rola até o campo e põe o cursor nele: só depois disso começa a conta das rolagens
    const noCampo = () => ate(() => adm.document.activeElement.name === 'resposta', 'o cursor não chegou ao campo');
    await irAdm(adm, endereco);
    await noCampo();
    digitar(adm, 'f-' + c.k + p.id + '-resposta', 'Resposta nova');
    rolagens.length = 0;
    const historia = adm.history.length;
    clicar(adm, '[data-act="' + c.botao + '"]');
    await ate(() => rolagens.length, 'não rolou até a mensagem nova');
    await espera(20); // uma segunda rolagem também seria contada
    assert.equal(adm.location.hash, endereco, 'continua no chamado');
    assert.equal(adm.history.length, historia, 'o envio não cria página no navegador');
    assert.equal(adm.document.getElementById('f-' + c.k + p.id + '-resposta').value, '');
    assert.equal(textos(adm).at(-1), 'Resposta nova');
    assert.equal(rolagens.length, 1, 'leva até a mensagem nova');
    assert.equal(adm.document.querySelector('.sa-det-topo .selo').textContent, c.respondido);
    assert.equal(adm.document.querySelector('[data-voltar]').getAttribute('href'), '#/adm/' + listaDoTipo[c.tipo]);
    // sair e voltar não envia de novo
    await irAdm(adm, '#/adm/' + listaDoTipo[c.tipo]);
    adm.history.back();
    await ate(() => adm.location.hash === endereco, 'não voltou ao chamado');
    await noCampo();
    assert.equal(adm.location.hash, endereco);
    assert.equal(adm.__adm.pedido(p.id).respostas.length, 1);
    await concluirNaTela(adm);
    assert.equal(adm.location.hash, endereco);
    assert.equal(adm.document.querySelector('.sa-det-topo .selo').textContent, 'CONCLUÍDO');
    assert.match(adm.document.querySelector('.sup-chamado').textContent, /não recebe mais respostas/);
    if (c.tipo === 'tecnico') {
      await irAdm(adm, '#/adm/t8/' + p.id + '?de=atrasados');
      assert.equal(adm.document.querySelector('[data-voltar]').getAttribute('href'), '#/adm/atrasados', 'aberto pelos atrasados volta para eles');
    }
  }
  // quem pediu, na área de trabalho e na página pública
  const p = nova(w.ApiSuporteArea, TIPOS_CONVERSA[0]);
  const rolagens = [];
  w.scrollTo = x => rolagens.push(x);
  clicar(w, '.tm-lado [data-act="sa-meus"]');
  clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
  await espera(20);
  rolagens.length = 0;
  digitar(w, 'sa-resposta', 'Mais um dado');
  clicar(w, '[data-act="sa-responder"]');
  await espera(20);
  assert.equal(textos(w).at(-1), 'Mais um dado');
  assert.equal(w.document.getElementById('sa-resposta').value, '');
  assert.ok(rolagens.length, 'leva até a mensagem nova');
  const { w: site } = await abrirAdm('{}');
  await irAdm(site, '#/pedido/P-0001');
  digitar(site, 'f-rp-P-0001-resposta', 'Resposta pública');
  clicar(site, '[data-act="responder-site"]');
  assert.equal(site.location.hash, '#/pedido/P-0001');
  assert.equal(textos(site).at(-1), 'Resposta pública');
  assert.ok(site.document.querySelector('.sa-metas'), 'dados lado a lado também na página pública');
  w.close();
});

// ---------- correções do QA e da conferência de padrão (29/12/2026) ----------
const trocarPerfil = (adm, valor) => {
  const campo = adm.document.querySelector('[data-act="trocar-perfil"]');
  campo.value = valor;
  campo.dispatchEvent(new adm.Event('change', { bubbles: true }));
};

test('Mesmo status, mesma cor na ADM, na página pública e na área do usuário', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const p = nova(A, TIPOS_CONVERSA[2]);
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  await irAdm(adm, '#/adm/resp/' + p.id + '?ver=1');
  const seloDe = (janela, texto) => [...janela.document.querySelectorAll('#app .selo')].find(s => s.textContent === texto)?.className;
  assert.equal(seloDe(adm, 'EM ANÁLISE'), 'selo s-amarelo');
  passar(adm, w);
  clicar(w, '[data-act="sa-meus"]');
  assert.equal(seloDe(w, 'EM ANÁLISE'), 'selo s-amarelo');
  for (const st of ['EM ANÁLISE', 'EM ATENDIMENTO', 'ENCAMINHADO À T.I.']) assert.equal(A.corStatus(st), 's-amarelo', st);
  for (const rel of ['app/suporte/js/1-dados.js', 'lib/kit/ls-suporte-area.js']) assert.doesNotMatch(ler(rel), /const (corStatus|classePill)\b/, rel + ': a regra da cor é uma só');
});

test('Área do usuário: enviar em branco marca todos os campos errados, com a frase embaixo de cada um', async () => {
  const w = await abrirSuporte();
  clicar(w, '[data-act="sa-tipo"][data-v="tecnico"]');
  clicar(w, '[data-act="sa-enviar"]');
  const campos = () => [...w.document.querySelectorAll('.sa-main .campo.tem-erro')];
  assert.equal(campos().length, 3, 'módulo, assunto e descrição');
  campos().forEach(c => assert.ok(c.lastElementChild.matches('.erro') && c.lastElementChild.textContent.trim(), 'a frase é a última coisa do campo'));
  assert.equal(w.document.getElementById('sa-assunto').getAttribute('aria-invalid'), 'true');
  digitar(w, 'sa-assunto', 'Erro');
  assert.equal(campos().length, 2, 'só o campo corrigido sai do vermelho');
  clicar(w, '[data-act="sa-opcao"][data-v="Cadastre-se"]');
  assert.equal(campos().length, 1);
  // resposta vazia, no chamado
  const p = nova(w.ApiSuporteArea, TIPOS_CONVERSA[0]);
  w.LS.ir('suporte?pedido=' + p.id);
  await espera(20);
  clicar(w, '[data-act="sa-responder"]');
  assert.ok(w.document.getElementById('sa-resposta').closest('.campo.tem-erro').querySelector('.erro'));
});

test('Clique duplo em Enviar mensagem sem módulo não marca módulo nenhum, na área e na página pública', async () => {
  const w = await abrirSuporte();
  clicar(w, '[data-act="sa-tipo"][data-v="tecnico"]');
  clicarNoPonto(w, w.document.querySelector('[data-act="sa-enviar"]'));
  // a tela subiu: no mesmo ponto agora está um módulo
  clicarNoPonto(w, w.document.querySelector('[data-act="sa-opcao"]'));
  assert.equal(w.document.querySelector('.chip.on'), null);
  clicarNoPonto(w, w.document.querySelector('[data-act="sa-opcao"]'), 40, 40);
  assert.ok(w.document.querySelector('.chip.on'), 'um clique em outro ponto marca');

  const { w: site } = await abrirAdm(null);
  await irAdm(site, '#/t3');
  clicarNoPonto(site, site.document.querySelector('[data-act="enviar-destino"]'));
  await espera(10);
  clicarNoPonto(site, site.document.querySelector('.chip'));
  assert.equal(site.document.querySelector('.chip.on'), null);
  clicarNoPonto(site, site.document.querySelector('.chip'), 40, 40);
  assert.ok(site.document.querySelector('.chip.on'));
});

test('ADM: o rascunho da resposta é de quem escreveu; outro perfil não vê nem envia', async () => {
  const { w: adm } = await abrirAdm(null);
  const texto = () => adm.document.getElementById('f-t6-P-0001-resposta').value;
  await irAdm(adm, '#/adm/t6/P-0001');
  digitar(adm, 'f-t6-P-0001-resposta', 'Texto do principal gestor');
  trocarPerfil(adm, 'lider:L1');
  assert.equal(texto(), '', 'o líder não vê o texto do gestor');
  clicar(adm, '[data-act="enviar-t6"]');
  assert.equal(adm.__adm.estado().pedidos.find(p => p.id === 'P-0001').respostas.length, 0, 'nem envia');
  digitar(adm, 'f-t6-P-0001-resposta', 'Texto do líder');
  trocarPerfil(adm, 'principal');
  assert.equal(texto(), 'Texto do principal gestor');
  await espera(300);
  // depois de recarregar, continua separado
  const { w: outra } = await abrirAdm(adm.localStorage.getItem(CHAVE));
  await irAdm(outra, '#/adm/t6/P-0001');
  assert.equal(outra.document.getElementById('f-t6-P-0001-resposta').value, 'Texto do principal gestor');
  trocarPerfil(outra, 'lider:L1');
  assert.equal(outra.document.getElementById('f-t6-P-0001-resposta').value, 'Texto do líder');
});

test('Concluir avisa que há resposta não enviada; Cancelar mantém o texto e Concluir o descarta', async () => {
  const { w: adm } = await abrirAdm(null);
  const janela = () => adm.document.getElementById('modal');
  await irAdm(adm, '#/adm/t6/P-0001');
  clicar(adm, '[data-act="concluir"]');
  assert.doesNotMatch(janela().textContent, /não enviada/, 'sem texto escrito, sem aviso');
  const botoes = [...janela().querySelectorAll('.mpe button')];
  assert.deepEqual(botoes.map(b => [b.textContent, b.dataset.lado]), [['Cancelar', 'esquerda'], ['Concluir', 'direita']]);
  botaoDaJanela(adm, 'Cancelar').click();
  digitar(adm, 'f-t6-P-0001-resposta', 'Ainda não enviei');
  clicar(adm, '[data-act="concluir"]');
  assert.match(janela().textContent, /Há uma resposta escrita e não enviada\. Se você concluir agora, ela será perdida\./);
  botaoDaJanela(adm, 'Cancelar').click();
  assert.ok(janela().hidden);
  assert.equal(adm.document.getElementById('f-t6-P-0001-resposta').value, 'Ainda não enviei');
  await concluirNaTela(adm);
  const S = adm.__adm.estado();
  assert.equal(S.pedidos.find(p => p.id === 'P-0001').status, adm.ApiSuporteArea.CONCLUIDO);
  assert.equal(S.pedidos.find(p => p.id === 'P-0001').respostas.length, 0);
  assert.doesNotMatch(JSON.stringify(S.rascunhos), /Ainda não enviei/);
});

test('Clique duplo em Concluir não fecha a janela de confirmação', async () => {
  const { w: adm } = await abrirAdm(null);
  await irAdm(adm, '#/adm/t6/P-0001');
  const janela = adm.document.getElementById('modal');
  clicarNoPonto(adm, adm.document.querySelector('[data-act="concluir"]'));
  assert.ok(!janela.hidden);
  clicarNoPonto(adm, janela.querySelector('.mfundo'));
  assert.ok(!janela.hidden, 'o segundo clique cai no fundo e é ignorado');
  clicarNoPonto(adm, janela.querySelector('.mfundo'), 5, 5);
  assert.ok(janela.hidden, 'um clique de propósito no fundo fecha');
  assert.equal(adm.__adm.estado().pedidos.find(p => p.id === 'P-0001').status, 'EM ATENDIMENTO', 'não concluiu');
});

test('Área do usuário: F5 e Voltar do navegador ficam no mesmo chamado, e o link não abre o chamado de outra pessoa', async () => {
  const w = await abrirSuporte();
  const p = nova(w.ApiSuporteArea, TIPOS_CONVERSA[0]);
  const alheio = w.ApiSuporteArea.enviar('advogados', 'ADV-0104', { tipo: 'lider', opcao: 'E-mail', assunto: 'Assunto alheio', texto: 'Segredo', nome: 'Outra pessoa' }).pedido;
  clicar(w, '[data-act="sa-meus"]');
  clicar(w, '[data-act="sa-abrir"][data-id="' + p.id + '"]');
  assert.equal(w.location.hash, '#/suporte?pedido=' + p.id);
  // F5: página nova, no mesmo endereço
  const nova2 = pagina('app/dashboard/advogados/index.html', Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)])));
  nova2.LS.ir(w.location.hash.slice(2));
  await ate(() => nova2.document.querySelector('.sa-det-topo h2'), 'chamado depois do F5');
  assert.match(nova2.document.querySelector('.sa-det-topo h2').textContent, /Assunto lider/);
  // Voltar do navegador: Meus pedidos, depois o formulário
  w.history.back();
  await ate(() => w.document.querySelector('.sa-grade'), 'Meus pedidos');
  w.history.back();
  await ate(() => w.document.getElementById('sa-assunto'), 'formulário');
  w.history.go(2);
  await ate(() => w.document.querySelector('.sa-det-topo'), 'Avançar volta ao chamado');
  // chamado de outra conta
  w.LS.ir('suporte?pedido=' + alheio.id);
  await ate(() => /Pedido não encontrado/.test(w.document.querySelector('.sa-main').textContent), 'chamado de outra conta');
  const tela = w.document.querySelector('.sa-main').textContent;
  assert.doesNotMatch(tela, /alheio|Segredo/);
  assert.ok(w.document.querySelector('.sa-main [data-act="sa-meus"]').matches('.btn.contorno'), 'Voltar branco com contorno');
});

test('Celular: tocar em tipo de ajuda, Novo pedido ou Meus pedidos leva ao conteúdo; no computador a tela não anda', async () => {
  const preparar = (w, largura) => {
    w.innerWidth = largura;
    w.Element.prototype.getBoundingClientRect = function () { return { top: this.matches('.sa-main') ? 700 : 0, bottom: 0, height: 0, left: 0, right: 0, width: 0 }; };
    const idas = [];
    w.scrollTo = (a, b) => idas.push(typeof a === 'object' ? a.top : b);
    return idas;
  };
  const w = await abrirSuporte();
  let idas = preparar(w, 390);
  for (const alvo of ['[data-act="sa-tipo"][data-v="sugestao"]', '[data-act="sa-meus"]', '[data-act="sa-novo"]']) {
    idas.length = 0;
    clicar(w, alvo);
    assert.equal(idas.at(-1), 688, alvo);
  }
  idas = preparar(w, 1280);
  clicar(w, '[data-act="sa-meus"]');
  assert.deepEqual(idas, []);

  const { w: site } = await abrirAdm(null);
  await irAdm(site, '#/t2');
  idas = preparar(site, 390);
  for (const alvo of ['[data-act="destino"][data-d="tecnico"]', '.tm-lado a[href="#/meus"]', '.tm-pills a[href="#/t1"]']) {
    idas.length = 0;
    clicar(site, alvo);
    await ate(() => idas.length, alvo);
    assert.equal(idas.at(-1), 688, alvo);
  }
  idas.length = 0;
  clicar(site, '[data-act="destino"][data-d="lider"]');
  await ate(() => idas.length, 'já estava nele');
  assert.equal(idas.at(-1), 688, 'já estava nele: também desce');
});

test('Meus pedidos igual nas duas versões: títulos, data completa, lista vazia e ícone', async () => {
  const w = await abrirSuporte();
  nova(w.ApiSuporteArea, TIPOS_CONVERSA[0]);
  clicar(w, '[data-act="sa-meus"]');
  const { w: site } = await abrirAdm(null);
  await irAdm(site, '#/meus');
  const titulos = d => [...d.querySelectorAll('.sa-bloco h3')].map(x => x.textContent);
  assert.deepEqual(titulos(site.document), titulos(w.document));
  assert.match(site.document.querySelector('.sa-c-data + td, td.sa-c-data').closest('tr').firstElementChild.textContent, /^\d\d\/\d\d\/\d{4} \d\d:\d\d$/);
  assert.equal(site.document.querySelector('.tc-vazio').textContent, w.document.querySelector('.tc-vazio').textContent);
  assert.match(site.document.querySelector('a[href="#/pedido/P-0001"]').textContent, /📂/);
  await irAdm(site, '#/t2');
  assert.deepEqual([...site.document.querySelectorAll('.sa-acoes button')].map(b => b.textContent), ['✕ Limpar', '📨 Enviar mensagem']);
});

// ---------- última rodada (29/12/2026): 48 h, observação da equipe, gravação que falha, tipo do envio e textos iguais ----------
const HORA = 3600000;
// O navegador recusa gravar os pedidos enquanto fazer() roda.
async function semGravar(w, fazer) {
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (k, v) {
    if (k === CHAVE) throw new Error('QuotaExceededError');
    return original.call(this, k, v);
  };
  try {
    await fazer();
  } finally {
    w.Storage.prototype.setItem = original;
  }
}

test('48 h: cobrar sem resposta da equipe não recomeça o prazo nem tira o protocolo dos atrasados; depois da resposta, recomeça', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const p = nova(A, TIPOS_CONVERSA[1]);
  const S = JSON.parse(w.localStorage.getItem(CHAVE));
  S.pedidos[0].criado_ts -= 60 * HORA;
  S.pedidos[0].prazo_desde -= 60 * HORA;
  const inicio = S.pedidos[0].prazo_desde;
  w.localStorage.setItem(CHAVE, JSON.stringify(S));
  for (const texto of ['Alguém pode ver?', 'Ainda estou esperando.']) {
    const r = A.responder('advogados', 'ADV-0105', p.id, texto).pedido;
    assert.equal(r.prazo_desde, inicio, texto);
    assert.equal(r.status, 'ABERTO');
    assert.equal(r.historico.at(-1).acao, 'Resposta de quem pediu · status ABERTO');
  }
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const atrasados = async () => {
    await irAdm(adm, '#/adm/atrasados');
    return adm.document.querySelector('#app table').textContent.includes(p.protocolo);
  };
  assert.ok(await atrasados(), 'continua nos atrasados');
  // a página pública usa a mesma regra
  adm.ApiSuporteArea.receberResposta(adm.__adm.estado(), adm.__adm.pedido(p.id), 'De novo', 'Helena', Date.now());
  assert.equal(adm.__adm.pedido(p.id).prazo_desde, inicio);
  // a equipe responde e só então a mensagem de quem pediu recomeça as 48 h
  await admResponde(adm, '#/adm/t8/' + p.id, 't8-' + p.id, 'Estamos vendo.', 'enviar-t8', p.id);
  passar(adm, w);
  const antes = Date.now();
  const r = A.responder('advogados', 'ADV-0105', p.id, 'Obrigada, falta um detalhe.').pedido;
  assert.ok(r.prazo_desde >= antes);
  assert.match(r.historico.at(-1).acao, /\(prazo de 48 h recomeça\)$/);
  const segunda = A.responder('advogados', 'ADV-0105', p.id, 'Mais um.').pedido;
  assert.equal(segunda.prazo_desde, r.prazo_desde, 'a segunda seguida não recomeça');
  assert.doesNotMatch(segunda.historico.at(-1).acao, /recomeça/);
  avisarAdm(w, adm);
  assert.ok(!(await atrasados()));
  // só o suporte técnico tem prazo
  const l = nova(A, TIPOS_CONVERSA[0]);
  assert.equal(A.responder('advogados', 'ADV-0105', l.id, 'Oi').pedido.prazo_desde, undefined);
  w.close();
});

test('Mais observações do líder para a T.I.: só a equipe vê, na área do usuário e na página pública', async () => {
  const OBS = 'Observação interna 123';
  const semObs = (txt, msg) => assert.doesNotMatch(txt, /Mais observações|Observação interna 123/, msg);
  const encaminhar = async (adm, id) => {
    await admResponde(adm, '#/adm/t6/' + id, 't6-' + id, 'Resposta do líder', 'enviar-t6', id);
    await irAdm(adm, '#/adm/t7/' + id);
    Object.assign(adm.__adm.rasc('t7-' + id), { modulo: 'ITBI', problema: 'Não abre.', obs: OBS });
    clicar(adm, '[data-act="enviar-t7"]');
    await espera(30);
    const t = adm.__adm.estado().pedidos.find(x => x.origem_id === id);
    await irAdm(adm, '#/adm/t8/' + t.id);
    assert.match(adm.document.querySelector('.sa-conversa').textContent, /Mais observações: Observação interna 123/, 'a T.I. vê');
    return t;
  };
  // área do usuário
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const p = nova(A, TIPOS_CONVERSA[0]);
  const { w: adm } = await abrirAdm(w.localStorage.getItem(CHAVE));
  const t = await encaminhar(adm, p.id);
  passar(adm, w);
  clicar(w, '[data-act="sa-meus"]');
  clicar(w, '[data-act="sa-abrir"][data-id="' + t.id + '"]');
  assert.match(w.document.querySelector('.sa-conversa').textContent, /Não abre\./);
  semObs(w.document.querySelector('.sa-main').textContent, 'área');
  semObs(JSON.stringify([A.obter('advogados', 'ADV-0105', t.id), A.listar('advogados', 'ADV-0105')]), 'dados entregues à área');
  assert.equal(A.responder('advogados', 'ADV-0105', t.id, 'Certo').pedido.campos.obs, undefined);
  assert.equal(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos.find(x => x.id === t.id).campos.obs, OBS, 'continua gravada para a equipe');
  // página pública
  const { w: site } = await abrirAdm(null);
  const tp = await encaminhar(site, 'P-0001');
  await irAdm(site, '#/pedido/' + tp.id);
  assert.match(site.document.querySelector('.sa-conversa').textContent, /Não abre\./);
  semObs(site.document.getElementById('app').textContent, 'página pública');
  w.close();
});

test('Navegador não grava: responder, encaminhar, sugestão à T.I., falar com o líder e concluir voltam atrás, com o texto e o erro na tela', async () => {
  const { w: adm } = await abrirAdm(null);
  const d = adm.document;
  const casos = [
    ['P-0001', 't6', 'enviar-t6', 't6-', { resposta: 'Texto do líder' }, 'resposta'],
    ['P-0002', 't8', 'enviar-t8', 't8-', { resposta: 'Texto da T.I.' }, 'resposta'],
    ['P-0005', 'resp', 'enviar-rg', 'rg-', { resposta: 'Texto do gestor' }, 'resposta'],
    ['P-0006', 'resp', 'enviar-rg', 'rg-', { resposta: 'Texto do principal' }, 'resposta'],
    ['P-0001', 't7', 'enviar-t7', 't7-', { modulo: 'ITBI', problema: 'Problema digitado', obs: 'Obs digitada' }, 'problema'],
    ['P-0005', 'resolver', 'enviar-rs', 'rs-', { obs: 'Observação digitada' }, 'obs'],
    ['P-0001', 't6', 'enviar-lider', 'fl-', { mensagem: 'Recado digitado' }, 'mensagem']
  ];
  for (const [id, rota, botao, k, texto, campo] of casos) {
    await irAdm(adm, '#/adm/' + rota + '/' + id);
    passarCliqueDuplo(adm);
    if (botao === 'enviar-lider') clicar(adm, '[data-act="falar-lider"]');
    Object.assign(adm.__adm.rasc(k + id), texto);
    const antes = JSON.stringify(adm.__adm.estado().pedidos);
    const avisos = adm.__adm.estado().avisos.length;
    const gravado = adm.localStorage.getItem(CHAVE);
    d.getElementById('toast').textContent = '';
    await semGravar(adm, async () => {
      clicar(adm, '[data-act="' + botao + '"]');
      await espera(20);
      assert.equal(JSON.stringify(adm.__adm.estado().pedidos), antes, botao + ' ' + id + ': desfeito');
      assert.equal(adm.__adm.estado().avisos.length, avisos, botao + ': nenhum aviso');
      assert.equal(adm.localStorage.getItem(CHAVE), gravado);
      const area = d.querySelector('textarea[name="' + campo + '"][data-r="' + k + id + '"]');
      assert.equal(area.value, texto[campo], botao + ': o texto continua no campo');
      assert.match(area.closest('.campo').querySelector('.erro').textContent, /Não foi possível gravar.*Nada foi enviado/);
      assert.doesNotMatch(d.getElementById('toast').textContent, /enviada|Enviada|aberto/, botao + ': não diz que deu certo');
    });
    // o navegador volta a gravar: o mesmo botão funciona
    passarCliqueDuplo(adm);
    clicar(adm, '[data-act="' + botao + '"]');
    await espera(20);
    assert.notEqual(JSON.stringify(adm.__adm.estado().pedidos), antes, botao + ': a nova tentativa grava');
    assert.match(d.getElementById('toast').textContent, /enviada|Enviada|aberto/);
    assert.equal(JSON.stringify(JSON.parse(adm.localStorage.getItem(CHAVE)).pedidos), JSON.stringify(adm.__adm.estado().pedidos), botao + ': gravado');
  }
  // concluir, com uma resposta ainda não enviada
  await irAdm(adm, '#/adm/t8/P-0004');
  adm.__adm.rasc('t8-P-0004').resposta = 'Ainda não enviei';
  const antes = JSON.stringify(adm.__adm.pedido('P-0004'));
  await semGravar(adm, async () => {
    await concluirNaTela(adm);
    assert.equal(JSON.stringify(adm.__adm.pedido('P-0004')), antes);
    assert.match(d.getElementById('toast').textContent, /Não foi possível gravar.*não foi concluído/);
    assert.equal(d.querySelector('textarea[name="resposta"]').value, 'Ainda não enviei');
    assert.ok(d.querySelector('[data-act="concluir"]'), 'continua podendo concluir');
    // também quando a função é chamada direto
    assert.equal(adm.__adm.concluir(adm.__adm.pedido('P-0004')), null);
    assert.equal(JSON.stringify(adm.__adm.pedido('P-0004')), antes);
  });
  passarCliqueDuplo(adm);
  await concluirNaTela(adm);
  assert.equal(adm.__adm.pedido('P-0004').status, 'CONCLUÍDO');
  assert.equal(d.getElementById('toast').textContent, 'Chamado concluído.');
});

test('Envios da ADM: cada um só aceita o tipo de pedido dele', async () => {
  const { w: adm } = await abrirAdm(null);
  const d = adm.document;
  const certo = { 'enviar-t6': ['lider'], 'enviar-t7': ['lider'], 'enviar-t8': ['tecnico'], 'enviar-rs': ['sugestao'], 'enviar-rg': ['sugestao', 'ouvidoria'], 'enviar-lider': ['lider'] };
  const pedidos = { lider: 'P-0001', tecnico: 'P-0003', sugestao: 'P-0005', ouvidoria: 'P-0006' };
  await irAdm(adm, '#/adm');
  // respondidos, para a recusa vir do tipo e não da situação do pedido
  Object.values(pedidos).forEach(id => { adm.__adm.pedido(id).status = id === 'P-0005' || id === 'P-0006' ? 'RESPONDIDA' : 'RESPONDIDO'; });
  let recusas = 0;
  for (const [acao, tipos] of Object.entries(certo)) {
    for (const [tipo, id] of Object.entries(pedidos)) {
      if (tipos.includes(tipo)) continue;
      for (const k of ['t6-', 't7-', 't8-', 'rs-', 'rg-', 'fl-']) Object.assign(adm.__adm.rasc(k + id), { resposta: 'x', status: 'Respondido', modulo: 'ITBI', problema: 'x', obs: 'x', mensagem: 'x' });
      const antes = JSON.stringify(adm.__adm.estado().pedidos);
      d.getElementById('toast').textContent = '';
      d.getElementById('app').insertAdjacentHTML('beforeend', '<button id="trocado" data-act="' + acao + '" data-id="' + id + '"></button>');
      d.getElementById('trocado').click();
      assert.equal(JSON.stringify(adm.__adm.estado().pedidos), antes, acao + ' em ' + tipo);
      assert.match(d.getElementById('toast').textContent, /não é deste tipo de pedido/, acao + ' em ' + tipo);
      recusas++;
    }
  }
  assert.equal(recusas, 17);
});

test('Página pública e área do usuário: mesmos erros, mesmo aviso, "sigilosa" na Denúncia e textos de exemplo no modelo novo', async () => {
  const w = await abrirSuporte();
  const { w: site } = await abrirAdm(null);
  const erros = d => [...d.querySelectorAll('.campo .erro')].map(e => e.textContent);
  const linhaDaDenuncia = d => [...d.querySelectorAll('.tm-lado-bt')].find(b => /Denúncia/.test(b.textContent)).querySelector('small').textContent;
  for (const [tipo, rota] of [['lider', 't2'], ['tecnico', 't3'], ['ouvidoria', 't5']]) {
    passarCliqueDuplo(w);
    passarCliqueDuplo(site);
    clicar(w, '[data-act="sa-tipo"][data-v="' + tipo + '"]');
    await espera(10);
    clicar(w, '[data-act="sa-enviar"]');
    await espera(10);
    await irAdm(site, '#/' + rota);
    clicar(site, '[data-act="enviar-destino"]');
    await espera(10);
    assert.deepEqual(erros(site.document), erros(w.document), tipo);
    assert.equal(erros(w.document).at(-1), 'Descreva o seu pedido.');
    if (tipo === 'tecnico') assert.equal(erros(w.document)[0], 'Escolha o módulo com problema.');
    for (const x of [w, site]) assert.match(x.document.body.textContent, /Confira os campos marcados em vermelho\./, tipo);
    assert.equal(site.document.querySelectorAll('.campo .rot').length, 0, 'todos os títulos de campo são label');
  }
  assert.equal(linhaDaDenuncia(site.document), 'sigilosa');
  assert.equal(linhaDaDenuncia(w.document), 'sigilosa');
  // telas da ADM
  for (const [rota, abrir] of [['t6/P-0001', '[data-act="falar-lider"]'], ['t7/P-0001', ''], ['t8/P-0002', ''], ['resolver/P-0005', '']]) {
    ['P-0001', 'P-0005'].forEach(id => { site.__adm.pedido(id).status = id === 'P-0001' ? 'RESPONDIDO' : 'RESPONDIDA'; });
    await irAdm(site, '#/adm/' + rota);
    if (abrir) clicar(site, abrir);
    const exemplos = [...site.document.querySelectorAll('#app textarea')].map(t => t.placeholder);
    assert.ok(exemplos.length, rota);
    exemplos.forEach(x => assert.match(x, /^Escreva aqui .+\.\.\.$/, rota));
  }
});

test('Navegador não grava: pedido novo da página pública, cobrar e marcar em análise voltam atrás, com o texto e o erro na tela', async () => {
  const { w } = await abrirAdm(null);
  const d = w.document;
  const pedidos = () => JSON.stringify(w.__adm.estado().pedidos);
  const aviso = () => d.getElementById('toast').textContent;
  // pedido novo, nos quatro destinos
  for (const [rota, opcao] of [['t2', 'E-mail'], ['t3', 'ITBI'], ['t4', ''], ['t5', 'Zap']]) {
    await irAdm(w, '#/' + rota);
    passarCliqueDuplo(w);
    if (opcao) [...d.querySelectorAll('.chip')].find(b => b.dataset.v === opcao).click();
    digitar(w, 'f-t1-assunto', 'Assunto ' + rota);
    digitar(w, 'f-t1-pedido', 'Pedido ' + rota);
    const antes = JSON.stringify(w.__adm.estado());
    await semGravar(w, async () => {
      clicar(w, '[data-act="enviar-destino"]');
      await espera(20);
      assert.equal(JSON.stringify(w.__adm.estado()), antes, rota + ': desfeito, sem gastar número de protocolo');
      assert.equal(d.getElementById('f-t1-assunto').value, 'Assunto ' + rota);
      assert.equal(d.getElementById('f-t1-pedido').value, 'Pedido ' + rota);
      if (opcao) assert.equal(d.querySelector('.chip.on').dataset.v, opcao);
      assert.match(d.querySelector('.sa-main .erro').textContent, /Não foi possível gravar.*Nada foi enviado/);
      assert.equal(d.querySelector('.lsmsg'), null, 'sem a mensagem de enviado');
      assert.equal(w.location.hash, '#/' + rota);
    });
    passarCliqueDuplo(w);
    clicar(w, '[data-act="enviar-destino"]');
    await espera(20);
    assert.ok(d.querySelector('.lsmsg'), rota + ': a nova tentativa envia');
    assert.equal(JSON.stringify(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos), pedidos());
    passarCliqueDuplo(w);
    clicar(w, '.lsm-carta-btn');
  }
  // cobrar
  await irAdm(w, '#/adm/atrasados');
  passarCliqueDuplo(w);
  let antes = JSON.stringify(w.__adm.estado());
  await semGravar(w, async () => {
    clicar(w, '[data-act="cobrar"][data-id="P-0004"]');
    assert.equal(JSON.stringify(w.__adm.estado()), antes);
    assert.match(aviso(), /Não foi possível gravar.*SUP-0003 não foi cobrado/);
  });
  clicar(w, '[data-act="cobrar"][data-id="P-0004"]');
  assert.match(aviso(), /SU-11 reenviada para SUP-0003/);
  // marcar em análise: o chamado abre, continua NOVA e avisa
  await irAdm(w, '#/adm');
  antes = pedidos();
  await semGravar(w, async () => {
    await irAdm(w, '#/adm/resp/P-0005?ver=1');
    assert.equal(pedidos(), antes);
    assert.match(aviso(), /Não foi possível gravar.*não foi marcado como EM ANÁLISE/);
    assert.equal(d.querySelector('.sa-det-topo .selo').textContent, 'NOVA');
  });
  await irAdm(w, '#/adm/sugestoes');
  await irAdm(w, '#/adm/resp/P-0005?ver=1');
  assert.equal(w.__adm.pedido('P-0005').status, 'EM ANÁLISE');
});

test('Sugestões e Denúncias: o botão Responder marca EM ANÁLISE, como o Abrir; se não gravar, continua NOVA e avisa', async () => {
  const { w: base } = await abrirAdm('{}');
  const exemplo = JSON.stringify(base.__adm.estado());
  for (const [id, lista] of [['P-0005', 'sugestoes'], ['P-0006', 'ouvidoria']]) {
    for (const botao of ['Abrir', 'Responder']) {
      const caso = id + ' ' + botao;
      const { w } = await abrirAdm(exemplo);
      const p = () => w.__adm.pedido(id);
      const selo = () => w.document.querySelector('.sa-det-topo .selo').textContent;
      const pelaLista = async () => {
        await irAdm(w, '#/adm/' + lista);
        const link = [...w.document.querySelectorAll('a.gb[href*="/' + id + '"]')].find(b => b.textContent.includes(botao));
        await irAdm(w, link.getAttribute('href'));
      };
      const antes = JSON.stringify(p());
      const passos = p().historico.length;
      await semGravar(w, async () => {
        await pelaLista();
        assert.equal(JSON.stringify(p()), antes, caso + ': desfeito');
        assert.equal(selo(), 'NOVA', caso);
        assert.match(w.document.getElementById('toast').textContent, /Não foi possível gravar.*não foi marcado como EM ANÁLISE/, caso);
      });
      await pelaLista();
      assert.equal(selo(), 'EM ANÁLISE', caso);
      assert.equal(JSON.parse(w.localStorage.getItem(CHAVE)).pedidos.find(x => x.id === id).status, 'EM ANÁLISE', caso);
      await pelaLista();
      assert.equal(p().historico.length, passos + 1, caso + ': abrir de novo não repete a linha do histórico');
      if (botao === 'Responder') await ate(() => w.document.activeElement.name === 'resposta', caso + ': o cursor continua indo ao campo');
    }
  }
});

test('Suporte: nenhuma outra ação diz que deu certo quando o navegador não grava', async () => {
  const { w } = await abrirAdm(null);
  const d = w.document;
  const aviso = () => d.getElementById('toast').textContent;
  const mudar = (seletor, valor) => {
    const el = d.querySelector(seletor);
    el.value = valor;
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  // resposta do corretor na página pública
  await irAdm(w, '#/pedido/P-0003');
  passarCliqueDuplo(w);
  digitar(w, 'f-rp-P-0003-resposta', 'Ainda não chegou.');
  let antes = JSON.stringify(w.__adm.estado());
  await semGravar(w, async () => {
    clicar(w, '[data-act="responder-site"]');
    await espera(20);
    assert.equal(JSON.stringify(w.__adm.estado()), antes);
    assert.equal(d.getElementById('f-rp-P-0003-resposta').value, 'Ainda não chegou.');
    assert.match(d.querySelector('.campo .erro').textContent, /Não foi possível gravar/);
    mudar('[data-act="trocar-corretor"]', 'c2');
    assert.match(aviso(), /O corretor não foi trocado/);
    assert.equal(d.querySelector('[data-act="trocar-corretor"]').value, 'c1');
  });
  // relógio, perfil, exemplos e notas
  await irAdm(w, '#/adm');
  antes = JSON.stringify(w.__adm.estado());
  await semGravar(w, async () => {
    clicar(w, '[data-act="mais24"]');
    assert.match(aviso(), /O relógio não mudou/);
    mudar('[data-act="trocar-perfil"]', 'ti');
    assert.match(aviso(), /O perfil não foi trocado/);
    assert.equal(d.querySelector('[data-act="trocar-perfil"]').value, 'principal');
    passarCliqueDuplo(w);
    clicar(w, '[data-act="restaurar"]');
    passarCliqueDuplo(w);
    botaoDaJanela(w, 'Restaurar dados de exemplo').click();
    assert.match(aviso(), /Os exemplos não foram restaurados/);
    await espera(20);
    passarCliqueDuplo(w);
    clicar(w, '[data-act="notas"]');
    passarCliqueDuplo(w);
    d.getElementById('nota-nova').value = 'Nota digitada';
    botaoDaJanela(w, 'Adicionar').click();
    assert.match(aviso(), /A nota não foi adicionada/);
    assert.equal(d.getElementById('nota-nova').value, 'Nota digitada');
    assert.equal(JSON.stringify(w.__adm.estado()), antes);
  });
  botaoDaJanela(w, 'Fechar').click();
  await espera(20);
  // senha master e botão Testes gravam em outras chaves
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    clicar(w, '[data-act="bt-menu"]');
    clicar(w, '[data-act="bt-criar"]');
    d.getElementById('bt-novo').value = 'Teste digitado';
    d.getElementById('toast').textContent = '';
    clicar(w, '[data-act="bt-salvar"]');
    assert.match(d.getElementById('bt-aviso').textContent, /O teste não foi salvo/);
    assert.equal(d.getElementById('bt-novo').value, 'Teste digitado');
    assert.equal(aviso(), '');
    w.localStorage.removeItem('lovesale_previa_adm_entrada_v1');
    clicar(w, '[data-act="bt-cancelar"]');
    clicar(w, '[data-act="pin-ok"]');
    assert.match(d.getElementById('pin-erro').textContent, /A área continua fechada/);
    assert.equal(aviso(), '');
  } finally {
    w.Storage.prototype.setItem = original;
  }
});

test('Anexo que o navegador não guarda não entra no pedido, na área e na página pública', async () => {
  const w = await abrirSuporte();
  const { w: site } = await abrirAdm(null);
  await irAdm(site, '#/t2');
  for (const [x, campo] of [[w, 'sa-arquivo'], [site, 'f-t1-anexos']]) {
    x.indexedDB = { open() { throw new Error('bloqueado'); } };
    const el = x.document.getElementById(campo);
    Object.defineProperty(el, 'files', { configurable: true, value: [new x.File(['texto'], 'nota.txt', { type: 'text/plain' })] });
    el.dispatchEvent(new x.Event('change', { bubbles: true }));
    await espera(30);
    const area = x.document.querySelector('.sa-anexar');
    assert.match(area.querySelector('.erro').textContent, /nota\.txt: não foi possível guardar neste navegador/);
    assert.equal(area.querySelector('.sa-anexos'), null);
  }
  assert.equal(site.document.getElementById('toast').textContent, 'Alguns arquivos não foram anexados.');
  w.close();
});
