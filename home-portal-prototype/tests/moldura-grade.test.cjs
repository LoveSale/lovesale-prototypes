/* Grid dos módulos da ADM: "Mais..." refeito quando a largura muda depois do primeiro cálculo (29/12/2026).
   O jsdom não desenha a página: as larguras são simuladas aqui (tabela = 300 px + 90 px por botão à vista).
   Não substitui a conferência no navegador (abrir e recarregar em cada largura). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const codigo = ['components/modulos-adm/moldura-shim.js', 'dashboard-adm/moldura.js', 'components/modulos-adm/modulos-adm.js', 'components/modulos-adm/moldura-modulos.js']
  .map(rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')); // a ordem dos scripts na página
const espera = ms => new Promise(r => setTimeout(r, ms));

async function abrir(larguraInicial) {
  const linha = '<tr><td><div class="g-acoes">' + ['Ver', 'Editar', 'PDF', 'Histórico', 'Excluir'].map(t => '<button class="gb">' + t + '</button>').join('') + '</div></td></tr>';
  const dom = new JSDOM('<body data-moldura-setor="contratos-assinatura-digital"><div id="app"><div class="tabwrap" style="overflow-x:auto"><table><tbody>' + linha + linha + '</tbody></table></div></div></body>',
    { url: 'http://localhost/app/adm/contratos/index.html', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const estado = { largura: larguraInicial, contas: 0, avisar: null };
  const wrap = w.document.querySelector('.tabwrap');
  const tabela = w.document.querySelector('table');
  const larguraTabela = () => 300 + 90 * tabela.querySelectorAll('tr:first-child .g-acoes > .gb').length;
  tabela.getBoundingClientRect = () => ({ left: 0, right: larguraTabela(), width: larguraTabela(), top: 0, bottom: 0, height: 0 });
  wrap.getBoundingClientRect = () => ({ left: 0, right: estado.largura, width: estado.largura, top: 0, bottom: 0, height: 0 });
  Object.defineProperty(wrap, 'clientWidth', { get: () => estado.largura });
  Object.defineProperty(wrap, 'scrollWidth', { get: () => Math.max(estado.largura, larguraTabela()) });
  w.ResizeObserver = class {
    constructor(fn) { estado.avisar = () => { estado.contas++; fn([]); }; }
    observe() {}
    disconnect() {}
  };
  w.scrollTo = () => {};
  Object.defineProperty(w.document, 'currentScript', { configurable: true, get: () => ({ src: 'http://localhost/dashboard-adm/moldura.js' }) });
  codigo.forEach(c => w.eval(c));
  wrap.parentElement.append(w.document.createElement('p')); // redesenho do módulo
  tabela.querySelector('tbody').insertAdjacentHTML('beforeend', linha);
  await espera(60);
  return { w, estado, wrap, tabela, vistos: () => tabela.querySelectorAll('tr:first-child .g-acoes > .gb').length, corta: () => larguraTabela() - estado.largura };
}

test('a caixa estreita depois do primeiro cálculo: o grid é refeito sem redimensionar a janela', async () => {
  const p = await abrir(760);
  assert.equal(p.vistos(), 5, 'na largura inicial cabem todos');
  p.estado.largura = 700; // como no F5: 823 px no começo, 755 px depois
  assert.ok(p.corta() > 0);
  p.estado.avisar();
  assert.ok(p.corta() <= 0, 'nenhum botão cortado');
  assert.ok(p.tabela.querySelector('.gb.mais'), 'o que não cabe foi para o "Mais..."');
  p.estado.largura = 760;
  p.estado.avisar();
  assert.equal(p.vistos(), 5, 'voltou a caber');
  p.w.close();
});

test('sem mudança de largura, nada é refeito e o balão "Mais..." continua aberto', async () => {
  const p = await abrir(600);
  p.tabela.querySelector('.gb.mais').click();
  assert.ok(p.w.document.querySelector('.gb-balao'));
  p.estado.avisar();
  p.w.dispatchEvent(new p.w.Event('resize')); // no celular, a barra do navegador muda só a altura
  await espera(60);
  assert.ok(p.w.document.querySelector('.gb-balao'), 'balão aberto');
  p.w.close();
});

test('largura que vai e volta sozinha não vira laço sem fim', async () => {
  const p = await abrir(600);
  let refeitas = 0;
  const original = p.tabela.querySelectorAll.bind(p.tabela);
  p.tabela.querySelectorAll = s => { if (s === '.g-acoes') refeitas++; return original(s); };
  for (let i = 0; i < 40; i++) {
    p.estado.largura = i % 2 ? 600 : 585;
    p.estado.avisar();
  }
  assert.ok(refeitas > 0 && refeitas <= 8, 'refeitas ' + refeitas);
  p.w.close();
});
