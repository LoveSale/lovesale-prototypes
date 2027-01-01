/* Conta de cadastro na Home e na Área de trabalho, e validações em modo protótipo (CPF, CNPJ e telefone).
   Dados fictícios (@example.invalid). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const raiz = path.resolve(__dirname, '..');

// Abre a página com o localStorage já preenchido e roda os scripts locais na ordem do HTML.
function pagina(rel, armazenado = {}, sufixo = '') {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const erros = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => erros.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + sufixo, runScripts: 'outside-only', virtualConsole: vc });
  for (const [chave, valor] of Object.entries(armazenado)) dom.window.localStorage.setItem(chave, JSON.stringify(valor));
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return { w: dom.window, erros };
}

const advogada = {
  'ls-advogados-v2:cadastros': [{ id: 'ADV-9001', status: 'EM ANÁLISE', d: { nome: 'Ana Exemplo', email: 'ana.exemplo@example.invalid' } }],
  'ls-advogados-v2:sessao': { email: 'ana.exemplo@example.invalid', reg: 'ADV-9001' }
};

test('Home: conta de advogado logada troca Entrar e Cadastre-se pelo menu da conta', () => {
  const { w, erros } = pagina('index.html', advogada);
  const doc = w.document;
  assert.equal(doc.getElementById('entrar').hidden, true);
  assert.equal(doc.getElementById('cadastre-se').hidden, true);
  const menu = doc.getElementById('conta');
  assert.equal(menu.hidden, false);
  assert.match(menu.textContent, /Ana Exemplo/);
  assert.match(menu.textContent, /Advogado · ADV-9001/);
  assert.ok(menu.querySelector('[data-act="abrir-area-trabalho"]'));
  assert.ok(menu.querySelector('[data-act="abrir-meu-cadastro"]'));
  assert.match(menu.querySelector('[data-act="abrir-mensagens"]').textContent, /^Mensagens \/ Notificações\d+$/);
  assert.equal(w.LS.contaCadastro.atual().mensagens, 'app/dashboard/advogados/index.html#/todas-mensagens');

  menu.querySelector('[data-act="sair"]').click();
  assert.equal(doc.getElementById('entrar').hidden, false);
  assert.equal(menu.hidden, true);
  assert.equal(w.localStorage.getItem('ls-advogados-v2:sessao'), null);
  assert.deepEqual(erros, []);
});

test('Home: comprador (fora do catálogo) aparece logado, com nome e código, e Sair encerra a sessão dele', () => {
  const { w, erros } = pagina('index.html', {
    'ls-compradores-v1:cadastros': [{ id: 'CMP-9001', whatsapp: '(11) 90000-0000', d: { nome_completo: 'Caio Exemplo' } }],
    'ls-compradores-v1:sessao': { id: 'CMP-9001' }
  });
  const doc = w.document;
  const menu = doc.getElementById('conta');
  assert.equal(doc.getElementById('entrar').hidden, true);
  assert.match(menu.textContent, /Caio Exemplo/);
  assert.match(menu.textContent, /Comprador · CMP-9001/);
  const conta = w.LS.contaCadastro.atual();
  assert.equal(conta.area, 'app/dashboard/compradores/index.html#/c/CMP-9001/area');
  assert.equal(conta.cadastro, 'app/dashboard/compradores/index.html#/c/CMP-9001/conferir');
  assert.equal(conta.mensagens, 'app/dashboard/compradores/index.html#/c/CMP-9001/todas-mensagens');
  menu.querySelector('[data-act="sair"]').click();
  assert.equal(menu.hidden, true);
  assert.equal(doc.getElementById('entrar').hidden, false);
  assert.equal(w.localStorage.getItem('ls-compradores-v1:sessao'), null);
  assert.deepEqual(erros, []);
});

test('Home: vale para qualquer cadastro, inclusive conta criada sem cadastro enviado', () => {
  const { w } = pagina('index.html', {
    'ls-fotografos-v1:contas': { 'beto.exemplo@example.invalid': { h: 'x', erros: 0 } },
    'ls-fotografos-v1:sessao': { email: 'beto.exemplo@example.invalid' }
  });
  const menu = w.document.getElementById('conta');
  assert.equal(menu.hidden, false);
  assert.match(menu.textContent, /beto\.exemplo@example\.invalid/);
  assert.match(menu.textContent, /Fotógrafo/);
  assert.ok(menu.querySelector('[data-act="abrir-mensagens"]'), 'mensagens também para quem ainda não enviou o cadastro');
});

test('Captar imóvel: o menu da conta tem Mensagens / Notificações', () => {
  const { w } = pagina('app/captar-imovel/index.html', advogada);
  assert.match(w.document.querySelector('.topo .um [data-act="abrir-mensagens"]').textContent, /Mensagens \/ Notificações/);
});

test('Home: sessão com registro de outro e-mail ou sem conta não entra', () => {
  const { w } = pagina('index.html', {
    'ls-advogados-v2:cadastros': advogada['ls-advogados-v2:cadastros'],
    'ls-advogados-v2:sessao': { email: 'outra.pessoa@example.invalid', reg: 'ADV-9001' },
    'ls-corretores-v1:sessao': { email: 'sem.conta@example.invalid' }
  });
  assert.equal(w.document.getElementById('conta').hidden, true);
  assert.equal(w.document.getElementById('entrar').hidden, false);
});

// Área de trabalho única (19/12/2026): quem tem conta é levado à área da própria role; jsdom não navega, então o teste confere o destino.
const semNavegacao = erros => erros.filter(m => !/Not implemented: navigation/i.test(m));
test('Área de trabalho única: quem tem conta de cadastro vai para a área da própria role (#/area)', () => {
  const { w, erros } = pagina('app/area-trabalho/index.html', advogada);
  assert.ok(w.document.documentElement.dataset.areaDestino.endsWith('app/dashboard/advogados/index.html#/area'));
  assert.equal(w.document.querySelector('.area-acesso-moldura').textContent, '', 'logado não vê o cartão de acesso deslogado');
  assert.equal(w.document.querySelector('.lsm-carta'), null);
  assert.deepEqual(semNavegacao(erros), []);
  const corretor = pagina('app/area-trabalho/index.html', { 'ls-corretores-v1:contas': { 'c.exemplo@example.invalid': { h: 'x', erros: 0 } }, 'ls-corretores-v1:sessao': { email: 'c.exemplo@example.invalid' } });
  assert.ok(corretor.w.document.documentElement.dataset.areaDestino.endsWith('app/dashboard/corretores/index.html#/area'));
  assert.equal(corretor.w.document.querySelector('.lsm-carta'), null);
});

test('Área de trabalho: sem conta de cadastro, o título fica como antes', () => {
  const { w } = pagina('app/area-trabalho/index.html');
  assert.equal(w.document.querySelector('.topo .tit h1').textContent, 'Área de trabalho');
  assert.equal(w.document.querySelector('.topo .um'), null);
});

test('Área de trabalho única: sem conta mostra o cartão padrão de acesso; cada role mantém a rotina completa', () => {
  const { w, erros } = pagina('app/area-trabalho/index.html');
  const doc = w.document;
  assert.equal(doc.documentElement.dataset.areaDestino, undefined, 'sem conta não redireciona');
  assert.equal(doc.querySelector('.area-grade.rotina'), null, 'sem conta não mostra os cartões de Minha rotina');
  assert.equal(doc.querySelectorAll('.area-card').length, 0);
  const ROTINA = ['Agenda pessoal', 'CONTAS', 'Indicações', 'Reunião'];
  ROTINA.forEach(t => assert.ok(!doc.body.textContent.includes(t), 'sem conta não mostra ' + t));
  assert.ok(!doc.body.textContent.includes('Minha rotina'));
  const cartao = doc.querySelector('.area-acesso-moldura .lsmsg.lsm-carta');
  assert.ok(cartao, 'cartão padrão Love Sale');
  assert.match(cartao.querySelector('.lsm-carta-tit').textContent, /^Acesso à Área de Trabalho$/i);
  assert.ok(cartao.querySelector('.lsm-carta-traco'), 'traço vermelho curto do cartão');
  assert.match(
    cartao.querySelector('.lsm-carta-conteudo').textContent,
    /precisa estar logado ou criar uma conta para usar os serviços da Área de Trabalho/
  );
  const logo = cartao.querySelector('.lsm-carta-logo');
  assert.ok(logo);
  assert.match(logo.getAttribute('src'), /public\/assets\/logo-h\.png$/);
  assert.match(logo.getAttribute('alt'), /Love Sale/i);
  const entrar = [...cartao.querySelectorAll('a')].find(a => a.textContent.trim() === 'Entrar');
  assert.ok(entrar);
  assert.match(entrar.getAttribute('href'), /app\/login\/index\.html$/);
  const criar = cartao.querySelector('button[data-act="escolher-cadastro"]');
  assert.ok(criar);
  assert.equal(criar.textContent.trim(), 'Criar conta');
  const voltar = [...cartao.querySelectorAll('a')].find(a => /Voltar para a home/i.test(a.textContent));
  assert.ok(voltar);
  assert.match(voltar.getAttribute('href'), /\/index\.html$/);
  criar.click();
  const modal = doc.getElementById('modal');
  assert.equal(modal.hidden, false, 'Criar conta abre a escolha de cadastro do protótipo');
  assert.match(modal.textContent, /Escolha seu cadastro/i);
  assert.ok(modal.querySelector('.home-cadastros'));
  assert.deepEqual(semNavegacao(erros), []);
  // A área de cada role usa a mesma rotina (kit único) e a Captação só aparece para corretores e líderes.
  const titulos = el => [...el.querySelectorAll('.area-card strong')].map(s => s.textContent);
  for (const modulo of ['advogados', 'corretores', 'lideres', 'fotografos', 'investidores', 'correspondentes', 'locatarios', 'administradoras']) {
    const p = pagina('app/dashboard/' + modulo + '/index.html');
    const html = p.w.LS.ui.areaTrabalho({ usuario: 'Fulano', cargo: 'Cargo' });
    const raizHtml = p.w.document.createElement('div');
    raizHtml.innerHTML = html;
    assert.deepEqual(titulos(raizHtml.querySelector('.rotina')).slice(-5), [...ROTINA, 'MINHA CASA, MINHA VIDA'], modulo + ' tem a rotina completa');
    const captacao = raizHtml.querySelector('#area-captacao') !== null;
    assert.equal(captacao, ['corretores', 'lideres'].includes(modulo), modulo + ': captação só para corretores e líderes');
  }
});

test('Área de trabalho única: acesso #/area sem conta também mostra o cartão padrão de acesso', () => {
  const { w, erros } = pagina('app/area-trabalho/index.html', {}, '#/area');
  const doc = w.document;
  assert.equal(doc.documentElement.dataset.areaDestino, undefined);
  assert.ok(doc.querySelector('[data-area-acesso] .lsmsg.lsm-carta'));
  assert.equal(doc.querySelectorAll('.area-card').length, 0);
  assert.ok(!doc.body.textContent.includes('Agenda pessoal'));
  assert.ok(!doc.body.textContent.includes('Minha rotina'));
  assert.deepEqual(semNavegacao(erros), []);
});

test('modo protótipo: CPF, CNPJ e telefone aceitam quaisquer dígitos na quantidade oficial', () => {
  const { w } = pagina('app/area-trabalho/index.html');
  const v = w.LS.valido;
  assert.equal(w.LS.modoPrototipo, true);
  assert.equal(v.cpf('123.456.789-00'), true);
  assert.equal(v.cpf('111.111.111-11'), true);
  assert.equal(v.cpf('123.456.789-0'), false);
  assert.equal(v.cnpj('12.345.678/0001-00'), true);
  assert.equal(v.cnpj('12.345.678/0001-0'), false);
  assert.equal(v.tel('(00) 0000-0000'), true);
  assert.equal(v.tel('(01) 12345-6789'), true);
  assert.equal(v.tel('(11) 1234-567'), false);
  // As regras oficiais seguem guardadas para o sistema real.
  assert.equal(w.LS.validoOficial.cpf('123.456.789-00'), false);
  assert.equal(w.LS.validoOficial.cpf(w.LS.mascara('cpf', '52998224725')), true);
  assert.equal(w.LS.validoOficial.tel('(00) 0000-0000'), false);
});

test('Área de Corretores e Líderes: Clientes e negócios no início, Compradores com os botões de comprador e Locatários com os dele (01/01/2027)', () => {
  const contas = [['corretores', 'ls-corretores-v1', 'CRT-0001', ['MINHAS MENSAGENS', 'Compradores', 'Locatários']], ['lideres', 'ls-lideres-v1', 'LID-0001', ['MINHAS MENSAGENS', 'Compradores', 'Locatários', 'Equipe', 'Meus investidores']]];
  for (const [modulo, ns, reg, nomes] of contas) {
    const { w } = pagina('app/dashboard/' + modulo + '/index.html');
    const API = w.ApiCorretores && modulo === 'corretores' ? w.ApiCorretores : w.ApiLideres;
    w.LS.store(ns).gravar('sessao', { email: API.obter(reg).d.email, reg });
    const abrir = rota => {
      w.history.replaceState(null, '', '#/' + rota);
      w.LS.render();
      w.LS.fecharModal();
      return w.document.getElementById('app');
    };
    const secao = abrir('area').querySelector('.area-secao');
    assert.equal(secao.querySelector('h2').textContent, 'Clientes e negócios', modulo + ': primeira seção');
    assert.deepEqual([...secao.querySelectorAll('.area-card strong')].map(x => x.textContent), nomes);
    assert.ok(!w.document.querySelector('.rotina [data-v="todas-mensagens"]'), modulo + ': Minhas Mensagens não se repete em Minha rotina');
    assert.equal(w.document.querySelectorAll('.area-trabalho-pessoal #area-compradores').length, 0, 'os botões de comprador saíram da área');
    assert.deepEqual([...abrir('area-compradores').querySelectorAll('.area-card strong')].map(x => x.textContent),
      ['Grid de compradores', 'Convidar comprador', 'Quero lembrar']);
    // Os outros botões do líder estão em tests/minha-equipe.test.cjs.
    const cartoes = [...abrir('area-locatarios').querySelectorAll('.area-card')];
    assert.deepEqual(cartoes.map(x => x.querySelector('strong').textContent), ['Enviar link', 'Novo locatário']);
    assert.match(cartoes[1].getAttribute('href'), modulo === 'lideres' ? /locatarios\/index\.html#\/lider$/ : /locatarios\/index\.html#\/meus$/);
  }
});
