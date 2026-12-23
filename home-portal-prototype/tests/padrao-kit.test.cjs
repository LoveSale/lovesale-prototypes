/* Padrão do kit nos cadastros: regras dos botões na API, grade da ADM sem pulso e sem cinza, sem estilo solto,
   uma instrução por linha no que dá para conferir por texto, e todo recurso usado nos módulos explicado no Design Kit. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const catalogo = require('../lib/modulos.js');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const RAIZ = path.resolve(__dirname, '..');
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const CADASTROS = catalogo.lista.map(m => m.codigo);
const nomeApi = codigo => 'Api' + codigo[0].toUpperCase() + codigo.slice(1);

function abrir(t, rel, busca = '', antes = () => {}) {
  const html = ler(rel);
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel + busca, runScripts: 'outside-only' });
  const w = dom.window;
  t.after(() => w.close());
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  antes(w);
  for (const [, src, codigo] of html.matchAll(/<script(?: src="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)) {
    w.eval(src ? fs.readFileSync(path.resolve(RAIZ, path.dirname(rel), src), 'utf8') : codigo);
  }
  return w;
}

// Arquivos dos cadastros do catálogo, de Compradores e do starter.
function arquivosDosModulos() {
  const pastas = [...CADASTROS, 'compradores'].map(c => 'components/dashboard/' + c);
  const telas = pastas.flatMap(p => fs.readdirSync(path.join(RAIZ, p)).filter(f => f.endsWith('.js')).map(f => p + '/' + f));
  return [
    ...telas,
    ...CADASTROS.map(c => 'dashboard-adm/modulos/' + c + '.js'),
    ...CADASTROS.map(c => 'lib/api/' + c + '.js'),
    'lib/api/compradores.js',
    'dashboard-adm/compradores-adm.js',
    'starter-modulo/components/dashboard/exemplo/app.js',
    'starter-modulo/components/dashboard/exemplo/dados.js',
    'starter-modulo/dashboard-adm/modulos/exemplo.js',
    'starter-modulo/lib/api/exemplo.js'
  ];
}

test('grade da ADM: regra dos botões na API e nenhum botão com pulso ou cinza', async t => {
  const w = abrir(t, 'dashboard-adm/index.html', '', autenticarAdm);
  await tick();
  for (const codigo of CADASTROS) {
    const API = w[nomeApi(codigo)];
    assert.ok(Object.keys(API.bloqueio || {}).length, codigo + ': API.bloqueio');
    assert.ok(Object.keys(API.feito || {}).length, codigo + ': API.feito');
    const registros = API.lista();
    for (const [acao, regra] of Object.entries(API.bloqueio)) {
      for (const r of registros) assert.equal(typeof regra(r), 'string', codigo + ' · bloqueio.' + acao + ' · ' + r.id);
    }
    for (const rota of ['', ...registros.map(r => '/ficha/' + r.id)]) {
      w.location.hash = '#/' + codigo + rota;
      await tick();
      w.LS.render();
      assert.ok(w.document.querySelector('#app .gb'), codigo + rota + ': tem botões');
      assert.equal(w.document.querySelectorAll('#app .gb.proxima, #app .gb.off').length, 0, codigo + rota);
    }
  }
  for (const codigo of CADASTROS) assert.doesNotMatch(ler('dashboard-adm/modulos/' + codigo + '.js'), /\b(UI|ADM)\.gb\(/, codigo + ': use gbGrade');
});

test('módulos sem estilo solto, cor fora dos tokens, pop-up próprio ou alerta do navegador', () => {
  // Estilo no HTML só quando o valor depende do dado (largura de barra, número de colunas).
  const estiloFixo = /style="(?!width:\s*\d+%)[^"'+]*"/;
  for (const arquivo of arquivosDosModulos().filter(a => !/documentos-exemplo|portfolio/.test(a))) {
    const texto = ler(arquivo);
    assert.doesNotMatch(texto, estiloFixo, arquivo);
    assert.doesNotMatch(texto, /<dialog|\b(alert|confirm|prompt)\(['"`]/, arquivo);
    assert.doesNotMatch(texto, /(color|background|border)[^;\n]{0,20}#[0-9a-fA-F]{3,6}\b/, arquivo);
  }
});

test('Design Kit: toda função do kit usada nos módulos tem explicação', () => {
  const kit = ler('app/kit/index.html') + ler('app/kit/guias-cadastro.js') + ler('app/kit/paginas.js');
  const usos = arquivosDosModulos().map(ler).join('\n');
  const faltam = [];
  // Linha do tempo antiga: só Lojas, Visitas e a rota sem botão #/<módulo>/mensagens da ADM. Não ensinar em módulo novo.
  const RETIRADAS = ['mensagens'];
  const PREFIXO = { UI: '(?:UI|LS\\.ui)', LS: 'LS', C: '(?:C|LS\\.campos)' };
  for (const arquivo of fs.readdirSync(path.join(RAIZ, 'lib/kit')).filter(f => f.endsWith('.js'))) {
    for (const [, ns, nome] of ler('lib/kit/' + arquivo).matchAll(/^\s*(UI|LS|C)\.([a-zA-Z]\w*) = (?!LS|UI)/gm)) {
      const usada = new RegExp('\\b' + PREFIXO[ns] + '\\.' + nome + '\\b').test(usos);
      if (usada && !RETIRADAS.includes(nome) && !new RegExp('\\b' + nome + '\\b').test(kit)) faltam.push(arquivo + ' · ' + ns + '.' + nome);
    }
  }
  assert.deepEqual([...new Set(faltam)], [], 'Explique em app/kit/index.html ou em app/kit/guias-cadastro.js');
});

test('Design Kit: cada guia de cadastro abre na página própria e tem cartão em Guias do Armando', t => {
  const raiz = abrir(t, 'app/kit/index.html', '?secao=guias-armando');
  raiz.LS.render();
  const { ids } = raiz.GuiasCadastro;
  for (const id of ids) {
    assert.ok(raiz.document.querySelector('.vt-acesso a[href="index.html?secao=' + id + '"]'), id + ': botão');
    assert.equal(raiz.document.getElementById(id), null, id + ': só na página própria');
    const w = abrir(t, 'app/kit/index.html', '?secao=' + id);
    w.LS.render();
    assert.ok(w.document.querySelector('#' + id + ' ol.mp, #' + id + ' .gadv'), id + ': conteúdo');
  }
});

test('Design Kit: não mostra nem ensina peça retirada', () => {
  const paginas = ['app/kit/index.html', 'app/kit/guias-cadastro.js', 'app/kit/guias-telas.js', 'app/kit/guias-armando.js', 'app/kit/paginas.js', 'app/kit/guia-plugar-modulo.html', 'app/kit/guia-design-kit.html', 'app/kit/guia-dashboard-adm.html'];
  // Linha do tempo de mensagens, Minhas mensagens, balão guia, lista livre de bairros e classes apagadas.
  const retiradas = /UI\.mensagens\(|LS\.ui\.mensagens\(|telaMensagens|linha do tempo|Minhas mensagens|guiaResumo|guiaScroll|guia scroll|clica em \+ ADICIONAR|class="contadores|class="tagm|versão anterior/i;
  for (const rel of paginas) assert.doesNotMatch(ler(rel), retiradas, rel);
  assert.doesNotMatch(ler('starter-modulo/dashboard-adm/modulos/exemplo.js'), /telaMensagens/, 'starter');
  // Toda classe listada por módulo existe no CSS da ADM e é usada em alguma tela.
  const kit = ler('app/kit/index.html');
  const lista = kit.slice(kit.indexOf('const CLASSES_MODULO'), kit.indexOf('];', kit.indexOf('const CLASSES_MODULO')));
  const css = ler('dashboard-adm/estilo-adm.css');
  for (const [, classe] of lista.matchAll(/\.([a-z]+-[a-z-]+)/g)) if (!/^[a-z]+-$/.test(classe)) assert.ok(css.includes('.' + classe), classe);
});
