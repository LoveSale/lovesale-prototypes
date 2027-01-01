/* Líderes · ajustes (22/12/2026): especializações em vendas e em locação com "Conheço muito | Conheço pouco",
   Potencial da sua equipe e quantidade escrita à mão. Dados fictícios. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));
function pagina() {
  const arquivo = path.join(raiz, 'app/dashboard/lideres/index.html');
  const html = fs.readFileSync(arquivo, 'utf8');
  const w = new JSDOM(html, { url: 'http://localhost/app/dashboard/lideres/index.html', runScripts: 'outside-only' }).window;
  abertas.push(w);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  return w;
}

test('Etapas: partes, títulos e campos pedidos', () => {
  const { LideresDados: D } = pagina();
  const secoes = D.etapas.flatMap(e => e.secoes.map(s => s.titulo));
  assert.ok(secoes.includes('PARTE 1 · ESPECIALIZAÇÕES EM VENDAS'));
  assert.ok(secoes.includes('PARTE 2 · EXPERIÊNCIAS EM LOCAÇÃO'));
  assert.ok(!secoes.some(t => /TAMANHO DA EQUIPE/.test(t)));
  const equipe = D.etapas.find(e => e.slug === 'equipe');
  assert.equal(equipe.nome, 'Equipe', 'o botão da etapa continua Equipe');
  assert.equal(equipe.titulo, 'Potencial da sua equipe');
  const campos = equipe.secoes.flatMap(s => s.campos);
  assert.ok(!campos.some(f => /Quantidade de corretores para supervisionar/.test(f.l)));
  const outra = campos.find(f => f.id === 'capacidade_supervisao_outra');
  assert.equal(outra.se({ capacidade_supervisao_opcao: D.SUPERVISAO_OUTRA }), true);
  assert.equal(outra.se({ capacidade_supervisao_opcao: '10' }), false);
  assert.ok(campos.some(f => /gostaria de falar um pouco mais/i.test(f.l)));
});

test('Quantidade escrita à mão vira o limite da equipe', () => {
  const w = pagina();
  const D = w.LideresDados;
  const limite = d => w.ApiLideres.capacidade({ d });
  assert.equal(limite({ capacidade_supervisao_opcao: '10' }), 10);
  assert.equal(limite({ capacidade_supervisao_opcao: D.SUPERVISAO_OUTRA, capacidade_supervisao_outra: 'uns 7 corretores' }), 7);
  assert.equal(limite({ capacidade_supervisao_opcao: D.SUPERVISAO_OUTRA, capacidade_supervisao_outra: 'uns 40 corretores' }), 10, 'nunca passa de 10 por líder');
  assert.ok(!limite({ capacidade_supervisao_opcao: D.SUPERVISAO_OUTRA, capacidade_supervisao_outra: 'muitos' }), 'sem número não há limite');
});
