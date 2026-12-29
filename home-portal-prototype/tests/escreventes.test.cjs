/* Escreventes de Cartório (ESC-0000): seis cadastros, SPC na fila dos Correspondentes, decisão da ADM, avisos e telas.
   Fonte das regras: documenta??o interna do m?dulo em docs/modulos/escreventes.md. Rode na raiz: node --test tests/escreventes.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const USUARIO = 'app/dashboard/escreventes/index.html';
// A primeira tela aparece logo depois de a página carregar.
const abrir = () => new Promise(ok => setTimeout(ok, 60));
const copia = v => JSON.parse(JSON.stringify(v));

function pagina(t, relativo, { rota = '', adm = false } = {}) {
  const arquivo = path.join(RAIZ, relativo);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + relativo + rota, runScripts: 'outside-only', virtualConsole: vc });
  if (adm) autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  t.after(() => dom.window.close());
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  }
  dom.window.erros = erros;
  return dom.window;
}

// Cadastro novo e completo, com dados fictícios diferentes dos exemplos.
function dadosNovos(w) {
  const cpf = w.LS.cpfTeste(655400321);
  return {
    ...copia(w.ApiEscreventes.obter('ESC-0003').d),
    nome_completo: 'Nádia Exemplo Queiroz',
    cpf,
    cpf_titular: cpf,
    titular_conta: 'Nádia Exemplo Queiroz',
    whatsapp: '(13) 99655-4321',
    email: 'nadia.esc@example.invalid'
  };
}

test('seis cadastros na ordem do PDF e uma conta de exemplo em cada situação', t => {
  const w = pagina(t, USUARIO);
  assert.deepEqual(copia(w.EscreventesDados.etapas.map(e => e.slug)), ['basico', 'pessoais', 'cartorio', 'comunicacao', 'referencias', 'bancarios']);
  assert.equal(new Set(w.ApiEscreventes.lista().map(r => r.status)).size, 7);
  assert.deepEqual(w.erros, []);
});

test('envio do cadastro: grava como pendente, avisa e recusa CPF repetido, menor de idade e conta de terceiro', t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiEscreventes;
  const d = dadosNovos(w);
  assert.equal(API.acoes.enviarCadastro({ ...d, cpf: API.obter('ESC-0003').d.cpf }).ok, false);
  assert.equal(API.acoes.enviarCadastro({ ...d, data_nascimento: '01/01/2015' }).ok, false);
  assert.equal(API.acoes.enviarCadastro({ ...d, aceite_lgpd: false }).ok, false);
  const res = API.acoes.enviarCadastro({ ...d, titular_conta: 'Outra Pessoa' });
  assert.equal(res.ok, true, res.erro);
  assert.match(res.cadastro.id, /^ESC-\d{4}$/);
  assert.equal(res.cadastro.status, w.EscreventesDados.ST.PENDENTE);
  assert.equal(res.cadastro.d.titular_conta, d.nome_completo, 'a conta é sempre do próprio escrevente');
  assert.equal(API.mensagens().filter(m => m.reg === res.cadastro.id).length, 2);
});

test('indicação: link enviado pela ADM abre o convite e o código continua o mesmo', t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiEscreventes;
  assert.equal(API.acoes.indicar({ nome_completo: 'Nádia', whatsapp: '(13) 99655-4321', quem_indicou: 'Corretor' }).ok, false);
  const r = API.acoes.indicar({ nome_completo: 'Nádia Exemplo Queiroz', whatsapp: '(13) 99655-4321', quem_indicou: 'Corretor Exemplo' }).cadastro;
  assert.equal(API.acoes.conviteAberto(r.id), null, 'sem link, o convite não abre');
  assert.equal(API.acoes.enviarLink(r.id).ok, true);
  assert.ok(API.textoLink(r).includes('?convite=' + r.id));
  assert.equal(API.acoes.aceitarConvite(r.id, 'nadia.esc@example.invalid').ok, true);
  assert.equal(API.acoes.aceitarConvite(r.id, 'outra@example.invalid').ok, false, 'convite vale uma vez');
  const res = API.acoes.enviarCadastro(dadosNovos(w), r.id);
  assert.equal(res.ok, true, res.erro);
  assert.equal(res.cadastro.id, r.id);
});

test('quem indicou: só no cadastro básico, e o convite já abre com o corretor escolhido (24/12/2026)', t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiEscreventes;
  const campos = w.EscreventesDados.etapas.flatMap(e => e.secoes.flatMap(s => s.campos.map(c => c.id)));
  assert.equal(campos.includes('quem_indicou'), false);
  assert.ok(campos.includes('corretor_indicacao'));
  const corretor = w.LS.cadastroBasico.corretoresAtivos()[0];
  const nome = corretor.split(' · ')[0];
  assert.deepEqual(copia(API.origemIndicacao({ quem_indicou: nome + ' · (13) 99700-1001' })), { como_conheceu: 'Indicado pelo corretor', corretor_indicacao: corretor });
  assert.deepEqual(copia(API.origemIndicacao({ quem_indicou: 'Pessoa Que Não É Corretor' })), { como_conheceu: 'Indicação de alguém da rede' });
});

test('SPC: pedido na fila dos Correspondentes, resposta volta e só então a aprovação libera', t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiEscreventes;
  assert.ok(API.bloqueio.aprovar(API.obter('ESC-0003')));
  const pedido = API.acoes.encaminharSpc('ESC-0003', 'COR-0001');
  assert.equal(pedido.ok, true, pedido.erro);
  assert.equal(API.acoes.encaminharSpc('ESC-0003', 'COR-0001').ok, false, 'um pedido por vez');
  assert.ok(API.bloqueio.aprovar(API.obter('ESC-0003')));
  const antigo = { id: 'CON-9999', ref_id: 'ESC-0003', resultado: 'SEM_RESTRICOES' };
  assert.equal(API.acoes.receberSpc(antigo).ok, false, 'resposta de outro pedido não vale');
  assert.equal(API.acoes.receberSpc({ ...antigo, id: pedido.cadastro.spc.pedido }).ok, true);
  assert.equal(API.bloqueio.aprovar(API.obter('ESC-0003')), '');
  assert.equal(API.acoes.registrarSpc('ESC-0004', 'COM_RESTRICOES', '').ok, false, 'com restrição pede as pendências');
  assert.equal(API.acoes.registrarSpc('ESC-0004', 'COM_RESTRICOES', 'Pendência fictícia.').ok, true);
  assert.notEqual(w.ApiCorrespondentes.consultas.daOrigem('escreventes', 'ESC-0004')?.status, 'aguardando');
});

test('aprovação avisa o escrevente e a rede; recusa exige motivo; decisão não se repete', t => {
  const w = pagina(t, 'dashboard-adm/index.html', { adm: true });
  const API = w.ApiEscreventes;
  const res = API.acoes.aprovar('ESC-0005');
  assert.equal(res.ok, true, res.erro);
  assert.ok(res.avisados > 0);
  const msgs = API.mensagens().filter(m => m.reg === 'ESC-0005');
  const rede = msgs.find(m => m.destinos);
  assert.ok(rede, 'mensagem para a rede');
  assert.equal(rede.destinos.includes('ESC-0005'), false);
  assert.ok(rede.acao.url.endsWith('#/dados/ESC-0005'));
  assert.equal(API.acoes.aprovar('ESC-0005').ok, false);
  assert.equal(API.acoes.recusar('ESC-0005', 'Motivo').ok, false);
  assert.equal(API.acoes.recusar('ESC-0004', ' ').ok, false);
  assert.equal(API.acoes.recusar('ESC-0004', 'Dados não conferem.').ok, true);
  assert.equal(API.obter('ESC-0004').status, w.EscreventesDados.ST.RECUSADO);
});

test('dados públicos: só escrevente aprovado e sem CPF, WhatsApp, casa ou banco', async t => {
  const w = pagina(t, USUARIO, { rota: '#/dados/ESC-0007' });
  await abrir();
  const API = w.ApiEscreventes;
  assert.equal(API.dadosPublicos('ESC-0003'), null);
  const d = API.obter('ESC-0007').d;
  const tela = w.document.body.textContent;
  assert.ok(tela.includes(d.nome_cartorio));
  for (const campo of ['cpf', 'whatsapp', 'conta', 'chave_pix', 'rg', 'cep_residencial']) {
    assert.equal(JSON.stringify(API.dadosPublicos('ESC-0007')).includes(d[campo]), false, campo);
    assert.equal(tela.includes(d[campo]), false, campo + ' na tela');
  }
  assert.deepEqual(w.erros, []);
});

test('ficha da ADM: CPF, conta do titular e telefones das referências aparecem à mostra (29/12/2026)', async t => {
  const w = pagina(t, 'dashboard-adm/index.html', { adm: true });
  const d = w.ApiEscreventes.obter('ESC-0003').d;
  await abrir();
  const valor = (id, rotulo) => w.LS.adm.valorFicha({ id, l: rotulo, tipo: 'texto' }, d);
  for (const id of ['cpf', 'cpf_titular', 'ref1_zap', 'ref2_zap', 'whatsapp', 'telefone']) assert.ok(valor(id, id).includes(w.LS.esc(d[id])), id);
  assert.equal(w.LS.mascarar('tel', '3300-4003'), '••••-4003', 'telefone sem DDD não inventa DDD');
});

test('ADM: três grids com contadores e os 7 botões sempre na mesma ordem', async t => {
  const w = pagina(t, 'dashboard-adm/index.html', { adm: true, rota: '#/escreventes' });
  await abrir();
  const texto = w.document.body.textContent;
  for (const aba of ['Pendentes', 'Cadastrados', 'Recusados']) assert.ok(texto.includes(aba), aba);
  const linhas = [...w.document.querySelectorAll('tr')].filter(tr => /ESC-\d{4}/.test(tr.textContent));
  assert.equal(linhas.length, 5);
  const botoes = linhas.map(tr => [...tr.querySelectorAll('td.acoes button')].map(b => b.textContent.trim()).join('|'));
  assert.equal(new Set(botoes).size, 1, botoes.join('\n'));
  assert.equal(botoes[0].split('|').length, 7, botoes[0]);
  assert.deepEqual(w.erros, []);
});

test('Dados do cartório: sem o bloco de enviar dados, no cadastro e na Área de serviço (24/12/2026)', async t => {
  const w = pagina(t, USUARIO);
  await abrir();
  const API = w.ApiEscreventes;
  const semBloco = lugar => {
    assert.match(w.document.body.textContent, /Dados do cartório/, lugar);
    assert.doesNotMatch(w.document.body.textContent, /Dados para enviar|Deseja enviar|Zap da pessoa|Copiar os dados/i, lugar);
  };
  API.st.gravar('sessao', { email: 'nova.esc@example.invalid' });
  w.LS.ir('cadastro/cartorio');
  await abrir();
  assert.ok(w.document.querySelector('[data-f="nome_cartorio"]'), 'a etapa começa pelos campos do cartório');
  semBloco('cadastro');
  const r = API.obter('ESC-0007');
  API.st.gravar('sessao', { email: r.d.email, reg: r.id });
  w.LS.ir('ver-cadastro');
  await abrir();
  assert.ok(w.document.body.textContent.includes(r.d.nome_cartorio));
  semBloco('Área de serviço');
  assert.deepEqual(w.erros, []);
});

test('Área de serviço: sem botões na lateral, com as ferramentas nos cartões e o registro nos atalhos (26/12/2026)', async t => {
  const w = pagina(t, USUARIO);
  await abrir();
  const API = w.ApiEscreventes;
  const r = API.lista().find(x => x.status === 'ativo');
  API.st.gravar('sessao', { email: r.d.email, reg: r.id });
  w.LS.ir('area');
  await abrir();
  const doc = w.document;
  assert.equal(doc.querySelector('.tm-lado'), null, 'sem botões na lateral');
  assert.equal(doc.querySelector('.statusbox'), null, 'cadastro aprovado não mostra a barra de status');
  const cartoes = [...doc.querySelectorAll('.area-card strong')].map(el => el.textContent);
  assert.equal(new Set(cartoes).size, cartoes.length, 'nenhum cartão repetido');
  doc.querySelector('.area-card[data-act="esc-docs-imovel"]').click();
  assert.match(doc.querySelector('#modal').textContent, /Matrícula atualizada/);
  w.LS.fecharModal?.();
  doc.querySelector('.area-card[data-act="esc-docs-pessoais"]').click();
  assert.match(doc.querySelector('#modal').textContent, /Certidão do estado civil/);
  w.LS.ir('ver-cadastro');
  await abrir();
  const atalhos = [...doc.querySelectorAll('.fc-acoes button')].map(b => b.textContent);
  for (const nome of ['Cadastro básico', 'Meu cartório', 'Meu contato', 'Quem me conhece', 'Conta bancária'])
    assert.ok(atalhos.some(txt => txt.includes(nome)), nome);
  assert.deepEqual(w.erros, []);
});

test('barra de status: aparece até a aprovação e some no cadastro aprovado, mantendo o aviso (26/12/2026)', async t => {
  const w = pagina(t, USUARIO);
  await abrir();
  const barra = w.LS.ui.statusbox;
  assert.match(barra('EM ANÁLISE', 'amarelo'), /Status do seu cadastro/);
  assert.match(barra('CORREÇÃO PEDIDA', 'vermelho', 'Troque a foto.'), /Troque a foto/);
  assert.equal(barra('ATIVO', 'verde'), '');
  assert.equal(barra('ATIVO', 'verde', 'Parceria válida até 01/01/2027.'), '<div class="aviso">Parceria válida até 01/01/2027.</div>');
});

test('Dados bancários opcionais: a mensagem pergunta, o "não" segue para o resumo sem conta e o "sim" pede a conta (28/12/2026)', async t => {
  const w = pagina(t, USUARIO);
  await abrir();
  const API = w.ApiEscreventes;
  const D = w.EscreventesDados;
  const doc = w.document;
  // Espera pela condição, não por um tempo fixo: com a máquina carregada a tela demora mais.
  const ate = async (condicao, texto) => {
    for (let i = 0; i < 200 && !condicao(); i += 1) await new Promise(ok => setTimeout(ok, 25));
    assert.ok(condicao(), texto);
  };
  const botao = v => doc.querySelector('[data-act="esc-conta"][data-v="' + v + '"]');
  const d = dadosNovos(w);
  for (const campo of D.etapas[5].secoes.flatMap(s => s.campos)) delete d[campo.id];
  API.st.gravar('sessao', { email: d.email });
  w.LS.ir('cadastro/basico');
  await abrir();
  // O rascunho vivo entra pela ferramenta do protótipo, etapa por etapa.
  for (const e of D.etapas.slice(0, 5)) {
    w.LS.ir('cadastro/' + e.slug);
    await abrir();
    w.LS.app.preencher();
  }
  w.LS.ir('cadastro/bancarios');
  await ate(() => botao('nao'), 'a mensagem pergunta');
  const carta = doc.querySelector('.lsm-carta');
  assert.match(carta.textContent, /Atenção: você não precisa colocar seus dados bancários nesse momento se não desejar\./);
  assert.deepEqual([...doc.querySelectorAll('[data-act="esc-conta"]')].map(b => b.textContent), ['Não quero cadastrar nesse momento', 'Quero cadastrar']);
  botao('nao').click();
  await ate(() => doc.querySelector('[data-act="enviar-cadastro"]'), 'segue direto para o resumo');
  assert.equal(w.LS.rota(), 'resumo');
  assert.equal(doc.querySelector('[data-act="enviar-cadastro"]').disabled, false);
  // Entrar de novo pergunta de novo; o "sim" abre os campos e eles passam a ser obrigatórios.
  w.LS.ir('cadastro/bancarios');
  await ate(() => botao('sim'), 'pergunta de novo');
  botao('sim').click();
  await ate(() => doc.querySelector('[data-f="banco"]'), 'abre os campos da conta');
  assert.equal(w.LS.rota(), 'cadastro/bancarios');
  assert.ok(doc.querySelector('[data-f="banco"]'));
  // Mudar de ideia dentro da etapa vale como resposta: não pergunta outra vez e segue para o resumo.
  [...doc.querySelectorAll('[data-f="conta_agora"]')].find(b => b.dataset.v === D.CONTA_NAO).click();
  await ate(() => !doc.querySelector('[data-f="banco"]'), 'os campos da conta somem');
  await new Promise(ok => setTimeout(ok, 150));
  assert.equal(botao('nao'), null, 'não pergunta de novo');
  doc.querySelector('[data-act="avancar"]').click();
  await ate(() => w.LS.rota() === 'resumo', 'segue para o resumo');
  assert.ok(w.ValidacaoEscreventes.etapa(5, { conta_agora: D.CONTA_SIM }).banco);
  assert.equal(doc.querySelector('[data-f="anexo_comprovante_bancario"]'), null, 'sem anexo do comprovante');
  const res = API.acoes.enviarCadastro({ ...d, conta_agora: D.CONTA_NAO, agencia: '0001' });
  assert.equal(res.ok, true, res.erro);
  for (const id of ['banco', 'agencia', 'titular_conta', 'cpf_titular']) assert.equal(Object.hasOwn(res.cadastro.d, id), false, id);
  assert.deepEqual(w.erros, []);
});
