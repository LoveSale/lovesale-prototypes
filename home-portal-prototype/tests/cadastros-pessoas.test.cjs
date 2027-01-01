/* Cadastros de pessoas (16/12/2026): termos com "· VER TERMO" catalogados no Controle de Termos,
   preços de Fotógrafos por quantidade de dormitórios, fontes 20% maiores e ordem das grades da ADM.
   Dados fictícios (@example.invalid). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { autenticarAdm } = require('./sessao-fixture.cjs');

const raiz = path.resolve(__dirname, '..');
const ler = rel => fs.readFileSync(path.join(raiz, rel), 'utf8');
const espera = () => new Promise(resolve => setTimeout(resolve, 20));
const CADASTROS = ['administradoras', 'advogados', 'correspondentes', 'corretores', 'despachantes', 'escreventes', 'fotografos', 'investidores', 'lideres', 'locatarios'];

// Abre a página e roda os scripts locais na ordem do HTML (localStorage opcional).
function pagina(rel, armazenado = {}) {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/' + rel, runScripts: 'outside-only' });
  for (const [chave, valor] of Object.entries(armazenado)) dom.window.localStorage.setItem(chave, valor);
  autenticarAdm(dom.window);
  dom.window.scrollTo = () => {};
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    dom.window.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return dom.window;
}

test('fontes 8% maiores nas telas de cadastro (20% de 16/12, menos 10% em 17/12)', () => {
  for (const m of CADASTROS) assert.match(ler('app/dashboard/' + m + '/index.html'), /<body [^>]*data-escala-cadastro/, m);
  const tokens = ler('styles/kit/tokens.css');
  assert.match(tokens, /\[data-escala-cadastro\]\{[^}]*--ls-fonte-corpo:15.12px/);
  assert.match(tokens, /\[data-escala-cadastro\]\{[^}]*--ls-texto-m:var\(--ls-fonte-corpo\)/);
});

test('Fotógrafos: preços para 1, 2 e 3 dormitórios e linha opcional de (X) dormitórios', async () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  const P = w.FotografosPrecos;
  assert.deepEqual([...P.CATEGORIAS.map(c => c[1])], ['Kitnets, salas livings e studios', 'Imóveis com 1 dormitório',
    'Imóveis com 2 dormitórios', 'Imóveis com 3 dormitórios', 'Imóvel com (X) dormitórios']);
  const d = { servicos: ['Fotografia'] };
  P.preencher(d);
  assert.equal(P.erro(d), '', 'a linha (X) é opcional');
  assert.equal(P.texto(d).length, 4);
  const x = d.precos_categorias.find(l => l.tipo === 'dx');
  x.quartos = '5';
  assert.match(P.erro(d), /Preencha os preços/, 'com a quantidade escolhida, os preços ficam obrigatórios');
  x.fotos = 'R$ 900,00';
  assert.equal(P.erro(d), '');
  assert.match(P.texto(d).at(-1), /Imóvel com 5 dormitórios: Fotos: R\$ 900,00 por imóvel/);
});

test('termos com "· VER TERMO", catálogo no Controle de Termos e texto editado lá', async () => {
  const w = pagina('app/dashboard/fotografos/index.html');
  await espera();
  // Rótulo sem link no texto: o link fica só em VER TERMO.
  const rotulo = w.LS.termos.rotulo('Li e aceito o Termo de Uso do Módulo Fotógrafos', 'fotografos', 'uso', { act: 'ver-termo', v: 'uso' });
  assert.match(rotulo, /^Li e aceito o Termo de Uso do Módulo Fotógrafos · <button[^>]*>VER TERMO<\/button>$/);
  // Fila do catálogo com os termos registrados pelo cadastro.
  const fila = JSON.parse(w.localStorage.getItem('lovesale_termos_entrada_v1'));
  const uso = fila.find(t => t.origem === 'cadastro:fotografos:uso');
  assert.ok(uso, 'termo de uso na fila');
  assert.equal(uso.modulo, 'Cadastros');
  assert.match(uso.titulo, /^Fotógrafos · Termo de Uso do Módulo Fotógrafos$/);
  assert.ok(uso.conteudo.length > 20);
  assert.deepEqual(uso.destinatarios, ['Fotógrafo']);

  // O módulo Controle de Termos junta a fila: cada termo vira um registro editável, sem repetir.
  const termos = new JSDOM('<!doctype html><body><div id="toast"></div></body>', { url: 'http://localhost/', runScripts: 'outside-only' }).window;
  termos.localStorage.setItem('lovesale_termos_entrada_v1', JSON.stringify(fila));
  const base = 'const agoraTxt = () => "16/12/2026 10:00"; const hojeTxt = () => "16/12/2026"; const toast = () => {};\n';
  const codigo = ['app/adm/termos/js/1-dados.js', 'app/adm/termos/js/3-armazenamento.js'].map(ler).join('\n');
  termos.eval(base + codigo + '\nwindow.__DB = DB; window.__carregar = carregarDB;');
  const registros = Object.values(termos.__DB.termos).filter(t => t.origem === 'cadastro:fotografos:uso');
  assert.equal(registros.length, 1);
  assert.equal(registros[0].versoes[0].dados.modulo, 'Cadastros');
  const total = Object.keys(termos.__DB.termos).length;
  assert.equal(Object.keys(termos.__carregar().termos).length, total, 'abrir de novo não duplica');

  // Termo editado no Controle de Termos (versão 2): VER TERMO no cadastro mostra o texto editado.
  const banco = termos.__DB;
  const reg = Object.values(banco.termos).find(t => t.origem === 'cadastro:fotografos:uso');
  reg.versoes.push({ versao: 2, em: '16/12/2026 11:00', por: 'Armando', motivo: 'Edição',
    dados: { ...reg.versoes[0].dados, conteudo: 'TEXTO EDITADO NO CONTROLE DE TERMOS\n**Cláusula** de teste.' } });
  w.localStorage.setItem('lovesale_previa_termos_dados_v1', JSON.stringify(banco));
  assert.equal(w.LS.termos.editado('fotografos', 'uso'), true);
  w.document.body.insertAdjacentHTML('beforeend', '<div id="teste-termo">' + rotulo + '</div>');
  w.document.querySelector('#teste-termo [data-termo]').click();
  const modal = w.document.getElementById('modal');
  assert.match(modal.textContent, /TEXTO EDITADO NO CONTROLE DE TERMOS/);
  assert.ok(modal.querySelector('b'), 'negrito do Controle de Termos');
});

test('ADM: grades agrupadas por status, na ordem do fluxo, e FIFO dentro do status', () => {
  const w = pagina('dashboard-adm/index.html');
  const lista = [
    { id: 'X-0003', status: 'B' },
    { id: 'X-0001', status: 'C' },
    { id: 'X-0002', status: 'A' },
    { id: 'X-0004', status: 'A' },
    { id: 'X-0005', status: 'R' }
  ];
  const grupo = r => (r.status === 'R' ? 'recusados' : r.status === 'C' ? 'cadastrados' : 'pendentes');
  const ordem = [...w.LS.adm.ordenarCadastros(lista, { grupo, status: ['A', 'B', 'C', 'R'] }).map(r => r.id)];
  assert.deepEqual(ordem, ['X-0002', 'X-0004', 'X-0003', 'X-0001', 'X-0005']);
});

test('balões dos botões nos nove cadastros, com edição pelo menu Testes', () => {
  const textos = require('../lib/baloes-textos.js');
  for (const m of CADASTROS) {
    const html = ler('app/dashboard/' + m + '/index.html');
    assert.ok(textos.areas[m] && textos.areas[m].travado === false, 'área ' + m);
    // Locatários não tem etapas (01/01/2027): o botão é Enviar cadastro.
    assert.ok(textos.areas[m].textos[m === 'locatarios' ? 'loc-enviar' : 'avancar'], 'texto de Avançar em ' + m);
    const ordem = ['ls-api.js', 'baloes-textos.js', 'ls-baloes.js', 'edicao-baloes.js', 'botao-testes.js'].map(s => html.indexOf(s));
    assert.ok(ordem.every((pos, i) => pos > 0 && (i === 0 || pos > ordem[i - 1])), 'ordem dos scripts em ' + m);
  }
  const w = pagina('app/dashboard/advogados/index.html');
  assert.equal(w.LS.baloes.area, 'advogados');
  assert.match(w.LS.baloes.texto('avancar'), /próxima/);
  assert.ok(w.LS.edicaoBaloes, 'menu Testes ganha Editar balões');
  const kit = ler('app/kit/index.html');
  assert.match(kit, /sec\('baloes', 'Balões dos botões e edição de balões'/);
  assert.match(ler('app/kit/guias-armando.js'), /guia\('baloes'\)/, 'cartão em Guias do Armando');
});

test('FIFO pela data de cadastro e termos de Administradoras no catálogo (17/12/2026)', async () => {
  const w = pagina('dashboard-adm/index.html');
  const lista = [
    { id: 'X-0006', status: 'A', criado: '05/12/2026' },
    { id: 'X-0007', status: 'A', criado: '04/12/2026' },
    { id: 'X-0008', status: 'A', criado: '03/12/2026 10:00' }
  ];
  assert.deepEqual([...w.LS.adm.ordenarCadastros(lista, { grupo: () => 'pendentes' }).map(r => r.id)], ['X-0008', 'X-0007', 'X-0006']);
  await espera();
  const fila = JSON.parse(w.localStorage.getItem('lovesale_termos_entrada_v1'));
  for (const chave of ['lgpd', 'rede', 'parceria', 'final']) {
    assert.ok(fila.some(t => t.origem === 'cadastro:administradoras:' + chave), 'administradoras ' + chave);
  }
  // Compradores (job v11, 20/12/2026) também registra LGPD e Declaração na mesma fila do Controle de Termos.
  assert.equal(new Set(fila.map(t => t.origem.split(':')[1])).size, 12, 'os dez cadastros, Compradores e Colaboradores no catálogo');
});

test('VER TERMO preenche [razao_social] e [cnpj] com os dados da tela, como o formulário (17/12/2026)', () => {
  const w = pagina('app/dashboard/administradoras/index.html');
  w.LS.termos.registrar('administradoras', 'teste-campos', { titulo: 'Termo de teste', texto: 'Declaro pela [razao_social], CNPJ [cnpj], e [outro].' });
  w.LS.termos.dados('administradoras', () => ({ razao_social: 'Empresa Fictícia Ltda', cnpj: '12.345.678/0001-00' }));
  w.document.body.insertAdjacentHTML('beforeend', '<div id="t-campos">' + w.LS.termos.rotulo('Li e concordo', 'administradoras', 'teste-campos') + '</div>');
  w.document.querySelector('#t-campos [data-termo]').click();
  const texto = w.document.getElementById('modal').textContent;
  assert.match(texto, /Declaro pela Empresa Fictícia Ltda, CNPJ 12\.345\.678\/0001-00, e \[outro\]\./);
});

test('balões na ADM: Editar balões no menu Testes das grades e fichas dos cadastros (17/12/2026)', () => {
  const textos = require('../lib/baloes-textos.js');
  assert.ok(textos.areas.adm && textos.areas.adm.travado === false, 'área adm');
  assert.ok(textos.areas.adm.textos['adv-zap'] && textos.areas.adm.textos['adv-gerar-contrato']);
  const html = ler('dashboard-adm/index.html');
  const ordem = ['ls-api.js', 'baloes-textos.js', 'ls-baloes.js', 'edicao-baloes.js', 'botao-testes.js'].map(s => html.indexOf(s));
  assert.ok(ordem.every((pos, i) => pos > 0 && (i === 0 || pos > ordem[i - 1])), 'ordem dos scripts na ADM');
  const w = pagina('dashboard-adm/index.html');
  assert.equal(w.LS.baloes.area, 'adm');
  assert.ok(w.LS.edicaoBaloes, 'menu Testes ganha Editar balões na ADM');
});
