/* Compradores (job v11, 20/12/2026): fluxo do comprador (login rápido, Telas 0 a 3 e mensagens 1.1 a 2.1), permuta e favoritos,
   distribuição ADM → Líder → Corretor, movimentos do comprador nos 3 grids, isolamento LGPD e NOVOS COMPRADORES no Dashboard ADM. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const espera = ms => new Promise(r => setTimeout(r, ms));

function pagina(t, rel, { adm = false, antes, copia = false } = {}) {
  const arquivo = path.join(RAIZ, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: vc });
  t.after(() => dom.window.close());
  const w = dom.window;
  if (adm) autenticarAdm(w);
  if (antes) antes(w);
  if (copia) w.structuredClone = v => w.JSON.parse(JSON.stringify(v)); // o jsdom não tem structuredClone (cadastros de imóveis)
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [, src] of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), src), 'utf8'));
  const abrir = rota => {
    w.history.replaceState(null, '', '#/' + rota);
    w.LS.render();
    return w.document.getElementById('app');
  };
  return { w, API: w.ApiCompradores, D: w.CompradoresDados, abrir, erros };
}
const comprador = t => pagina(t, 'app/dashboard/compradores/index.html');
const clicar = (w, seletor) => {
  const el = w.document.querySelector(seletor);
  assert.ok(el, 'botão ' + seletor);
  el.click();
};
// Básico válido para o comprador (sem o WhatsApp, que vem do login rápido).
const BASICO = {
  nome_completo: 'Helena Prado Siqueira',
  email: 'helena.prado@example.invalid',
  cpf: '111.444.777-35',
  origem: 'Instagram',
  aceite_lgpd: true,
  aceite_whatsapp: true
};
const IMOVEL = {
  tipo_imovel: ['Casa'],
  finalidade: 'Morar',
  nao_pode_faltar: 'Quintal.',
  cidades_interesse: 'Santos',
  valor_de: 'R$ 500.000,00',
  valor_ate: 'R$ 900.000,00',
  dormitorios: '3',
  banheiros: '2',
  vagas: '2',
  elevador: 'Indiferente',
  lazer: ['Indiferente para mim'],
  estado: 'Usado',
  animais: 'Sim',
  perto_de: ['Escola'],
  prazo: 'Até 1 ano',
  ja_viu: 'Não',
  horario: 'Manhã',
  atendimento: 'WhatsApp'
};
const FINANCEIRO = {
  forma_pagamento: 'Financiamento',
  renda: 'R$ 15.000,00',
  tipo_trabalho: 'CLT',
  entrada: 'R$ 150.000,00',
  fgts: 'R$ 0,00',
  bem_troca: 'Não',
  simulacao_agora: 'Depois',
  aceite_declaracao: true
};

test('página do comprador: sem ação repetida, sem erro e fora do Cadastre-se até o OK do gestor', t => {
  const { w, erros } = comprador(t);
  assert.equal(w.LS.acoesDuplicadas.length, 0, [...w.LS.acoesDuplicadas].join(', '));
  assert.deepEqual(erros, []);
  assert.ok(!require('../lib/modulos.js').lista.some(m => m.codigo === 'compradores'), 'fase 1: fora do catálogo de cadastros');
  assert.match(ler('prototipo/dados-testes.js'), /compradores: \{ nome: 'Compradores'/, 'área no botão Testes');
  assert.match(ler('api/testes.mjs'), /compradores: 'app\/dashboard\/compradores\/index.html'/);
});

test('campos dos 3 cadastros: básico unificado e, no job v11, imóvel desejado e perfil financeiro', t => {
  const { D } = comprador(t);
  const ids = slug => [...D.camposDe(slug).map(f => f.id)];
  assert.deepEqual(ids('basico'), [
    'nome_completo', 'cpf', 'whatsapp', 'email', 'origem', 'origem_outro', 'corretor_indicacao', 'observacoes_basico', 'aceite_lgpd', 'aceite_whatsapp'
  ]);
  assert.deepEqual([...D.ORIGENS], ['Instagram', 'Facebook', 'Google', 'Indicado pelo corretor', 'Outro']);
  assert.ok(!ids('basico').includes('cidade_mora'), 'saiu "cidade onde mora hoje"');
  const imovel = ids('imovel');
  assert.equal(imovel.length, 26, 'perguntas do job + observações de dormitórios e animais, "Não sei" da área e distância da praia');
  assert.deepEqual([...D.camposDe('imovel').find(f => f.id === 'tipo_imovel').opcoes].length, 9);
  const fin = ids('financeiro');
  assert.ok(!fin.some(id => /pessoas|compor/.test(id)), 'saiu "Quantas pessoas vão compor a renda?"');
  assert.deepEqual(fin, [
    'forma_pagamento', 'renda', 'renda_obs', 'tipo_trabalho', 'entrada', 'fgts', 'bem_troca', 'veiculo_valor', 'veiculo_obs', 'imovel_qual', 'imovel_obs',
    'simulacao_agora', 'aceite_declaracao'
  ]);
  assert.deepEqual(ids('lembrar'), ['lembrar_nome', 'lembrar_data', 'lembrar_obs']);
  assert.equal(D.camposDe('lembrar').find(f => f.id === 'lembrar_data').mask, 'data');
  assert.equal(D.camposDe('lembrar').find(f => f.id === 'lembrar_obs').linhas, 5);
  assert.equal(D.camposDe('resumo').find(f => f.id === 'resumo_texto').linhas, 10);
  // Respiro (20/12/2026): cada cadastro em partes, uma pergunta por linha; só pares que andam juntos dividem a linha.
  const PARES = ['valor_de', 'valor_ate', 'ja_viu', 'ja_viu_obs', 'dormitorios_obs', 'area_minima', 'area_nao_sei', 'animais', 'animais_obs', 'praia_distancia', 'renda', 'renda_obs', 'veiculo_valor', 'veiculo_obs'];
  for (const c of D.CADASTROS.slice(1)) {
    assert.ok(c.secoes.length >= 3, c.slug + ' dividido em partes');
    assert.ok(c.secoes.every(sec => /^PARTE \d+ · /.test(sec.titulo) && !sec.fluxo), c.slug);
    for (const f of c.secoes.flatMap(sec => sec.campos)) assert.ok(f.span === 3 || PARES.includes(f.id), c.slug + ': ' + f.id + ' em linha própria');
  }
  assert.deepEqual([...D.PASSOS.map(p => p.nome)], ['Básico', 'Imóvel desejado', 'Perfil financeiro', 'Permuta']);
  assert.deepEqual([...D.PASSOS.filter(p => p.opcional).map(p => p.slug)], ['financeiro', 'permuta'], 'só as duas últimas podem ser puladas');
});

test('login rápido: o mesmo WhatsApp abre o mesmo cadastro e já cai no grid da ADM como "Só login"', t => {
  const { w, API, abrir } = comprador(t);
  assert.equal(API.acoes.loginRapido('(13) 9000').ok, false);
  const a = API.acoes.loginRapido('13 90000-7001', { nome: 'Helena Prado' });
  assert.ok(a.ok && a.novo);
  assert.equal(a.r.whatsapp, '(13) 90000-7001');
  const b = API.acoes.loginRapido('(13) 90000-7001', { nome: 'Helena Prado' });
  assert.equal(b.novo, false);
  assert.equal(b.r.id, a.r.id, 'nunca dois compradores com o mesmo WhatsApp');
  assert.equal(API.etapa(API.obter(a.r.id)), 'Só login');
  assert.ok(API.grade({ papel: 'adm' }).some(r => r.id === a.r.id), 'só com o login já vai para a ADM');
  // Pela tela: CONTINUAR do login abre o cadastro básico com o WhatsApp travado.
  abrir('');
  w.document.querySelector('[data-f="login_nome"]').value = 'Helena Prado';
  w.document.querySelector('[data-f="login_nome"]').dispatchEvent(new w.Event('input', { bubbles: true }));
  w.document.querySelector('[data-f="login_whatsapp"]').value = '(13) 90000-7002';
  w.document.querySelector('[data-f="login_whatsapp"]').dispatchEvent(new w.Event('input', { bubbles: true }));
  clicar(w, '[data-act="cmp-login"]');
  assert.match(w.location.hash, /#\/c\/CMP-\d{4}\/basico/);
  w.LS.render();
  assert.ok(!w.document.querySelector('[data-f="whatsapp"]'), 'WhatsApp sem campo de digitação');
  const travado = [...w.document.querySelectorAll('.campo.trav')].find(c => /WhatsApp com DDD/.test(c.textContent));
  assert.ok(travado, 'WhatsApp travado');
  assert.equal(travado.querySelector('.inp-trav').textContent, '(13) 90000-7002', 'preenchido pelo login rápido');
});

test('CONVIDAR COMPRADOR: imagem 1080 × 1080 com quem convida; o convite do corretor entrega o comprador a ele e ao líder dele', t => {
  const { w, API, abrir } = comprador(t);
  const c = API.corretores()[0];
  const por = 'corretores:' + c.id;
  const app = abrir('link?por=' + encodeURIComponent(por));
  assert.match(app.querySelector('h1').textContent, /Convidar comprador/);
  assert.ok(!app.querySelector('.tm-lado'), 'fora do menu do cadastro do comprador');
  assert.ok(!app.querySelector('[data-act^="cmp-como"]'), 'sem a prévia "ver como"');
  const cv = app.querySelector('canvas.cmp-imagem');
  assert.equal(cv.width, 1080);
  assert.equal(cv.height, 1080);
  assert.equal(cv.dataset.assinatura, 'Enviado por ' + c.nome + ' · corretor Love Sale');
  assert.match(API.linkCadastro(por), /compradores\/index\.html#\/\?por=corretores%3ACRT-/);
  // Tela do comprador ao abrir o convite.
  w.history.replaceState(null, '', '#/?por=' + encodeURIComponent(por));
  w.LS.render();
  assert.match(w.document.getElementById('app').textContent, new RegExp('Enviado por ' + c.nome));
  assert.doesNotMatch(w.document.getElementById('app').textContent, /Para a equipe/, 'sem os atalhos da equipe no login');
  const ret = API.acoes.loginRapido('(13) 90000-7010', { por, nome: 'Helena Prado' });
  assert.equal(ret.r.corretor.id, c.id);
  assert.match(ret.r.hist.at(-1)[1], /convite enviado por/, 'grava dia, hora e quem indicou');
});

test('área de trabalho das roles: Convidar comprador em todas; Grid de compradores primeiro no corretor e no líder', t => {
  const ROLES = ['advogados', 'correspondentes', 'fotografos', 'investidores', 'locatarios', 'lideres', 'corretores', 'administradoras'];
  for (const modulo of ROLES) {
    const { w } = pagina(t, 'app/dashboard/' + modulo + '/index.html');
    const caixa = w.document.createElement('div');
    caixa.innerHTML = w.LS.ui.areaTrabalho({ usuario: 'Fulano', cargo: 'Cargo' });
    const cards = [...caixa.querySelectorAll('#area-compradores ~ .area-grade .area-card')];
    const titulos = cards.map(a => a.querySelector('strong').textContent);
    const esperado = [...(['corretores', 'lideres'].includes(modulo) ? ['Grid de compradores'] : []), 'Convidar comprador', 'Quero lembrar'];
    assert.deepEqual(titulos, esperado, modulo);
    const grid = { corretores: /#\/meus$/, lideres: /#\/lider$/ }[modulo];
    if (grid) assert.match(cards.shift().getAttribute('href'), grid, modulo);
    assert.match(cards[0].getAttribute('href'), /compradores\/index\.html#\/link/, modulo);
  }
});

test('área de trabalho do comprador: Meus favoritos e Falar com meu corretor, também no menu da conta', t => {
  const { w, abrir } = comprador(t);
  const app = abrir('c/CMP-0001/area');
  const cards = [...app.querySelectorAll('.area-card strong')].map(s => s.textContent);
  assert.deepEqual(cards.slice(0, 3), ['Meus favoritos', 'Falar com meu corretor', 'Meu cadastro']);
  const menu = [...app.querySelectorAll('.um-item .um-rot')].map(s => s.textContent);
  assert.deepEqual(menu, ['Área de trabalho', 'Meu cadastro', 'Meus favoritos', 'Falar com meu corretor', 'Sair da conta']);
  // A equipe completando pelo telefone não vê a conta do comprador; o próprio comprador vê os mesmos atalhos no cadastro.
  assert.ok(!abrir('c/CMP-0001/basico').querySelector('.um-item'), 'visão da equipe sem o menu da conta do comprador');
  w.ApiCompradores.st.gravar('sessao', { id: 'CMP-0001' });
  const basico = abrir('c/CMP-0001/basico');
  assert.ok([...basico.querySelectorAll('.um-item .um-rot')].some(s => s.textContent === 'Meus favoritos'));
  assert.ok(!basico.querySelector('.tm-lado [data-v="favoritos"], .tm-lado [data-v="corretor"], .tm-lado [data-v="link"]'));
  clicar(w, '.um-item[data-v="c/CMP-0001/corretor"]');
  assert.match(w.location.hash, /\/corretor$/);
});

test('cadastro básico igual ao do corretor: mesmos campos, ordem, tamanhos, termos e escala de fontes', t => {
  const { w, API, D, abrir } = comprador(t);
  const crt = pagina(t, 'app/dashboard/corretores/index.html').w.CorretoresDados.etapas[0];
  // Fora do comprador: origem travada e código do convite (?ref=), que ele não usa.
  const resumir = secoes => [...secoes].map(sec => [sec.titulo, [...sec.campos]
    .filter(f => f.id !== 'indicador_codigo' && !(f.id === 'origem' && f.travado))
    .map(f => [f.l, f.tipo, f.span || 1, f.req !== false, f.largura || ''].join('|')).join(' / ')].join(' › '));
  assert.deepEqual(resumir(D.FORMULARIOS.basico.secoes), resumir(crt.secoes));
  assert.equal(D.FORMULARIOS.basico.titulo, crt.titulo);
  for (const m of ['corretores', 'compradores']) assert.match(ler('app/dashboard/' + m + '/index.html'), /<body [^>]*data-escala-cadastro/, m + ': mesma escala de fontes');
  const { r } = API.acoes.loginRapido('(13) 90000-7022', { nome: 'Helena Prado' });
  const app = abrir('c/' + r.id + '/basico');
  assert.match(app.querySelector('.form-top').textContent, /1 · Cadastro básico Love SalePreencha seus dados/);
  assert.ok(app.querySelector('input[data-f="email"]'), 'e-mail digitável: aqui o login é o WhatsApp');
  clicar(w, '[data-act="chip"][data-v="Indicado pelo corretor"]');
  clicar(w, '.dd-btn[data-f="corretor_indicacao"]');
  assert.ok(w.document.querySelector('[data-dd-busca="corretor_indicacao"]'), 'lista de corretores com busca');
});

test('cadastro básico: termos e CPF obrigatórios, "Corretor que indicou" só na indicação e CPF sem repetir em outro comprador', t => {
  const { API } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7020', { nome: 'Helena Prado' });
  let ret = API.acoes.salvar(r.id, 'basico', { ...BASICO, aceite_lgpd: false });
  assert.equal(ret.ok, false);
  assert.ok(ret.erros.aceite_lgpd);
  assert.ok(API.acoes.salvar(r.id, 'basico', { ...BASICO, aceite_whatsapp: false }).erros.aceite_whatsapp);
  ret = API.acoes.salvar(r.id, 'basico', { ...BASICO, origem: 'Indicado pelo corretor' });
  assert.ok(ret.erros.corretor_indicacao, 'corretor obrigatório na indicação');
  assert.ok(API.acoes.salvar(r.id, 'basico', { ...BASICO, cpf: '' }).erros.cpf, 'CPF obrigatório, como nos outros cadastros');
  const outro = API.acoes.loginRapido('(13) 90000-7021', { nome: 'Helena Prado' }).r;
  API.acoes.salvar(r.id, 'basico', { ...BASICO, cpf: '529.982.247-25' });
  ret = API.acoes.salvar(outro.id, 'basico', { ...BASICO, cpf: '529.982.247-25' });
  assert.match(ret.erros.cpf, /já está em outro cadastro/, 'avisa quando o CPF já existe');
  // O WhatsApp é sempre o do login, mesmo se a tela mandar outro.
  API.acoes.salvar(r.id, 'basico', { ...BASICO, whatsapp: '(11) 90000-0000' });
  assert.equal(API.obter(r.id).d.whatsapp, '(13) 90000-7020');
  // Resposta condicional escondida não fica gravada.
  API.acoes.salvar(r.id, 'basico', { ...BASICO, corretor_indicacao: 'Fulano' });
  assert.equal(API.obter(r.id).d.corretor_indicacao, undefined);
  assert.equal(API.etapa(API.obter(r.id)), 'Básico');
});

test('fluxo completo: 1.1 → 1.4 → imóvel → 2.1 → perfil financeiro, com a etapa do grid em cada CONTINUAR', t => {
  const { w, API, abrir } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7030', { nome: 'Helena Prado' });
  abrir('c/' + r.id + '/basico');
  // Preenche pela ferramenta do protótipo e continua.
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.match(w.location.hash, /\/pedido$/, 'CONTINUAR do básico abre a mensagem P1.1');
  w.LS.render();
  let app = w.document.getElementById('app');
  const carta = app.querySelector('.lsm-carta');
  assert.match(carta.textContent, /PREZADO COMPRADOR!/);
  assert.equal(carta.querySelectorAll('input[name="cmp-op"]').length, 2);
  assert.match(carta.querySelector('.lsm-carta-pe').textContent, /M – COMPRADORES/);
  assert.match(carta.querySelector('.lsm-carta-pe').textContent, /P1\.1 · CÓD \d{4}$/);
  assert.ok(app.querySelector('.mensagem-cadastro .lsm-carta'), 'mensagem padrão em tela cheia');
  carta.querySelector('input[value="completo"]').checked = true;
  clicar(w, '[data-act="cmp-p11"]');
  assert.match(w.location.hash, /\/detalhar$/);
  w.LS.render();
  assert.match(w.document.getElementById('app').textContent, /VAMOS DETALHAR O SEU PEDIDO/);
  clicar(w, '[data-act="cmp-p14"]');
  w.LS.render();
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.equal(API.etapa(API.obter(r.id)), 'Básico + imóvel');
  assert.match(w.location.hash, /\/escolha$/, 'CONTINUAR do imóvel abre a mensagem P2.1');
  w.LS.render();
  app = w.document.getElementById('app');
  assert.match(app.textContent, /Quer enviar o seu perfil financeiro agora\?/);
  assert.ok(app.querySelector('[data-act="cmp-pular"][data-v="financeiro"]') && app.querySelector('[data-act="cmp-analise-credito"]'));
  clicar(w, '[data-act="cmp-p21"]');
  w.LS.render();
  app = w.document.getElementById('app');
  assert.match(app.textContent, /VALOR MÁXIMO DA COMPRA/);
  assert.match(app.textContent, /R\$ 600\.000,00/, 'valor máximo vem do imóvel desejado');
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.equal(API.etapa(API.obter(r.id)), 'Cadastro completo');
  assert.match(w.location.hash, /\/troca$/, 'depois do perfil financeiro, a mensagem da permuta');
  w.LS.render();
  assert.match(w.document.getElementById('app').textContent, /DESEJA FAZER PERMUTA\?/);
  clicar(w, '[data-act="cmp-p31"]');
  assert.match(w.location.hash, /\/permuta$/);
  w.LS.render();
  assert.match(w.document.querySelector('.passos-card').textContent, /Etapa 4 de 4/);
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.match(w.location.hash, /\/conferir$/, 'no fim, o resumo do cadastro');
  w.LS.render();
  app = w.document.getElementById('app');
  assert.equal(app.querySelectorAll('.rs-bloco').length, 4);
  assert.equal(app.querySelectorAll('.rs-enviar').length, 1, 'ENVIAR só no fim (22/12/2026)');
  assert.match(app.querySelector('.rs-titulo').textContent, /Confira seus dados e envie seu cadastro abaixo/);
  // EDITAR abre a etapa e, ao salvar, volta ao resumo.
  clicar(w, '[data-act="rs-editar"][data-i="1"]');
  assert.match(w.location.hash, /\/imovel$/);
  w.LS.render();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.match(w.location.hash, /\/conferir$/);
  w.LS.render();
  assert.equal(API.concluido(API.obter(r.id)), false);
  clicar(w, '.rs-enviar');
  assert.equal(API.concluido(API.obter(r.id)), false, 'sem a autorização SPC/Serasa não envia');
  w.document.querySelector('[data-f="autoriza_consulta_spc"]').click();
  clicar(w, '.rs-enviar');
  assert.equal(API.obter(r.id).d.autoriza_consulta_spc, true);
  assert.equal(API.obter(r.id).d.autoriza_oportunidades, false, 'oportunidades é opcional');
  assert.equal(API.concluido(API.obter(r.id)), true);
  assert.match(w.location.hash, /\/area$/);
  assert.equal(API.acoes.concluir(r.id).ok, false, 'não envia duas vezes');
});

test('etapas: pular perfil financeiro e permuta leva ao resumo; etapa fechada não abre pelo endereço', t => {
  const { w, API, abrir } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7031', { nome: 'Helena Prado' });
  const rota = () => w.location.hash.split('/').pop();
  assert.match(abrir('c/' + r.id + '/imovel').textContent, /1 · Cadastro básico/, 'imóvel só depois do básico');
  assert.equal(w.document.querySelectorAll('.passos-card .passo').length, 4);
  assert.equal(w.document.querySelectorAll('.passos-card .passo.bloq').length, 3);
  assert.ok(!w.document.querySelector('.tm-lado'), 'sem o menu lateral antigo');
  API.acoes.salvar(r.id, 'basico', BASICO);
  API.acoes.escolherCaminho(r.id, 'completo');
  assert.equal(API.acoes.pularEtapa(r.id, 'imovel').ok, false, 'imóvel desejado é obrigatório');
  assert.equal(API.acoes.concluir(r.id).ok, false);
  API.acoes.salvar(r.id, 'imovel', IMOVEL);
  assert.equal(API.cidade(API.obter(r.id)), 'Santos', 'cidade do grid vem das cidades de interesse');
  abrir('c/' + r.id + '/escolha');
  clicar(w, '[data-act="cmp-pular"]');
  assert.equal(rota(), 'troca', 'não no perfil financeiro abre a mensagem da permuta');
  w.LS.render();
  clicar(w, '[data-act="cmp-p31"]');
  w.LS.render();
  clicar(w, '.card.form [data-act="cmp-pular"][data-v="permuta"]');
  assert.equal(rota(), 'conferir', 'também dá para pular dentro da etapa');
  w.LS.render();
  assert.equal((w.document.getElementById('app').textContent.match(/Não informado agora/g) || []).length, 2);
  // Uma etapa pulada pode ser preenchida depois, pelo EDITAR.
  clicar(w, '[data-act="rs-editar"][data-i="2"]');
  assert.equal(rota(), 'financeiro');
  API.acoes.salvar(r.id, 'financeiro', FINANCEIRO);
  assert.equal(API.pulada(API.obter(r.id), 'financeiro'), false);
  // Resposta obrigatória apagada numa edição não salva bloqueia o envio.
  API.acoes.rascunho(r.id, 'basico', { nome_completo: '' });
  assert.match(API.acoes.concluir(r.id).erro, /Básico/);
  API.acoes.rascunho(r.id, 'basico', { nome_completo: BASICO.nome_completo });
  assert.match(API.acoes.concluir(r.id).erro, /termos obrigatórios/);
  assert.equal(API.acoes.concluir(r.id, { autoriza_consulta_spc: true }).ok, true);
  assert.equal(API.proximaTela(API.obter(r.id)), 'area');
});

test('depois do envio, a pessoa só consulta; a equipe ainda completa pelo telefone (28/12/2026)', t => {
  const { w, API, abrir } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7039', { nome: 'Helena Prado' });
  API.acoes.salvar(r.id, 'basico', BASICO);
  API.acoes.escolherCaminho(r.id, 'completo');
  API.acoes.salvar(r.id, 'imovel', IMOVEL);
  API.acoes.pularEtapa(r.id, 'financeiro');
  API.acoes.pularEtapa(r.id, 'permuta');
  assert.equal(API.acoes.concluir(r.id, { autoriza_consulta_spc: true }).ok, true);
  for (const tela of ['conferir', 'basico', 'imovel', 'financeiro', 'permuta', 'pedido', 'resumo', 'troca']) {
    const app = abrir('c/' + r.id + '/' + tela);
    assert.equal(app.querySelectorAll('.rs-bloco').length, 4, tela + ' mostra o resumo');
    assert.equal(app.querySelector('[data-act="rs-editar"], [data-f], [data-act="cmp-continuar"]'), null, tela + ' sem edição');
    assert.match(app.textContent, /só para consulta/);
  }
  assert.match(API.acoes.salvar(r.id, 'imovel', { ...IMOVEL, vagas: '3' }).erro, /suporte/);
  assert.equal(API.acoes.rascunho(r.id, 'basico', { nome_completo: '' }).ok, false);
  assert.equal(API.obter(r.id).d.vagas, IMOVEL.vagas);
  // Sem a sessão da pessoa é a equipe: completa o que faltou.
  API.acoes.sair();
  assert.ok(abrir('c/' + r.id + '/conferir').querySelector('[data-act="rs-editar"]'));
  assert.equal(API.acoes.salvar(r.id, 'financeiro', FINANCEIRO).ok, true);
  w.LS.render();
});

test('análise de crédito na mensagem do perfil financeiro: avisa o corretor e segue para a permuta', t => {
  const { w, API, abrir } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7032', { nome: 'Helena Prado' });
  API.acoes.salvar(r.id, 'basico', BASICO);
  API.acoes.escolherCaminho(r.id, 'completo');
  API.acoes.salvar(r.id, 'imovel', IMOVEL);
  abrir('c/' + r.id + '/escolha');
  clicar(w, '[data-act="cmp-analise-credito"]');
  assert.match(w.location.hash, /\/troca$/);
  assert.ok(API.movimentos(API.obter(r.id)).some(m => m.tipo === 'simulacao'));
});

test('resumo do pedido (1.2 → 1.3): cria o botão "Resumo do pedido" para o corretor', t => {
  const { w, API, abrir } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7040', { nome: 'Helena Prado' });
  API.acoes.salvar(r.id, 'basico', BASICO);
  abrir('c/' + r.id + '/pedido');
  w.document.querySelector('input[value="resumo"]').checked = true;
  clicar(w, '[data-act="cmp-p11"]');
  w.LS.render();
  assert.equal(w.document.querySelector('[data-f="resumo_texto"]').getAttribute('rows'), '10');
  assert.ok(w.document.querySelector('[data-f="cidade_compra"]'), 'a cidade define o líder que recebe o comprador');
  clicar(w, '[data-act="cmp-enviar-resumo"]');
  assert.ok(w.document.querySelector('.tem-erro'), 'resumo vazio não envia');
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-enviar-resumo"]');
  assert.match(w.location.hash, /\/enviado$/);
  w.LS.render();
  assert.match(w.document.getElementById('app').textContent, /RESUMO ENVIADO!/);
  const c = API.obter(r.id);
  assert.equal(c.caminho, 'resumo');
  assert.equal(API.cidade(c), 'Santos');
  assert.deepEqual([...API.movimentos(c).map(m => m.tipo)], ['resumo']);
  // O resumo não termina o cadastro: o OK segue para a etapa 2, e a área de trabalho também continua de lá.
  clicar(w, '[data-act="cmp-p13"]');
  assert.match(w.location.hash, /\/detalhar$/);
  assert.equal(API.concluido(c), false);
  assert.ok(API.liberada(c, 'imovel'));
  w.LS.render();
  clicar(w, '[data-act="cmp-p14"]');
  assert.match(w.location.hash, /\/imovel$/);
  // Tela 1.5 (precisa vender) cria o botão "Precisa vender imóvel" uma vez só.
  API.acoes.precisaVender(r.id);
  API.acoes.precisaVender(r.id);
  assert.equal(API.obter(r.id).movimentos.filter(m => m.tipo === 'vender').length, 1);
});

test('validações: data do QUERO LEMBRAR, até 3 cidades, faixa de valor e campos de Veículo / Imóvel no financeiro', t => {
  const { API, D, w } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7050', { nome: 'Helena Prado' });
  // QUERO LEMBRAR é das roles (lembretes de quem convida), não do cadastro do comprador.
  assert.equal(API.acoes.lembrar('', { lembrar_nome: 'Teste', lembrar_data: '01/01/2030' }).ok, false, 'sem conta não salva');
  let ret = API.acoes.lembrar('corretores:CRT-0001', { lembrar_nome: 'Teste', lembrar_data: '01/01/2020' });
  assert.match(ret.erros.lembrar_data, /data futura/);
  const amanha = new Date(Date.now() + 86400000).toLocaleDateString('pt-BR');
  assert.equal(API.acoes.lembrar('corretores:CRT-0001', { lembrar_nome: 'Teste', lembrar_data: amanha }).ok, true);
  assert.equal(API.meusLembretes('corretores:CRT-0001').length, 1);
  assert.equal(API.meusLembretes('corretores:CRT-0002').length, 0, 'cada pessoa vê só os próprios lembretes');
  ret = API.acoes.salvar(r.id, 'imovel', { ...IMOVEL, cidades_interesse: 'Santos, Guarujá, Bertioga, Cubatão', valor_ate: 'R$ 100.000,00' });
  assert.ok(ret.erros.cidades_interesse && ret.erros.valor_ate);
  const visiveis = d => D.camposDe('financeiro').filter(f => w.LS.campos.visivel(f, d)).map(f => f.id);
  assert.ok(visiveis({ bem_troca: 'Veículo' }).includes('veiculo_valor') && visiveis({ bem_troca: 'Veículo' }).includes('veiculo_obs'));
  assert.ok(visiveis({ bem_troca: 'Imóvel' }).includes('imovel_qual') && visiveis({ bem_troca: 'Imóvel' }).includes('imovel_obs'));
  assert.equal(D.camposDe('financeiro').find(f => f.id === 'imovel_obs').linhas, 2);
  ret = API.acoes.salvar(r.id, 'financeiro', { ...FINANCEIRO, bem_troca: 'Veículo' });
  assert.ok(ret.erros.veiculo_valor, 'valor do veículo obrigatório');
  // "Quer fazer a simulação agora? Sim" vira o botão "Quer simulação".
  API.acoes.salvar(r.id, 'basico', BASICO);
  API.acoes.salvar(r.id, 'financeiro', { ...FINANCEIRO, simulacao_agora: 'Sim' });
  assert.ok(API.movimentos(API.obter(r.id)).some(m => m.tipo === 'simulacao'));
});

test('permuta e favoritos: imóveis recebidos no zap com abrir · favoritar · quero visita · quero simulação', t => {
  const { w, API, abrir } = comprador(t);
  // CMP-0001 recebeu 3 imóveis e já favoritou 2.
  let app = abrir('c/CMP-0001/favoritos');
  assert.equal(app.querySelectorAll('tbody tr').length, 3);
  assert.ok(app.querySelector('[data-act="cmp-im-visita"]') && app.querySelector('[data-act="cmp-im-simulacao"]') && app.querySelector('[data-act="cmp-im-abrir"]'));
  const antes = API.obter('CMP-0001').movimentos.length;
  clicar(w, '[data-act="cmp-im-favoritar"][data-id="IM-2103"]');
  assert.ok(API.obter('CMP-0001').favoritos.includes('IM-2103'));
  assert.equal(API.obter('CMP-0001').movimentos.length, antes + 1);
  assert.equal(API.acoes.movimento('CMP-0001', 'favoritou', 'IM-2103').favorito, false, 'favoritar de novo tira dos favoritos');
  assert.equal(API.acoes.movimento('CMP-0001', 'visita', 'IM-2999').ok, false, 'só imóveis enviados ao comprador');
  // Permuta: campos provisórios, salvos no cadastro.
  app = abrir('c/CMP-0001/permuta');
  assert.match(app.textContent, /IMÓVEL PARA DAR NA TROCA/);
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-continuar"]');
  assert.ok(API.obter('CMP-0001').salvas.permuta);
  assert.equal(API.obter('CMP-0001').d.permuta_cidade, 'São Vicente');
});

test('distribuição ADM → líder da cidade → liderado, com isolamento LGPD nos grids', t => {
  const { API } = comprador(t);
  const { r } = API.acoes.loginRapido('(13) 90000-7060', { nome: 'Helena Prado' });
  API.acoes.salvar(r.id, 'basico', BASICO);
  const { lista, daCidade } = API.lideresDaCidade('Santos');
  assert.ok(lista.length);
  const lider = daCidade ? lista[0] : API.lideres()[0];
  assert.equal(API.acoes.enviarParaLider(r.id, 'LID-9999').ok, false);
  assert.equal(API.acoes.enviarParaLider(r.id, lider.id).ok, true);
  assert.ok(API.grade({ papel: 'lider', id: lider.id }).some(x => x.id === r.id), 'o líder recebe no grid dele');
  const outroLider = API.lideres().find(l => l.id !== lider.id);
  if (outroLider) assert.ok(!API.grade({ papel: 'lider', id: outroLider.id }).some(x => x.id === r.id), 'outro líder não vê');
  const [liderado] = API.liderados(lider.id);
  assert.ok(liderado, 'o líder tem liderado');
  const estranho = API.corretores().find(c => c.lider !== lider.id);
  if (estranho) assert.match(API.acoes.enviarParaLiderado(r.id, estranho.id, lider.id).erro, /não é seu liderado/);
  if (outroLider) assert.match(API.acoes.enviarParaLiderado(r.id, liderado.id, outroLider.id).erro, /não está com você/);
  assert.equal(API.acoes.enviarParaLiderado(r.id, liderado.id, lider.id).ok, true);
  assert.ok(API.grade({ papel: 'corretor', id: liderado.id }).some(x => x.id === r.id), 'o liderado recebe no grid dele');
  const outro = API.corretores().find(c => c.id !== liderado.id);
  assert.ok(!API.grade({ papel: 'corretor', id: outro.id }).some(x => x.id === r.id), 'cada corretor vê só os compradores dele (LGPD)');
  assert.ok(API.grade({ papel: 'adm' }).some(x => x.id === r.id), 'a ADM vê todos');
});

test('grid (Tela 4): 6 ações na ordem do job, bloqueio explicado, movimentos com contorno amarelo e balões "como funciona"', t => {
  const { w, API, D, abrir } = comprador(t);
  const lider = API.obter('CMP-0001').lider;
  // Cadastro antigo, de quando o CPF era opcional.
  API.st.gravar('cadastros', API.lista().map(r => (r.id === 'CMP-0001' ? { ...r, d: { ...r.d, cpf: '' } } : r)));
  // O grid do líder abre com a conta logada no cadastro de Líderes (sem a prévia "ver como").
  w.LS.store('ls-lideres-v1').gravar('sessao', { email: 'lider@example.invalid', reg: lider.id });
  const app = abrir('lider');
  const linha = app.querySelector('tr[data-cmp="CMP-0001"]');
  assert.ok(linha, 'o líder vê o comprador dele');
  assert.equal(app.querySelector('.g-desc'), null, 'sem descrição: a busca e os botões ficam no lugar dela');
  assert.equal(app.querySelector('.g-titulo'), null, 'o nome da tela só aparece na barra do alto');
  const acts = [...linha.querySelectorAll('.g-acoes .gb')].map(b => b.dataset.act === 'g-bloq' ? b.dataset.acao : b.dataset.act);
  assert.deepEqual(acts, ['cmp-abrir', 'cmp-zap', 'cmp-imoveis', 'cmp-analise', 'cmp-spc', 'cmp-resumo-contato']);
  // SPC no líder: o botão abre o retorno da ADM, sem os detalhes que ficam com ela.
  const verSpc = () => {
    clicar(w, 'tr[data-cmp="CMP-0001"] [data-act="cmp-spc"]');
    const texto = w.document.getElementById('modal').textContent;
    w.LS.fecharModal();
    return texto;
  };
  const spcDe = spc => {
    API.st.gravar('cadastros', API.lista().map(r => (r.id === 'CMP-0001' ? { ...r, spc } : r)));
    w.LS.render();
    return verSpc();
  };
  assert.match(verSpc(), /Falta o CPF/);
  const em = Date.now();
  assert.match(spcDe({ status: 'aguardando', pedido: 'CON-9999', por: 'Correspondente Teste', em }), /Consulta em andamento/);
  assert.doesNotMatch(w.document.getElementById('app').textContent, /CON-9999|Correspondente Teste/);
  assert.match(spcDe({ status: 'respondida', resultado: 'SEM_RESTRICOES', por: 'ADM', em }), /não possui restrições/);
  const com = spcDe({ status: 'respondida', resultado: 'COM_RESTRICOES', pendencias: 'Pendência fictícia', por: 'ADM', em });
  assert.match(com, /possui restrições no SPC/);
  assert.doesNotMatch(com, /Pendência fictícia/, 'as pendências ficam com a ADM');
  assert.match(w.document.querySelector('tr[data-cmp="CMP-0001"]').textContent, /SPC: Possui restrições/);
  assert.match(API.bloqueio(API.obter('CMP-0001'), 'cmp-spc'), /CPF/, 'SPC sem CPF explica o motivo');
  const movs = [...linha.querySelectorAll('.cmp-movs .gb.proxima')].map(b => b.textContent);
  assert.deepEqual(movs, ['⭐Favoritou · 2', '📅Quer visita'], 'um botão por movimento, com contorno amarelo');
  assert.ok(!app.querySelector('.gb.pulsa, [class*="pulso"]'), 'sem pulso');
  // O mesmo GRID padrão da ADM (24/12/2026): busca, Filtrar e Enviar ao liderado, sem faixa e sem botões à esquerda.
  assert.match(app.querySelector('.gpad .gpad-t').textContent, /GRID PADRÃO LOVE SALE · COMPRADORES · TODOS$/);
  assert.equal(app.querySelector('.tm-faixa, .tm-lado, .tm-grade, .errbox'), null);
  assert.ok(app.querySelector('.g-busca + [data-act="cmp-filtrar"] + [data-act="cmp-liderados"]'));
  assert.equal(app.querySelector('[data-act="cmp-lider"]'), null, 'enviar ao líder é da ADM');
  const daEquipe = API.grade({ papel: 'lider', id: lider.id }).length;
  assert.equal(app.querySelectorAll('tr[data-cmp]').length, daEquipe);
  const campo = app.querySelector('[data-gbusca]');
  campo.value = 'cmp-0001';
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.deepEqual([...w.document.querySelectorAll('#app tr[data-cmp]')].map(tr => tr.dataset.cmp), ['CMP-0001'], 'busca só entre os compradores da equipe');
  clicar(w, '[data-act="cmp-filtrar"]');
  assert.equal(w.document.querySelector('#modal [data-k="etapa"]'), null, 'a etapa fica nas abas');
  w.LS.fecharModal();
  // Abrir: a ficha do comprador em página própria, com os botões da linha (24/12/2026).
  assert.match(w.document.querySelector('tr[data-cmp="CMP-0001"] [data-act="cmp-abrir"]').textContent, /📂/);
  clicar(w, 'tr[data-cmp="CMP-0001"] [data-act="cmp-abrir"]');
  assert.equal(w.location.hash, '#/lider/ficha/CMP-0001');
  abrir('lider/ficha/CMP-0001');
  assert.ok(w.document.getElementById('modal').hidden, 'sem pop-up');
  assert.equal(w.document.querySelectorAll('.fc-passo').length, 3, 'os 3 cadastros');
  assert.deepEqual([...w.document.querySelectorAll('.fc-acoes .gb')].map(b => b.dataset.acao || b.dataset.act),
    ['cmp-liderado-de', 'cmp-pedido', 'cmp-zap', 'cmp-imoveis', 'cmp-analise', 'cmp-spc', 'cmp-resumo-contato', 'cmp-completar']);
  assert.equal(w.document.querySelector('.hist'), null, 'a ficha não mostra o histórico (29/12/2026)');
  assert.match(w.document.getElementById('app').textContent, /Quem cuida e andamento/);
  abrir('lider/ficha/CMP-9999');
  assert.match(w.document.getElementById('app').textContent, /Não existe comprador com o código CMP-9999/);
  abrir('lider');
  // Imóveis compatíveis enviados entram nos recebidos; sem imóvel na cidade, a ação explica.
  const env = API.acoes.enviar('CMP-0001', 'cmp-imoveis', 'Teste');
  assert.ok(env.ok && env.envio.imoveis.length, 'imóveis compatíveis com o pedido');
  assert.match(API.acoes.enviar('CMP-0002', 'cmp-imoveis', 'Teste').erro, /Nenhum imóvel da rede/);
  assert.ok(API.obter('CMP-0001').recebidos.length >= env.envio.imoveis.length);
  // Balões: cada botão do grid tem texto nas áreas do comprador e da ADM.
  const textos = require('../lib/baloes-textos.js').areas;
  for (const a of D.ACOES) {
    assert.ok(textos.compradores.textos[a.act], 'balão ' + a.act);
    assert.equal(textos.adm.textos[a.act], textos.compradores.textos[a.act]);
    assert.equal(textos.compradores.textos[a.act], a.balao, 'mesmo texto da seção 18 do job');
  }
  for (const tipo of Object.keys(D.MOVIMENTOS)) assert.ok(textos.compradores.textos['cmp-mov-' + tipo], 'balão do movimento ' + tipo);
  for (const act of ['etapa', 'voltar-etapa', 'rs-editar', 'cmp-pular', 'cmp-concluir']) assert.ok(textos.compradores.textos[act], 'balão ' + act);
});

test('ADM: Compradores é o primeiro quadro de Pessoas & contratação › Cadastros, com LÍDER → ENVIAR PARA LÍDER COMPRADOR', async t => {
  const { w, API, erros } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  await espera(20);
  const clientes = w.LS.moldura.catalogo.find(c => c.chave === 'clientes-e-negocios');
  assert.deepEqual([...clientes.setores.slice(0, 2)].map(s => s.nome), ['Compradores', 'Locatários'], 'os dois botões novos no início (29/12/2026)');
  assert.ok(!clientes.setores.some(s => /novos-compradores/.test(s.chave)), 'o grid continua em Cadastros');
  w.LS.ir('setor/compradores');
  await espera(30);
  assert.equal(w.document.querySelector('.db-trilha').textContent.trim(), 'Compradores', 'faixa azul só com o Voltar e o nome');
  w.LS.ir('setor/cadastros');
  await espera(30);
  assert.match(w.document.querySelector('.db-trilha').textContent, /Administração Interna.*Cadastros/, 'nas telas de menu a faixa continua completa');
  const quadros = [...w.document.querySelectorAll('.dbq .dbq-tit')].map(q => q.textContent);
  assert.equal(quadros[0], 'Compradores', 'primeiro quadro de Cadastros');
  w.document.querySelector('.dbq [data-act="ir"][data-v="compradores"]').click();
  await espera(30);
  assert.equal(w.location.hash, '#/compradores');
  assert.match(w.document.querySelector('.db-voltar')?.dataset.v || '', /setor\/cadastros/, 'Voltar leva a Cadastros');
  // Endereço antigo leva para a rota nova.
  w.LS.ir('novos-compradores');
  await espera(30);
  assert.equal(w.location.hash, '#/compradores');
  const app = w.document.getElementById('app');
  assert.ok(app.querySelector('.db-lateral, .moldura, nav'), 'dentro da moldura da ADM');
  // GRID padrão da ADM (24/12/2026): sem a faixa azul e sem os botões à esquerda.
  assert.match(app.querySelector('.gpad .gpad-t').textContent, /GRID PADRÃO LOVE SALE · COMPRADORES/);
  assert.equal(app.querySelector('.tm-faixa, .tm-lado, .tm-grade, .previa-nota'), null);
  const cmp3 = API.obter('CMP-0003');
  const celula = app.querySelector('tr[data-cmp="CMP-0003"] td').textContent;
  assert.ok(celula.includes(API.nome(cmp3)) && celula.includes(cmp3.whatsapp), 'nome e WhatsApp no grid');
  assert.ok(app.querySelector('.g-busca + [data-act="cmp-filtrar"] + [data-act="cmp-lider"] + [data-act="cmp-pedidos"]'), 'busca, Filtrar, Enviar ao líder e Enviar pedido, nesta ordem');
  assert.deepEqual([...app.querySelectorAll('.abas button')].map(b => b.firstChild.textContent.trim()),
    ['Todos', 'Só login', 'Básico', 'Básico + imóvel', 'Cadastro completo']);
  assert.match(app.textContent, /chegaram hoje/);
  assert.equal(app.querySelectorAll('tbody tr[data-cmp]').length, API.lista().length, 'a ADM vê todos os compradores');
  // CMP-0003 (Praia Grande) está sem líder: Abrir → Enviar ao líder → líderes → ENVIAR PARA LÍDER COMPRADOR.
  clicar(w, 'tr[data-cmp="CMP-0003"] [data-act="cmp-abrir"]');
  await espera(20);
  assert.equal(w.location.hash, '#/compradores/ficha/CMP-0003');
  assert.ok(w.document.querySelector('.fc-resumo'), 'ficha em página');
  assert.match(API.obter('CMP-0003').hist.at(-1)[1], /abriu a ficha do cadastro/);
  assert.equal(w.document.querySelector('[data-act="ficha-dados"], .hist'), null, 'sem Mostrar dados e sem histórico (29/12/2026)');
  assert.ok(w.document.getElementById('app').textContent.includes(API.obter('CMP-0003').d.cpf), 'CPF à mostra na ficha');
  clicar(w, '.fc-acoes [data-act="cmp-lider-de"][data-id="CMP-0003"]');
  await espera(5);
  const modal = w.document.getElementById('modal');
  assert.ok(modal.querySelectorAll('.lider-op').length >= 1);
  const enviar = [...modal.querySelectorAll('.mpe .btn')].find(b => b.textContent === 'ENVIAR PARA LÍDER COMPRADOR');
  assert.ok(enviar);
  enviar.click();
  assert.ok(API.obter('CMP-0003').lider, 'comprador enviado ao líder');
  w.location.hash = '#/compradores';
  await espera(20);
  // Etapa pelas abas; cidade pelo Filtrar, sem perder a aba; busca por código.
  const linhas = () => [...w.document.querySelectorAll('#app tbody tr[data-cmp]')];
  clicar(w, '[data-act="cmp-aba"][data-v="Só login"]');
  assert.ok(linhas().length && linhas().every(tr => /Só login/.test(tr.textContent)));
  clicar(w, '[data-act="cmp-aba"][data-v="Básico"]');
  clicar(w, '[data-act="cmp-filtrar"]');
  const chip = w.document.querySelector('#modal [data-act="cmp-f-chip"][data-k="cidade"]');
  const cidade = chip.dataset.v;
  chip.click();
  [...w.document.querySelectorAll('#modal .mpe .btn')].find(b => b.textContent === 'Filtrar').click();
  assert.equal(w.document.querySelector('.abas .on').dataset.v, 'Básico');
  assert.ok(linhas().every(tr => tr.textContent.includes(cidade)));
  clicar(w, '[data-act="cmp-limpar"]');
  const campo = w.document.querySelector('[data-gbusca]');
  campo.value = 'cmp-0003';
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.deepEqual(linhas().map(tr => tr.dataset.cmp), ['CMP-0003']);
  assert.deepEqual(erros, []);
});

test('termos LGPD e Declaração catalogados no Controle de Termos, com VER TERMO no cadastro', t => {
  const { w, API, abrir } = comprador(t);
  const base = w.TERMOS_CADASTROS.filter(x => x.origem.startsWith('cadastro:compradores:'));
  assert.deepEqual([...base.map(x => x.origem)].sort(), ['cadastro:compradores:declaracao', 'cadastro:compradores:lgpd', 'cadastro:compradores:oportunidades', 'cadastro:compradores:spc']);
  const { r } = API.acoes.loginRapido('(13) 90000-7070', { nome: 'Helena Prado' });
  const app = abrir('c/' + r.id + '/basico');
  assert.ok(app.querySelector('[data-termo="compradores:lgpd"]'), 'VER TERMO da LGPD');
});

test('Design Kit: só tokens, sem <dialog>, base64, pulso ou CJK nos arquivos do módulo', () => {
  const arquivos = [
    'app/dashboard/compradores/index.html',
    'components/dashboard/compradores/dados.js',
    'components/dashboard/compradores/app.js',
    'components/dashboard/compradores/grade.js',
    'components/dashboard/compradores/compradores.css',
    'lib/api/compradores.js',
    'lib/validation/compradores.js',
    'dashboard-adm/compradores-adm.js'
  ];
  const HEX = /(?<![&\w])#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?/;
  for (const rel of arquivos) {
    const s = ler(rel);
    assert.doesNotMatch(s, HEX, rel + ': hex solto');
    assert.doesNotMatch(s, /<dialog/i, rel);
    assert.doesNotMatch(s, /base64,/i, rel);
    assert.doesNotMatch(s, /[぀-ヿ㐀-鿿가-힯]/, rel + ': CJK');
    assert.doesNotMatch(s, /@keyframes|animation:/, rel + ': pulso');
  }
  assert.match(ler('components/dashboard/compradores/compradores.css'), /var\(--ls-/);
});

test('LGPD na tela: o corretor não abre a ficha de comprador que não é dele', t => {
  const { w, API, abrir } = comprador(t);
  const dono = API.obter('CMP-0001').corretor.id;
  const outro = API.corretores().find(c => c.id !== dono);
  w.LS.store('ls-corretores-v1').gravar('sessao', { email: 'corretor@example.invalid', reg: outro.id });
  abrir('meus');
  w.document.body.insertAdjacentHTML('beforeend', '<button id="t-alheio" data-act="cmp-abrir" data-id="CMP-0001"></button>');
  w.document.getElementById('t-alheio').click();
  assert.ok(w.document.getElementById('modal').hidden, 'ficha alheia não abre');
  assert.doesNotMatch(w.location.hash, /ficha/);
  abrir('meus/ficha/CMP-0001');
  assert.equal(w.document.querySelector('.fc-resumo'), null, 'nem pelo endereço');
});

test('Escolha seu cadastro: "Quero comprar imóvel" (primeiro botão) abre o login rápido do comprador', t => {
  const { w } = comprador(t);
  w.document.body.insertAdjacentHTML('beforeend', '<div id="t-menu">' + w.LS.ui.cadastrosHome() + '</div>');
  const primeiro = w.document.querySelector('#t-menu .home-cadastros > *');
  assert.equal(primeiro.textContent, 'Quero comprar imóvel');
  assert.equal(primeiro.tagName, 'A');
  assert.match(primeiro.getAttribute('href'), /app\/dashboard\/compradores\/index\.html#\/$/);
});

test('QUERO LEMBRAR na área de trabalho das roles, sem o aviso "Role para baixo" e com Voltar no resumo do pedido', t => {
  const { w, API, abrir } = comprador(t);
  const app = abrir('lembrar?por=' + encodeURIComponent('corretores:CRT-0001'));
  assert.match(app.querySelector('h1').textContent, /Quero lembrar/);
  assert.ok(!app.querySelector('.tm-lado'), 'fora do cadastro do comprador');
  w.LS.app.preencher();
  clicar(w, '[data-act="cmp-lembrar-salvar"]');
  assert.equal(API.meusLembretes('corretores:CRT-0001').length, 1);
  assert.match(w.document.getElementById('app').textContent, /Cláudia Ferraz Monteiro/, 'lembrete na lista');
  const basico = abrir('c/CMP-0001/basico');
  assert.doesNotMatch(basico.textContent, /Role para baixo/);
  const resumo = abrir('c/CMP-0003/resumo');
  const voltar = resumo.querySelector('.rodape [data-act="ir"][data-v="c/CMP-0003/pedido"]');
  assert.ok(voltar && /Voltar/.test(voltar.textContent), 'Voltar para a mensagem 1.1');
});

test('login rápido: cenários com todas as etapas, movimentos e ações para o corretor e o líder dele', t => {
  const { API } = comprador(t);
  const c = API.corretores()[0];
  const ret = API.acoes.popularCenarios({ corretorId: c.id });
  assert.equal(ret.ok, true, ret.erro);
  const doCorretor = API.grade({ papel: 'corretor', id: c.id });
  const etapas = new Set(doCorretor.map(API.etapa));
  for (const e of ['Só login', 'Básico', 'Básico + imóvel', 'Cadastro completo']) assert.ok(etapas.has(e), 'etapa ' + e);
  const movimentos = new Set(doCorretor.flatMap(r => API.movimentos(r).map(m => m.tipo)));
  for (const m of ['favoritou', 'visita', 'simulacao', 'vender', 'resumo']) assert.ok(movimentos.has(m), 'movimento ' + m);
  const completo = ret.comprador;
  for (const act of ['cmp-zap', 'cmp-analise', 'cmp-spc', 'cmp-resumo-contato', 'cmp-imoveis']) assert.ok(API.feito(completo, act), 'ação feita ' + act);
  assert.equal(API.bloqueio(completo, 'cmp-spc'), '', 'com CPF: SPC liberado');
  const lider = API.lider(c.lider);
  assert.ok(API.grade({ papel: 'lider', id: lider.id }).some(r => !r.corretor), 'um comprador sem corretor para o botão LIDERADOS');
  assert.equal(API.meusLembretes('corretores:' + c.id).length, 1, 'lembrete do QUERO LEMBRAR');
  // Chamar de novo não duplica.
  const antes = API.lista().length;
  API.acoes.popularCenarios({ corretorId: c.id });
  assert.equal(API.lista().length, antes);
  // Tela Entrar: o login rápido tem todas as roles do Quem sou eu (prototipo/contas-demo.js).
  const html = fs.readFileSync(path.join(RAIZ, 'app/login/index.html'), 'utf8');
  assert.match(html, /entrar-rapido\.js/);
  const js = ler('app/login/entrar-rapido.js');
  assert.match(html, /prototipo\/contas-demo\.js/);
  assert.match(js, /LS\.contasDemo\.PAPEIS\.map/, 'todas as roles');
  assert.match(js, /contasDemo\.pagina/, 'mesma página do Quem sou eu');
});

test('correções (22/12): nome no login, sem "Continuar como", imóvel desejado com as novas opções', t => {
  const { w, API, D, abrir } = comprador(t);
  assert.ok(API.acoes.loginRapido('(13) 90000-7080').erros.login_nome, 'nome obrigatório no pré-cadastro');
  const { r } = API.acoes.loginRapido('(13) 90000-7080', { nome: 'Olívia  Reis Prado' });
  assert.doesNotMatch(abrir('').textContent, /Continuar como/);
  assert.equal(API.nome(API.obter(r.id)), 'Olívia Reis Prado');
  assert.equal(API.grade({ papel: 'adm' }, { busca: '90000-7080' }).map(x => x.id).join(), r.id, 'a ADM acha pelo WhatsApp');
  API.acoes.salvar(r.id, 'basico', { ...BASICO, email: 'olivia.reis@example.invalid' });
  API.acoes.escolherCaminho(r.id, 'completo');
  const app = abrir('c/' + r.id + '/imovel');
  const chip = (f, v) => clicar(w, '[data-act="chip"][data-f="' + f + '"][data-v="' + v + '"]');
  const campo = f => w.document.querySelector('[data-f="' + f + '"]');
  chip('tipo_imovel', 'Casa');
  assert.ok(!campo('andar'), 'andar só com apartamento');
  chip('tipo_imovel', 'Kitnet / Studio / Living');
  assert.ok(!campo('andar'));
  chip('tipo_imovel', 'Apartamento');
  assert.ok(campo('andar'));
  assert.deepEqual([...API.obter(r.id).d.tipo_imovel], ['Casa', 'Kitnet / Studio / Living', 'Apartamento']);
  assert.deepEqual([...app.querySelectorAll('.cmp-faixa th')].map(x => x.textContent), ['Valor mínimo', 'Valor máximo']);
  assert.ok(!campo('dormitorios_obs'));
  chip('dormitorios', '4 ou mais');
  assert.ok(campo('dormitorios_obs'));
  chip('area_nao_sei', 'Não sei');
  assert.equal(API.obter(r.id).d.area_minima, 'Não sei');
  chip('area_nao_sei', 'Não sei');
  assert.equal(API.obter(r.id).d.area_minima, '');
  assert.equal(w.document.querySelector('[data-act="chip"][data-f="estado"]').dataset.v, 'Usado');
  chip('animais', 'Sim');
  assert.match(campo('animais_obs').placeholder, /pet e o tamanho aproximado/);
  chip('perto_de', 'Praia');
  const definicao = id => D.camposDe('imovel').find(f => f.id === id);
  assert.deepEqual([...definicao('praia_distancia').opcoes], ['Vista mar', 'Vista lateral mar', '1 quadra mar', '2 quadras mar', '3 quadras mar', '4 quadras mar']);
  assert.ok(campo('praia_distancia'));
  assert.ok(definicao('prazo').opcoes.includes('1 mês'));
  assert.equal(definicao('ja_viu_obs').l, 'Descreva um pouco esse imóvel');
});

test('SPC do comprador: a ADM consulta e registra, com CPF e autorização', t => {
  const { w, API, abrir, erros } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  assert.match(API.bloqueio(API.obter('CMP-0002'), 'cmp-spc'), /não autorizou/);
  assert.equal(API.acoes.registrarSpc('CMP-0002', 'SEM_RESTRICOES').ok, false, 'sem autorização não consulta');
  assert.equal(API.acoes.encaminharSpc('CMP-0002', 'SUPERADMIN').ok, false, 'sem autorização não encaminha');
  assert.equal(API.acoes.registrarSpc('CMP-0001', 'COM_RESTRICOES', ' ').ok, false, 'restrição pede o texto');
  abrir('compradores');
  clicar(w, 'tr[data-cmp="CMP-0001"] [data-act="cmp-spc"]');
  const botoes = [...w.document.querySelectorAll('#modal .mpe button')].map(b => b.textContent.trim());
  assert.deepEqual(botoes, ['Fechar', 'Encaminhar ao correspondente', 'Consultar (ADM)']);
  assert.equal(API.acoes.registrarSpc('CMP-0001', 'COM_RESTRICOES', 'Pendência fictícia').ok, true);
  const r = API.obter('CMP-0001');
  assert.equal(r.spc.resultado, 'COM_RESTRICOES');
  assert.equal(API.feito(r, 'cmp-spc'), true);
  assert.equal(API.retornoSpc(r).situacao, 'COM_RESTRICOES');
  assert.doesNotMatch(JSON.stringify(API.retornoSpc(r)), /Pendência fictícia/, 'o retorno não leva as pendências');
  assert.doesNotMatch(JSON.stringify(r.hist), /restrições|Pendência fictícia/i, 'o histórico, visto pelo líder, não mostra o resultado');
  assert.match(abrir('compradores').querySelector('tr[data-cmp="CMP-0001"]').textContent, /SPC: Possui restrições/);
  assert.deepEqual(erros, []);
});

test('SPC do comprador: encaminhar avisa o correspondente escolhido e a resposta volta para o cadastro', t => {
  const { w, API } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  const Q = w.ApiCorrespondentes.consultas;
  const [cor] = w.ApiCorrespondentes.vitrine();
  assert.equal(API.acoes.encaminharSpc('CMP-0001', '').ok, false, 'a ADM precisa escolher');
  const ret = API.acoes.encaminharSpc('CMP-0001', cor.id);
  assert.equal(ret.ok, true, ret.erro);
  const { pedido } = API.obter('CMP-0001').spc;
  assert.equal(Q.obter(pedido).correspondente_id, cor.id);
  const recebidas = w.ApiTodasMensagens.listar('correspondentes', cor.id).todas.filter(m => m.titulo === 'Nova consulta de SPC para você');
  assert.equal(recebidas.length, 1, 'o correspondente recebe a mensagem');
  assert.ok(recebidas[0].texto.includes(pedido));
  assert.equal(API.acoes.encaminharSpc('CMP-0001', cor.id).ok, false, 'não abre dois pedidos');
  assert.equal(Q.responderSPC(pedido, { resultado: 'SEM_RESTRICOES', correspondente_id: cor.id }).ok, true);
  const { spc } = API.obter('CMP-0001');
  assert.deepEqual([spc.status, spc.resultado, spc.por], ['respondida', 'SEM_RESTRICOES', cor.nome]);
  // Novo pedido e, antes da resposta, a ADM consulta por conta própria: o pedido fecha na fila.
  assert.equal(API.acoes.encaminharSpc('CMP-0001', 'SUPERADMIN').ok, true);
  const segundo = API.obter('CMP-0001').spc.pedido;
  assert.equal(API.acoes.registrarSpc('CMP-0001', 'SEM_RESTRICOES').ok, true);
  assert.equal(Q.obter(segundo).status, 'respondida');
});

// ---------- ajustes de 29/12/2026 ----------
test('imóveis de exemplo iguais aos exemplos aprovados de cada cadastro de imóvel', t => {
  const { D } = comprador(t);
  for (const fonte of D.FONTES_IMOVEIS) {
    const { w } = pagina(t, 'app/dashboard/' + fonte.pagina + '/index.html', { copia: true });
    const API = w.ApiCaptacao || w.ApiLojas;
    const reais = API.lista().filter(r => r.aprovadoEm && r.finalizadoEm).map(r => {
      const i = r.dados.inicial;
      const loja = fonte.pagina === 'lojas' ? [/shopping/i.test(i.tipo_loja) ? 'Loja de shopping' : 'Loja de rua'] : [];
      return [r.id, i.bairro, i.cidade_uf.split(' / ')[0], r.dados.financeiro.valor_venda,
        String(r.dados.especificacoes?.dormitorios || r.dados.benfeitorias?.dormitorios || ''), ...loja];
    });
    const exemplos = D.EXEMPLOS_IMOVEIS[fonte.pagina].map(([id, b, c, v, q = '', ...loja]) => [id, b, c, v, q, ...loja]);
    assert.deepEqual(JSON.parse(JSON.stringify(exemplos)), JSON.parse(JSON.stringify(reais)), fonte.pagina);
  }
});

test('imóveis compatíveis: cidade, até 3 bairros e preço de 15% a menos a 15% a mais, só o que está na rede', t => {
  const { w, API } = comprador(t);
  const pedido = d => ({ d: { tipo_imovel: ['Apartamento'], cidades_interesse: 'Santos', ...d } });
  const ids = d => JSON.parse(JSON.stringify(API.compativeis(pedido(d)).map(i => i.id)));
  const c = API.criterios(pedido({ bairros: 'Gonzaga, Embaré, Aparecida, Centro', valor_de: 'R$ 400.000,00', valor_ate: 'R$ 800.000,00' }));
  assert.equal(c.de, 34000000);
  assert.equal(c.ate, 92000000);
  assert.equal(c.bairros.length, 3, 'só os três primeiros bairros');
  assert.deepEqual(ids({ bairros: 'Gonzaga', valor_de: 'R$ 400.000,00', valor_ate: 'R$ 800.000,00' }), ['APT-0002', 'SAL-0002', 'T-0002'], 'o tipo pedido vem primeiro');
  assert.deepEqual(ids({ bairros: 'Gonzaga', valor_ate: 'R$ 739.000,00', valor_de: 'R$ 700.000,00' }), [], 'R$ 850 mil passa dos 15%');
  assert.deepEqual(ids({ bairros: 'Gonzaga', valor_ate: 'R$ 740.000,00', valor_de: 'R$ 700.000,00' }), ['APT-0002']);
  assert.deepEqual(ids({ cidades_interesse: 'Guarujá' }), []);
  assert.equal(API.compativeis({ d: {} }).length, 0, 'sem cidade não traz a rede inteira');
  // Cadastro de imóvel salvo neste navegador: vale o que está nele, só aprovado, à venda e fora do período da equipe.
  const agora = new Date().toISOString();
  const casa = (id, extra = {}, financeiro = {}) => ({
    id, finalizadoEm: agora, aprovadoEm: agora, disponivel: { tipo: 'REDE', dias: 0, confirmadoEm: agora },
    dados: { inicial: { bairro: 'Embaré', cidade_uf: 'Santos / SP' }, financeiro: { finalidade: 'Venda', valor_venda: 'R$ 500.000,00', ...financeiro }, especificacoes: { dormitorios: '4' } }, ...extra
  });
  w.LS.store('ls-casas-v2').gravar('cadastros', [
    casa('CAS-0101'), casa('CAS-0102', { aprovadoEm: null }), casa('CAS-0103', { vendidoEm: agora }), casa('CAS-0104', { recusadoEm: agora }),
    casa('CAS-0105', { disponivel: { tipo: 'EQUIPE', dias: 10, confirmadoEm: agora } }), casa('CAS-0106', {}, { finalidade: 'Locação' }), casa('CAS-0107', { liberadaEm: agora })
  ]);
  const [i, ...outros] = API.compativeis(pedido({ bairros: 'Embaré', valor_de: 'R$ 500.000,00', valor_ate: 'R$ 500.000,00' }));
  assert.equal(outros.length, 0);
  assert.deepEqual([i.id, i.tipo, i.cidade, i.bairro, i.valor, i.dormitorios], ['CAS-0101', 'Casa', 'Santos', 'Embaré', 'R$ 500.000,00', '4']);
  assert.match(API.linkImovel(i), /app\/dashboard\/casas\/index\.html#\/ver\/CAS-0101$/);
});

test('ADM: imóveis compatíveis em página, com as colunas pedidas, Abrir e Voltar para a tela de onde veio', async t => {
  const { w, API } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  await espera(20);
  w.location.hash = '#/compradores';
  await espera(20);
  clicar(w, 'tr[data-cmp="CMP-0001"] [data-act="cmp-imoveis"]');
  await espera(20);
  assert.equal(w.location.hash, '#/compradores/imoveis/CMP-0001');
  const app = w.document.getElementById('app');
  assert.deepEqual([...app.querySelectorAll('.gadv th')].map(x => x.textContent), ['Tipo', 'Cidade', 'Bairro', 'Preço', 'Qt. dormitórios', 'Ações']);
  assert.ok(app.querySelector('.gadv [data-act="cmp-imovel-abrir"][data-id="APT-0002"]'));
  assert.equal(app.querySelector('.db-voltar').dataset.v, 'compradores');
  assert.doesNotMatch(app.querySelector('.db-voltar').parentElement.textContent, /Pessoas|Cadastros/, 'na role, só o Voltar e o nome dela');
  clicar(w, '[data-act="cmp-imoveis-enviar"]');
  assert.ok(API.obter('CMP-0001').recebidos.includes('APT-0002'));
  w.location.hash = '#/compradores/imoveis/CMP-0001/ficha';
  await espera(20);
  assert.equal(w.document.querySelector('#app .db-voltar').dataset.v, 'compradores/ficha/CMP-0001');
});

test('resumo do contato: lista dos salvos, nova mensagem e edição gravadas no cadastro', async t => {
  const { w, API } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  await espera(20);
  w.location.hash = '#/compradores/ficha/CMP-0003';
  await espera(20);
  const modal = w.document.getElementById('modal');
  const botao = txt => [...modal.querySelectorAll('button')].find(b => b.textContent.includes(txt));
  const escrever = async txt => {
    modal.querySelector('textarea').value = txt;
    botao('Salvar').click();
    await espera(10);
  };
  clicar(w, '.fc-acoes [data-act="cmp-resumo-contato"]');
  botao('Salvar').click();
  assert.equal(modal.hidden, false, 'vazio não salva');
  await escrever('Primeira conversa.');
  assert.equal(modal.querySelectorAll('.cmp-lista li').length, 1, 'depois de salvar, mostra a lista');
  botao('Nova mensagem').click();
  await espera(10);
  await escrever('Segunda conversa.');
  modal.querySelector('[data-act="cmp-resumo-editar"][data-v="0"]').click();
  assert.equal(modal.querySelector('textarea').value, 'Primeira conversa.');
  await escrever('Primeira conversa, corrigida.');
  const salvos = API.obter('CMP-0003').resumosContato;
  assert.deepEqual([...salvos].map(c => c.texto), ['Primeira conversa, corrigida.', 'Segunda conversa.']);
  assert.ok(salvos[0].editadoEm && salvos[0].editadoPor && !salvos[1].editadoEm);
  assert.match(w.document.getElementById('app').textContent, /Primeira conversa, corrigida/);
  assert.equal(API.acoes.editarResumoContato('CMP-0003', 9, 'x', 'ADM').ok, false);
});

test('pedido do comprador pelo WhatsApp, quem indicou no grid e só o botão clicado em azul', async t => {
  const { w, API } = pagina(t, 'dashboard-adm/index.html', { adm: true });
  await espera(20);
  w.location.hash = '#/compradores';
  await espera(20);
  const modal = w.document.getElementById('modal');
  const link = w.document.querySelector('tr[data-cmp="CMP-0002"] [data-act="cmp-indicou"]');
  assert.equal(link.textContent, '(Indicado por corretor)');
  assert.match(link.dataset.dica, /Mariana Alves Ribeiro · Santos/);
  assert.doesNotMatch(w.document.querySelector('tr[data-cmp="CMP-0002"]').textContent, /Mariana Alves/);
  link.click();
  assert.match(modal.textContent, /Mariana Alves Ribeiro.*Santos/s);
  w.LS.fecharModal();
  clicar(w, 'tr[data-cmp="CMP-0001"] [data-act="cmp-mov"][data-v="visita"]');
  assert.equal(modal.querySelectorAll('.cmp-visitas .btn').length, 3);
  w.LS.fecharModal();
  assert.deepEqual([...w.document.querySelectorAll('tr[data-cmp="CMP-0001"] .cmp-movs .gb.feito')].map(b => b.dataset.v), ['visita'], 'só o movimento clicado fica azul');
  w.location.hash = '#/compradores/ficha/CMP-0001';
  await espera(20);
  assert.ok(w.document.querySelector('.fc-acoes [data-act="cmp-lider-de"] + [data-act="cmp-pedido"]'), 'logo depois de Enviar ao líder');
  clicar(w, '.fc-acoes [data-act="cmp-pedido"]');
  const zap = decodeURIComponent(modal.querySelector('a.btn.verde').href);
  assert.match(zap, /wa\.me\/5513900001101/);
  assert.match(zap, /formulário do seu pedido de compra: .*compradores\/index\.html#\//);
  assert.doesNotMatch(modal.textContent, /\[(nome|quem|link)\]/);
  assert.ok(API.feito(API.obter('CMP-0001'), 'cmp-pedido'));
});
