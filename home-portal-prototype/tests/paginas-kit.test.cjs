// Design Kit dividido em páginas e padrão dos pop-ups (22/12/2026).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const KIT = 'app/kit/index.html';

function abrir(t, busca = '') {
  const html = ler(KIT);
  const dom = new JSDOM(html, { url: 'http://localhost/' + KIT + busca, runScripts: 'outside-only' });
  const w = dom.window;
  w.scrollTo = () => {};
  w.Element.prototype.scrollIntoView = () => {};
  for (const [, src, codigo] of html.matchAll(/<script(?: src="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)) {
    w.eval(src ? fs.readFileSync(path.resolve(RAIZ, 'app/kit', src), 'utf8') : codigo);
  }
  w.LS.render();
  t.after(() => w.close());
  return w;
}
const botoes = w => [...w.document.querySelectorAll('#modal .mpe .btn')].map(b => b.textContent + '|' + b.dataset.lado);

test('primeira página: Guias do Armando no início e um cartão por página de design', t => {
  const w = abrir(t);
  const secoes = [...w.document.querySelectorAll('.vt-sec')].map(s => s.id);
  assert.deepEqual(secoes, ['armando', 'design']);
  assert.ok(w.document.querySelector('#armando a[href="index.html?secao=guias-armando"]'));
  for (const p of w.PaginasKit.lista) assert.ok(w.document.querySelector('.vt-pagina a[href="index.html?secao=' + p.id + '"]'), p.id);
  assert.equal(w.document.querySelector('a[href*="docs.google.com"]'), null, 'documento só em Guias do Armando');
});

test('toda peça do Design Kit mora numa página de design ou num guia', t => {
  const w = abrir(t);
  const ids = [...ler(KIT).matchAll(/^\s+sec\('([\w-]+)'/gm)].map(m => m[1]);
  assert.ok(ids.length > 30);
  const guias = ['sessao', 'testes', 'contas-demo', 'codigo-inicio', 'mensagens-padrao', 'cidades-bairros', 'cadastro-basico', 'todas-mensagens', 'mensagens-chat', 'baloes'];
  for (const id of ids) assert.ok(w.PaginasKit.paginaDa(id) || guias.includes(id), id + ': ponha em app/kit/paginas.js');
  const usadas = w.PaginasKit.lista.flatMap(p => p.secoes.map(([id]) => id));
  assert.equal(new Set(usadas).size, usadas.length, 'peça em duas páginas');
});

test('cada página de design mostra todas as suas peças, e links antigos continuam abrindo', t => {
  const paginas = abrir(t).PaginasKit.lista;
  for (const p of paginas) {
    const w = abrir(t, '?secao=' + p.id);
    for (const [id] of p.secoes) assert.ok(w.document.getElementById(id), p.id + ' › ' + id);
    for (const a of w.document.querySelectorAll('.vt a[href^="index.html?secao="]')) assert.doesNotMatch(a.getAttribute('href'), /undefined/);
  }
  for (const [antigo, id] of [['#baloes', 'baloes'], ['?secao=popups', 'popups'], ['#servicos', 'armando-documentos'], ['?secao=grade', 'guia-botoes-grid']]) {
    assert.ok(abrir(t, antigo).document.getElementById(id), antigo);
  }
});

test('regras do design: prontas para copiar para o AGENTS.md', t => {
  const w = abrir(t, '?secao=regras');
  const texto = w.PaginasKit.regrasMarkdown();
  for (const p of w.PaginasKit.lista) {
    assert.ok(p.regras.length, p.id);
    for (const regra of p.regras) assert.ok(texto.includes('- ' + regra), regra);
  }
  assert.match(texto, /à ESQUERDA.*à DIREITA/);
});

test('pop-up: sair à esquerda e confirmar à direita, em qualquer ordem', t => {
  const w = abrir(t);
  const { LS } = w;
  let enviado = 0;
  LS.modal({ titulo: 'T', corpo: '', botoes: [{ txt: 'Enviar', cls: 'verde', fn: () => { enviado += 1; } }, { txt: 'Cancelar', cls: 'contorno' }] });
  assert.deepEqual(botoes(w), ['Cancelar|esquerda', 'Enviar|direita']);
  w.document.querySelector('#modal .mpe [data-lado="direita"]').click();
  assert.equal(enviado, 1, 'o clique segue ligado ao botão certo');
  LS.modal({ titulo: 'T', corpo: '', botoes: [{ txt: 'Consultar', cls: 'azul' }, { txt: 'Encaminhar', cls: 'contorno' }, { txt: '✖ Fechar', cls: 'contorno' }] });
  assert.deepEqual(botoes(w), ['✖ Fechar|esquerda', 'Encaminhar|direita', 'Consultar|direita']);
  LS.modal({ titulo: 'T', corpo: '' });
  assert.deepEqual(botoes(w), ['Fechar|direita'], 'um botão só');
  LS.confirmar({ titulo: 'T', texto: '', sim: 'Cancelar pedido', fn: () => {} });
  assert.deepEqual(botoes(w), ['Cancelar|esquerda', 'Cancelar pedido|direita']);
});

test('pop-up: o [X] é um só, desenhado por LS.botaoFechar', t => {
  const w = abrir(t);
  w.LS.modal({ titulo: 'T', corpo: '' });
  assert.equal(w.document.querySelectorAll('#modal .mhead .x[aria-label="Fechar"]').length, 1);
  for (const f of fs.readdirSync(path.join(RAIZ, 'lib/kit')).filter(n => n.endsWith('.js'))) {
    const soltos = [...ler('lib/kit/' + f).matchAll(/class="(?:x|lsm-x|v4-x|tut-x|gb-balao-x)"/g)].length;
    assert.equal(soltos, f === 'ls-cadastro.js' ? 1 : 0, f + ': use LS.botaoFechar'); // o aviso da área não é pop-up
  }
});

test('amostras iguais às telas reais: cartão do Login com 440 px e coração com o texto dentro do contorno', t => {
  const w = abrir(t, '?secao=login-padrao');
  assert.equal(w.document.querySelectorAll('.lp-previas .lp-card').length, 3);
  assert.equal(w.document.querySelector('.lp-previa-google').getAttribute('width'), '320', 'mesma largura pedida ao Google em app/login/login.js');
  assert.match(ler('app/login/login.js'), /width: 320/);
  assert.match(ler('styles/kit/componentes/boas-vindas.css'), /\.lp-previas \{[^}]*minmax\(min\(100%, 472px\), 1fr\)/);

  const area = new JSDOM(w.LS.ui.coracaoHTML({ titulo: 'Olá', texto: 'Uma linha.', codigo: '0009' })).window.document.querySelector('.cor-area');
  assert.equal(area.querySelector('.cor-borda').getAttribute('d'), area.querySelector('.cor-pontos').getAttribute('d'), 'pontilhado com o mesmo contorno');
  assert.doesNotMatch(area.innerHTML, /#[0-9a-f]{3,6}\b/i, 'cores só por token');
  assert.doesNotMatch(ler('styles/kit/componentes/coracao.css').match(/\.cor-txt \{[^}]*\}/)[0], /position: absolute/, 'o coração cresce com o texto');
});

test('pop-up: Cancelar, Fechar e Voltar sempre com contorno, nunca coloridos', () => {
  const pastas = ['lib/kit', 'components/dashboard', 'dashboard-adm'];
  for (const pasta of pastas) {
    for (const f of fs.readdirSync(path.join(RAIZ, pasta), { recursive: true }).filter(n => String(n).endsWith('.js'))) {
      assert.doesNotMatch(ler(path.join(pasta, String(f))), /txt: '(Cancelar|Fechar|Voltar)', cls: '(verm|verde|azul)'/, String(f));
    }
  }
  assert.doesNotMatch(ler('styles/kit/componentes/documentos.css'), /\.mpe \.btn\.contorno/, 'o contrato usa a cor padrão');
});

test('GRID: Abrir e Mais... têm cor fixa; o clique marca só o botão clicado (23/12/2026)', t => {
  const w = abrir(t, '?secao=grid-adm');
  const linha = () => [...w.document.querySelectorAll('table.gadv tbody tr')].find(tr => tr.querySelector('.gb.prim'));
  const pelo = txt => [...linha().querySelectorAll('.gb')].find(b => b.textContent.includes(txt));
  pelo('Zap').click();
  const conferir = quando => assert.deepEqual([...linha().querySelectorAll('.gb.feito')].map(b => b === pelo('Zap')), [true], quando);
  conferir('na hora do clique');
  w.LS.render();
  conferir('depois de redesenhar');
  pelo('Abrir').click();
  w.LS.render();
  conferir('Abrir não fica marcado');
  assert.doesNotMatch(w.LS.ui.gb({ ico: '📂', txt: 'Abrir', act: 'x', id: '1', prim: true, feito: true }), /feito/);
  const css = ler('styles/kit/componentes/grade.css');
  assert.ok(css.includes('.gb:hover:where(:not(.prim, .mais)):not(:disabled)'), 'o mouse não muda Abrir nem Mais...');
  assert.ok(css.includes('.gb.feito:where(:not(.prim, .mais))'));
});
