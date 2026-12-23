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

function pagina(rel) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  autenticarAdm(dom.window);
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
  Object.defineProperty(w.document, 'currentScript', { get: () => ({ src: 'http://localhost/app/suporte/js/1-dados.js' }) });
  w.fetch = () => Promise.reject(new Error('sem rede'));
  // const/let de um eval não valem no outro: os cinco arquivos rodam juntos, como no navegador (mesmo escopo global de scripts).
  w.eval(['js/1-dados.js', 'js/2-telas.js', 'js/3-adm.js', 'js/4-testes.js', 'js/5-app.js'].map(rel => fs.readFileSync(path.join(raiz, 'app/suporte', rel), 'utf8')).join(String.fromCharCode(10) + ';' + String.fromCharCode(10)) + ';window.__adm = { estado: () => S, pedido, rasc };');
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

test('SUPORTE em Todas as Mensagens abre a página dentro da área de trabalho, sem ir para app/suporte', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const r = w.ApiAdvogados.obter('ADV-0105');
  w.ApiAdvogados.st.gravar('sessao', { email: r.d.email, reg: 'ADV-0105' });
  w.LS.ir('todas-mensagens');
  await espera(20);
  // O botão do suporte fica no pé das conversas com a rede (Roberto, 22/12/2026).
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
  assert.equal(w.LS.rota(), 'todas-mensagens', 'Voltar retorna a Todas as mensagens');
});

test('Tela de envio: faixa com Novo pedido / Meus pedidos, opções em cima e assunto + descrição embaixo', async () => {
  const w = await abrirSuporte();
  const d = w.document;
  assert.match(d.querySelector('.tm-faixa').textContent, /SUPORTE LOVE SALE/);
  assert.ok(d.querySelector('.tm-faixa [data-act="sa-novo"]') && d.querySelector('.tm-faixa [data-act="sa-meus"]'));
  const passo1 = d.querySelectorAll('.sa-cartao-cab')[0];
  const passo2 = d.querySelectorAll('.sa-cartao-cab')[1];
  assert.match(passo1.textContent, /Passo 1 · Opções/);
  assert.match(passo2.textContent, /Passo 2 · Pedido/);
  const chip = d.querySelector('[data-act="sa-opcao"]');
  const assunto = d.getElementById('sa-assunto');
  assert.ok(chip.compareDocumentPosition(assunto) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'opções vêm antes do assunto');
  assert.ok(d.getElementById('sa-texto') && d.querySelector('[data-act="sa-limpar"]') && d.querySelector('[data-act="sa-enviar"]'));
  assert.ok(!d.getElementById('sa-arquivo'), 'líder de vendas não leva anexo');
  for (const tipo of ['tecnico', 'ouvidoria']) {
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
    ['lider', 'Zap', /Protocolo P-\d{4}/],
    ['tecnico', 'Locação', /Protocolo SUP-\d{4}/],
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
  clicar(w, '[data-act="sa-opcao"][data-v="Zap"]');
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

test('Anexos: suporte técnico só print (imagem); denúncia aceita documento; limites', () => {
  const A = pagina('app/dashboard/advogados/index.html').ApiSuporteArea;
  const png = { name: 'tela.png', size: 1000, type: 'image/png' };
  const pdf = { name: 'prova.pdf', size: 1000, type: 'application/pdf' };
  assert.equal(A.validarAnexos('tecnico', [png, pdf]).aceitos.length, 1);
  assert.match(A.validarAnexos('tecnico', [pdf]).recusados[0], /só imagem/);
  assert.equal(A.validarAnexos('ouvidoria', [png, pdf]).aceitos.length, 2);
  assert.match(A.validarAnexos('tecnico', [{ ...png, size: 6 * 1024 * 1024 }]).recusados[0], /maior que 5 MB/);
  assert.match(A.validarAnexos('lider', [png]).recusados[0], /não leva anexo/);
  assert.match(A.validarAnexos('ouvidoria', [png], [png, png, png]).recusados[0], /limite/);
});

test('Integração com a ADM: líder, T.I., gestor e ouvidoria recebem, respondem e o usuário vê, lê e resolve', async () => {
  const w = await abrirSuporte();
  const A = w.ApiSuporteArea;
  const enviar = (tipo, opcao) => A.enviar('advogados', 'ADV-0105', { tipo, opcao, assunto: 'Assunto ' + tipo, texto: 'Texto ' + tipo, nome: 'Helena' }).pedido;
  const pl = enviar('lider', 'Zap');
  const pt = enviar('tecnico', 'Cadastros');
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
  const p = A.enviar('advogados', 'ADV-0105', { tipo: 'lider', opcao: 'Zap', assunto: 'a', texto: 'b', nome: 'Helena' }).pedido;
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
  const ROTINA = ['Agenda pessoal', 'Contas a pagar', 'Visitas do dia', 'Indicações', 'Reunião'];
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

test('Líder de vendas sem líder vinculado: o texto diz que vai à ADM e o pedido é visível ao principal gestor', async () => {
  const w = await abrirSuporte();
  const botao = w.document.querySelector('[data-act="sa-tipo"][data-v="lider"]');
  assert.match(botao.textContent, /sem líder vinculado: vai à ADM/);
  assert.match(w.document.querySelector('.sa-cartao-corpo .inp-trav').textContent, /Sem líder cadastrado: o pedido vai à ADM/);
  clicar(w, '[data-act="sa-opcao"][data-v="Zap"]');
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
  ['Agenda pessoal', 'Contas a pagar', 'Visitas do dia', 'Indicações', 'Reunião'].forEach(t => assert.ok(titulos.includes(t), 'mostra ' + t));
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
