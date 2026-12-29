/* Despachante Imobiliário (DES-0000): seis cadastros, mensagens entre etapas, conta opcional, decisão da ADM, SPC, contrato e telas.
   Fonte das regras: documento Despachante Imobiliário (v3). Rode na raiz: node --test tests/despachantes.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const USUARIO = 'app/dashboard/despachantes/index.html';
const ADM = 'dashboard-adm/index.html';
const espera = (ms = 60) => new Promise(ok => setTimeout(ok, ms));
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
const dadosNovos = w => ({
  ...copia(w.ApiDespachantes.obter('DES-0003').d),
  nome_completo: 'Nádia Exemplo Queiroz',
  cpf: w.LS.cpfTeste(655400321),
  whatsapp: '(13) 99655-4321',
  email: 'nadia.des@example.invalid'
});
const mensagensDe = (w, id) => w.ApiDespachantes.mensagens().filter(m => m.reg === id).map(m => m.titulo);
const entrar = (w, id) => w.ApiDespachantes.st.gravar('sessao', { email: w.ApiDespachantes.obter(id).d.email, reg: id });
async function ir(w, rota) {
  w.location.hash = '#/' + rota;
  await espera(20);
  w.LS.render();
}

test('seis cadastros e 15 serviços; ADV só em 4, 5, 6, 7 e 13', t => {
  const w = pagina(t, USUARIO);
  const D = w.DespachantesDados;
  assert.deepEqual(copia(D.etapas.map(e => e.slug)), ['basico', 'endereco', 'atuacao', 'precos', 'indicacoes', 'conta']);
  assert.equal(D.etapas[0].nome, 'Cadastro básico');
  assert.equal(D.etapas[0].titulo, 'Cadastro básico');
  const aceites = i => copia(D.etapas[i].secoes.flatMap(s => s.campos).filter(c => c.tipo === 'aceite').map(c => c.id));
  assert.equal(D.etapas[4].titulo, 'Indicações');
  assert.deepEqual(aceites(4), [], 'cadastro 5 sem termos');
  assert.deepEqual(aceites(5), ['autoriza_consulta_spc', 'aceite_contrato', 'aceite_dados_rede', 'autoriza_oportunidades']);
  assert.equal(D.aceitesEnvio[1].l, 'Autorizo a verificação de meus dados, restrições e demais nos órgãos de pesquisas.');
  assert.equal(D.etapas[1].nome, 'Dados pessoais');
  assert.equal(D.etapas[1].titulo, 'Dados pessoais e endereço');
  assert.equal(D.SERVICOS.length, 15);
  assert.deepEqual(copia(D.SERVICOS.map((s, i) => (s.adv ? i + 1 : 0)).filter(Boolean)), [4, 5, 6, 7, 13]);
  for (const s of D.SERVICOS) assert.ok(s.objetivo && s.resumo, s.nome);
  assert.equal(new Set(w.ApiDespachantes.lista().map(r => r.status)).size, 5);
  assert.deepEqual(w.erros, []);
});

test('envio: regras obrigatórias, cópia do endereço e conta opcional', t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiDespachantes;
  const d = dadosNovos(w);
  const falha = extra => assert.equal(API.acoes.enviarCadastro({ ...d, ...extra }).ok, false, JSON.stringify(extra));
  falha({ cpf: API.obter('DES-0001').d.cpf });
  falha({ data_nascimento: '01/01/2015' });
  falha({ estado_civil: '' });
  falha({ nacionalidade: '' });
  falha({ nacionalidade: 'Estrangeira', nacionalidade_outra: '' });
  falha({ servicos: [] });
  for (const id of ['aceite_contrato', 'aceite_dados_rede', 'autoriza_consulta_spc']) falha({ [id]: false });
  falha({ comercial_igual: 'Não', cep_com: '' });
  falha({ conta_agora: w.DespachantesDados.CONTA_SIM });
  const res = API.acoes.enviarCadastro({ ...d, logradouro: 'Rua Nova', banco: 'sobra do rascunho' });
  assert.equal(res.ok, true, res.erro);
  assert.equal(res.cadastro.status, 'analise');
  assert.equal(res.cadastro.d.logradouro_com, 'Rua Nova');
  assert.equal(Object.hasOwn(res.cadastro.d, 'banco'), false, 'sem conta, não guarda dado bancário');
  assert.deepEqual(copia(mensagensDe(w, res.cadastro.id)).sort(), ['Novo despachante: em análise', 'PARABÉNS']);
});

test('Pix: a chave segue o tipo escolhido', t => {
  const w = pagina(t, USUARIO);
  const conta = extra => w.ValidacaoDespachantes.etapa(5, { ...copia(w.ApiDespachantes.obter('DES-0001').d), ...extra });
  assert.deepEqual(copia(conta({})), {});
  assert.ok(conta({ chave_pix: 'sem-arroba' }).chave_pix);
  assert.ok(conta({ tipo_chave_pix: 'CPF', chave_pix: '111.111' }).chave_pix);
  assert.ok(conta({ tipo_chave_pix: 'Chave aleatória', chave_pix: 'curta' }).chave_pix);
  assert.ok(conta({ chave_pix: '' }).chave_pix);
});

test('CPF de outro cadastro da rede também é recusado', t => {
  const w = pagina(t, USUARIO);
  const cpf = w.LS.cpfTeste(700800900);
  assert.equal(w.ApiDespachantes.docUsado(w.LS.dig(cpf)), false);
  w.LS.store('ls-escreventes-v1').gravar('cadastros', [{ id: 'ESC-0001', d: { cpf } }]);
  assert.equal(w.ApiDespachantes.docUsado(w.LS.dig(cpf)), true);
});

test('ADM: falta informações, correção só do que foi pedido, aprovação, inativar e reativar', t => {
  const w = pagina(t, USUARIO);
  const { acoes: A, obter } = w.ApiDespachantes;
  assert.equal(A.pedirAjuste('DES-0003', { motivo: 'Confira.', etapas: [] }).ok, false);
  assert.equal(A.pedirAjuste('DES-0003', { motivo: '', etapas: [1] }).ok, false);
  assert.equal(A.pedirAjuste('DES-0003', { motivo: 'Confira.', etapas: [1] }).ok, true);
  assert.equal(A.aprovar('DES-0003').ok, false);
  const original = obter('DES-0003').d.nome_completo;
  assert.equal(A.reenviar('DES-0003', { ...copia(obter('DES-0003').d), nome_completo: 'Outro Nome', numero: '999' }).ok, true);
  assert.equal(obter('DES-0003').d.numero, '999');
  assert.equal(obter('DES-0003').d.nome_completo, original, 'o que não foi pedido não muda');
  assert.equal(A.aprovar('DES-0003').ok, true);
  assert.equal(A.recusar('DES-0003', 'Motivo.').ok, false);
  assert.equal(A.inativar('DES-0003', '').ok, false);
  assert.equal(A.inativar('DES-0003', 'Pausa.').ok, true);
  assert.equal(w.ApiDespachantes.grupoCadastro(obter('DES-0003')), 'recusados');
  assert.equal(A.reativar('DES-0003').ok, true);
  assert.equal(obter('DES-0003').status, 'ativo');
  assert.equal(A.recusar('DES-0005', ' ').ok, false);
  assert.equal(A.recusar('DES-0005', 'Fora da região.').ok, true);
});

test('mudar status: só caminhos válidos, com motivo no histórico', t => {
  const w = pagina(t, USUARIO);
  const { acoes: A, obter } = w.ApiDespachantes;
  assert.equal(A.mudarStatus('DES-0004', 'ativo', 'x').ok, false);
  assert.equal(A.mudarStatus('DES-0004', 'analise', '').ok, false);
  assert.equal(A.mudarStatus('DES-0004', 'analise', 'Nova análise.').ok, true);
  assert.equal(obter('DES-0004').recusa, undefined);
  assert.match(obter('DES-0004').hist.at(-1)[1], /EM ANÁLISE.*Nova análise/);
  assert.equal(A.mudarStatus('DES-0004', 'ativo', 'Aprovado.').ok, true);
});

test('SPC: fila dos Correspondentes, resposta sem mudar o status e pedido cancelado na recusa', t => {
  const w = pagina(t, USUARIO);
  const { acoes: A, obter } = w.ApiDespachantes;
  const fila = w.ApiCorrespondentes.consultas;
  assert.equal(A.encaminharSpc('DES-0003', 'SUPERADMIN').ok, true);
  assert.equal(fila.daOrigem('despachantes', 'DES-0003').status, 'aguardando');
  assert.equal(A.encaminharSpc('DES-0003', 'SUPERADMIN').ok, false);
  assert.equal(A.registrarSpc('DES-0003', 'COM_RESTRICOES', '').ok, false);
  assert.equal(A.registrarSpc('DES-0003', 'SEM_RESTRICOES').ok, true);
  assert.equal(obter('DES-0003').status, 'analise');
  assert.equal(A.registrarSpc('DES-0003', 'SEM_RESTRICOES').ok, false);
  assert.equal(A.encaminharSpc('DES-0002', 'SUPERADMIN').ok, true);
  assert.equal(A.recusar('DES-0002', 'Motivo.').ok, true);
  assert.equal(fila.lista().find(q => q.ref_id === 'DES-0002').status, 'cancelada');
});

test('contrato, lembrete, nota, indicação e atualização dos dados', t => {
  const w = pagina(t, USUARIO);
  const { acoes: A, obter, perfilRede } = w.ApiDespachantes;
  assert.equal(A.enviarContrato('DES-0003').ok, false, 'só depois da aprovação');
  assert.equal(A.lembrete('DES-0007').ok, true);
  assert.equal(A.lembrete('DES-0003').ok, false);
  assert.equal(A.assinarContrato('DES-0007').ok, true);
  assert.equal(A.assinarContrato('DES-0007').ok, false);
  assert.equal(A.nota('DES-0003', '1\n2\n3\n4\n5\n6').ok, false);
  assert.equal(A.nota('DES-0003', '1\n2\n3\n4\n5').ok, true);
  assert.equal(A.indicar('DES-0003', { ind_nome: 'Só' }).ok, false);
  assert.equal(A.indicar('DES-0003', { ind_nome: 'Paula Exemplo', ind_whatsapp: '13997102101', ind_profissao: 'Corretores' }).ok, true);
  assert.equal(obter('DES-0003').d.indicacoes.length, 1);
  assert.equal(A.atualizar, undefined, 'depois do envio, a pessoa não muda os dados');
  assert.doesNotMatch(JSON.stringify(perfilRede('DES-0001')), new RegExp(obter('DES-0001').d.cpf + '|chave_pix|Rua Exemplo'));
});

test('telas: mensagens antes dos cadastros 5 e 6, com o "não" à esquerda', async t => {
  const w = pagina(t, USUARIO);
  const d = dadosNovos(w);
  delete d.conta_agora;
  const TERMOS = ['aceite_contrato', 'aceite_dados_rede', 'autoriza_consulta_spc'];
  await w.ApiDespachantes.criarConta(d.email, 'SenhaFicticia1!');
  w.ApiDespachantes.st.gravar('sessao', { email: d.email });
  w.LS.app.reiniciar();
  w.ApiDespachantes.st.gravar('sessao', { email: d.email });
  await ir(w, 'cadastro/basico');
  const clicar = async seletor => {
    const el = w.document.querySelector(seletor);
    assert.ok(el, seletor);
    el.click();
    await espera(30);
  };
  await ir(w, 'cadastro/atuacao');
  w.LS.app.preencher();
  await clicar('[data-act="avancar"]');
  assert.equal(w.LS.rota(), 'cadastro/precos');
  await clicar('[data-act="avancar"]');
  assert.match(w.document.getElementById('app').textContent, /DESEJA INDICAR\?/);
  assert.deepEqual([...w.document.querySelectorAll('[data-act="des-u-resposta"]')].map(b => b.dataset.v), ['deseja-indicar:nao', 'deseja-indicar:sim']);
  await clicar('[data-v="deseja-indicar:nao"]');
  assert.equal(w.LS.rota(), 'cadastro/indicacoes');
  assert.equal(w.document.querySelector('#app input[type="checkbox"]'), null, 'indicar não pede termo');
  await clicar('[data-act="avancar"]');
  assert.match(w.document.getElementById('app').textContent, /CADASTRO NÃO OBRIGATÓRIO/);
  await clicar('[data-v="conta-opcional:nao"]');
  assert.equal(w.LS.rota(), 'cadastro/conta', 'sem conta, o cadastro 6 abre para os termos');
  assert.equal(w.document.querySelector('[data-f="banco"]'), null, 'sem os campos da conta');
  for (const id of TERMOS) assert.ok(w.document.querySelector('[data-f="' + id + '"]'), id);
  await clicar('[data-act="avancar"]');
  assert.equal(w.LS.rota(), 'cadastro/conta', 'sem marcar os termos, não avança');
  w.LS.app.preencher();
  await clicar('[data-act="avancar"]');
  assert.equal(w.LS.rota(), 'resumo');
  for (const id of TERMOS) assert.ok(w.document.querySelector('[data-f="' + id + '"]').checked, id + ' já marcado no fim do resumo');
  assert.doesNotMatch(w.document.querySelector('#rs-bloco-4').textContent, /contrato|ciente|autorizo/i, 'bloco 5 do resumo sem termos');
  assert.deepEqual(w.erros, []);
});

test('telas da área: abrem sem erro e o histórico não mostra o SPC nem as notas', async t => {
  const w = pagina(t, USUARIO);
  entrar(w, 'DES-0001');
  for (const rota of ['area', 'meu-grid', 'ver-cadastro', 'indicar', 'documentos', 'contrato', 'acompanhamento', 'suporte', 'todas-mensagens']) {
    await ir(w, rota);
    assert.ok(w.document.querySelector('#app .topo h1'), rota);
  }
  await ir(w, 'area');
  assert.ok(w.document.querySelector('.area-card[data-v="todas-mensagens"] .area-card-sino'), 'Minhas Mensagens é cartão da área, com o sino');
  assert.ok(w.document.querySelector('.area-card[data-v="meu-grid"]'), 'Meu grid é cartão da área');
  assert.ok(w.document.querySelector('.area-card[data-v="ver-cadastro"]'), 'Ver cadastro é cartão da área');
  assert.ok(w.document.querySelector('[aria-labelledby="area-suporte"] .area-card[data-v="suporte"]'), 'Suporte fica na seção própria, no fim da página');
  assert.equal(w.document.querySelector('.area-card[data-act="des-u-falar"]'), null, 'falar com o líder fica só no Meu grid');
  assert.equal(w.document.querySelector('.tm-lado'), null, 'sem botões na lateral');
  await ir(w, 'ver-cadastro');
  const atalhos = [...w.document.querySelectorAll('.ficha-cadastro .fc-acoes .gb')];
  assert.deepEqual(atalhos.map(b => b.lastChild.textContent), ['Dados pessoais', 'Meus serviços', 'Conta bancária', 'Meu contrato', 'Meus docs', 'Histórico', 'Indicar']);
  const titulos = atalhos.filter(b => b.dataset.act === 'ficha-secao').map(b => w.document.querySelector('#rs-bloco-' + b.dataset.v + ' h3').textContent);
  assert.deepEqual(titulos, ['Dados pessoais e endereço', 'Área de atuação', 'Conta bancária e Pix']);
  await ir(w, 'acompanhamento');
  assert.doesNotMatch(w.document.querySelector('#app .hist').textContent, /SPC/);
  // A correção pedida pela ADM chega em Minhas Mensagens, com o botão que abre a correção.
  assert.equal(w.ApiDespachantes.acoes.pedirAjuste('DES-0003', { motivo: 'Confira o CEP.', etapas: [1] }).ok, true);
  entrar(w, 'DES-0003');
  await ir(w, 'todas-mensagens');
  assert.ok(w.ApiTodasMensagens.listar('despachantes', 'DES-0003').todas.some(m => m.acao?.rota === 'correcao'), 'a correção chega nas mensagens');
  entrar(w, 'DES-0002');
  await ir(w, 'correcao');
  assert.equal(w.document.querySelectorAll('[data-act="cf-etapa"]').length, 1);
  await ir(w, 'area');
  assert.ok(w.document.querySelector('.area-trabalho-pessoal'));
  assert.deepEqual(w.erros, []);
});

test('Meu grid: uma linha, os 10 botões (mensagens e Suporte ficam só na área) e a correção só quando a ADM pede', async t => {
  const w = pagina(t, USUARIO);
  const D = w.DespachantesDados;
  assert.deepEqual(copia(D.BOTOES_GRID.map(b => b.txt)), ['Abrir', 'Corrigir e reenviar', 'Meus serviços', 'Conta bancária', 'Indicar', 'Histórico', 'Quero falar',
    'Meus docs', 'Meu contrato', 'Atualizar perfil']);
  const { textos } = w.LS.baloesTextos.areas.despachantes;
  for (const b of D.BOTOES_GRID) assert.ok(textos[b.act === 'ir' ? 'ir-' + b.valor.replace('/', '-') : b.act], b.txt + ': balão');
  entrar(w, 'DES-0001');
  await ir(w, 'meu-grid');
  assert.equal(w.document.querySelectorAll('.gadv tbody tr').length, 1);
  assert.match(w.document.querySelector('.gadv tbody tr').textContent, /DES-0001.*serviços.*Conta bancária: cadastrada.*ATIVO/i);
  assert.equal(w.document.querySelector('[data-gbusca]'), null, 'uma linha só não precisa de busca');
  assert.ok(w.document.querySelector('[data-act="g-bloq"][data-acao="ir"][data-v="correcao"]'), 'sem pedido, o botão explica');
  entrar(w, 'DES-0002');
  await ir(w, 'meu-grid');
  assert.ok(w.document.querySelector('.gb[data-act="ir"][data-v="correcao"]'), 'com pedido, abre a correção');
  assert.deepEqual(w.erros, []);
});

test('Quero falar com o líder: WhatsApp, e-mail e mensagem pelo sistema; o Voltar desfaz uma tela por vez', async t => {
  const w = pagina(t, USUARIO);
  entrar(w, 'DES-0001');
  await ir(w, 'area');
  await ir(w, 'meu-grid');
  const clicar = async seletor => {
    w.document.querySelector(seletor).click();
    await espera(30);
  };
  const voltar = () => clicar('.topo-voltar');
  await clicar('.gb[data-act="des-u-falar"]');
  const links = [...w.document.querySelectorAll('#modal a.btn')].map(a => a.getAttribute('href'));
  assert.match(links[0], /^https:\/\/wa\.me\/5513983111157\?text=/);
  assert.match(links[1], /^mailto:lider1@example\.invalid\?/);
  await clicar('[data-act="des-u-escrever"]');
  const enviar = () => [...w.document.querySelectorAll('#modal button')].find(b => b.textContent === 'Enviar mensagem').click();
  enviar();
  await espera(30);
  assert.ok(w.document.querySelector('#des-msg'), 'mensagem vazia não envia');
  w.document.querySelector('#des-msg').value = 'Preciso de ajuda com uma certidão.';
  enviar();
  await espera(60);
  assert.equal(w.LS.rota(), 'todas-mensagens');
  assert.match(w.document.getElementById('app').textContent, /Preciso de ajuda com uma certidão\./);
  assert.ok(w.ApiMensagensChat.pessoas({ papel: 'lideres', reg: 'LID-0001' }).some(c => JSON.stringify(c).includes('certidão')), 'chega para o líder');
  // Conversa → Minhas Mensagens → Meu grid → Área de trabalho → Home.
  await voltar();
  assert.equal(w.LS.rota(), 'todas-mensagens');
  await voltar();
  assert.equal(w.LS.rota(), 'meu-grid');
  await voltar();
  assert.equal(w.LS.rota(), 'area');
  assert.equal(w.document.querySelector('.topo-voltar').href, w.LS.raiz + 'index.html');
  // Sem líder, explica e oferece o Suporte.
  await ir(w, 'meu-grid');
  w.ApiDespachantes.st.gravar('cadastros', w.ApiDespachantes.lista().map(r => (r.id === 'DES-0001' ? { ...r, lider: null } : r)));
  await clicar('.gb[data-act="des-u-falar"]');
  assert.match(w.document.querySelector('#modal').textContent, /ainda não tem um líder/);
  assert.deepEqual(w.erros, []);
});

test('ADM: grid com os 22 botões do documento, ficha com os dados à mostra e perfil', async t => {
  const w = pagina(t, ADM, { adm: true, rota: '#/despachantes' });
  await espera();
  w.LS.render();
  const texto = w.document.getElementById('app').textContent;
  for (const nome of ['Abrir', 'Zap', 'Aprovar', 'Falta informações', 'Recusar', 'Histórico', 'E-mail', 'Ver perfil', 'Documentos', 'Pedir SPC', 'Abrir SPC', 'Lembrete', 'Ligar',
    'Enviar para', 'Nota da ADM', 'Anexar', 'Enviar contrato', 'Mudar status', 'Editar', 'Transferir', 'Reativar', 'Inativar']) assert.ok(texto.includes(nome), nome);
  await ir(w, 'despachantes/ficha/DES-0001');
  const { d } = w.ApiDespachantes.obter('DES-0001');
  const ficha = w.document.getElementById('app').textContent;
  for (const id of ['cpf', 'whatsapp', 'email', 'numero_conta', 'chave_pix']) assert.ok(ficha.includes(d[id]), id + ' à mostra');
  await ir(w, 'despachantes/perfil/DES-0001');
  assert.match(w.document.getElementById('app').textContent, /Preços e condições: direto com o profissional/);
  const [lider, outro] = w.ApiDespachantes.lideres();
  assert.equal(w.ApiDespachantes.acoes.transferir('DES-0003', lider.id).ok, false);
  assert.equal(w.ApiDespachantes.acoes.enviarPara('DES-0003', lider.id).ok, true);
  assert.equal(w.ApiDespachantes.acoes.transferir('DES-0003', lider.id).ok, false);
  if (outro) assert.equal(w.ApiDespachantes.acoes.transferir('DES-0003', outro.id).ok, true);
  assert.deepEqual(w.erros, []);
});

test('depois do envio, só consulta: sem EDITAR, e Atualizar perfil manda pedir ao Suporte (28/12/2026)', async t => {
  const w = pagina(t, USUARIO);
  entrar(w, 'DES-0001');
  for (const rota of ['ver-cadastro', 'atualizar/endereco', 'cadastro/endereco', 'conta-bancaria']) {
    await ir(w, rota);
    assert.equal(w.document.querySelector('[data-act="rs-editar"], #app [data-f], [data-act="avancar"]'), null, rota);
  }
  await ir(w, 'meu-grid');
  w.document.querySelector('[data-act="des-u-conta"]').click();
  await espera(30);
  assert.equal(w.LS.rota(), 'ver-cadastro', 'conta já cadastrada: só mostra');
  assert.equal(w.ApiDespachantes.acoes.cadastrarConta('DES-0001', w.ApiDespachantes.obter('DES-0001').d).ok, false);
  await ir(w, 'meu-grid');
  w.document.querySelector('[data-act="des-u-atualizar"]').click();
  const janela = w.document.querySelector('#modais, .modal, [role="dialog"]');
  assert.match(janela.textContent, /só para consulta/);
  [...w.document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Falar com o Suporte').click();
  await espera(30);
  assert.equal(w.LS.rota(), 'suporte');
  assert.deepEqual(w.erros, []);
});

test('conta deixada para o futuro: entra uma vez pelo Meu grid e depois fica só para consulta', async t => {
  const w = pagina(t, USUARIO);
  const API = w.ApiDespachantes;
  const r = API.lista().find(x => ['analise', 'ativo'].includes(x.status) && !API.temConta(x));
  assert.ok(r, 'exemplo sem conta');
  entrar(w, r.id);
  await ir(w, 'meu-grid');
  w.document.querySelector('[data-act="des-u-conta"]').click();
  await espera(30);
  assert.equal(w.LS.rota(), 'conta-bancaria');
  assert.ok(w.document.querySelector('[data-f="banco"]'));
  assert.equal(w.document.querySelector('[data-f="aceite_contrato"], [data-f="conta_agora"]'), null);
  w.document.querySelector('[data-act="conta-salvar"]').click();
  assert.equal(API.temConta(API.obter(r.id)), false, 'vazia não salva');
  const { d } = API.obter('DES-0001');
  const conta = Object.fromEntries(['conta_agora', 'banco', 'agencia', 'numero_conta', 'tipo_conta', 'favorecido_nome', 'titular_tipo', 'favorecido_cpf_cnpj',
    'tipo_chave_pix', 'chave_pix'].map(id => [id, d[id]]));
  const antes = copia(API.obter(r.id).d);
  const res = API.acoes.cadastrarConta(r.id, { ...antes, ...conta, logradouro: 'Rua Trocada' });
  assert.equal(res.ok, true, res.erro);
  assert.equal(res.cadastro.d.logradouro, antes.logradouro, 'só a conta entra');
  assert.equal(API.acoes.cadastrarConta(r.id, { ...antes, ...conta }).ok, false, 'uma vez só');
  assert.deepEqual(w.erros, []);
});
