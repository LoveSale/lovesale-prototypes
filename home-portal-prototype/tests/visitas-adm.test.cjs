/* Visitas na ADM: GRID com as visitas e a conclusão da avaliação. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
function adm() {
  const rel = 'dashboard-adm/index.html';
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  autenticarAdm(dom.window);
  const w = dom.window;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return w;
}

test('GRID da ADM em Visitas mostra o andamento e as respostas da avaliação', t => {
  const w = adm();
  t.after(() => w.close());
  assert.ok(w.LS.modulos.obter('visitas'), 'visitas registrada no catálogo interno da ADM');
  assert.ok(w.ApiVisitas, 'API de visitas carregada na ADM');

  w.location.hash = '#/visitas';
  w.LS.render();
  let html = w.document.getElementById('app').innerHTML;
  assert.match(html, /VISITAS · AVALIAÇÕES \(ADM\)/);
  assert.match(html, /Acione Avaliar visita no módulo de mensagens/);

  // Agendar e concluir uma visita: o GRID passa a mostrar a conclusão e as respostas.
  const ret = w.ApiVisitas.acoes.avaliarVisita('V-0006', 'adm');
  assert.equal(ret.erro, undefined);
  w.ApiVisitas.acoes.relatorio('V-0003', { nota: 5, limpeza: 4, interesse: 'Fazer proposta',
    preco: 'Justo', decisor: 'Sim', gostou: ['Localização'] });

  w.LS.render();
  html = w.document.getElementById('app').innerHTML;
  assert.match(html, /Avaliação agendada/);
  assert.match(html, /Zap ao captador/);
  assert.match(html, /Nota do imóvel: 5/, 'respostas da avaliação aparecem na ADM');
  assert.match(html, /Fazer proposta/);
  assert.match(html, /#\/mensagens/, 'link para acionar avaliação no módulo de mensagens');

  // Aba "Concluídas" filtra só as avaliações respondidas.
  w.LS.acoes.aba({ dataset: { v: 'concluida' } });
  html = w.document.getElementById('app').innerHTML;
  assert.match(html, /V-0003/);
  assert.doesNotMatch(html, /V-0006/, 'agendada não aparece na aba de concluídas');
});

test('setor visitas-de-imoveis da ADM tem o link para Resultados das visitações', t => {
  const w = adm();
  t.after(() => w.close());
  w.location.hash = '#/setor/visitas-de-imoveis';
  w.LS.render();
  const html = w.document.getElementById('app').innerHTML;
  assert.match(html, /Resultados das visitações/);
  assert.match(html, /dashboard-adm\/index\.html#\/visitas/);
});
