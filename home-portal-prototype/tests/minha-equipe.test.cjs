/* Minha Equipe (PDF v1, 29/12/2026): cadastro que o líder faz dos corretores (P1 a P4), trava em 10, distribuição de compradores (P6 a P8)
   e de captações (P9 a P11), Todas equipes na ADM (P5 e P12) e quem pode ver o cadastro.
   Rode na raiz: node --test tests/minha-equipe.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const { entrarNaCaptacao } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const LIDER = 'LID-0001';
const PERGUNTAS = ['experiencia', 'pontos_fortes', 'pontos_fracos', 'especializacao', 'etica', 'tempo'];

function pagina(t, rel, store = {}, antes = () => {}) {
  const html = ler(rel);
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.structuredClone = v => w.JSON.parse(JSON.stringify(v));
  w.fetch = () => Promise.reject(new Error('sem rede'));
  Object.entries(store).forEach(([k, v]) => w.localStorage.setItem(k, v));
  antes(w);
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(path.join(RAIZ, rel)), src), 'utf8'));
  }
  const $ = s => w.document.querySelector(s);
  const ir = rota => {
    w.history.replaceState(null, '', '#/' + rota);
    w.LS.render();
    w.LS.fecharModal();
    return $('#app');
  };
  const guardado = () => Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)]));
  return { w, $, ir, guardado, todos: s => [...w.document.querySelectorAll(s)], texto: s => $(s)?.textContent.replace(/\s+/g, ' ').trim() };
}
const entrar = (p, api, reg) => p.w[api].st.gravar('sessao', { email: p.w[api].obter(reg).d.email, reg });
function lider(t, store) {
  const p = pagina(t, 'app/dashboard/lideres/index.html', store);
  entrar(p, 'ApiLideres', LIDER);
  return p;
}
function corretor(t, reg, store) {
  const p = pagina(t, 'app/dashboard/corretores/index.html', store);
  entrar(p, 'ApiCorretores', reg);
  p.ir('area');
  return p;
}
function adm(t, store) {
  const p = pagina(t, 'dashboard-adm/index.html', store, w =>
    w.localStorage.setItem('ls-homepage-sessao-v2', JSON.stringify({ id: 'google', role: 'SUPERADM', nome: 'Gestor de teste', email: 'gestor@example.invalid' })));
  const abrir = rota => {
    p.w.history.replaceState(null, '', '#/' + rota);
    p.$('#app').innerHTML = p.w.LS.app.render(rota);
  };
  return { ...p, abrir };
}
// Grid de distribuição: linha do item e o caminho Selecionar › pop-up › confirmar.
const linhaDe = (p, id) => p.todos('main .gadv tbody tr, .eq-adm .gadv tbody tr').find(x => x.textContent.includes(id));
function enviar(p, nome, item, pessoa) {
  p.$('[data-act="eq-selecionar-' + nome + '"][data-id="' + item + '"]').click();
  assert.equal(p.$('#modal').className, 'eq-modal-escolha', 'pop-up grande');
  p.$('#modal [data-act="eq-escolher-' + nome + '"][data-id="' + pessoa + '"]').click();
  const botoes = p.todos('#modal .mpe button');
  assert.deepEqual(botoes.map(x => x.textContent).sort(), ['Cancelar', 'Enviar']);
  botoes.find(x => x.textContent === 'Enviar').click();
}
// Cancelar na linha do que já foi enviado: pop-up com Voltar à esquerda e Cancelar envio à direita.
function cancelar(p, nome, item, botao = 'Cancelar envio') {
  p.$('[data-act="eq-cancelar-' + nome + '"][data-id="' + item + '"]').click();
  const botoes = p.todos('#modal .mpe button');
  assert.deepEqual(botoes.map(x => x.textContent).sort(), ['Cancelar envio', 'Voltar']);
  botoes.find(x => x.textContent === botao).click();
}
const respostas = () => ({
  eq_operacoes: 'Ambos', eq_confia: 'Em vendas', ...Object.fromEntries(PERGUNTAS.map(k => ['eq_' + k, 'Resposta de teste.'])),
  eq_termo_equipe: true, eq_termo_lgpd: true, eq_termo_negocios: true
});

test('Área do líder só com botões; Equipe com a coluna de botões ao lado do cadastro e Distribuir cliente dentro dela', t => {
  const p = lider(t);
  p.ir('area');
  assert.equal(p.todos('.area-trabalho-pessoal :is(table, .gpad)').length, 0, 'nenhuma tabela solta na área');
  const nomes = id => [...p.$('#' + id).closest('section').querySelectorAll('.area-card strong')].map(x => x.textContent);
  assert.deepEqual(nomes('area-negocios'), ['MINHAS MENSAGENS', 'Compradores', 'Locatários', 'Equipe', 'Meus investidores']);
  assert.deepEqual(nomes('area-rede'), ['Mural da rede', 'Links de convite', 'Correspondentes bancários']);
  for (const [rota, texto] of [['area-investidores', /MEUS INVESTIDORES/], ['area-mural', /MURAL DA REDE/], ['area-convites', /MEUS LINKS DE CONVITE/], ['area-correspondentes', /CORRESPONDENTES BANCÁRIOS DA REDE/]]) {
    assert.match(p.ir(rota).textContent, texto, rota);
  }
  p.ir('area-equipe');
  const lado = p.todos('.tm-layout > .tm-lado > button');
  assert.deepEqual(lado.map(x => x.querySelector('b').textContent),
    ['Abrir cadastro corretor', 'Ver regras de comissão', 'Minha equipe', 'Distribuir cliente', 'Distribuir captação']);
  assert.ok(lado.every(x => !x.textContent.includes('?') && p.w.LS.baloes.texto(x.dataset.act)), 'todos com balão, sem "?"');
  assert.ok(p.$('.tm-layout > .tm-lado + .eq-cadastro .form'), 'cadastro à direita dos botões');
  assert.equal(p.texto('.topo .trilha'), 'Área de Trabalho · Equipe · Cadastro');
  assert.equal(p.w.LS.baloes.texto('eq-abrir-corretor'), 'Abre o cadastro do corretor.');
  assert.equal(p.w.LS.baloes.texto('eq-comissao'), 'Em construção');
  assert.equal(p.w.LS.baloes.texto('eq-minha-equipe'), 'Veja todos seus corretores aqui');
  const destinos = { 'eq-abrir-corretor': 'equipe/atencao', 'eq-minha-equipe': 'equipe/minha-equipe', 'eq-distribuir-cliente': 'area-distribuir-cliente', 'eq-distribuir-captacao': 'equipe/distribuir-captacao' };
  for (const [act, rota] of Object.entries(destinos)) {
    p.ir('area-equipe');
    p.$('[data-act="' + act + '"]').click();
    assert.equal(p.w.location.hash, '#/' + rota);
  }
  p.ir('area-equipe');
  p.$('[data-act="eq-comissao"]').click();
  assert.match(p.texto('#modal'), /Em construção/);
  // Sem segunda lista: as telas de aceitar e de vinculados não existem mais.
  for (const rota of ['equipe/novos', 'equipe/vinculados']) assert.doesNotMatch(p.ir(rota).textContent, /para aceitar|CORRETORES VINCULADOS/i, rota);
});

test('P1 e P2: Cadastro do corretor abre a mensagem padrão e a lista de todos os corretores do líder', t => {
  const p = lider(t);
  p.ir('area');
  const cartao = p.$('.area-card[data-v="area-equipe"]');
  assert.equal(cartao.querySelector('strong').textContent, 'Equipe');
  p.ir('equipe/atencao');
  const carta = p.texto('.lsm-carta');
  assert.match(carta, /ATENÇÃO LÍDER DE VENDAS/);
  assert.match(carta, /Faça o cadastro do seu novo liderado com as informações necessárias/);
  assert.match(carta, /Esse cadastro será visualizado somente por você e pelo gestor da rede\./);
  assert.match(carta, /M – MINHA EQUIPE ?P1 · CÓD \d{4}/);
  assert.doesNotMatch(carta, /Att: ?/);
  assert.doesNotMatch(p.$('#app').textContent, /De: REDE LOVE SALE/, 'a tela mostra só a mensagem (29/12/2026)');
  p.$('.lsm-carta-btn').click();
  assert.equal(p.w.location.hash, '#/equipe/corretores');
  p.w.LS.render();
  assert.equal(p.texto('.topo .trilha'), 'Área de Trabalho · Equipe · Cadastro do corretor');
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent), ['Corretor', 'Cidade', 'Bairros (vendas)', 'Operações']);
  assert.equal(p.todos('.eq-linha').length, p.w.ApiCorretores.equipe(LIDER).length);
  p.$('[data-act="eq-abrir-cadastro"]').click();
  assert.match(p.texto('#toast'), /Selecione um corretor/);
  p.$('#eq-corretor-CRT-0008').click();
  p.$('[data-act="eq-abrir-cadastro"]').click();
  p.w.LS.render();
  assert.equal(p.w.location.hash, '#/equipe/cadastro');
  assert.match(p.texto('.eq-cadastro'), /CRT-0008 · Beatriz Antunes Ribeiro/);
});

test('P3: formulário com dados automáticos, 12 perguntas, três termos e Voltar à esquerda', t => {
  const p = lider(t);
  p.ir('equipe/cadastro');
  assert.equal(p.todos('.tm-lado > button').length, 5, 'a coluna de botões continua à esquerda');
  assert.equal(p.todos('.eq-cadastro .inp-trav').length, 3);
  assert.match(p.texto('.inp-trav'), /O sistema já traz automático/);
  const form = p.texto('.eq-cadastro .form');
  for (let n = 1; n <= 12; n++) assert.ok(form.includes(n + '. '), 'pergunta ' + n);
  assert.equal(p.todos('.eq-cadastro input[type="checkbox"]').length, 3);
  assert.deepEqual(p.todos('.eq-cadastro .rodape button').map(x => x.textContent), ['Voltar', 'Salvar']);
  p.$('[data-act="eq-ver-termo"]').click();
  assert.match(p.texto('#modal'), /Em construção/);
  p.w.LS.fecharModal();
  p.$('[data-act="eq-salvar"]').click();
  assert.match(p.texto('.eq-cadastro'), /Selecione o corretor\./);
});

test('P3 e P4: a lista traz só a equipe, escolher preenche sozinho e salvar guarda o cadastro', t => {
  const p = lider(t);
  const API = p.w.ApiMinhaEquipe;
  const idsEquipe = [...API.equipe(LIDER).map(c => c.id)];
  assert.equal(idsEquipe.length, 9, 'o exemplo começa com 9');
  p.ir('equipe/cadastro');
  p.$('[data-act="dd"][data-f="eq_corretor"]').click();
  assert.equal(p.$('[data-f="eq_lista"]'), null, 'uma lista só, sem escolher entre equipe e novos');
  assert.deepEqual(p.todos('[data-act="dd-op"]').map(x => x.textContent.match(/CRT-\d+/)[0]), idsEquipe);
  p.todos('[data-act="dd-op"]').find(x => x.textContent.includes('CRT-0008')).click();
  assert.deepEqual(p.todos('.inp-trav').map(x => x.textContent).slice(0, 2), ['Beatriz Antunes Ribeiro', 'Bertioga']);
  p.$('[data-act="eq-salvar"]').click();
  assert.ok(p.todos('.eq-cadastro .tem-erro').length >= 10, 'todas as perguntas e termos são obrigatórios');
  for (const k of PERGUNTAS) {
    const campo = p.$('[data-f="eq_' + k + '"]');
    campo.value = 'Resposta de teste.';
    campo.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  }
  p.$('[data-f="eq_operacoes"][data-v="Somente locações"]').click();
  p.$('[data-f="eq_confia"][data-v="Captando imóveis"]').click();
  for (const k of ['equipe', 'lgpd', 'negocios']) p.$('[data-f="eq_termo_' + k + '"]').click();
  p.$('[data-act="eq-salvar"]').click();
  assert.equal(p.w.location.hash, '#/equipe/minha-equipe');
  p.w.LS.render();
  assert.match(p.texto('.eq-contador'), /9\/10 ?Quantidade na equipe/, 'avaliar não muda a quantidade');
  assert.equal(p.todos('.eq-folha :is(img, h2)').length, 0, 'logo e título já estão na barra do alto');
  assert.match(p.texto('.eq-folha .aviso'), /Máximo de 10 corretores nesta equipe\. Ao chegar em 10, a inclusão de novos corretores fica travada\./);
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent).slice(0, 8), ['Nome', 'Cidade', 'Bairro', 'Venda', 'Locação', 'Ambos', 'Captações', 'Compradores']);
  const novo = p.todos('.gadv tbody tr').find(x => x.textContent.includes('Beatriz Antunes'));
  assert.doesNotMatch(novo.textContent, /CADASTRO A FAZER/);
  assert.deepEqual([...novo.cells].slice(3, 6).map(x => x.textContent), ['—', '✓', '—']);
  assert.match(API.acoes.salvar(LIDER, 'CRT-0009', respostas()).erro, /não é da sua equipe/);
  assert.equal(API.acoes.salvar(LIDER, 'CRT-0017', { ...respostas(), eq_operacoes: 'Somente vendas' }).ok, true);
  assert.equal(API.equipe(LIDER).find(c => c.id === 'CRT-0017').operacoes, 'Somente vendas');
  assert.match(API.acoes.salvar('LID-0002', 'CRT-0017', respostas()).erro, /não é da sua equipe/);
});

test('P3: Preencher completa só o que está vazio e o cadastro já pode ser salvo', t => {
  const p = lider(t);
  p.ir('area-equipe');
  assert.ok(p.w.LS.app.podePreencher());
  p.w.LS.app.preencher();
  assert.match(p.texto('.eq-cadastro'), /CRT-0008 · Beatriz Antunes Ribeiro/, 'primeiro que ainda não tem o cadastro feito');
  const campo = p.$('[data-f="eq_experiencia"]');
  campo.value = 'Minha resposta.';
  campo.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  p.w.LS.app.preencher();
  assert.equal(p.$('[data-f="eq_experiencia"]').value, 'Minha resposta.', 'não troca o que já foi escrito');
  p.$('[data-act="eq-salvar"]').click();
  assert.ok(p.w.ApiMinhaEquipe.equipe(LIDER).every(c => c.cadastrado));
});

test('Equipe: o cadastro abre em branco ao entrar, guarda o rascunho e salva direto dali', t => {
  const p = lider(t);
  p.ir('area-equipe');
  p.w.LS.app.preencher();
  assert.match(p.texto('.eq-cadastro'), /CRT-0008/);
  p.w.LS.render();
  assert.match(p.texto('.eq-cadastro'), /CRT-0008/, 'redesenhar a tela não apaga');
  p.ir('area');
  assert.doesNotMatch(p.ir('area-equipe').textContent, /CRT-0008/, 'entrou de novo: em branco');
  p.$('[data-act="dd"][data-f="eq_corretor"]').click();
  p.todos('[data-act="dd-op"]').find(x => x.textContent.includes('CRT-0008')).click();
  assert.ok(p.$('[data-f="eq_experiencia"]').value, 'o rascunho do corretor voltou');
  p.$('[data-act="eq-salvar"]').click();
  assert.equal(p.w.location.hash, '#/equipe/minha-equipe');
  assert.ok(p.w.ApiMinhaEquipe.equipe(LIDER).every(c => c.cadastrado));
});

test('Vagas: a ADM só coloca corretor com vaga; Convidar corretor está em construção', t => {
  const p = lider(t);
  const { ApiMinhaEquipe: API, ApiCorretores: CR } = p.w;
  assert.equal(API.vagas(LIDER).livres, 1);
  p.ir('equipe/minha-equipe');
  assert.equal(p.$('.eq-folha [data-act="copiar-link"]'), null, 'os convites ainda não foram decididos');
  p.$('[data-act="eq-convidar"]').click();
  assert.match(p.texto('#modal'), /Convidar corretor.*Em construção\./);
  p.w.LS.fecharModal();
  assert.match(p.todos('.gadv tbody tr').find(x => x.textContent.includes('Beatriz Antunes')).textContent, /CADASTRO A FAZER/, 'falta o cadastro feito pelo líder');
  // Entra direto na equipe, sem aceite, e já recebe captação.
  assert.equal(CR.acoes.realocar('CRT-0009', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, true);
  assert.ok(API.paraDistribuir(LIDER).some(c => c.id === 'CRT-0009'));
  assert.equal(API.vagas(LIDER).livres, 0);
  // 11º: a regra recusa e o líder não convida.
  assert.match(CR.acoes.realocar('CRT-0010', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).erro, /limite de 10/);
  assert.equal(CR.acoes.escolherLideranca('CRT-0029', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, false);
  p.w.LS.render();
  assert.match(p.texto('.eq-contador'), /10\/10/);
  p.ir('area-convites');
  const linha = nome => p.todos('.gadv tbody tr').find(x => x.cells[0].textContent.includes(nome));
  assert.equal(linha('Corretores').querySelector('.gb').dataset.act, 'g-bloq');
  assert.equal(linha('Locatários').querySelector('.gb').dataset.act, 'copiar-link', 'só o convite de corretor depende de vaga');
  // Saiu um: volta a poder convidar.
  assert.equal(CR.acoes.inativar('CRT-0009', 'Teste.').ok, true);
  assert.equal(API.motivoConvite(LIDER), '');
});

// Só os dados dos módulos: a conta da ADM é outra.
const dosModulos = p => Object.fromEntries(Object.entries(p.guardado()).filter(([k]) => /^(ls-(corretores|lideres|compradores|minha-equipe)|lovesale_previa_suporte)/.test(k)));
const botaoModal = (p, txt) => p.todos('#modal .mpe button').find(x => x.textContent === txt);
test('Remover da equipe: motivo obrigatório chega só para a ADM, e o que estava com o corretor volta para o líder', t => {
  const p = lider(t);
  const { ApiMinhaEquipe: API, ApiCorretores: CR, ApiCompradores: CMP } = p.w;
  p.ir('equipe/minha-equipe');
  const comprador = API.compradores(LIDER).find(c => !c.destino);
  if (comprador) assert.equal(API.acoes.distribuirComprador(LIDER, comprador.id, 'CRT-0017').ok, true);
  assert.ok(API.captacoes(LIDER).some(c => c.corretor === 'CRT-0017'));
  p.$('[data-act="eq-remover"][data-id="CRT-0017"]').click();
  assert.equal(p.$('#eq-texto').rows, 3);
  assert.deepEqual(p.todos('#modal .mpe button').map(x => x.textContent), ['Cancelar', 'Remover']);
  botaoModal(p, 'Remover').click();
  assert.match(p.texto('#eq-texto-erro'), /Escreva o motivo/);
  assert.equal(CR.obter('CRT-0017').lider_id, LIDER);
  p.$('#eq-texto').value = 'a\nb\nc\nd';
  botaoModal(p, 'Remover').click();
  assert.match(p.texto('#eq-texto-erro'), /no máximo 3 linhas/);
  p.$('#eq-texto').value = 'Motivo reservado de teste.';
  botaoModal(p, 'Remover').click();
  const r = CR.obter('CRT-0017');
  assert.equal(r.status + '|' + r.lider_id + '|' + r.vinculo, 'ativo||SEM_LIDER', 'o cadastro continua ativo');
  assert.equal(p.$('[data-act="eq-remover"][data-id="CRT-0017"]'), null);
  assert.match(p.texto('.eq-contador'), /8\/10/);
  assert.ok(API.captacoes(LIDER).every(c => c.corretor !== 'CRT-0017'));
  assert.ok(CMP.grade({ papel: 'lider', id: LIDER }).every(c => c.corretor?.id !== 'CRT-0017'));
  // O motivo vai para a ADM e não aparece em nada que o corretor lê.
  const msgs = CR.mensagens().filter(m => m.reg === 'CRT-0017');
  assert.match(msgs.find(m => m.para === 'ADM interna' && /removeu/.test(m.texto)).texto, /Marcelo Tavares Lima \(LID-0001\) removeu .*\nMotivo: Motivo reservado de teste\./);
  assert.ok(msgs.some(m => m.para === 'Corretor' && m.titulo === 'Você saiu da equipe'));
  assert.ok(msgs.filter(m => m.para === 'Corretor').every(m => !m.texto.includes('Motivo reservado')));
  assert.ok(r.hist.every(h => !h[1].includes('Motivo reservado')));
  // Entrar de novo como o líder de exemplo não traz o corretor de volta. Outro líder não remove.
  CR.refazerEquipeExemplo(true);
  assert.equal(CR.obter('CRT-0017').lider_id, '');
  assert.match(CR.acoes.removerDaEquipe('CRT-0001', 'LID-0002', 'x').erro, /não está na sua equipe/);
  const a = adm(t, dosModulos(p));
  a.abrir('todas-equipes/avisos');
  assert.match(a.texto('.eq-adm'), /CRT-0017.*Marcelo Tavares Lima.*Motivo reservado de teste\..*SEM LÍDER/);
  assert.equal(a.w.ApiMinhaEquipe.avisosLideres().pendentes, 1);
  assert.equal(a.w.ApiCorretores.acoes.realocar('CRT-0017', { vinculo: 'SUBALTERNO_REDE' }).ok, true);
  assert.equal(a.w.ApiMinhaEquipe.avisosLideres().pendentes, 0, 'com nova liderança, sai da fila');
});

test('Equipe completa: mensagem ao abrir, pedido ao gestor no Suporte e a ADM aumenta a equipe', t => {
  const p = lider(t);
  const { ApiMinhaEquipe: API, ApiCorretores: CR, LS } = p.w;
  const abrir = rota => {
    p.w.history.replaceState(null, '', '#/' + rota);
    LS.fecharModal();
    LS.render();
  };
  abrir('equipe/minha-equipe');
  assert.equal(p.$('#modal').hidden, true, 'com vaga, nada abre');
  assert.match(API.acoes.pedirAumento(LIDER, 'x').erro, /ainda tem vaga/);
  assert.equal(CR.acoes.realocar('CRT-0009', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, true);
  for (let i = 0; i < 2; i++) {
    abrir('area-equipe');
    abrir('equipe/minha-equipe');
    assert.match(p.texto('#modal'), /Sua equipe de 10 corretores está completa\./, 'toda vez que abre');
  }
  assert.deepEqual(p.todos('#modal .mpe button').map(x => x.textContent), ['Fechar', 'Falar com o gestor']);
  botaoModal(p, 'Falar com o gestor').click();
  assert.equal(p.$('#eq-texto').rows, 5);
  botaoModal(p, 'Enviar').click();
  assert.match(p.texto('#eq-texto-erro'), /Escreva a sua mensagem/);
  p.$('#eq-texto').value = 'Preciso de mais duas vagas (teste).';
  botaoModal(p, 'Enviar').click();
  assert.equal(p.$('#modal').hidden, true);
  const [pedido] = p.w.ApiSuporteArea.listar('lideres', LIDER);
  assert.equal(pedido.campos.assunto + '|' + pedido.campos.pedido, 'Aumentar o tamanho da equipe|Preciso de mais duas vagas (teste).');
  abrir('area-equipe');
  abrir('equipe/minha-equipe');
  botaoModal(p, 'Falar com o gestor').click();
  assert.match(p.texto('#modal'), /já está com o gestor/, 'um pedido por vez');

  const a = adm(t, dosModulos(p));
  a.abrir('todas-equipes/avisos');
  assert.match(a.texto('.eq-adm'), /Preciso de mais duas vagas \(teste\)\..*10\/10 ?ABERTO/);
  assert.match(a.texto('.db-modulo'), /Avisos dos líderes ?1/);
  a.$('[data-act="eq-adm-tamanho"]').click();
  a.$('#eq-tamanho').value = '9';
  botaoModal(a, 'Salvar').click();
  assert.match(a.texto('#eq-tamanho-erro'), /já tem 10 vagas ocupadas/);
  a.$('#eq-tamanho').value = '12';
  botaoModal(a, 'Salvar').click();
  const A = a.w.ApiMinhaEquipe;
  assert.equal(A.vagas(LIDER).livres, 2);
  assert.equal(A.avisosLideres().pendentes, 0);
  assert.equal(a.w.ApiSuporteArea.listar('lideres', LIDER)[0].status, 'RESPONDIDO');
  assert.equal(a.w.ApiSuporteArea.naoLidas('lideres', LIDER), 1, 'a resposta chega em Meus pedidos');
  assert.match(a.w.ApiLideres.mensagens().find(m => m.titulo === 'Tamanho da sua equipe').texto, /até 12 corretores/);
  assert.equal(a.w.ApiCorretores.acoes.realocar('CRT-0010', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, true, 'o 11º entra');
});

test('Navegador antigo: exemplos que passavam de 10 saem da equipe e quem esperava o aceite entra direto', t => {
  const p = lider(t);
  const chave = Object.keys(p.w.localStorage).find(k => k.startsWith('ls-corretores-v1') && k.includes('cadastros'));
  const lista = JSON.parse(p.w.localStorage.getItem(chave));
  const de = id => lista.find(r => r.id === id);
  for (const id of ['CRT-0009', 'CRT-0010', 'CRT-0011', 'CRT-0020', 'CRT-0026']) Object.assign(de(id), { lider_id: LIDER, vinculo: 'SUBALTERNO_LIDER' });
  Object.assign(de('CRT-0025'), { status: 'aguardando_lider' });
  const novo = (id, extra) => lista.push({ ...JSON.parse(JSON.stringify(de('CRT-0025'))), id, exemplo: false, status: 'aguardando_lider', lider_id: LIDER, ...extra });
  novo('CRT-0040', {});
  novo('CRT-0041', { d: { ...de('CRT-0025').d, dias_semana: '' } });
  novo('CRT-0042', { demoLider: LIDER });
  const guardado = { ...p.guardado(), [chave]: JSON.stringify(lista) };
  delete guardado[Object.keys(guardado).find(k => k.includes('equipe-unica'))];
  const q = lider(t, guardado);
  const CR = q.w.ApiCorretores;
  assert.ok(!CR.lista().some(r => r.status === 'aguardando_lider'));
  for (const id of ['CRT-0009', 'CRT-0010', 'CRT-0026', 'CRT-0042']) assert.equal(CR.obter(id).lider_id, 'REDE', id);
  assert.equal(CR.obter('CRT-0025').status, 'completo');
  assert.equal(CR.obter('CRT-0025').lider_id, 'LID-0002');
  assert.equal(CR.obter('CRT-0040').lider_id, LIDER, 'cadastro completo de outra pessoa: entra na equipe');
  assert.equal(CR.obter('CRT-0041').status, 'escolher_lider', 'incompleto: a ADM escolhe de novo');
  assert.equal(q.w.ApiMinhaEquipe.equipe(LIDER).length, 10);
  // Só uma vez: o que a ADM mudar depois fica.
  CR.acoes.inativar('CRT-0040', 'Teste.');
  assert.equal(CR.acoes.realocar('CRT-0010', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, true);
  assert.equal(lider(t, q.guardado()).w.ApiCorretores.obter('CRT-0010').lider_id, LIDER);
});

test('Navegador antigo: a equipe de exemplo não esvazia sem cadastro do líder, e volta onde já tinha esvaziado', t => {
  const p = lider(t);
  const chave = Object.keys(p.w.localStorage).find(k => k.startsWith('ls-corretores-v1') && k.includes('cadastros'));
  const total = p.w.ApiMinhaEquipe.equipe(LIDER).length;
  p.w.ApiMinhaEquipe.st.gravar('fichas', []);
  const semMarca = (g, nome) => Object.fromEntries(Object.entries(g).filter(([k]) => !k.includes(nome)));
  assert.equal(lider(t, semMarca(p.guardado(), 'equipe-unica')).w.ApiMinhaEquipe.equipe(LIDER).length, total);
  // Navegador que abriu a versão com a falha.
  const lista = JSON.parse(p.w.localStorage.getItem(chave));
  const texto = 'Sistema · exemplo da prévia passou para a Rede Love Sale (até 10 corretores por líder)';
  for (const r of lista.filter(x => x.lider_id === LIDER)) {
    Object.assign(r, { lider_id: 'REDE', vinculo: 'SUBALTERNO_REDE' });
    r.hist.push(['2026-12-31', texto]);
  }
  lista.find(r => r.id === 'CRT-0003').hist.push(['2026-12-31', 'ADM · liderança: SUBALTERNO_REDE']);
  const q = lider(t, { ...semMarca(p.guardado(), 'equipe-exemplo-devolvida'), [chave]: JSON.stringify(lista) });
  assert.equal(q.w.ApiMinhaEquipe.equipe(LIDER).length, total - 1);
  assert.equal(q.w.ApiCorretores.obter('CRT-0003').lider_id, 'REDE', 'quem a ADM mudou depois não volta');
});

test('Navegador antigo: vagas presas por cadastros incompletos não deixam a equipe de exemplo vazia', t => {
  const p = lider(t);
  const chave = Object.keys(p.w.localStorage).find(k => k.startsWith('ls-corretores-v1') && k.includes('cadastros'));
  const total = p.w.ApiMinhaEquipe.equipe(LIDER).length;
  const original = p.w.localStorage.getItem(chave);
  const semMarca = g => Object.fromEntries(Object.entries(g).filter(([k]) => !k.includes('equipe-so-completos')));
  const abrir = lista => lider(t, { ...semMarca(p.guardado()), [chave]: JSON.stringify(lista) });
  // 1. Os exemplos saíram da equipe e 10 cadastros de teste, incompletos, seguram as vagas.
  const presos = JSON.parse(original);
  for (const r of presos.filter(x => x.lider_id === LIDER)) Object.assign(r, { lider_id: 'REDE', vinculo: 'SUBALTERNO_REDE' });
  for (let n = 50; n < 60; n++) {
    presos.push({ id: 'CRT-00' + n, status: 'ativo', lider_id: LIDER, vinculo: 'SUBALTERNO_LIDER', docs: {}, hist: [], salvos: [], d: { nome_completo: 'Pessoa Teste ' + n, email: 'p' + n + '@example.invalid' } });
  }
  const q = abrir(presos);
  assert.equal(q.w.ApiMinhaEquipe.equipe(LIDER).length, total);
  assert.equal(q.w.ApiMinhaEquipe.vagas(LIDER).guardadas, 0);
  const pessoa = q.w.ApiCorretores.obter('CRT-0050');
  assert.equal(pessoa.lider_id, 'REDE');
  assert.equal(pessoa.d.nome_completo, 'Pessoa Teste 50');
  assert.ok(!pessoa.d.autoriza_consulta_cpf_creci, 'autorização de consulta não é inventada');
  // 2. Os próprios exemplos estão com resposta que deixou de valer.
  const invalidos = JSON.parse(original);
  for (const r of invalidos.filter(x => x.lider_id === LIDER)) Object.assign(r.d, { cpf: '111', nome_completo: 'Nome Antigo ' + r.id.slice(-1) });
  assert.equal(abrir(invalidos).w.ApiMinhaEquipe.equipe(LIDER).length, total);
  // 3. Os códigos dos exemplos já são de outras pessoas: os exemplos entram com códigos novos.
  const outros = JSON.parse(original).filter(x => x.lider_id !== LIDER);
  for (let n = 1; n <= 8; n++) outros.push({ id: 'CRT-000' + n, status: 'ativo', lider_id: LIDER, docs: {}, hist: [], d: { nome_completo: 'Outra Pessoa ' + n, email: 'o' + n + '@example.invalid' } });
  const s = abrir(outros);
  assert.equal(s.w.ApiMinhaEquipe.equipe(LIDER).length, total);
  assert.equal(new Set(s.w.ApiCorretores.lista().map(r => r.id)).size, s.w.ApiCorretores.lista().length, 'nenhum código repetido');
  assert.equal(s.w.ApiCorretores.obter('CRT-0001').d.nome_completo, 'Outra Pessoa 1');
  // Com alguém na equipe, não mexe em nada.
  assert.equal(s.w.ApiCorretores.refazerEquipeExemplo(), false);
});

test('Minha equipe: o número de captações e de compradores abre a lista do corretor', t => {
  const p = lider(t);
  p.ir('equipe/minha-equipe');
  const numero = (act, id) => p.$('[data-act="' + act + '"][data-id="' + id + '"]');
  assert.equal(numero('eq-ver-captacoes', 'CRT-0017').textContent, '1');
  numero('eq-ver-captacoes', 'CRT-0017').click();
  assert.match(p.texto('#modal'), /Captações · Henrique Castro Lopes.*Sala comercial ?SAL-0002/);
  p.w.LS.fecharModal();
  assert.equal(numero('eq-ver-compradores', 'CRT-0001').textContent, String(p.w.ApiMinhaEquipe.compradores(LIDER).filter(c => c.corretor === 'CRT-0001').length));
  numero('eq-ver-compradores', 'CRT-0001').click();
  assert.match(p.texto('#modal'), /Compradores · Mariana Alves Ribeiro.*CMP-0001/);
  p.w.LS.fecharModal();
  assert.equal(numero('eq-ver-captacoes', 'CRT-0004'), null, 'zero não abre nada');
  p.w.ApiMinhaEquipe.acoes.cancelarCaptacao(LIDER, 'SAL-0002');
  p.w.LS.render();
  assert.equal(numero('eq-ver-captacoes', 'CRT-0017'), null, 'cancelou o envio: sai da conta');
});

test('Cadastro da equipe: as bolinhas mostram o cadastro do corretor, só para consulta e sem o Básico', async t => {
  const p = lider(t);
  const API = p.w.ApiMinhaEquipe;
  p.ir('area-equipe');
  assert.deepEqual(p.todos('.passo > span:last-child').map(x => x.textContent),
    ['Equipe', 'Profissional', 'Bancários', 'Documentos', 'Formação', 'Conhecimentos', 'Competências', 'Carteira', 'Disponibilidade']);
  assert.equal(p.todos('.passo.bloq').length, 8, 'sem corretor escolhido não há o que consultar');
  p.w.MinhaEquipe.escolher('corretor', 'CRT-0001');
  p.ir('equipe/minha-equipe');
  p.$('[data-act="eq-editar"][data-id="CRT-0001"]').click();
  p.w.LS.render();
  const campo = p.$('[data-f="eq_experiencia"]');
  campo.value = 'Texto não salvo.';
  campo.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  const { d } = p.w.ApiCorretores.obter('CRT-0001');
  p.$('.passo[data-i="1"]').click();
  assert.match(p.texto('.eq-cadastro'), /CRT-0001 · Mariana Alves Ribeiro.*Somente consulta.*Dados pessoais e profissionais/);
  assert.equal(p.todos('.eq-cadastro :is(input, textarea, .chip)').length, 0, 'nada para editar');
  assert.ok(!p.w.LS.app.podePreencher());
  p.$('.passo[data-i="2"]').click();
  const banco = p.texto('.eq-cadastro');
  assert.ok(banco.includes(d.banco));
  for (const protegido of [d.conta, d.cpf_cnpj_titular, d.pix]) assert.ok(!banco.includes(protegido), 'conta, CPF e Pix protegidos');
  const tudo = JSON.stringify(API.cadastroCorretor(LIDER, 'CRT-0001').map(e => e.d));
  for (const basico of [d.cpf, d.email, d.whatsapp]) assert.ok(!tudo.includes(basico), 'nada do Básico');
  assert.equal(API.cadastroCorretor('LID-0002', 'CRT-0001'), null, 'só o líder do corretor');
  // Voltar sai da consulta para o cadastro, sem perder o que foi escrito.
  p.$('.topo-voltar').click();
  await new Promise(ok => setTimeout(ok, 20));
  assert.equal(p.w.LS.rota(), 'equipe/cadastro');
  assert.equal(p.$('[data-f="eq_experiencia"]').value, 'Texto não salvo.');
});

test('Corretor com cadastro incompleto não entra na equipe', t => {
  const p = lider(t);
  const API = p.w.ApiMinhaEquipe;
  p.w.ApiCorretores.atualizar('CRT-0026', r => Object.assign(r.d, { doc_cpf_cnh: '', segundo_grau: '' }));
  assert.match(p.w.ApiCorretores.acoes.realocar('CRT-0026', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).erro, /incompleto.*completar: .*Documentos.*Formação/);
  // Já estava na equipe e o cadastro ficou incompleto: sai da equipe e deixa de receber, sem perder o que o líder escreveu.
  p.w.ApiCorretores.atualizar('CRT-0017', r => {
    r.d.dias_semana = '';
  });
  assert.ok(!API.equipe(LIDER).some(c => c.id === 'CRT-0017'));
  assert.ok(!API.paraDistribuir(LIDER).some(c => c.id === 'CRT-0017'));
  assert.match(API.acoes.salvar(LIDER, 'CRT-0017', respostas()).erro, /incompleto/);
  p.ir('equipe/minha-equipe');
  assert.match(p.texto('.eq-folha'), /9\/10.*1 vaga está guardada/, 'a vaga continua com ele');
  p.w.ApiCorretores.atualizar('CRT-0017', r => {
    r.d.dias_semana = '6';
  });
  assert.equal(API.ficha(LIDER, 'CRT-0017', { papel: 'adm' }).d.eq_confia, 'Em vendas');
  assert.ok(API.equipe(LIDER).some(c => c.id === 'CRT-0017'));
});

test('ADM · Corretores: só entra em equipe com o cadastro completo e aprovado, em todos os caminhos', t => {
  const p = adm(t);
  const CR = p.w.ApiCorretores;
  const equipe = { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER };
  const opcoes = (id, act) => {
    const botao = p.w.document.createElement('button');
    Object.assign(botao.dataset, { act, id });
    p.$('#app').append(botao);
    botao.click();
    botao.remove();
    const textos = p.todos('#modal [data-f="cr_vinculo"]').map(b => b.textContent.trim());
    const corpo = p.$('#modal').textContent;
    p.w.LS.fecharModal();
    return { textos, corpo };
  };
  p.abrir('corretores/pendentes');
  // Sem aprovação da ADM: nem escolher nem trocar a liderança.
  for (const id of ['CRT-0018', 'CRT-0019', 'CRT-0020', 'CRT-0021', 'CRT-0024', 'CRT-0027']) {
    assert.equal(CR.acoes.escolherLideranca(id, equipe).ok, false, id);
    assert.equal(CR.acoes.realocar(id, equipe).ok, false, id);
    assert.ok(CR.bloqueio.lideranca(CR.obter(id)), id);
  }
  // Aprovado e incompleto, ativo ou inativo: a opção de líder não aparece e a regra também recusa.
  CR.atualizar('CRT-0023', r => Object.assign(r, { lider_id: 'REDE', vinculo: 'SUBALTERNO_REDE' }));
  CR.atualizar('CRT-0023', r => (r.d.dias_semana = ''));
  CR.atualizar('CRT-0029', r => (r.d.dias_semana = ''));
  CR.atualizar('CRT-0026', r => (r.d.dias_semana = ''));
  assert.match(CR.acoes.escolherLideranca('CRT-0029', equipe).erro, /incompleto/);
  for (const [id, act] of [['CRT-0026', 'cr-lideranca'], ['CRT-0023', 'cr-lideranca'], ['CRT-0029', 'cr-escolher-lider']]) {
    const { textos, corpo } = opcoes(id, act);
    assert.equal(textos.length, 2, id);
    assert.match(corpo, /cadastro deste corretor está incompleto/, id);
    if (act === 'cr-lideranca') assert.match(CR.acoes.realocar(id, equipe).erro, /incompleto/, id);
  }
  // Completo e aprovado: as três opções, e entra na equipe.
  CR.atualizar('CRT-0029', r => (r.d.dias_semana = '6'));
  assert.equal(opcoes('CRT-0029', 'cr-escolher-lider').textos.length, 3);
  assert.equal(CR.acoes.escolherLideranca('CRT-0029', equipe).ok, true);
  CR.atualizar('CRT-0026', r => (r.d.dias_semana = '6'));
  // Nenhum exemplo da lista fica em equipe de líder com cadastro incompleto.
  assert.equal(CR.lista().filter(r => /^LID-/.test(r.lider_id) && !CR.cadastroCompleto(r)).map(r => r.id).join(), '');
});
test('ADM · Corretores: cadastro que precisa de correção não pode ser aprovado', t => {
  const p = adm(t);
  const CR = p.w.ApiCorretores;
  const A = CR.acoes;
  const inteiro = JSON.parse(JSON.stringify(CR.obter('CRT-0024').d));
  // Incompleto, mesmo com CRECI ATIVO: o botão Aprovar explica e a regra recusa.
  CR.atualizar('CRT-0024', r => {
    r.completo = false;
    r.d.dias_semana = '';
  });
  assert.match(CR.bloqueio.aprovar(CR.obter('CRT-0024')), /incompleto.*Disponibilidade.*Pedir ajuste/);
  assert.match(A.aprovar('CRT-0024').erro, /incompleto/);
  assert.equal(CR.obter('CRT-0024').status, 'verificado');
  // Aguardando a correção: também não aprova.
  assert.equal(A.faltaInfo('CRT-0024', 'Complete a disponibilidade.').ok, true);
  assert.equal(A.aprovar('CRT-0024').ok, false);
  assert.ok(CR.obter('CRT-0024').completo, 'a correção abre todas as etapas');
  assert.match(A.reenviar('CRT-0024', { ...inteiro, dias_semana: '' }).erro, /Complete antes de enviar: Disponibilidade/);
  assert.equal(A.reenviar('CRT-0024', inteiro).ok, true);
  // Corrigido: volta para a análise e aprova depois do CRECI.
  assert.match(A.aprovar('CRT-0024').erro, /CRECI ATIVO/);
  CR.atualizar('CRT-0024', r => (r.creciVer = { status: 'respondida', resultado: 'ATIVO' }));
  // Os documentos já conferidos e que não mudaram continuam valendo.
  assert.equal(A.aprovar('CRT-0024').ok, true);
});
test('Exemplos de Corretores: nenhuma situação que a regra não permite', t => {
  const p = adm(t);
  const CR = p.w.ApiCorretores;
  const conferir = (API, quando) => {
    for (const r of API.lista().filter(x => x.status !== 'convidado')) {
      const id = quando + ' · ' + r.id + ' (' + r.status + ')';
      assert.ok(API.cadastroCompleto(r), id + ': cadastro completo');
      assert.notEqual(r.status, 'aprovado', id + ': aprovado incompleto não existe mais');
      if (['escolher_lider', 'completo', 'ativo', 'inativo'].includes(r.status)) {
        assert.ok(API.docsAprovados(r), id + ': documentos conferidos');
        assert.equal(r.creciVer?.resultado, 'ATIVO', id + ': CRECI ATIVO');
      } else assert.equal(r.lider_id, '', id + ': sem liderança antes da aprovação');
    }
  };
  conferir(CR, 'navegador novo');
  // Navegador com os exemplos antigos: Diego e Sabrina aprovados incompletos e aprovados sem conferência.
  const chave = Object.keys(p.w.localStorage).find(k => k.startsWith('ls-corretores-v1') && k.includes('cadastros'));
  const lista = JSON.parse(p.w.localStorage.getItem(chave));
  const de = id => lista.find(r => r.id === id);
  for (const id of ['CRT-0020', 'CRT-0027']) {
    Object.assign(de(id), { status: 'aprovado', lider_id: 'REDE', vinculo: 'SUBALTERNO_REDE', docs: {} });
    de(id).d.dias_semana = '';
  }
  for (const id of ['CRT-0025', 'CRT-0026', 'CRT-0029']) Object.values(de(id).docs).forEach(d => (d.st = ''));
  const pessoa = { ...JSON.parse(JSON.stringify(de('CRT-0026'))), id: 'CRT-0040', exemplo: false };
  lista.push(pessoa);
  const guardado = Object.fromEntries(Object.entries({ ...p.guardado(), [chave]: JSON.stringify(lista) }).filter(([k]) => !k.includes('exemplos-docs-antes')));
  const q = adm(t, guardado).w.ApiCorretores;
  assert.equal(q.obter('CRT-0040').docs.doc_cpf_cnh.st, '', 'cadastro de outra pessoa não é marcado como conferido');
  assert.equal(q.podeConferir(q.obter('CRT-0040')), true, 'a ADM ainda pode conferir');
  q.gravarLista(q.lista().filter(r => r.id !== 'CRT-0040'));
  conferir(q, 'navegador antigo');
});
test('Exemplos antigos da prévia são completados; cadastro feito por alguém não muda', t => {
  const p = lider(t);
  const chave = Object.keys(p.w.localStorage).find(k => k.startsWith('ls-corretores-v1') && k.includes('cadastros'));
  const lista = JSON.parse(p.w.localStorage.getItem(chave));
  const antigo = lista.find(r => r.id === 'CRT-0005');
  delete antigo.exemplo;
  for (const k of ['doc_comprovante_residencia', 'segundo_grau', 'pos_graduacao', 'idiomas', 'dias_semana', 'trabalha_sabado', 'carteira_terrenos', 'data_nascimento', 'cep']) delete antigo.d[k];
  antigo.d.escola_nome = 'Escola escrita no teste';
  const real = { ...JSON.parse(JSON.stringify(antigo)), id: 'CRT-0040' };
  lista.push(real);
  const guardado = { ...p.guardado(), [chave]: JSON.stringify(lista) };
  const q = lider(t, guardado);
  assert.ok(q.w.ApiCorretores.cadastroCompleto(q.w.ApiCorretores.obter('CRT-0005')));
  assert.equal(q.w.ApiCorretores.obter('CRT-0005').d.escola_nome, 'Escola escrita no teste', 'só o que estava vazio');
  assert.ok(q.w.ApiMinhaEquipe.equipe(LIDER).some(c => c.id === 'CRT-0005'));
  assert.ok(!q.w.ApiCorretores.cadastroCompleto(q.w.ApiCorretores.obter('CRT-0040')));
  assert.match(q.w.ApiMinhaEquipe.motivoCadastro(LIDER, 'CRT-0040'), /incompleto/);
});

test('Voltar: não para na mensagem nem reabre o cadastro já salvo', async t => {
  const p = lider(t);
  const espera = () => new Promise(ok => setTimeout(ok, 20));
  const clicar = async s => {
    p.$(s).click();
    await espera();
  };
  const voltar = () => clicar('.topo-voltar');
  const comecar = async () => {
    p.ir('area');
    p.ir('area-equipe');
    await clicar('[data-act="eq-abrir-corretor"]');
    assert.equal(p.w.LS.rota(), 'equipe/atencao');
    await clicar('.lsm-carta-btn');
    assert.equal(p.w.LS.rota(), 'equipe/corretores');
  };
  // Antes de salvar: uma tela por vez, sem passar pela mensagem.
  await comecar();
  p.w.MinhaEquipe.escolher('corretor', 'CRT-0008');
  await clicar('[data-act="eq-abrir-cadastro"]');
  await voltar();
  assert.equal(p.w.LS.rota(), 'equipe/corretores');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area-equipe');
  // Depois de salvar: Minha equipe → Equipe → Área de trabalho.
  await comecar();
  p.w.MinhaEquipe.escolher('corretor', 'CRT-0008');
  await clicar('[data-act="eq-abrir-cadastro"]');
  await clicar('[data-act="pt-preencher"]');
  p.w.document.querySelectorAll('.eq-cadastro input[type="checkbox"]:not(:checked)').forEach(c => c.click());
  await clicar('[data-act="eq-salvar"]');
  assert.equal(p.w.LS.rota(), 'equipe/minha-equipe');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area-equipe');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area');
  // Distribuir: as mensagens P6 e P9 também não entram no caminho.
  p.ir('area-equipe');
  await clicar('[data-act="eq-distribuir-cliente"]');
  await clicar('.lsm-carta-btn');
  assert.equal(p.w.LS.rota(), 'distribuir-cliente/compradores');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area-equipe');
  p.ir('area-equipe');
  p.ir('equipe/distribuir-captacao');
  await clicar('.lsm-carta-btn');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area-equipe');
});

test('Bairros: dois por linha (LS.ui.pares)', t => {
  const p = lider(t);
  const linhas = lista => {
    const div = p.w.document.createElement('div');
    div.innerHTML = p.w.LS.ui.pares(lista);
    return [...div.querySelectorAll('.g-pares > span')].map(x => x.textContent);
  };
  assert.deepEqual(linhas('Centro, Vila Nova, Gonzaga'), ['Centro, Vila Nova,', 'Gonzaga']);
  assert.deepEqual(linhas('Todos os bairros'), ['Todos os bairros']);
  assert.deepEqual(linhas('—'), ['—']);
});

test('LGPD: só o líder que escreveu e a ADM veem o cadastro', t => {
  const API = lider(t).w.ApiMinhaEquipe;
  assert.equal(API.ficha(LIDER, 'CRT-0017', { papel: 'lider', id: LIDER }).d.eq_confia, 'Em vendas');
  assert.ok(API.ficha(LIDER, 'CRT-0017', { papel: 'adm' }));
  assert.equal(API.ficha(LIDER, 'CRT-0017', { papel: 'lider', id: 'LID-0002' }), null);
  assert.equal(API.ficha(LIDER, 'CRT-0017', { papel: 'corretor', id: 'CRT-0017' }), null);
  assert.equal(API.ficha(LIDER, 'CRT-0017'), null);
  assert.doesNotMatch(corretor(t, 'CRT-0017').$('#app').textContent, /pontos fracos/i);
});

test('P6 a P8: o comprador enviado pela ADM vai para o corretor e aparece no quadro dele', t => {
  const p = lider(t);
  p.ir('area');
  assert.equal(p.$('[data-v="area-distribuir-cliente"]'), null, 'não fica solto na área de trabalho');
  p.ir('area-equipe');
  p.$('[data-act="eq-distribuir-cliente"]').click();
  p.w.LS.render();
  assert.match(p.texto('.lsm-carta'), /DISTRIBUIR COMPRADOR.*deve seguir para o captador\..*M – MINHA EQUIPE ?P6 · CÓD \d{4}/);
  p.$('.lsm-carta-btn').click();
  assert.equal(p.w.location.hash, '#/distribuir-cliente/compradores');
  p.w.LS.render();
  assert.deepEqual(p.todos('main .gadv th').map(x => x.textContent), ['Comprador', 'Cidades', 'Bairros', 'Situação', 'Corretor', 'Ações']);
  assert.equal(p.todos('main .g-desc').length, 0);
  assert.doesNotMatch(p.texto('main'), /enviados pela ADM/, 'sem descrição em cima do grid');
  assert.match(linhaDe(p, 'CMP-0001').textContent, /Enviado.*Mariana Alves Ribeiro/);
  assert.equal(linhaDe(p, 'CMP-0001').querySelector('.selo').className, 'selo s-azul');
  linhaDe(p, 'CMP-0001').querySelector('.gb').click();
  assert.match(p.texto('#modal'), /Enviado para Mariana Alves Ribeiro/, 'já enviado: explica');
  p.w.LS.fecharModal();
  assert.equal(linhaDe(p, 'CMP-0002').querySelector('.s-amarelo').textContent, 'Novo');
  assert.equal(linhaDe(p, 'CMP-0002').querySelector('.gb').lastChild.textContent, 'Selecionar Corretor');
  enviar(p, 'comprador', 'CMP-0002', 'CRT-0017');
  assert.match(linhaDe(p, 'CMP-0002').textContent, /Enviado.*Henrique Castro Lopes/);
  assert.match(p.w.ApiMinhaEquipe.acoes.distribuirComprador(LIDER, 'CMP-0002', 'CRT-0001').erro, /já foi enviado/);

  const c = corretor(t, 'CRT-0017', p.guardado());
  const quadro = c.todos('.eq-quadro')[0].textContent;
  assert.match(quadro, /Novo comprador.*Enviado pelo seu líder para você trabalhar\..*Comprador.*Situação.*Paulo Roberto Siqueira.*Novo/s);
  c.w.ApiCompradores.acoes.resumoContato('CMP-0002', 'Primeira conversa.', 'Henrique');
  c.ir('area');
  assert.match(c.todos('.eq-quadro')[0].textContent, /Nenhum comprador novo/, 'depois do primeiro contato sai do quadro');
});

test('P9 a P11: a captação vai para o corretor, com aviso em Minhas Mensagens', t => {
  const p = lider(t);
  p.ir('equipe/distribuir-captacao');
  assert.match(p.texto('.lsm-carta'), /DISTRIBUIR CAPTAÇÃO.*VER NOVAS CAPTAÇÕES.*P9 · CÓD \d{4}/);
  p.ir('equipe/nova-captacao');
  assert.match(linhaDe(p, 'SAL-0002').textContent, /Enviada.*Henrique Castro Lopes/);
  assert.equal(linhaDe(p, 'SAL-0002').querySelector('.selo').className, 'selo s-azul');
  assert.doesNotMatch(p.texto('main'), /enviadas pela ADM/, 'sem descrição em cima do grid');
  assert.deepEqual([...linhaDe(p, 'APT-0002').cells].slice(0, 3).map(x => x.textContent), ['ApartamentoAPT-0002', 'Santos', 'Gonzaga']);
  enviar(p, 'captacao', 'APT-0002', 'CRT-0005');
  assert.match(linhaDe(p, 'APT-0002').textContent, /Enviada.*Larissa Campos Almeida/);
  assert.match(p.w.ApiMinhaEquipe.acoes.distribuirCaptacao(LIDER, 'APT-0002', 'CRT-0017').erro, /já foi enviada/);

  const c = corretor(t, 'CRT-0005', p.guardado());
  assert.match(c.todos('.eq-quadro')[1].textContent, /Nova captação.*Enviada pelo seu líder para você trabalhar\..*Apartamento · Gonzaga, Santos.*Nova/s);
  assert.match(c.ir('todas-mensagens').textContent + JSON.stringify(c.guardado()), /Nova captação para você trabalhar/);
  assert.match(corretor(t, 'CRT-0017').todos('.eq-quadro')[1].textContent, /SAL-0002/, 'exemplo pronto na conta CRT-0017');
});

test('Cancelar envio: o item volta para o líder, sai da área do corretor e pode ser enviado de novo', t => {
  const p = lider(t);
  const API = p.w.ApiMinhaEquipe;
  p.ir('distribuir-cliente/compradores');
  enviar(p, 'comprador', 'CMP-0002', 'CRT-0017');
  p.ir('equipe/nova-captacao');
  assert.equal(p.$('[data-act="eq-cancelar-captacao"][data-id="APT-0002"]'), null, 'só o que já foi enviado tem Cancelar');
  const antes = corretor(t, 'CRT-0017', p.guardado());
  assert.match(antes.todos('.eq-quadro')[0].textContent, /CMP-0002/);
  assert.match(antes.todos('.eq-quadro')[1].textContent, /SAL-0002/);

  // Voltar no pop-up não muda nada.
  cancelar(p, 'captacao', 'SAL-0002', 'Voltar');
  assert.match(linhaDe(p, 'SAL-0002').textContent, /Enviada/);
  cancelar(p, 'captacao', 'SAL-0002');
  assert.equal(linhaDe(p, 'SAL-0002').querySelector('.s-amarelo').textContent, 'Nova');
  p.ir('distribuir-cliente/compradores');
  cancelar(p, 'comprador', 'CMP-0002');
  assert.equal(linhaDe(p, 'CMP-0002').querySelector('.s-amarelo').textContent, 'Novo');
  assert.equal(linhaDe(p, 'CMP-0002').querySelector('[data-act="eq-cancelar-comprador"]'), null);
  assert.match(JSON.stringify(p.w.ApiCompradores.obter('CMP-0002').hist), /cancelou o envio ao liderado Henrique Castro Lopes/);

  // Outra página, com o que ficou salvo: vale para os dois lados.
  const depois = corretor(t, 'CRT-0017', p.guardado());
  assert.doesNotMatch(depois.todos('.eq-quadro')[0].textContent, /CMP-0002/);
  assert.doesNotMatch(depois.todos('.eq-quadro')[1].textContent, /SAL-0002/);
  assert.ok(!depois.w.ApiCompradores.grade({ papel: 'corretor', id: 'CRT-0017' }).some(r => r.id === 'CMP-0002'), 'sai também do grid de compradores do corretor');
  const outro = lider(t, p.guardado());
  assert.equal(outro.w.ApiMinhaEquipe.captacoes(LIDER).find(c => c.id === 'SAL-0002').destino, '');

  // A regra recusa o que não está enviado ou é de outro líder; depois de cancelar, dá para enviar de novo.
  assert.match(API.acoes.cancelarCaptacao(LIDER, 'SAL-0002').erro, /ainda não foi enviada/);
  assert.match(API.acoes.cancelarComprador(LIDER, 'CMP-0002').erro, /ainda não foi enviado/);
  assert.match(API.acoes.cancelarComprador('LID-0002', 'CMP-0001').erro, /não está com você/);
  assert.equal(API.acoes.distribuirCaptacao(LIDER, 'SAL-0002', 'CRT-0005').ok, true);
  assert.equal(API.acoes.distribuirComprador(LIDER, 'CMP-0002', 'CRT-0001').ok, true);
});

test('Cancelar envio: o aviso não lido some; se o corretor já leu, recebe outro', t => {
  for (const lido of [false, true]) {
    const p = lider(t);
    const EQ = p.w.ApiMinhaEquipe.acoes;
    assert.equal(EQ.distribuirComprador(LIDER, 'CMP-0002', 'CRT-0017').ok, true);
    assert.equal(EQ.distribuirCaptacao(LIDER, 'APT-0002', 'CRT-0017').ok, true);
    assert.equal(EQ.distribuirCaptacao(LIDER, 'CAS-0002', 'CRT-0017').ok, true);
    const c = corretor(t, 'CRT-0017', p.guardado());
    const caixa = x => x.w.ApiTodasMensagens.listar('corretores', 'CRT-0017').todas;
    const achar = (x, titulo, codigo) => caixa(x).filter(m => m.titulo === titulo && m.texto.includes(codigo));
    const envio = [['Novo comprador para você atender', 'CMP-0002'], ['Nova captação para você trabalhar', 'APT-0002']];
    for (const [titulo, codigo] of envio) {
      const [m] = achar(c, titulo, codigo);
      assert.ok(m, titulo);
      if (lido) c.w.ApiTodasMensagens.marcarLida('corretores', 'CRT-0017', m.id);
    }
    const q = lider(t, c.guardado());
    assert.equal(q.w.ApiMinhaEquipe.acoes.cancelarComprador(LIDER, 'CMP-0002').ok, true);
    assert.equal(q.w.ApiMinhaEquipe.acoes.cancelarCaptacao(LIDER, 'APT-0002').ok, true);
    const d = corretor(t, 'CRT-0017', q.guardado());
    for (const [titulo, codigo] of envio) assert.equal(achar(d, titulo, codigo).length, lido ? 1 : 0, titulo + (lido ? ' lido fica' : ' não lido some'));
    const cancelados = [achar(d, 'Envio de comprador cancelado', 'CMP-0002'), achar(d, 'Envio de captação cancelado', 'APT-0002')];
    for (const l of cancelados) {
      assert.equal(l.length, lido ? 1 : 0);
      if (lido) assert.equal(l[0].lida, false);
    }
    assert.equal(achar(d, 'Nova captação para você trabalhar', 'CAS-0002').length, 1, 'o aviso de outra captação não muda');
  }
});

test('Só corretor ativo recebe; a ADM envia cada captação a um líder só', t => {
  const { w } = lider(t);
  const API = w.ApiMinhaEquipe;
  assert.equal(w.ApiCorretores.acoes.realocar('CRT-0026', { vinculo: 'SUBALTERNO_LIDER', lider_id: LIDER }).ok, true);
  assert.ok(API.equipe(LIDER).some(c => c.id === 'CRT-0026'));
  assert.ok(!API.paraDistribuir(LIDER).some(c => c.id === 'CRT-0026'), 'cadastro ainda não ativo');
  assert.match(API.acoes.distribuirCaptacao(LIDER, 'CAS-0002', 'CRT-0026').erro, /Selecione um corretor/);
  assert.match(API.acoes.enviarCaptacao({ id: 'CAS-0002', titulo: 'Casa' }, 'LID-0002').erro, /já foi enviada/);
  assert.equal(API.acoes.enviarCaptacao({ id: 'CAS-0004', titulo: 'Casa · Aparecida, Santos' }, 'LID-0002').ok, true);
  assert.equal(API.captacoes('LID-0002').length, 1);
  assert.equal(API.captacoes(LIDER).length, 5, 'cada líder vê só as dele');
});

test('ADM · P5 e P12: Todas equipes no menu, líder selecionado, liderados e cadastro do corretor', t => {
  const p = adm(t);
  p.abrir('setor/todas-equipes');
  assert.ok(p.todos('.db-setor').some(x => x.dataset.act === 'adm-setor' && x.dataset.v === 'todas-equipes'), 'no menu lateral');
  assert.match(p.texto('.db-modulo'), /Todas equipes.*Abrir liderado selecionado.*Avisos dos líderes.*Mensagens.*Faturamento por líder ?Em construção/);
  assert.equal(p.$('.db-modulo [aria-current="page"]').textContent.trim(), 'Todas equipes');
  assert.ok(p.$('.db-modulo [data-v="mensagens-de-todos"]'));
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent), ['Nome', 'Cidade', 'Qt. liderados', 'Qt. captações (total de todos)']);
  assert.match(p.$('#eq-lider-LID-0001').closest('tr').textContent, /Marcelo Tavares Lima.*Guarujá9/);
  p.$('#eq-lider-LID-0002').click();
  p.$('[data-act="eq-adm-liderados"]').click();
  assert.equal(p.w.location.hash, '#/todas-equipes/LID-0002');
  p.abrir('todas-equipes/LID-0001');
  assert.match(p.texto('.eq-folha'), /LIDERADOS ?Equipe de Marcelo Tavares Lima ?9\/10 ?Quantidade na equipe.*Máximo de 10 corretores nesta equipe/);
  p.$('[data-act="eq-adm-ficha"][data-id="CRT-0017"]').click();
  assert.equal(p.w.location.hash, '#/todas-equipes/LID-0001/CRT-0017');
  p.abrir('todas-equipes/LID-0001/CRT-0017');
  assert.match(p.texto('.db-miolo'), /Henrique Castro Lopes.*Quais os pontos fracos, na sua opinião\?.*Li e aceito as responsabilidades dos negócios futuros\. ?Sim ✓/);
  assert.ok(!p.$('.db-miolo textarea'), 'só leitura');
  p.abrir('todas-equipes/LID-0099');
  assert.match(p.texto('.db-miolo'), /Cadastro não encontrado/);
});

test('ADM · Distribuir Cliente: ao lado de Locatários, envia o comprador ao líder, que recebe no Distribuir Cliente dele', t => {
  const p = adm(t);
  p.abrir('setor/clientes-e-negocios');
  assert.deepEqual(p.todos('.dbq-tit').slice(0, 3).map(x => x.textContent), ['Compradores', 'Locatários', 'Distribuir Cliente']);
  p.abrir('setor/distribuir-cliente');
  assert.match(p.texto('.eq-adm'), /Compradores da rede.*Selecionar Líder/);
  const livre = p.w.ApiMinhaEquipe.clientes().find(c => !c.destino);
  assert.ok(livre, 'há comprador de exemplo sem líder');
  assert.match(linhaDe(p, 'CMP-0001').textContent, /Enviado.*Marcelo Tavares Lima/, 'já está com um líder');
  enviar(p, 'cliente', livre.id, LIDER);
  assert.match(p.w.ApiMinhaEquipe.acoes.enviarCliente(livre.id, 'LID-0002').erro, /já foi enviado para Marcelo/);
  const l = lider(t, p.guardado());
  l.ir('distribuir-cliente/compradores');
  assert.match(linhaDe(l, livre.id).textContent, /Novo/, 'chega ao líder como novo');
});

test('exemplos de captação iguais aos dos módulos de imóveis', t => {
  const D = lider(t).w.MinhaEquipeDados;
  const p = lider(t);
  for (const [, id, titulo] of D.CAPTACOES_EXEMPLO) assert.equal(titulo, (i => i.titulo + ', ' + i.cidade)(p.w.ApiCompradores.imovel(id)));
  for (const { ns, pagina: modulo } of p.w.CompradoresDados.FONTES_IMOVEIS) {
    const m = pagina(t, 'app/dashboard/' + modulo + '/index.html', {}, w => entrarNaCaptacao(w, 'CRT-0001'));
    const total = {};
    for (const x of m.w.LS.store(ns).ler('cadastros', [])) total[x.captadorId] = (total[x.captadorId] || 0) + 1;
    assert.deepEqual(total, { ...D.CAPTACOES_POR_MODULO }, modulo);
  }
});

test('padrão do projeto: sem hex, <dialog>, base64, CJK ou assinatura', () => {
  for (const rel of ['components/dashboard/minha-equipe/dados.js', 'components/dashboard/minha-equipe/telas.js', 'lib/api/minha-equipe.js', 'dashboard-adm/minha-equipe-adm.js', 'dashboard-adm/distribuir-cliente-adm.js', 'styles/kit/componentes/minha-equipe.css']) {
    assert.doesNotMatch(ler(rel), /#[0-9a-f]{3,8}\b(?!\/)|<dialog|base64|[\u3400-\u9fff]|Att:/i, rel);
  }
});
