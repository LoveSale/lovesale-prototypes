/* Ajustes pedidos pelo Roberto em 17/12/2026: botões sem piscar, uma conta por navegador, Cadastre-se no menu da Home,
   "Ver cadastro" com a ficha, Voltar como o do navegador e logo para a Home, Especialidades, VER TERMO e
   TODAS AS MENSAGENS como primeiro cartão do advogado. Dados fictícios. Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm, CHAVE } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = ms => new Promise(r => setTimeout(r, ms));
function pagina(rel, antes) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  if (antes) antes(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}

test('Uma conta por navegador: entrar num cadastro encerra a ADM e os outros cadastros', () => {
  const w = pagina('app/dashboard/advogados/index.html', autenticarAdm);
  const ls = w.localStorage;
  ls.setItem('ls-corretores-v1:sessao', JSON.stringify({ email: 'outro@example.invalid', reg: 'CRT-0001' }));
  assert.ok(ls.getItem(CHAVE), 'ADM logada antes');
  w.ApiAdvogados.st.gravar('sessao', { email: 'adv-105@example.invalid', reg: 'ADV-0105' });
  assert.equal(ls.getItem(CHAVE), null, 'ADM encerrada');
  assert.equal(ls.getItem('ls-corretores-v1:sessao'), null, 'outro cadastro encerrado');
  assert.equal(JSON.parse(ls.getItem('ls-conta-ativa-v1')).tipo, 'ls-advogados-v2');
  // Regravar a mesma conta (ex.: troca de código) não encerra nada.
  ls.setItem(CHAVE, 'x');
  w.ApiAdvogados.st.gravar('sessao', { email: 'adv-105@example.invalid', reg: 'ADV-0105', extra: 1 });
  assert.equal(ls.getItem(CHAVE), 'x');
  // Entrar na ADM encerra os cadastros.
  w.LS.contaUnica.entrouAdm();
  assert.equal(JSON.parse(ls.getItem('ls-advogados-v2:sessao')), null);
});

test('Uma conta por navegador: sessões duplicadas de antes ficam com a última conta que entrou', () => {
  const comAdm = pagina('dashboard-adm/index.html', w => {
    autenticarAdm(w);
    w.localStorage.setItem('ls-advogados-v2:sessao', JSON.stringify({ email: 'adv-105@example.invalid', reg: 'ADV-0105' }));
  });
  assert.ok(comAdm.localStorage.getItem(CHAVE), 'sem registro da última conta: fica a ADM');
  assert.equal(comAdm.localStorage.getItem('ls-advogados-v2:sessao'), null);
  const comUsuario = pagina('app/dashboard/advogados/index.html', w => {
    autenticarAdm(w);
    w.localStorage.setItem('ls-advogados-v2:sessao', JSON.stringify({ email: 'adv-105@example.invalid', reg: 'ADV-0105' }));
    w.localStorage.setItem('ls-conta-ativa-v1', JSON.stringify({ tipo: 'ls-advogados-v2', em: Date.now() }));
  });
  assert.equal(comUsuario.localStorage.getItem(CHAVE), null, 'o usuário entrou por último: a ADM sai');
  assert.ok(comUsuario.localStorage.getItem('ls-advogados-v2:sessao'));
});

test('Home: Cadastre-se no menu lateral, logo abaixo de Alugar; escolher um cadastro encerra a conta aberta', async () => {
  const html = ler('index.html');
  const alugar = html.indexOf('<span>Alugar</span>');
  const cadastre = html.indexOf('data-act="escolher-cadastro" aria-haspopup="dialog">\n            <span class="nav-icon">');
  const captar = html.indexOf('<span>Captar Imóvel</span>');
  assert.ok(alugar > 0 && cadastre > alugar && cadastre < captar, 'entre Alugar e Captar Imóvel');
  const w = pagina('index.html', autenticarAdm);
  w.document.querySelector('.landing-nav [data-act="escolher-cadastro"]').click();
  await espera(10);
  const link = w.document.querySelector('#modal a[data-cadastro-novo]');
  assert.ok(link, 'lista de cadastros aberta');
  assert.match(link.getAttribute('href'), /\?novo=1$/);
  link.addEventListener('click', ev => ev.preventDefault());
  link.click();
  assert.equal(w.localStorage.getItem(CHAVE), null, 'gestor deslogado ao escolher o cadastro');
});

test('Área de trabalho: "Ver cadastro" abre a ficha em todos os cadastros; TODAS AS MENSAGENS é o primeiro do advogado', async () => {
  const kit = ler('lib/kit/ls-cadastro.js');
  assert.match(kit, /verFicha \? 'ver-cadastro' : cadastro, verFicha \? 'Ver cadastro' : rotulo/);
  for (const m of ['administradoras', 'advogados', 'correspondentes', 'corretores', 'fotografos', 'investidores', 'lideres', 'locatarios']) {
    const w = pagina('app/dashboard/' + m + '/index.html');
    const mod = w.LS.modulos.obter(m);
    const st = w.LS.store(mod.ns);
    const api = w['Api' + m[0].toUpperCase() + m.slice(1)];
    const lista = api.lista();
    // Cadastro em análise (sem a carta de boas-vindas da aprovação na frente da tela).
    const r = (m === 'advogados' && api.obter('ADV-0109')) || lista.find(x => x.d?.email && !x.aprovado && !x.falta && !/recus|inativ|bloque|desat/i.test(x.status)) || lista.find(x => x.d?.email);
    assert.ok(r, 'exemplo em ' + m);
    st.gravar('sessao', { email: r.d.email, reg: r.id });
    w.LS.ir('ver-cadastro');
    await espera(10);
    w.LS.render();
    const ficha = w.document.querySelector('.ficha-cadastro');
    assert.ok(ficha, 'ficha em ' + m);
    assert.ok(ficha.querySelectorAll('.rs-bloco').length > 0, 'blocos em ' + m);
    assert.match(ficha.textContent, new RegExp(r.id));
    w.close();
  }
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0109').d.email, reg: 'ADV-0109' });
  w.LS.ir('area');
  await espera(10);
  const cartoes = [...w.document.querySelectorAll('.area-card')].map(c => c.dataset.v);
  const ocultas = w.ApiTodasMensagens.oculto;
  if (!ocultas) assert.equal(cartoes[0], 'todas-mensagens', 'TODAS AS MENSAGENS primeiro');
  assert.equal(cartoes.includes('todas-mensagens'), !ocultas, 'oculto por enquanto (Roberto, 17/12/2026)');
  assert.equal(cartoes[ocultas ? 0 : 1], 'ver-cadastro');
  assert.equal(w.document.querySelector('.area-card[data-v="ver-cadastro"] strong').textContent, 'Ver cadastro');
});

test('Cabeçalho: logo leva para a Home e o Voltar usa o voltar do navegador', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  w.LS.render();
  const logo = w.document.querySelector('.topo a.topo-marca');
  assert.ok(logo && /index\.html$/.test(logo.getAttribute('href')), 'logo com link para a Home');
  let voltou = 0;
  w.history.back = () => voltou++;
  Object.defineProperty(w.history, 'length', { value: 3, configurable: true });
  w.document.querySelector('a.topo-voltar').click();
  assert.equal(voltou, 1, 'Voltar chama history.back()');
  const css = ler('styles/kit/componentes/cabecalho.css');
  const linha = css.slice(css.indexOf('.topo-voltar-linha {'), css.indexOf('}', css.indexOf('.topo-voltar-linha {')));
  assert.doesNotMatch(linha, /transparent|backdrop-filter/, 'faixa do Voltar sem transparência');
});

test('Botões sem piscar: sem pulso e sem deslocamento no hover dos botões da grade', () => {
  const grade = ler('styles/kit/componentes/grade.css');
  const proxima = grade.slice(grade.indexOf('.gb.proxima {'), grade.indexOf('}', grade.indexOf('.gb.proxima {')));
  assert.doesNotMatch(proxima, /animation/);
  const hover = grade.slice(grade.indexOf('.gb:hover:not(:disabled) {'), grade.indexOf('}', grade.indexOf('.gb:hover:not(:disabled) {')));
  assert.doesNotMatch(hover, /transform/);
  assert.match(ler('styles/kit/componentes/cartoes.css'), /\.qcard:hover::before/);
  assert.doesNotMatch(ler('styles/kit/componentes/resumo.css'), /animation: rs-guia-pulso/);
});

test('Advogados: VER TERMO nos termos de uso e Especialidades com altura de 2 linhas', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const decl = w.AdvogadosDados.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).find(f => f.id === 'declaracoes');
  assert.match(decl.htmlOpcoes['Li e aceito os termos de uso da Rede Love Sale'], /VER TERMO/);
  assert.match(ler('components/dashboard/advogados/advogados.css'), /\.adv-espacar \.checks \.ck \{\s*min-height: 2\.8em;/);
});

test('Anexo em tela cheia sem sair da página: abre por cima, aumenta a foto e Esc fecha só a tela cheia', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const C = w.LS.campos;
  w.LS.modal({ titulo: 'Ver', corpo: C.previaArquivo('Comprovante de CPF', 'cpf.png', 'doc_cpf', true) });
  const botao = w.document.querySelector('#modal [data-act="anexo-tela-cheia"]');
  assert.ok(botao, 'botão Tela cheia no nome do arquivo');
  botao.click();
  const tela = w.document.getElementById('ls-tela-cheia');
  assert.ok(tela && tela.querySelector('.tela-cheia-corpo img'), 'foto em tela cheia');
  assert.equal(w.location.pathname.endsWith('advogados/index.html'), true, 'continua na mesma página');
  w.document.querySelector('[data-act="tela-cheia-mais"]').click();
  assert.equal(tela.querySelector('.tela-cheia-zoom').textContent, '125%');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(w.document.getElementById('ls-tela-cheia'), null, 'Esc fecha a tela cheia');
  assert.equal(w.document.getElementById('modal').hidden, false, 'a janela do anexo continua aberta');
});
