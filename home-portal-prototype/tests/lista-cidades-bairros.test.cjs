/* Lista de escolher vários (cidades e bairros) · padrão do kit para todos os cadastros (Roberto, 22/12/2026). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const LISTAS = {
  corretores: ['bairros_desejados', 'bairros_desejados_2', 'bairros_desejados_3'],
  locatarios: ['bairros_busca'],
  lideres: ['bairros_atuacao'],
  compradores: ['cidades_interesse', 'bairros'],
  correspondentes: ['cidades_atuacao'],
  fotografos: ['cidades_atuacao'],
  administradoras: ['cidades_atuacao'],
  advogados: ['comarcas'],
  investidores: ['cidades_investimento', 'cidades_compra']
};
const DADOS = {
  corretores: 'CorretoresDados', locatarios: 'LocatariosDados', lideres: 'LideresDados', compradores: 'CompradoresDados', correspondentes: 'CorrespondentesDados',
  fotografos: 'FotografosDados', administradoras: 'AdministradorasDados', advogados: 'AdvogadosDados', investidores: 'InvestidoresDados'
};
const abrir = arquivo => {
  const html = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');
  const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, ''), {
    url: 'http://localhost/' + arquivo, runScripts: 'outside-only', pretendToBeVisual: true
  });
  dom.window.scrollTo = () => {};
  dom.window.fetch = async () => ({ ok: false });
  for (const [, src] of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g))
    dom.window.eval(fs.readFileSync(path.resolve(RAIZ, path.dirname(arquivo), src.split('?')[0]), 'utf8'));
  return dom.window;
};
const camposDe = D => {
  const achados = [];
  const andar = x => {
    if (!x || typeof x !== 'object' || achados.includes(x)) return;
    if (Array.isArray(x)) return x.forEach(andar);
    if (x.id && x.l !== undefined && x.tipo) achados.push(x);
    if (x.secoes) andar(x.secoes);
    if (x.campos) andar(x.campos);
  };
  Object.values(D).forEach(v => (Array.isArray(v) ? andar(v) : v && typeof v === 'object' && Object.values(v).forEach(andar)));
  return achados;
};

for (const [modulo, ids] of Object.entries(LISTAS))
  test(modulo + ': cidades e bairros usam a lista do kit, com busca e várias escolhas', () => {
    const w = abrir('app/dashboard/' + modulo + '/index.html');
    const campos = camposDe(w[DADOS[modulo]]);
    const C = w.LS.campos;
    for (const id of ids) {
      const f = campos.find(x => x.id === id);
      assert.ok(f, id);
      const d = { cidade_desejada: 'Santos', cidade_desejada_2: 'Santos', cidade_desejada_3: 'Santos', cidade_busca: 'Santos', cidade_atuacao: 'Santos', cidades_interesse: '', estado_atuacao: 'SP' };
      const html = C.html({ ...f, se: null }, d, {});
      assert.match(html, /campo-lista/, id + ' desenhado como lista');
      assert.match(html, /Escolha uma? ou mais/, id);
      assert.ok(f.livre || C.ops(f, d).length > 7, id + ' tem opções');
    }
    // Nenhum campo de cidade ou bairro com vírgula para digitar, nem cidade de texto solto (fora endereço de Lojas).
    const soltos = campos.filter(f => ['texto', 'area'].includes(f.tipo) && !f.lista && /cidade/i.test(f.l) && !/^cidades_(outra|compra_outras)$/.test(f.id) && f.tipo === 'texto' && !f.travado);
    assert.deepEqual(soltos.map(f => f.id), []);
    w.close();
  });

test('kit: marca vários sem fechar, limita, tira pela ficha, adiciona o que falta e guarda texto com vírgula', () => {
  const w = abrir('starter-modulo/app/dashboard/exemplo/index.html');
  const { LS } = w,
    C = LS.campos,
    doc = w.document;
  const f = { id: 'b', l: 'Bairros', tipo: 'texto', lista: true, item: 'bairro', max: 2, livre: true, opcoes: ['Gonzaga', 'Embaré', 'Centro'] };
  const d = {};
  const caixa = doc.body.appendChild(doc.createElement('div'));
  const desenhar = () => (caixa.innerHTML = C.html(f, d, C.validar([f], d)));
  C.definir([f]);
  C.ligar(() => d, (id, redesenhar) => redesenhar && desenhar());
  desenhar();
  const clicar = s => caixa.querySelector(s).click();
  assert.match(caixa.textContent, /Escolha pelo menos um bairro/);
  clicar('[data-act="dd"]');
  clicar('[data-v="Embaré"]');
  assert.ok(caixa.querySelector('.dd-lista'), 'continua aberta');
  clicar('[data-act="dd-varias"][data-v="Gonzaga"]');
  assert.equal(d.b, 'Embaré, Gonzaga');
  clicar('[data-act="dd-varias"][data-v="Centro"]');
  assert.equal(d.b, 'Embaré, Gonzaga', 'limite respeitado');
  clicar('[data-act="dd-tirar"][data-v="Embaré"]');
  clicar('[data-act="dd"]');
  const busca = caixa.querySelector('[data-dd-busca]');
  busca.value = 'vila nova';
  busca.dispatchEvent(new w.Event('input', { bubbles: true }));
  clicar('.dd-novo');
  assert.equal(d.b, 'Gonzaga, vila nova');
  busca.value = '';
  clicar('.dd-pe [data-act="dd"]');
  assert.equal(caixa.querySelector('.dd-lista'), null, 'Pronto fecha');
  assert.equal(C.validar([f], { b: 'A; B; C' }).b, 'Escolha no máximo 2.');
  w.close();
});
