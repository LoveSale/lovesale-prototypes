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
const respostas = () => ({
  eq_operacoes: 'Ambos', eq_confia: 'Em vendas', ...Object.fromEntries(PERGUNTAS.map(k => ['eq_' + k, 'Resposta de teste.'])),
  eq_termo_equipe: true, eq_termo_lgpd: true, eq_termo_negocios: true
});

test('Área do líder só com botões; Equipe dividida em botões, cada um com a própria tela (29/12/2026)', t => {
  const p = lider(t);
  p.ir('area');
  assert.equal(p.todos('.area-trabalho-pessoal :is(table, .gpad)').length, 0, 'nenhuma tabela solta na área');
  const nomes = id => [...p.$('#' + id).closest('section').querySelectorAll('.area-card strong')].map(x => x.textContent);
  assert.deepEqual(nomes('area-negocios'), ['Compradores', 'Locatários', 'Equipe', 'Distribuir Cliente', 'Meus investidores']);
  assert.deepEqual(nomes('area-rede'), ['Mural da rede', 'Links de convite', 'Correspondentes bancários']);
  for (const [rota, texto] of [['area-investidores', /MEUS INVESTIDORES/], ['area-mural', /MURAL DA REDE/], ['area-convites', /MEUS LINKS DE CONVITE/], ['area-correspondentes', /CORRESPONDENTES BANCÁRIOS DA REDE/]]) {
    assert.match(p.ir(rota).textContent, texto, rota);
  }
  p.ir('area-equipe');
  assert.deepEqual(nomes('eq-botoes'), ['Novos corretores', 'Cadastro do corretor', 'Minha equipe', 'Corretores vinculados', 'Distribuir captação', 'Ver regras de comissão']);
  assert.equal(p.todos('table, input').length, 0);
  assert.equal(p.w.LS.baloes.texto('eq-abrir-corretor'), 'Abre o cadastro do corretor.');
  assert.equal(p.w.LS.baloes.texto('eq-comissao'), 'Em construção');
  assert.equal(p.w.LS.baloes.texto('eq-minha-equipe'), 'Veja todos seus corretores aqui');
  assert.equal(p.w.LS.baloes.texto('eq-distribuir-captacao'), '', 'no PDF o balão fica em branco, para o gestor escrever');
  const destinos = { 'eq-novos': 'equipe/novos', 'eq-abrir-corretor': 'equipe/atencao', 'eq-minha-equipe': 'equipe/minha-equipe', 'eq-vinculados': 'equipe/vinculados', 'eq-distribuir-captacao': 'equipe/distribuir-captacao' };
  for (const [act, rota] of Object.entries(destinos)) {
    p.ir('area-equipe');
    p.$('[data-act="' + act + '"]').click();
    assert.equal(p.w.location.hash, '#/' + rota);
  }
  p.ir('area-equipe');
  p.$('[data-act="eq-comissao"]').click();
  assert.match(p.texto('#modal'), /Em construção/);

  // 📂 Abrir leva para a ficha em página própria, só de corretor do próprio líder e sem CPF completo.
  p.ir('equipe/vinculados');
  p.$('[data-act="lid-abrir-corretor"][data-id="CRT-0001"]').click();
  assert.equal(p.w.location.hash, '#/equipe/vinculados/CRT-0001');
  p.w.LS.render();
  assert.match(p.texto('.fc-resumo'), /CRT-0001/);
  assert.ok(!p.$('#app').textContent.includes(p.w.ApiCorretores.obter('CRT-0001').d.cpf));
  assert.match(p.ir('equipe/vinculados/CRT-9999').textContent, /não é da sua equipe/);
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
  p.$('#eq-corretor-CRT-0009').click();
  p.$('[data-act="eq-abrir-cadastro"]').click();
  p.w.LS.render();
  assert.equal(p.w.location.hash, '#/equipe/cadastro');
  assert.match(p.texto('.eq-cadastro'), /CRT-0009 · Eduardo Ramos Nogueira/);
});

test('P3: só o formulário, com dados automáticos, 12 perguntas, três termos e Voltar à esquerda', t => {
  const p = lider(t);
  p.ir('equipe/cadastro');
  assert.equal(p.todos('.eq-cadastro button.eq-lado-bt').length, 0, 'os botões ficam na tela Equipe');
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

test('P3 e P4: escolher na lista preenche sozinho, salvar inclui e a 11ª inclusão fica travada', t => {
  const p = lider(t);
  const API = p.w.ApiMinhaEquipe;
  assert.equal(API.equipe(LIDER).length, 9, 'o exemplo começa com 9');
  p.ir('equipe/cadastro');
  p.$('[data-act="dd"][data-f="eq_corretor"]').click();
  p.todos('[data-act="dd-op"]').find(x => x.textContent.includes('CRT-0009')).click();
  assert.deepEqual(p.todos('.inp-trav').map(x => x.textContent).slice(0, 2), ['Eduardo Ramos Nogueira', 'Cubatão']);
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
  assert.match(p.texto('.eq-contador'), /10\/10 ?Quantidade na equipe/);
  assert.match(p.texto('.eq-folha .aviso'), /Máximo de 10 corretores por líder\. Ao chegar em 10, a inclusão de novos corretores fica travada\./);
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent).slice(0, 6), ['Nome', 'Cidade', 'Bairro', 'Venda', 'Locação', 'Ambos']);
  const novo = p.todos('.gadv tbody tr').find(x => x.textContent.includes('Eduardo Ramos'));
  assert.deepEqual([...novo.cells].slice(3, 6).map(x => x.textContent), ['—', '✓', '—']);

  // 11º: a tela avisa e a regra recusa. Os 10 continuam editáveis.
  const ret = API.acoes.salvar(LIDER, 'CRT-0010', respostas());
  assert.equal(ret.ok, false);
  assert.match(ret.erro, /Máximo de 10/);
  p.ir('equipe/corretores');
  p.$('#eq-corretor-CRT-0010').click();
  p.$('[data-act="eq-abrir-cadastro"]').click();
  p.w.LS.render();
  assert.match(p.texto('.eq-cadastro .errbox'), /Máximo de 10/);
  p.$('[data-act="eq-salvar"]').click();
  assert.equal(API.equipe(LIDER).length, 10);
  assert.equal(API.acoes.salvar(LIDER, 'CRT-0017', { ...respostas(), eq_operacoes: 'Somente vendas' }).ok, true);
  assert.equal(API.equipe(LIDER).find(c => c.id === 'CRT-0017').operacoes, 'Somente vendas');
  assert.match(API.acoes.salvar('LID-0002', 'CRT-0017', respostas()).erro, /não é da sua equipe/);
});

test('P3: Preencher completa só o que está vazio e o cadastro já pode ser salvo', t => {
  const p = lider(t);
  p.ir('area-equipe');
  assert.ok(!p.w.LS.app.podePreencher());
  p.ir('equipe/cadastro');
  assert.ok(p.w.LS.app.podePreencher());
  p.w.LS.app.preencher();
  assert.match(p.texto('.eq-cadastro'), /CRT-0009 · Eduardo Ramos Nogueira/, 'primeiro que ainda não está na equipe');
  const campo = p.$('[data-f="eq_experiencia"]');
  campo.value = 'Minha resposta.';
  campo.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  p.w.LS.app.preencher();
  assert.equal(p.$('[data-f="eq_experiencia"]').value, 'Minha resposta.', 'não troca o que já foi escrito');
  p.$('[data-act="eq-salvar"]').click();
  assert.equal(p.w.ApiMinhaEquipe.equipe(LIDER).length, 10);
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
  p.w.MinhaEquipe.escolher('corretor', 'CRT-0009');
  await clicar('[data-act="eq-abrir-cadastro"]');
  await voltar();
  assert.equal(p.w.LS.rota(), 'equipe/corretores');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area-equipe');
  // Depois de salvar: Minha equipe → Equipe → Área de trabalho.
  await comecar();
  p.w.MinhaEquipe.escolher('corretor', 'CRT-0009');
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
  p.ir('area-distribuir-cliente');
  await clicar('.lsm-carta-btn');
  await voltar();
  assert.equal(p.w.LS.rota(), 'area');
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

test('Corretores vinculados: grid com cidades e bairros, busca e convite', t => {
  const p = lider(t);
  p.ir('equipe/vinculados');
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent), ['Corretor', 'CRECI', 'Cidades', 'Bairros', 'Especialidades', 'Entrou em', 'Status', 'Ações']);
  const busca = p.$('[data-gbusca]');
  busca.value = 'cubatao';
  busca.dispatchEvent(new p.w.Event('input', { bubbles: true }));
  assert.deepEqual(p.todos('.gadv tbody .cod').map(x => x.textContent), ['CRT-0009']);
  assert.match(p.$('[data-act="copiar-link"]').dataset.id, /ref=LID-0001$/);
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
  p.$('.area-card[data-v="area-distribuir-cliente"]').click();
  p.w.LS.render();
  assert.match(p.texto('.lsm-carta'), /DISTRIBUIR COMPRADOR.*deve seguir para o captador\..*M – MINHA EQUIPE ?P6 · CÓD \d{4}/);
  p.$('.lsm-carta-btn').click();
  assert.equal(p.w.location.hash, '#/distribuir-cliente/compradores');
  p.w.LS.render();
  assert.deepEqual(p.todos('main .gadv th').map(x => x.textContent), ['Comprador', 'Cidades', 'Bairros', 'Situação', 'Corretor', 'Ações']);
  assert.match(linhaDe(p, 'CMP-0001').textContent, /Enviado.*Mariana Alves Ribeiro/);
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
  assert.match(linhaDe(p, 'SAL-0002').textContent, /Enviado.*Henrique Castro Lopes/);
  assert.deepEqual([...linhaDe(p, 'APT-0002').cells].slice(0, 3).map(x => x.textContent), ['ApartamentoAPT-0002', 'Santos', 'Gonzaga']);
  enviar(p, 'captacao', 'APT-0002', 'CRT-0005');
  assert.match(linhaDe(p, 'APT-0002').textContent, /Enviado.*Larissa Campos Almeida/);
  assert.match(p.w.ApiMinhaEquipe.acoes.distribuirCaptacao(LIDER, 'APT-0002', 'CRT-0017').erro, /já foi enviada/);

  const c = corretor(t, 'CRT-0005', p.guardado());
  assert.match(c.todos('.eq-quadro')[1].textContent, /Nova captação.*Enviada pelo seu líder para você trabalhar\..*Apartamento · Gonzaga, Santos.*Nova/s);
  assert.match(c.ir('todas-mensagens').textContent + JSON.stringify(c.guardado()), /Nova captação para você trabalhar/);
  assert.match(corretor(t, 'CRT-0017').todos('.eq-quadro')[1].textContent, /SAL-0002/, 'exemplo pronto na conta CRT-0017');
});

test('Só corretor ativo recebe; a ADM envia cada captação a um líder só', t => {
  const API = lider(t).w.ApiMinhaEquipe;
  assert.equal(API.acoes.salvar(LIDER, 'CRT-0020', respostas()).ok, true);
  assert.ok(API.equipe(LIDER).some(c => c.id === 'CRT-0020'));
  assert.ok(!API.paraDistribuir(LIDER).some(c => c.id === 'CRT-0020'), 'cadastro ainda não ativo');
  assert.match(API.acoes.distribuirCaptacao(LIDER, 'CAS-0002', 'CRT-0020').erro, /Selecione um corretor/);
  assert.match(API.acoes.enviarCaptacao({ id: 'CAS-0002', titulo: 'Casa' }, 'LID-0002').erro, /já foi enviada/);
  assert.equal(API.acoes.enviarCaptacao({ id: 'CAS-0004', titulo: 'Casa · Aparecida, Santos' }, 'LID-0002').ok, true);
  assert.equal(API.captacoes('LID-0002').length, 1);
  assert.equal(API.captacoes(LIDER).length, 5, 'cada líder vê só as dele');
});

test('ADM · P5 e P12: Todas equipes no menu, líder selecionado, liderados e cadastro do corretor', t => {
  const p = adm(t);
  p.abrir('setor/todas-equipes');
  assert.ok(p.todos('.db-setor').some(x => x.dataset.act === 'adm-setor' && x.dataset.v === 'todas-equipes'), 'no menu lateral');
  assert.match(p.texto('.db-modulo'), /Todas equipes.*Abrir liderado selecionado.*Mensagens.*Faturamento por líder ?Em construção/);
  assert.equal(p.$('.db-modulo [aria-current="page"]').textContent.trim(), 'Todas equipes');
  assert.ok(p.$('.db-modulo [data-v="mensagens-de-todos"]'));
  assert.deepEqual(p.todos('.gadv th').map(x => x.textContent), ['Nome', 'Cidade', 'Qt. liderados', 'Qt. captações (total de todos)']);
  assert.match(p.$('#eq-lider-LID-0001').closest('tr').textContent, /Marcelo Tavares Lima.*Guarujá9/);
  p.$('#eq-lider-LID-0002').click();
  p.$('[data-act="eq-adm-liderados"]').click();
  assert.equal(p.w.location.hash, '#/todas-equipes/LID-0002');
  p.abrir('todas-equipes/LID-0001');
  assert.match(p.texto('.eq-folha'), /LIDERADOS ?Equipe de Marcelo Tavares Lima ?9\/10 ?Quantidade na equipe.*Máximo de 10 corretores por líder/);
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
