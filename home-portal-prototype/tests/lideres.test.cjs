/* Teste local de fluxo DOM do módulo Líderes de Vendas (LID-0000), incluindo as quatro estações da ADM:
  "+ Convidar líder" (ADM · link pessoal com token de uso único), promoção de Corretor ATIVO (corretor_origem_id, dados reaproveitados, CORRETOR + LIDER),
  Grid 5 (aceitar/devolver corretor em 48 h), Grid 6 Minha equipe (vagas RN-19, ATIVO COM EQUIPE RN-20, link ?ref=LID-0000) e mural.
  Depende do jsdom em ../../love-sale/frontend/node_modules (PC de desenvolvimento). Não substitui o teste visual no navegador. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm, simularEntrada } = require('./sessao-fixture.cjs');
const raiz = path.resolve(__dirname, '..'),
  erros = [];
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
function pagina(rel, armazenado = null, busca = '') {
  const file = path.join(raiz, rel),
    html = fs.readFileSync(file, 'utf8'),
    vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + busca, runScripts: 'outside-only', virtualConsole: vc });
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  if (armazenado) for (const [k, v] of Object.entries(armazenado)) dom.window.localStorage.setItem(k, v);
  simularEntrada(dom.window, rel);
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) dom.window.eval(fs.readFileSync(path.resolve(path.dirname(file), s[1]), 'utf8'));
  return dom;
}
const copiar = w =>
  Object.fromEntries(Array.from({ length: w.localStorage.length }, (_, i) => w.localStorage.key(i)).map(k => [k, w.localStorage.getItem(k)]));
const click = (w, act, extra = '') => {
  const el = w.document.querySelector('[data-act="' + act + '"]' + extra);
  assert.ok(el, act + extra);
  el.click();
};
const texto = w => w.document.querySelector('#app').textContent;
// Peça ADM.consultar: escolhe a situação pelo botão de opção (dispara o change que libera o botão).
const escolherConsulta = (w, valor) => {
  const radio = [...w.document.querySelectorAll('#modal [name="adm_consulta"]')].find(el => el.value === valor);
  assert.ok(radio, 'opção ' + valor);
  radio.click();
};

async function main() {
  // ---------- 1. Entrada aberta: líder também cria conta pela página (sem convite) ----------
  for (const busca of ['', '?ref=ADM']) {
    const p0 = pagina('app/dashboard/lideres/index.html', null, busca);
    await tick();
    assert.ok(p0.window.document.querySelector('[data-act="bv-criar"]'), 'entrada aberta oferece Criar conta ' + busca);
    p0.window.LS.ir('criar-conta');
    await tick();
    assert.ok(p0.window.document.getElementById('c_email'), 'rota criar-conta liberada ' + busca);
    p0.window.close();
  }
  // Link de convite inválido continua sem liberar a criação de conta.
  const inventado = pagina('app/dashboard/lideres/index.html', null, '?convite=token-inventado');
  await tick();
  assert.ok(!inventado.window.document.querySelector('[data-act="bv-criar"]'), 'convite inválido não cria conta');
  inventado.window.close();
  assert.equal(pagina('dashboard-adm/index.html').window.LS.convite.link('ADM', 'lideres'), '', 'o kit não gera ?ref= para Líderes');

  // ---------- 2. ADM: convite pessoal com token de uso único (sem botão na tela desde 11/12/2026) ----------
  const adm = pagina('dashboard-adm/index.html'),
    a = adm.window,
    LA = a.ApiLideres;
  await tick();
  a.LS.ir('lideres');
  await tick();
  assert.equal(LA.capacidade(LA.obter('LID-0001')), 20);
  assert.equal(LA.obter('LID-0001').status, 'ativo');
  assert.equal(LA.obter('LID-0002').status, 'verificado');
  const totalConvites = LA.convites().length;
  assert.ok(totalConvites >= 1);
  assert.ok(a.document.querySelector('table.gadv'), 'Líderes abre direto no grid único');
  assert.equal(a.document.querySelectorAll('.dbq-grade').length, 0, 'sem cards intermediários');
  const abas = [...a.document.querySelectorAll('.abas button')].map(b => b.textContent.replace(/\s*\d+\s*$/, '').trim());
  assert.deepEqual(abas, ['Todos', 'Preenchendo', 'Pendentes', 'Cadastrados', 'Recusados']);
  assert.doesNotMatch(texto(a), /Linha de Produção/);
  const modal = () => a.document.querySelector('#modal').textContent;
  // A tela não mostra mais "+ Convidar líder" nem "Convites (N)"; "Promover corretor" continua.
  assert.equal(a.document.querySelector('[data-act="lid-convidar"]'), null, 'sem botão de convite');
  assert.equal(a.document.querySelector('[data-v="lideres/convites"]'), null, 'sem atalho Convites (N)');
  assert.ok(a.document.querySelector('[data-act="lid-promover-corretor"]'), 'Promover corretor continua');
  // A infraestrutura de convite continua: a ação registrada abre o mesmo pop-up.
  a.LS.acoes['lid-convidar']();
  const campo = (id, v) => {
    const el = a.document.querySelector('#modal [data-f="' + id + '"]');
    el.value = v;
    el.dispatchEvent(new a.Event('input', { bubbles: true }));
  };
  campo('lid_cv_nome', 'Helena Duarte Fontes');
  campo('lid_cv_zap', '(13) 90000-0006');
  campo('lid_cv_email', 'helena.lider@example.invalid');
  click(a, 'mbotao', '[data-i="0"]');
  await tick(80);
  const convite = LA.convites()[0];
  assert.equal(LA.convites().length, totalConvites + 1);
  assert.match(convite.link, /lideres\/index\.html\?convite=[0-9a-f]{32}$/, 'token aleatório de 128 bits');
  assert.doesNotMatch(convite.link, /ref=|Helena/, 'sem ?ref= e sem nome no link');
  assert.ok(convite.validoAte > Date.now());
  assert.ok(LA.mensagens().some(m => m.cod === 'Cód. 1' && m.texto.includes(convite.token)));
  assert.doesNotMatch(modal(), /Cód\./);
  a.LS.fecharModal();
  assert.match(texto(a), /Convites enviados/);
  assert.equal(LA.acoes.convidar({ nome: 'Helena Duarte Fontes', email: 'helena.lider@example.invalid' }).ok, false, 'convite aberto não duplica');
  assert.equal(LA.acoes.convidar({ nome: 'Sem Email', email: 'x' }).ok, false);
  // com o token: conta só com o e-mail convidado, e o link vale uma vez
  const busca = '?convite=' + convite.token;
  const cv = pagina('app/dashboard/lideres/index.html', copiar(a), busca),
    c = cv.window;
  await tick();
  assert.match(texto(c), /Convite pessoal de Helena/);
  click(c, 'bv-criar');
  await tick();
  assert.equal(c.document.getElementById('c_email').value, 'helena.lider@example.invalid', 'e-mail do convite já preenchido');
  c.document.getElementById('c_email').value = 'outra.pessoa@example.invalid';
  c.document.getElementById('c_senha').value = 'senha-teste-1';
  c.document.getElementById('c_senha2').value = 'senha-teste-1';
  click(c, 'aceitar-convite');
  await tick();
  assert.match(texto(c), /Use o e-mail que recebeu o convite/);
  assert.equal(c.ApiLideres.convites()[0].status, 'enviado', 'e-mail errado não gasta o convite');
  c.document.getElementById('c_email').value = 'helena.lider@example.invalid';
  c.document.getElementById('c_senha').value = 'senha-teste-1';
  c.document.getElementById('c_senha2').value = 'senha-teste-1';
  click(c, 'aceitar-convite');
  await tick();
  assert.match(c.location.hash, /cadastro\/basico/);
  assert.equal(c.document.querySelectorAll('.passo.ok').length, 0, 'cadastro novo não marca Bancários (opcional) como preenchido');
  assert.equal(c.ApiLideres.situacaoConvite(c.ApiLideres.convites()[0]), 'usado');
  LA.st.gravar('contas', c.ApiLideres.st.ler('contas', {}));
  // reabrir o mesmo link: já usado
  const semSessao = { ...copiar(c), 'ls-lideres-v1:sessao': '{}' }; // outra pessoa abrindo o mesmo link
  const reuso = pagina('app/dashboard/lideres/index.html', semSessao, busca);
  await tick();
  assert.match(texto(reuso.window), /já foi usado/);
  assert.ok(!reuso.window.document.querySelector('[data-act="bv-criar"]'), 'link usado não cria segunda conta');
  // cancelado e vencido também não abrem
  const c2 = LA.acoes.convidar({ nome: 'Otávio Prates Lima', email: 'otavio.lider@example.invalid' }).convite;
  assert.equal(LA.acoes.cancelarConvite(c2.id, ' ').ok, false, 'cancelar exige motivo');
  assert.equal(LA.acoes.cancelarConvite(c2.id, 'Convite enviado ao e-mail errado.').ok, true);
  assert.equal(LA.acoes.conferirConvite(c2.token).ok, false);
  assert.equal(LA.acoes.cancelarConvite(c2.id, 'De novo.').ok, false);
  const c3 = LA.acoes.convidar({ nome: 'Paula Reis Moura', email: 'paula.lider@example.invalid' }).convite;
  LA.st.gravar('convites', LA.convites().map(x => (x.id === c3.id ? { ...x, validoAte: Date.now() - 1 } : x)));
  assert.match(LA.acoes.conferirConvite(c3.token).erro, /venceu/);
  assert.equal(LA.situacaoConvite(LA.convites().find(x => x.id === c3.id)), 'expirado');
  a.LS.render();
  const filtroConvite = a.document.querySelector('[data-lid-filtro="convite"]');
  assert.ok(filtroConvite, 'a primeira estação também mostra um filtro');
  const codigosVisiveis = () => Array.from(a.document.querySelectorAll('.gadv tbody .cod'), el => el.textContent);
  assert.ok(codigosVisiveis().includes(convite.id), 'conta criada com cadastro pendente continua na grade');
  assert.ok(!codigosVisiveis().includes(c2.id) && !codigosVisiveis().includes(c3.id), 'cancelados e vencidos saem da grade');
  filtroConvite.value = 'Conta criada';
  filtroConvite.dispatchEvent(new a.Event('change', { bubbles: true }));
  assert.deepEqual(codigosVisiveis(), [convite.id]);
  a.LS.ir('lideres/pendentes');
  await tick();
  assert.equal(a.document.querySelectorAll('.lid-filtros select').length, 4);
  assert.ok(codigosVisiveis().length > 0, 'o filtro de situação do convite não afeta as fichas');
  assert.match(texto(a), /Origem: CRT-0017/, 'promoção visível no grid único');
  a.LS.ir('lideres/convites');
  await tick();
  assert.deepEqual(codigosVisiveis(), [convite.id], 'o filtro de convites continua selecionado');
  LA.atualizar('LID-0006', r => { r.d.email = convite.email.toUpperCase(); });
  a.LS.render();
  assert.deepEqual(codigosVisiveis(), [], 'cadastro LID existente remove o convite usado da grade');
  const c4 = LA.acoes.convidar({ nome: 'Débora Brito Alves', email: 'debora.lider@example.invalid' }).convite;
  const storage = a.Storage.prototype;
  const gravar = storage.setItem;
  storage.setItem = function (chave, valor) {
    if (chave === 'ls-lideres-v1:contas') throw new Error('Armazenamento indisponível no teste.');
    return gravar.call(this, chave, valor);
  };
  try {
    assert.equal((await LA.acoes.criarContaPorConvite(c4.token, c4.email, 'senha-teste-1')).ok, false);
    assert.ok(LA.acoes.conferirConvite(c4.token).ok, 'falha na gravação não consome o convite');
  } finally {
    storage.setItem = gravar;
  }
  const tentativas = await Promise.all([
    LA.acoes.criarContaPorConvite(c4.token, c4.email, 'senha-teste-1'),
    LA.acoes.criarContaPorConvite(c4.token, c4.email, 'senha-teste-2')
  ]);
  assert.equal(tentativas.filter(ret => ret.ok).length, 1);
  // Conta criada sem cadastro concluído também tem saída: o acesso é encerrado e o registro fica guardado com o motivo.
  assert.equal(LA.situacaoConvite(LA.convites().find(x => x.id === c4.id)), 'usado');
  assert.equal(LA.acoes.cancelarConvite(c4.id, 'A pessoa desistiu do cadastro.').ok, true);
  assert.equal(LA.emailUsado(c4.email), false);
  assert.equal(LA.acoes.concluir({ ...LA.exemplo(31), email: c4.email, email_confirmacao: c4.email }).ok, false);
  const encerrado = LA.convitesEncerrados().find(x => x.id === c4.id);
  assert.equal(encerrado.motivo, 'A pessoa desistiu do cadastro.');
  assert.match(encerrado.hist.at(-1)[1], /Armando \(ADM\).*acesso encerrado/);
  reuso.window.close();

  // Esteira ADM: promoção e travas no grid único.
  a.LS.ir('lideres/pendentes');
  await tick();
  assert.match(texto(a), /Origem: CRT-0017/);
  // Documentos: a conferência acontece na ficha, um item por linha com Confirmar/Recusar.
  assert.equal(LA.acoes.consultarCreci('LID-0004', 'NÃO ENCONTRADO').ok, false, 'CRECI só depois dos documentos');
  // Conferir docs saiu do grid (16/12/2026): abre a ficha e usa o botão de lá.
  assert.equal(a.document.querySelector('table.gadv [data-act="lid-conferir"]'), null);
  a.LS.ir('lideres/ficha/LID-0004');
  await tick();
  click(a, 'lid-conferir', '[data-id="LID-0004"]');
  await tick();
  assert.match(a.LS.rota(), /lideres\/ficha\/LID-0004/);
  click(a, 'ficha-documentos');
  await tick();
  assert.ok(a.document.querySelector('#modal .fc-comparacao').textContent.includes(LA.obter('LID-0004').d.cpf), 'comparação lado a lado');
  a.LS.fecharModal();
  const chavesDocs = LA.docsAConferir(LA.obter('LID-0004')).map(doc => doc.chave);
  assert.equal(chavesDocs.length, 4, 'líder de imobiliária envia também o CRECI jurídico');
  assert.ok(a.document.querySelector('[data-act="lid-doc-ok"][data-k="' + chavesDocs[0] + '"]'), 'Confirmar por linha');
  assert.ok(a.document.querySelector('[data-act="lid-doc-erro"][data-k="' + chavesDocs[0] + '"]'), 'Recusar por linha');
  for (const k of chavesDocs) {
    a.document.querySelector('[data-act="lid-doc-ok"][data-k="' + k + '"]').click();
    await tick(20);
  }
  assert.equal(LA.estacaoAdm(LA.obter('LID-0004')), 'analise');
  assert.equal(LA.obter('LID-0004').docs.doc_cpf_cnh.por, 'Armando (ADM)');
  assert.ok(LA.obter('LID-0004').hist.some(([, evento]) => evento.includes('lista de documentos')));
  a.LS.ir('lideres/pendentes');
  await tick();
  const linhaLid = cod => a.document.querySelector('[data-act="lid-abrir"][data-id="' + cod + '"]').closest('tr');
  assert.equal(a.document.querySelectorAll('.gadv th').length, 7);
  assert.ok(linhaLid('LID-0004').querySelector('[data-act="lid-creci"]'));
  assert.doesNotMatch(a.document.querySelector('.gadv').textContent, /CPF|WhatsApp|não confere/);
  click(a, 'lid-especialidades', '[data-id="LID-0004"]');
  assert.match(modal(), /Vendas/);
  assert.match(modal(), /Locação/);
  a.LS.fecharModal();
  click(a, 'lid-pedir-ajuste', '[data-id="LID-0004"]');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter('LID-0004').status, 'analise');
  const motivoAjuste = 'Confira o CRECI físico e informe a unidade da federação em que ele foi emitido.';
  campo('lid_motivo', motivoAjuste);
  click(a, 'mbotao', '[data-i="0"]');
  const ajuste = LA.obter('LID-0004');
  assert.equal(ajuste.status, 'ajuste');
  assert.equal(ajuste.motivo, motivoAjuste);
  assert.equal(ajuste.por, 'Armando (ADM)');
  const dataHora = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;
  assert.match(ajuste.em, dataHora);
  click(a, 'lid-status', '[data-id="LID-0004"]');
  assert.ok(modal().includes(motivoAjuste) && modal().includes(ajuste.por) && modal().includes(ajuste.em));
  a.LS.fecharModal();
  click(a, 'lid-abrir', '[data-id="LID-0004"]');
  await tick();
  click(a, 'lid-bloquear');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter('LID-0004').status, 'ajuste');
  campo('lid_motivo_bloqueio', 'O titular solicitou a suspensão temporária do acesso.');
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  assert.match(a.location.hash, /recusados/);
  const bloqueio = LA.obter('LID-0004');
  assert.equal(bloqueio.status, 'bloqueado');
  assert.equal(bloqueio.por, 'Armando (ADM)');
  assert.match(bloqueio.em, dataHora);
  click(a, 'lid-status', '[data-id="LID-0004"]');
  assert.ok(modal().includes(bloqueio.motivo));
  assert.ok(!modal().includes(motivoAjuste));
  a.LS.fecharModal();
  click(a, 'lid-abrir', '[data-id="LID-0004"]');
  await tick();
  click(a, 'lid-desbloquear');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter('LID-0004').status, 'bloqueado', 'desbloquear exige motivo');
  campo('lid_motivo_desbloqueio', 'O titular confirmou a identidade.');
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  assert.match(a.location.hash, /pendentes/);
  assert.equal(LA.obter('LID-0004').motivo, motivoAjuste);
  assert.equal(LA.obter('LID-0004').em, ajuste.em);
  assert.equal(LA.acoes.reenviar('LID-0004', ajuste.d).ok, true);
  assert.equal(LA.obter('LID-0004').status, 'analise');
  a.LS.render();
  click(a, 'lid-creci', '[data-id="LID-0004"]');
  assert.match(modal(), /Consultar CRECI/);
  escolherConsulta(a, 'ATIVO');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter('LID-0004').creci.resultado, 'ATIVO', 'sem comprovante');
  assert.equal(a.document.querySelector('#modal [type="file"]'), null, 'a consulta não pede arquivo');
  assert.equal(LA.obter('LID-0004').status, 'analise', 'consultar não aprova');
  click(a, 'lid-creci', '[data-id="LID-0004"]');
  escolherConsulta(a, 'NÃO ENCONTRADO');
  click(a, 'mbotao', '[data-i="0"]');
  assert.equal(LA.obter('LID-0004').creci.resultado, 'NÃO ENCONTRADO');
  assert.equal(LA.obter('LID-0004').status, 'analise');
  assert.equal(LA.acoes.consultarCreci('LID-0004', 'INATIVO').ok, true, 'sem comprovante também registra');
  assert.match(LA.acoes.aprovar('LID-0004').erro, /CRECI ATIVO/);
  click(a, 'lid-creci', '[data-id="LID-0004"]');
  escolherConsulta(a, 'ATIVO');
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  assert.equal(LA.obter('LID-0004').status, 'analise', 'consultar o CRECI não aprova');
  click(a, 'lid-aprovar', '[data-id="LID-0004"]');
  click(a, 'mbotao', '[data-i="0"]');
  await tick();
  assert.match(a.location.hash, /cadastrados/);
  const aprovado = LA.obter('LID-0004');
  assert.equal(aprovado.status, 'verificado');
  assert.equal(aprovado.por, 'Armando (ADM)');
  assert.match(aprovado.em, dataHora);
  assert.equal(aprovado.creci.anexo, undefined, 'a consulta não guarda anexo');
  assert.equal(aprovado.creci.por, a.LS.quemAdm(), 'quem consultou');
  assert.match(aprovado.creci.em, dataHora);
  click(a, 'lid-nivel', '[data-id="LID-0004"]');
  click(a, 'mbotao', '[data-i="0"]');
  assert.ok(LA.obter('LID-0004').nivel);

  // Armazenamentos anteriores recebem as amostras faltantes sem sobrescrever códigos usados pela ADM.
  const manual = { ...aprovado, id: 'LID-0006' };
  const armazenamento = {
    'ls-lideres-v1:cadastros': JSON.stringify([LA.obter('LID-0001'), LA.obter('LID-0002'), manual]),
    'ls-lideres-v1:convites': JSON.stringify([{ ...convite, id: 'CVL-0001' }])
  };
  const legado = pagina('dashboard-adm/index.html', armazenamento);
  const mig = legado.window.ApiLideres;
  assert.equal(JSON.stringify(mig.obter(manual.id)), JSON.stringify(manual));
  assert.equal(mig.lista().filter(r => r.d.email === 'lider6@example.invalid').length, 1);
  assert.equal(new Set(mig.lista().map(r => r.id)).size, mig.lista().length);
  assert.equal(mig.convites().find(x => x.id === 'CVL-0001').email, convite.email);
  assert.ok(mig.convites().length > 1);
  const recarga = pagina('dashboard-adm/index.html', copiar(legado.window));
  assert.equal(recarga.window.ApiLideres.lista().length, mig.lista().length);
  assert.equal(recarga.window.ApiLideres.convites().length, mig.convites().length);
  legado.window.close();
  recarga.window.close();

  // ---------- 3. Área do Líder: Grid 5 (aceite 48 h), Grid 6 (vagas RN-19, link ?ref=LID), mural ----------
  const base = copiar(a);
  base['ls-lideres-v1:sessao'] = JSON.stringify({ email: 'lider2@example.invalid', reg: 'LID-0002' });
  const lp = pagina('app/dashboard/lideres/index.html', base),
    l = lp.window,
    CR = l.ApiCorretores,
    L = l.ApiLideres;
  await tick();
  l.LS.ir('area');
  await tick(80);
  assert.equal(l.document.querySelectorAll('.area-trabalho-pessoal .gpad').length, 0, 'área só com botões (29/12/2026)');
  assert.equal(l.document.querySelector('.area-card[data-v="area-equipe"] .area-card-sino').textContent.trim(), '🔔 1', 'o botão Equipe avisa quem espera o aceite');
  l.LS.ir('equipe/novos');
  await tick(80);
  assert.match(texto(l), /GRID PADRÃO LOVE SALE · NOVOS CORRETORES.*Código.*Nome.*Cidades.*Bairros.*Nota da ADM.*Prazo/s);
  assert.match(texto(l), /CRT-0025/);
  assert.match(texto(l), /PRAZO VENCIDO/, 'encaminhado há mais de 48 h');
  assert.match(texto(l), /Guilhermina/, 'nota da ADM no Grid 5');
  l.LS.ir('equipe/vinculados');
  await tick(80);
  assert.match(texto(l), /Corretores vinculados/);
  const link = l.document.querySelector('.g-cartao [data-act="copiar-link"]').dataset.id;
  assert.match(link, /corretores\/index\.html\?ref=LID-0002$/);
  assert.doesNotMatch(link, /Renata/, 'link sem o nome do líder');
  assert.equal(L.reservadas(L.obter('LID-0002')), 1, 'CRT-0025 já reserva a vaga (RN-19)');
  // aceitar pela tela
  l.LS.ir('equipe/novos');
  await tick(80);
  click(l, 'lid-aceitar-cr', '[data-id="CRT-0025"]');
  click(l, 'mbotao', '[data-i="0"]');
  await tick();
  assert.equal(CR.obter('CRT-0025').status, 'completo', 'cadastro completo (17/12/2026): após o aceite, vai direto para a conferência dos documentos');
  assert.ok(CR.mensagens().some(m => m.reg === 'CRT-0025' && m.cod === 'CR-09'));
  assert.ok(L.equipe(L.obter('LID-0002')).some(x => x.id === 'CRT-0025'), 'entra no Grid 6');
  assert.equal(L.obter('LID-0002').status, 'verificado', 'RN-20: ainda sem corretor ATIVO');
  // devolver pela tela (motivo obrigatório)
  assert.equal(CR.acoes.aprovar('CRT-0024').ok, true);
  assert.equal(CR.acoes.escolherLideranca('CRT-0024', { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002', nota_adm: 'Teste' }).ok, true);
  assert.equal(L.reservadas(L.obter('LID-0002')), 2);
  l.LS.render();
  click(l, 'lid-devolver-cr', '[data-id="CRT-0024"]');
  click(l, 'mbotao', '[data-i="0"]');
  assert.ok(!l.document.querySelector('#lid-dev-erro').hidden, 'sem motivo não devolve');
  l.document.getElementById('lid-dev-motivo').value = 'Já tenho corretor nesses bairros.';
  click(l, 'mbotao', '[data-i="0"]');
  await tick();
  assert.equal(CR.obter('CRT-0024').status, 'escolher_lider', 'volta à escolha da liderança');
  assert.equal(L.reservadas(L.obter('LID-0002')), 1, 'vaga liberada na hora');
  // RN-19: com as vagas cheias a ADM não encaminha mais
  L.atualizar('LID-0002', x => (x.d.capacidade_supervisao_opcao = '3'));
  assert.equal(CR.acoes.escolherLideranca('CRT-0024', { vinculo: 'SUBALTERNO_LIDER', lider_id: 'LID-0002' }).ok, true);
  CR.atualizar('CRT-0018', x => Object.assign(x, { status: 'aguardando_lider', lider_id: 'LID-0002', vinculo: 'SUBALTERNO_LIDER', encaminhadoEm: Date.now() }));
  assert.equal(L.reservadas(L.obter('LID-0002')), 3);
  assert.equal(L.acoes.vincularCorretor('LID-0002', { id: 'CRT-0099', nome: 'Teste' }).ok, false, 'equipe no limite (RN-19)');
  assert.ok(!CR.lideresDisponiveis(CR.obter('CRT-0022')).find(o => o.id === 'LID-0002').livre, 'sem vaga para nova aprovação');
  // mural: observação sigilosa só para a ADM
  l.LS.ir('area-mural');
  await tick(80);
  assert.match(texto(l), /MURAL DA REDE/);
  click(l, 'lid-obs-cr', '[data-id="CRT-0025"]');
  l.document.getElementById('lid-obs-texto').value = 'Conheço o trabalho, recomendo (teste).';
  click(l, 'mbotao', '[data-i="0"]');
  assert.equal(CR.obter('CRT-0025').observacoes.length, 1);
  assert.ok(CR.mensagens().some(m => m.cod === 'CR-16' && m.para === 'ADM interna' && m.reg === 'CRT-0025'));
  // RN-20: 1º corretor ATIVO → ATIVO COM EQUIPE (Cód. 10 e 11); sem nenhum ATIVO → VERIFICADO
  CR.atualizar('CRT-0025', x => Object.assign(x, { status: 'ativo', ativoEm: Date.now() }));
  L.acoes.sincronizarEquipe('LID-0002');
  assert.equal(L.obter('LID-0002').status, 'ativo');
  assert.ok(L.mensagens().some(m => m.reg === 'LID-0002' && m.cod === 'Cód. 10'));
  assert.ok(L.mensagens().some(m => m.reg === 'LID-0002' && m.cod === 'Cód. 11'));
  assert.equal(CR.acoes.inativar('CRT-0025', 'Teste de RN-20.').ok, true);
  assert.equal(L.obter('LID-0002').status, 'verificado');
  // ficha comercial para o líder: sem CPF completo, banco ou documentos
  const f = CR.fichaComercial(CR.obter('CRT-0001'));
  assert.ok(!('conta' in f) && !f.cpf.includes(CR.obter('CRT-0001').d.cpf.slice(4, 7) + '.' + CR.obter('CRT-0001').d.cpf.slice(8, 11)));

  // ---------- 4. Promoção a Líder: ADM promove › corretor entra com a mesma conta › só etapas exclusivas › CORRETOR + LIDER ----------
  const cp = pagina('app/dashboard/corretores/index.html'),
    cw = cp.window;
  await tick();
  const email = cw.ApiCorretores.obter('CRT-0005').d.email;
  await cw.ApiCorretores.criarConta(email, 'SenhaCorretor5!');
  const adm2 = pagina('dashboard-adm/index.html', copiar(cw)),
    a2 = adm2.window;
  await tick();
  a2.LS.ir('corretores/cadastrados');
  await tick();
  click(a2, 'cr-promover', '[data-id="CRT-0005"]');
  click(a2, 'mbotao', '[data-i="0"]');
  await tick();
  const promo = a2.ApiLideres.daPromocao('CRT-0005');
  assert.ok(promo && promo.status === 'promocao' && promo.corretor_origem_id === 'CRT-0005');
  const origem = a2.ApiCorretores.obter('CRT-0005');
  const bancos = [...a2.CorretoresDados.BANCOS].map(banco => a2.ApiLideres.dadosDoCorretor({ ...origem, d: { ...origem.d, banco } }).banco);
  assert.deepEqual(bancos, [...a2.LideresDados.BANCOS]);
  const docsPromocao = a2.ApiLideres.documentosDaPromocao(promo);
  assert.ok(docsPromocao.length > 0);
  assert.ok(docsPromocao.every(doc => doc.arquivo === origem.d[doc.chave] && doc.ref === a2.ApiCorretores.refDocumento(origem, doc.chave)));
  a2.LS.ir('lideres/lideres');
  await tick();
  assert.match(texto(a2), new RegExp(promo.id));
  // o corretor promovido entra no módulo Líderes com o mesmo e-mail e senha
  const pp = pagina('app/dashboard/lideres/index.html', copiar(a2)),
    p = pp.window;
  await tick();
  click(p, 'entrar');
  await tick();
  p.document.getElementById('l_email').value = email;
  p.document.getElementById('l_senha').value = 'SenhaCorretor5!';
  click(p, 'login');
  await tick(60);
  assert.match(p.location.hash, /cadastro\/anuncios/, 'começa pela primeira etapa exclusiva de líder');
  assert.match(texto(p), /Promoção a Líder · corretor CRT-0005/);
  assert.equal(p.document.querySelectorAll('.passo.ok').length >= 2, true, 'Básico e Bancários reaproveitados');
  const visitadas = [];
  for (let i = 0; i < 12 && !/resumo/.test(p.location.hash); i++) {
    visitadas.push(p.location.hash.split('/').pop());
    p.document.querySelector('[data-act="continuar-aviso-etapa"]')?.click();
    p.LS.app.preencher();
    click(p, 'avancar');
    await tick();
  }
  assert.ok(!visitadas.includes('basico') && !visitadas.includes('dados') && !visitadas.includes('bancarios'), 'não pede Básico, Dados nem Bancários de novo');
  assert.deepEqual(visitadas, ['anuncios', 'atividade', 'experiencia', 'especialidades', 'tecnicas', 'emocionais', 'equipe']);
  p.LS.app.preencher(); // termo de aceite
  click(p, 'lid-concluir');
  await tick();
  assert.equal(p.location.hash, '#/area');
  assert.ok(p.document.querySelector('#app > .mensagem-cadastro .lsm-carta'));
  click(p, 'lsm-fechar');
  assert.match(p.document.querySelector('.aviso-cadastro').textContent, /funcionalidades da Área do Líder/);
  const lider = p.ApiLideres.obter(promo.id);
  assert.equal(lider.status, 'analise');
  assert.equal(lider.d.cpf, p.ApiCorretores.obter('CRT-0005').d.cpf, 'dados do corretor preservados');
  assert.equal(lider.d.creci_fisico, p.ApiCorretores.obter('CRT-0005').d.creci_pf_numero);
  assert.deepEqual(JSON.parse(JSON.stringify(lider.d.anexos)), JSON.parse(JSON.stringify(promo.d.anexos)));
  assert.equal(lider.d.rg, origem.d.rg || '');
  assert.ok(lider.d.banco && lider.d.conta);
  assert.deepEqual([...p.ApiCorretores.roles(p.ApiCorretores.obter('CRT-0005'))], ['CORRETOR']);
  const provaCreci = { anexo: 'consulta.png', anexoRef: 'ref-teste-creci' };
  const LAjuste = p.ApiLideres;
  assert.ok(LAjuste.docsOk(lider), 'documentos aprovados em Corretores valem na promoção');
  assert.equal(LAjuste.estacaoAdm(lider), 'analise');
  assert.equal(LAjuste.acoes.consultarCreci(promo.id, 'INATIVO', provaCreci).ok, true);
  assert.equal(LAjuste.acoes.pedirAjuste(promo.id, 'Confira o número do CRECI.').ok, true);
  p.LS.render();
  click(p, 'cf-etapa', '[data-i="1"]'); // Tela de Correção Focada (CRECI na etapa Dados desde 18/12/2026)
  await tick();
  assert.match(p.location.hash, /cadastro\/dados/);
  assert.equal(p.document.querySelector('[data-f="nome_completo"]'), null, 'o ajuste da promoção exibe só os campos de CRECI');
  const corrigido = '915.462';
  const campoCreci = p.document.querySelector('input[data-f="creci_fisico"]');
  campoCreci.value = corrigido;
  campoCreci.dispatchEvent(new p.Event('input', { bubbles: true }));
  click(p, 'avancar');
  await tick();
  assert.match(p.location.hash, /correcao/);
  click(p, 'cf-reenviar');
  click(p, 'mbotao', '[data-i="0"]');
  await tick();
  const reenviado = LAjuste.obter(promo.id);
  assert.equal(reenviado.status, 'analise');
  assert.equal(reenviado.d.creci_fisico, corrigido);
  assert.equal(reenviado.creci, undefined);
  assert.equal(reenviado.d.banco, lider.d.banco);
  assert.equal(p.ApiCorretores.obter(origem.id).d.creci_pf_numero, origem.d.creci_pf_numero);
  assert.equal(LAjuste.acoes.consultarCreci(promo.id, 'ATIVO', provaCreci).ok, true);
  assert.equal(LAjuste.acoes.aprovar(promo.id).ok, true);
  assert.deepEqual([...p.ApiCorretores.roles(p.ApiCorretores.obter('CRT-0005'))], ['CORRETOR', 'LIDER'], 'acumula CORRETOR + LIDER');
  assert.equal(p.ApiCorretores.obter('CRT-0005').status, 'ativo', 'continua corretor ATIVO');
  // ficha do líder na ADM mostra a origem
  const adm3 = pagina('dashboard-adm/index.html', copiar(p)),
    a3 = adm3.window;
  await tick();
  a3.LS.ir('lideres/ficha/' + promo.id);
  await tick();
  assert.match(texto(a3), /promovido do corretor CRT-0005/);
  assert.match(texto(a3), /Do corretor CRT-0005/);

  assert.deepEqual(erros, []);
  [adm, cv, lp, cp, adm2, pp, adm3].forEach(x => x.window.close());
  console.log('OK · Líderes: convite pessoal de uso único (token), Grid 5 (48 h), Grid 6 (RN-19, link ?ref=LID), RN-20, mural e promoção CRT → LID.');
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
