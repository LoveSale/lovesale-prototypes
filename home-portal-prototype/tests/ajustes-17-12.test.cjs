/* Ajustes pedidos em 17/12/2026: botões sem piscar, uma conta por navegador, Cadastre-se no menu da Home,
   "Ver cadastro" com a ficha, Voltar como o do navegador e logo para a Home, Especialidades, VER TERMO e
   MINHAS MENSAGENS como primeiro cartão do advogado. Dados fictícios. Não substitui a conferência no navegador. */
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

test('Área de trabalho: "Ver cadastro" abre a ficha em todos os cadastros; MINHAS MENSAGENS é o primeiro do advogado', async () => {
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
    // Atalhos do alto (26/12/2026): cada etapa apontada existe e todo botão tem balão.
    const atalhos = [...ficha.querySelectorAll('.fc-acoes .gb')];
    // Locatários tem só o pedido e os termos (01/01/2027).
    assert.ok(atalhos.length >= (m === 'locatarios' ? 2 : 3), 'atalhos em ' + m);
    for (const b of atalhos.filter(x => x.dataset.act === 'ficha-secao')) assert.ok(w.document.getElementById('rs-bloco-' + b.dataset.v), m + ': ' + b.textContent);
    for (const b of atalhos) {
      const chave = b.dataset.act === 'ir' ? 'ir-' + b.dataset.v : b.dataset.act;
      assert.ok(w.LS.baloesTextos.areas[m].textos[chave], m + ': balão de ' + chave);
    }
    w.close();
  }
  const w = pagina('app/dashboard/advogados/index.html');
  const API = w.ApiAdvogados;
  API.st.gravar('sessao', { email: API.obter('ADV-0109').d.email, reg: 'ADV-0109' });
  w.LS.ir('area');
  await espera(10);
  const cartoes = [...w.document.querySelectorAll('.area-card')].map(c => c.dataset.v);
  const ocultas = w.ApiTodasMensagens.oculto;
  if (!ocultas) assert.equal(cartoes[0], 'todas-mensagens', 'MINHAS MENSAGENS primeiro');
  assert.equal(cartoes.includes('todas-mensagens'), !ocultas, 'oculto por enquanto (17/12/2026)');
  assert.equal(cartoes.at(-2), 'meus-suportes');
  assert.equal(cartoes.at(-1), 'suporte', 'SUPORTE por último, na seção própria (26/12/2026)');
  assert.equal(cartoes[ocultas ? 0 : 1], 'ver-cadastro');
  assert.equal(w.document.querySelector('.area-card[data-v="ver-cadastro"] strong').textContent, 'Ver cadastro');
});

test('Cabeçalho: logo leva à Home e o Voltar vai à tela anterior, uma por vez, até a Home', async () => {
  const w = pagina('app/dashboard/advogados/index.html');
  w.LS.render();
  const logo = w.document.querySelector('.topo a.topo-marca');
  assert.ok(logo && /index\.html$/.test(logo.getAttribute('href')), 'logo com link para a Home');
  // Voltar (26/12/2026): usa o caminho guardado pelo kit, não o voltar do navegador.
  let voltou = 0;
  w.history.back = () => voltou++;
  Object.defineProperty(w.history, 'length', { value: 3, configurable: true });
  const voltar = w.document.querySelector('a.topo-voltar');
  assert.equal(voltar.textContent.trim(), 'Voltar');
  assert.match(voltar.getAttribute('href'), /index\.html$/);
  assert.doesNotMatch(voltar.getAttribute('href'), /dashboard/);
  const { st, obter } = w.ApiAdvogados;
  st.gravar('sessao', { email: obter('ADV-0109').d.email, reg: 'ADV-0109' });
  const clicarVoltar = async () => {
    w.document.querySelector('a.topo-voltar').click();
    await espera(20);
  };
  w.sessionStorage.clear();
  for (const rota of ['area', 'ver-cadastro', 'suporte']) {
    w.LS.ir(rota);
    await espera(20);
  }
  await clicarVoltar();
  assert.equal(w.LS.rota(), 'ver-cadastro');
  await clicarVoltar();
  assert.equal(w.LS.rota(), 'area');
  assert.equal(w.document.querySelector('a.topo-voltar').href, w.LS.raiz + 'index.html');
  // Tela aberta direto, sem caminho guardado: passa pela Área de trabalho antes da Home.
  w.sessionStorage.clear();
  w.LS.ir('ver-cadastro');
  await espera(20);
  w.sessionStorage.clear();
  await clicarVoltar();
  assert.equal(w.LS.rota(), 'area');
  assert.equal(voltou, 0, 'não usa o voltar do navegador');
  const topoInterno = w.document.createElement('div');
  topoInterno.innerHTML = w.LS.ui.topo({ titulo: 'Guia', voltar: '#/pedidos' });
  const voltarInterno = topoInterno.querySelector('.topo-voltar');
  assert.equal(voltarInterno.textContent, 'Voltar');
  assert.equal(voltarInterno.getAttribute('href'), '#/pedidos');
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

test('Anexos no padrão de Advogados em todos os cadastros: 1 por linha e borda vermelha quando falta anexar', () => {
  const w = pagina('app/dashboard/corretores/index.html');
  const C = w.LS.campos;
  const campo = { id: 'doc_teste', l: 'CPF ou CNH', tipo: 'upload', camera: true };
  const sem = C.secao({ titulo: 'DOCUMENTOS', campos: [campo] }, {}, { doc_teste: 'Anexe o arquivo.' });
  const caixa = w.document.createElement('div');
  caixa.innerHTML = sem;
  const item = caixa.querySelector('.campo-up.fot-doc-item');
  assert.ok(item, 'linha no padrão de Advogados');
  assert.ok(item.classList.contains('campo-cheio'), 'um por linha');
  assert.ok(item.classList.contains('tem-erro'), 'item que faltou anexar marcado');
  assert.match(item.textContent, /Pendente/);
  assert.ok(item.querySelector('[data-act="up-anexar"]') && item.querySelector('[data-act="up-fotografar"]'));
  caixa.innerHTML = C.secao({ titulo: 'DOCUMENTOS', campos: [campo] }, { doc_teste: 'cpf.png' }, {});
  assert.match(caixa.textContent, /✓ Anexado/);
  assert.ok(caixa.querySelector('[data-act="up-ver"]') && caixa.querySelector('[data-act="up-remover"]'));
  const css = ler('styles/kit/componentes/documentos.css');
  assert.match(css, /\.fot-doc-item\.tem-erro \{\s*border: 2px solid var\(--ls-vermelho\);/);
});

test('Corretores: Documentos sem anexo não avança nem abre o aviso da Formação (bug relatado em 17/12/2026)', () => {
  const app = ler('components/dashboard/corretores/app.js');
  assert.match(app, /if \(D\.etapas\[i\]\.slug === 'documentos'\) V\.docsFaltando\(R\.d\)\.forEach\(k => \(R\.erros\[k\] = 'Anexe o arquivo\.'\)\);/);
  const avancar = app.slice(app.indexOf("LS.acao('avancar'"), app.indexOf("LS.acao('cr-enviar-cadastro'"));
  assert.ok(avancar.indexOf('docsFaltando') < avancar.indexOf('abrirNovo(i + 1)'), 'confere os documentos antes de abrir a próxima etapa');
  assert.doesNotMatch(ler('components/dashboard/corretores/dados.js'), /Pode avançar sem todos/);
});

test('Mensagens dos cadastros: sem "Att: Equipe Love Sale" e protocolo embaixo da logo', () => {
  const w = pagina('app/dashboard/advogados/index.html');
  const caixa = w.document.createElement('div');
  caixa.innerHTML = w.LS.mensagemHTML({ titulo: 'Parabéns!', texto: 'Recebemos o seu cadastro.', destaque: 'CADASTRO ENVIADO · Protocolo ADV-0127', codigo: 'ADV-0127' });
  assert.doesNotMatch(caixa.textContent, /Att: Equipe Love Sale/);
  const logo = caixa.querySelector('.lsm-carta-logo');
  const protocolo = caixa.querySelector('.lsm-carta-destaque');
  assert.match(protocolo.textContent, /Protocolo ADV-0127/);
  assert.ok(logo.compareDocumentPosition(protocolo) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'protocolo depois da logo');
  // Destaque que é mensagem (não protocolo) continua em cima, antes do botão e da logo.
  caixa.innerHTML = w.LS.mensagemHTML({ titulo: 'Recebemos seu cadastro', texto: 'Olá!', destaque: 'A equipe Love Sale vai conferir sua OAB e avisar sobre o protocolo.', codigo: 'LS-0102' });
  const msg = caixa.querySelector('.lsm-carta-destaque');
  assert.ok(msg.compareDocumentPosition(caixa.querySelector('.lsm-carta-btn')) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'mensagem antes do botão');
  assert.ok(!msg.classList.contains('lsm-carta-protocolo'));
});

test('Padronização com Advogados (17/12/2026): Fotografar, asterisco, 2 linhas, balões e Administradoras', async () => {
  // Fotografar em todos os documentos de Administradoras e nos anexos de Correspondentes.
  const admi = pagina('app/dashboard/administradoras/index.html');
  const docsAdmi = admi.AdministradorasDados.perfil.flatMap(p => p.secoes.flatMap(s => s.campos)).filter(f => f.tipo === 'upload');
  assert.ok(docsAdmi.length >= 8 && docsAdmi.every(f => f.camera), 'Fotografar nos documentos de Administradoras');
  const cor = pagina('app/dashboard/correspondentes/index.html');
  assert.ok(cor.CorrespondentesDados.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).filter(f => f.tipo === 'upload').every(f => f.camera));
  // Asterisco nos documentos obrigatórios de Corretores (req: false + docObrig).
  const crt = pagina('app/dashboard/corretores/index.html');
  const caixa = crt.document.createElement('div');
  caixa.innerHTML = crt.LS.campos.secao({ titulo: 'D', campos: [{ id: 'doc_x', l: 'CPF ou CNH', tipo: 'upload', req: false, docObrig: true }] }, {}, {});
  assert.ok(caixa.querySelector('.fot-doc-item .ast'), 'asterisco no documento obrigatório');
  // Listas de marcar com várias colunas: altura de 2 linhas.
  caixa.innerHTML = crt.LS.campos.secao({ titulo: 'C', campos: [{ id: 'cx', l: 'Marque', tipo: 'checks', opcoes: ['A', 'B'], colunas: 2 }] }, {}, {});
  assert.ok(caixa.querySelector('.checks.colunas'));
  assert.match(ler('styles/kit/componentes/formulario.css'), /\.checks\.colunas \.ck \{\s*min-height: 2\.8em;/);
  // Balões padrão das etapas do progresso e das opções.
  assert.match(crt.LS.baloes.texto('etapa-3'), /Abre esta etapa/);
  assert.match(crt.LS.baloes.texto('op-estado-civil'), /Escolhe esta opção/);
  // Administradoras: e-mail/WhatsApp repetido na rede é barrado na etapa do responsável.
  const API = admi.ApiAdministradoras;
  const outro = admi.LS.store('ls-advogados-v2');
  outro.gravar('cadastros', [{ id: 'ADV-9999', d: { email: 'repetido@example.invalid', celular: '(13) 98888-7777' } }]);
  assert.ok(API.errosContato({ email: 'repetido@example.invalid', whatsapp: '(13) 98888-7777' }).email, 'e-mail repetido');
  assert.match(ler('components/dashboard/administradoras/app.js'), /API\.verificarContato\(R\.d, meu\(\)\?\.id\) : API\.errosContato\(R\.d, meu\(\)\?\.id\)/);
  // Administradoras aprovada: menu da conta com Meus dados.
  const ativa = API.lista().find(x => x.status === 'ativa');
  API.st.gravar('sessao', { email: ativa.d.email, reg: ativa.id });
  admi.LS.ir('area');
  await espera(20);
  assert.ok(admi.document.querySelector('[data-v="meus-dados"]'), 'Meus dados no menu e na área');
  admi.LS.ir('meus-dados');
  await espera(20);
  assert.ok(admi.document.querySelector('.ficha-cadastro'), 'Meus dados abre a ficha');
});
