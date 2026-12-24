/* Seção VÍDEOS da etapa de fotos, igual em todos os tipos de imóvel. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar } = require('./captacao-fixture.cjs');

const TIPOS = {
  lojas: { api: 'ApiLojas', salvar: 'lj-salvar', editar: 'lj-editar-etapa' },
  terrenos: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' },
  apartamentos: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' },
  galpoes: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' },
  casas: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' },
  salas: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' },
  sitios: { api: 'ApiCaptacao', salvar: 'cp-salvar', editar: 'cp-editar-etapa' }
};

// jsdom não toca vídeo: a leitura falha na hora (como um formato que o navegador não abre) e o vídeo entra sem capa.
function preparar(w) {
  let n = 0;
  w.URL.createObjectURL = () => 'blob:http://localhost/' + ++n;
  w.URL.revokeObjectURL = () => {};
  w.HTMLMediaElement.prototype.load = () => {};
  Object.defineProperty(w.HTMLMediaElement.prototype, 'src', { configurable: true, set() { setTimeout(() => this.onerror?.()); } });
}
async function anexar(p, ...arquivos) {
  const el = p.$('input[data-video-arquivo]');
  const files = arquivos.map(([nome, tamanho = 2048]) => {
    const f = new p.w.File(['x'], nome);
    Object.defineProperty(f, 'size', { value: tamanho });
    return f;
  });
  Object.defineProperty(el, 'files', { configurable: true, value: files });
  el.dispatchEvent(new p.w.Event('change', { bubbles: true }));
  await esperar(120);
}

for (const [tipo, x] of Object.entries(TIPOS)) {
  test(tipo + ': anexa, salva, reabre e remove vídeos na etapa de fotos', async t => {
    const p = abrirTipo(t, tipo);
    preparar(p.w);
    const api = p.w[x.api];
    const id = tipo === 'lojas' ? 'LJ-0101' : p.completa().id;
    const abrir = () => {
      p.ir('imovel/' + id + '/fotos');
      p.w.LS.fecharModal();
      if (p.$('[data-act="' + x.editar + '"]')) p.clicar('[data-act="' + x.editar + '"]');
    };
    const itens = () => p.w.document.querySelectorAll('.cv-item').length;
    abrir();
    assert.match(p.$('#app').textContent, /PARTE 2 · VÍDEOS.*até 3 minutos cada/);
    const fotos = api.obter(id).dados.fotos.fotos.length;
    await anexar(p, ['visita.mp4'], ['<b>tour.MOV'], ['foto.jpg'], ['grande.mp4', 101 * 1024 * 1024]);
    assert.equal(itens(), 2);
    assert.match(p.$('#app .errbox').textContent, /foto\.jpg.*grande\.mp4/);
    p.clicar('[data-act="' + x.salvar + '"]');
    await esperar();
    const { dados } = api.obter(id);
    assert.deepEqual([...dados.fotos.videos].map(v => v.nome), ['visita.mp4', '_b_tour.MOV']);
    assert.equal(dados.fotos.fotos.length, fotos, 'as fotos não mudam');
    abrir();
    assert.equal(itens(), 2, 'continua salvo ao reabrir');
    await anexar(p, ['a.webm']);
    assert.equal(itens(), 2);
    assert.match(p.$('#app .errbox').textContent, /No máximo 2 vídeos/);
    const nome = p.$('input[data-video-nome]');
    nome.value = 'Fachada <b>';
    nome.dispatchEvent(new p.w.Event('change', { bubbles: true }));
    p.clicar('[data-act="' + x.salvar + '"]');
    await esperar();
    assert.equal(api.obter(id).dados.fotos.videos[0].titulo, 'Fachada <b>', 'o nome dado pela pessoa fica salvo');
    abrir();
    assert.equal(p.$('#app input[data-video-nome]').value, 'Fachada <b>');
    p.clicar('[data-act="video-remover"]');
    assert.equal(itens(), 1);
    assert.deepEqual(p.erros, []);
  });
}

test('vídeo é opcional: sem ele, a etapa de fotos continua completa', t => {
  const p = abrirTipo(t, 'galpoes');
  assert.ok(p.api.completa(p.completa(), 'fotos'));
});

for (const [tipo, x] of Object.entries(TIPOS)) {
  test(tipo + ': fotos, documentos e certidões têm Anexar e Fotografar iguais aos do campo de anexo do kit', t => {
    const p = abrirTipo(t, tipo);
    const api = p.w[x.api];
    const caixa = p.w.document.createElement('div');
    caixa.innerHTML = p.w.LS.campos.html({ id: 'doc', l: 'Documento', tipo: 'upload', camera: true }, {}, {});
    const visual = b => [b.className, b.textContent, b.type];
    const doKit = ['up-anexar', 'up-fotografar'].map(act => visual(caixa.querySelector('[data-act="' + act + '"]')));
    const id = tipo === 'lojas' ? 'LJ-0102' : p.completa(700).id;
    for (const slug of ['fotos', 'anexos', 'certidoes']) {
      if (!api.SLUGS.includes(slug)) continue;
      assert.doesNotMatch(p.ir('imovel/' + id + '/' + slug), /dentro do prazo de validade/);
      const itens = [...p.w.document.querySelectorAll('.fot-doc-item')];
      assert.ok(itens.length, slug + ': sem linhas');
      for (const item of itens) {
        const bts = [...item.querySelectorAll('.fot-doc-acoes button')].filter(b => !/Remover/.test(b.textContent)).map(visual);
        const semCamera = /lanilha|Vídeos/.test(item.querySelector('b').textContent) && slug === 'fotos'; // planilha e vídeo não se fotografam
        assert.deepEqual(bts, semCamera ? doKit.slice(0, 1) : doKit, slug + ': ' + item.querySelector('b').textContent);
      }
    }
  });
}
