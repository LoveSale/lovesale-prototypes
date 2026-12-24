/* Botões ITBI e Lei do inquilinato da Home (22/12/2026). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const raiz = path.resolve(__dirname, '..');
const abertas = [];
test.after(() => abertas.forEach(w => w.close()));
function pagina(rel, fim = '') {
  const arquivo = path.join(raiz, rel);
  const html = fs.readFileSync(arquivo, 'utf8');
  const w = new JSDOM(html, { url: 'http://localhost/' + rel + fim, runScripts: 'outside-only' }).window;
  abertas.push(w);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const s of html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)) {
    if (!/^(\.\.\/)*prototipo\//.test(s[1])) w.eval(fs.readFileSync(path.resolve(path.dirname(arquivo), s[1]), 'utf8'));
  }
  return w;
}
const LEI = 'app/lei-inquilinato/index.html';
const digitar = (w, texto) => {
  const campo = w.document.getElementById('lei-busca');
  campo.value = texto;
  campo.dispatchEvent(new w.Event('input', { bubbles: true }));
};
const achados = w => [...w.document.querySelectorAll('.lei-achado h3')].map(h => h.textContent);

test('Home: ITBI abre a mensagem padrão, com o texto do catálogo e o número dela', () => {
  const w = pagina('index.html');
  w.document.querySelector('[data-ferramenta="itbi"]').click();
  const carta = w.document.querySelector('#modal .lsm-carta');
  assert.ok(carta);
  assert.equal(carta.querySelectorAll('.lsm-carta-quadro').length, 6);
  assert.match(carta.querySelector('.lsm-carta-exemplo').textContent, /R\$ 500\.000,00 × 3% = R\$ 15\.000,00/);
  assert.equal(carta.querySelector('.lsm-cod').textContent, 'CÓD ' + w.LS.mensagensPadrao.obter('itbi').codigo);
  assert.match(carta.querySelector('a.lsm-carta-btn').getAttribute('href'), /^app\/suporte\/index\.html/);
  carta.querySelector('.lsm-x').click();
  assert.equal(w.document.getElementById('modal').hidden, true);
  // Texto editado pela ADM aparece na próxima abertura.
  const m = w.LS.mensagensPadrao.obter('itbi');
  const banco = JSON.parse(w.localStorage.getItem('lovesale_previa_msgadm_dados_v1'));
  const { versoes } = banco.msgs[m.codigo];
  versoes.push({ versao: 2, em: '', por: 'ADM', motivo: 'Edição', dados: { ...versoes[0].dados, conteudo: versoes[0].dados.conteudo.replace('2% e 3%', '2% e 4%') } });
  w.localStorage.setItem('lovesale_previa_msgadm_dados_v1', JSON.stringify(banco));
  w.document.querySelector('[data-ferramenta="itbi"]').click();
  assert.match(w.document.getElementById('modal').textContent, /2% e 4%/);
});

test('Home: Lei do inquilinato leva à página da lei', () => {
  const link = pagina('index.html').document.querySelector('a[data-ferramenta="lei-inquilinato"]');
  assert.equal(link.getAttribute('href'), LEI);
  assert.ok(fs.existsSync(path.join(raiz, LEI)));
});

test('Lei: texto integral, na ordem, com os 10 artigos principais', () => {
  const w = pagina(LEI);
  const A = w.ApiLeiInquilinato;
  const esperados = Array.from({ length: 90 }, (_, i) => String(i + 1));
  esperados.splice(54, 0, '54-A');
  assert.deepEqual(Array.from(A.artigos, a => a.art), esperados);
  assert.deepEqual(Array.from(A.principais(), a => a.art), ['4', '9', '22', '23', '27', '37', '46', '47', '51', '59']);
  assert.equal(w.document.querySelectorAll('#lei-texto .lei-artigo').length, 91);
  assert.equal(w.document.querySelectorAll('.lei-atalho').length, 10);
});

test('Lei: a busca acha por palavra, jeito de falar, erro de digitação e número', () => {
  const B = pagina(LEI).ApiLeiInquilinato.buscar;
  const primeiro = { multa: '4', 'sair antes do prazo': '4', 'calção': '38', caucao: '38', fiadro: '40', 'reajuste do aluguel': '17', 'venda do imóvel': '27',
    airbnb: '48', 'uso próprio': '47', 'inquilino morreu': '11', 'art. 22': '22', 'artigo 54-a': '54-A', '30 meses': '46' };
  for (const [texto, art] of Object.entries(primeiro)) assert.equal(B(texto).artigos[0]?.art, art, texto);
  assert.equal(B('cachorro').artigos.length, 0);
  assert.equal(B('de').artigos.length, 0);
  assert.equal(B('multa xyzw').parcial, true);
});

test('Lei: resultado na tela, artigo completo, ver na lei e limpar', () => {
  const w = pagina(LEI);
  const d = w.document;
  digitar(w, 'despejo');
  assert.equal(d.getElementById('lei-inteira').hidden, true);
  assert.ok(achados(w).includes('Art. 59'));
  assert.ok(d.querySelector('.lei-achado mark'));
  assert.match(w.location.search, /busca=despejo/);
  const abrir = d.querySelector('[data-act="lei-abrir"][data-v="59"]');
  const cartao = abrir.closest('.lei-achado');
  abrir.click();
  assert.equal(cartao.querySelectorAll('.lei-linha').length, w.ApiLeiInquilinato.obter('59').linhas.length);
  d.querySelector('[data-act="lei-ir"][data-v="59"]').click();
  assert.equal(d.getElementById('lei-inteira').hidden, false);
  assert.equal(d.activeElement.id, 'art-59');
  digitar(w, '<img src=x onerror=alert(1)>');
  assert.equal(d.querySelector('#lei-resultado img'), null);
  d.getElementById('lei-limpar').click();
  assert.equal(d.getElementById('lei-resultado').hidden, true);
  assert.deepEqual(achados(pagina(LEI, '?busca=art%2022')), ['Art. 22']);
});

test('Só mensagem com título numerado ganha quadros: as outras continuam em parágrafos', () => {
  const { LS } = pagina('index.html');
  const com = [...LS.mensagensPadrao.lista()].filter(m => /lsm-carta-quadro/.test(LS.mensagemHTML({ titulo: m.titulo, texto: m.texto }))).map(m => m.id);
  assert.deepEqual(com, ['itbi']);
});
