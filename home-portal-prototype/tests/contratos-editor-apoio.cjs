/* Contratos Digitáveis · apoio do teste do editor de texto: carrega o módulo de verdade, sem navegador, e inclui um parágrafo
   em cada posição do contrato. Usado por contratos-editor.test.cjs (amostra) e contratos-editor-varredura.cjs (todas as posições). */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const base = path.join(__dirname, '..', 'app/adm/contratos');
const CONTRATOS = ['0006', '0018', '0020', '0021', '0024', '0025'];
const CURTO = 'Novidade desta cláusula fica registrada aqui.';
const LONGO = 'Parágrafo longo da revisão. ' + Array.from({ length: 24 }, (_, i) => `Condição ${i + 1} fictícia, com acentuação e ç, para conferir a quebra das páginas.`).join(' ') + ' FIMLONGO.';

function carregar(extra = '') {
  const guardado = {};
  const nada = () => {};
  const no = () => ({ addEventListener: nada, appendChild: nada, append: nada, remove: nada, classList: { add: nada, remove: nada, toggle: nada }, dataset: {}, style: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: nada, focus: nada, innerHTML: '', textContent: '' });
  const ctx = {
    console, DecompressionStream, CompressionStream, Response, Blob, TextDecoder, TextEncoder, DataView, Uint8Array, URL, URLSearchParams, setTimeout, clearTimeout, structuredClone, setInterval: () => 0, clearInterval: nada,
    addEventListener: nada, scrollTo: nada, matchMedia: () => ({ matches: false, addEventListener: nada }), location: { search: '', href: 'http://local.test/' }, navigator: {},
    localStorage: { getItem: (k) => (k in guardado ? guardado[k] : null), setItem: (k, v) => { guardado[k] = String(v); }, removeItem: (k) => { delete guardado[k]; } },
    sessionStorage: { getItem: () => null, setItem: nada, removeItem: nada },
    document: { ...no(), currentScript: { src: 'http://local.test/app/adm/contratos/js/x.js' }, baseURI: 'http://local.test/app/adm/contratos/', getElementById: no, createElement: no, body: no(), documentElement: no() },
    fetch: async (u) => { const b = fs.readFileSync(path.join(base, decodeURIComponent(u))); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }
  };
  ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
// CONTRATOS_JS: pasta com outra cópia do módulo, para comparar o antes e o depois
  const js = (n) => [process.env.CONTRATOS_JS, path.join(base, 'js')].filter(Boolean).map((d) => path.join(d, n)).find(fs.existsSync);
  const lista = [...fs.readFileSync(path.join(base, 'index.html'), 'utf8').matchAll(/<script src="js\/([^"]+)"/g)].map((m) => m[1]).filter((n) => !/^(9|10)-/.test(n));
  // cada arquivo é um script, como na página
  lista.forEach((n) => vm.runInContext(fs.readFileSync(js(n), 'utf8'), ctx, { filename: n }));
  vm.runInContext(`${PROVA};${extra}`, ctx, { filename: 'prova.js' });
  return ctx;
}

// roda dentro do módulo: inclui o texto depois do trecho i e devolve o que ficou errado
const PROVA = String.raw`
const provaBases = {};
async function provaBase(cod) {
  return provaBases[cod] = provaBases[cod] || (async () => {
    const d = dadosAtuais(ctrPorCod(cod));
    const base = await cveLer(d);
    return { d, base, vals: cvValoresAtuais(cod), alvos: base.blocos.map((b, i) => i).filter((i) => base.blocos[i].tipo !== 'rodape'), textos: base.blocos.map((b, i) => i).filter((i) => base.blocos[i].tipo === 'texto') };
  })();
}
// linhas do PDF como a pessoa vê: { pag, x, x2, y, tam, t }
// cel: só a coluna do quadro em que o texto entrou
async function provaLinhas(bytes, cel) {
  const pdf = await cvpAbrir(new Uint8Array(bytes).slice().buffer);
  const out = [];
  for (const [pag, ref] of pdf.paginas.entries()) {
    const ls = [];
    (await cvpLerPagina(pdf, ref)).glifos.filter((g) => g.ch.trim() && Math.abs(g.m[1]) < 0.01 && (!cel || g.x > cel[0] - 1 && g.x < cel[1] + 1)).sort((a, b) => b.y - a.y || a.x - b.x).forEach((g) => {
      const l = ls.find((q) => Math.abs(q.y - g.y) <= 1);
      if (l) l.g.push(g); else ls.push({ pag, y: g.y, g: [g] });
    });
    ls.forEach((l) => { l.g.sort((a, b) => a.x - b.x); l.t = l.g.map((g) => g.ch).join(''); l.x = l.g[0].x; l.x2 = l.g[l.g.length - 1].x2; l.tam = l.g[0].tam; });
    out.push(...ls);
  }
  return out;
}
// o parágrafo tem linhas só dele? As linhas que têm letras dele não trazem letra de mais ninguém e, juntas, dão o texto inteiro
function provaProprio(linhas, txt) {
  const alvo = cveJunta(txt);
  const lim = linhas.map((l) => l.t.replace(/^[•·●-](?=.)/, ''));
  for (let i = 0; i < lim.length; i++) {
    if (!lim[i] || !alvo.startsWith(lim[i])) continue;
    let t = '';
    const minhas = [];
    for (let k = i; k < lim.length && t !== alvo; k++) if (alvo.startsWith(t + lim[k])) { t += lim[k]; minhas.push(linhas[k]); } else if (linhas[k].pag === linhas[i].pag && !/Página|Rubrica/i.test(linhas[k].t) && !linhas.slice(k).some((l) => l.pag > linhas[i].pag)) break;
    if (t === alvo) return minhas;
  }
  return null;
}
// coluna do quadro onde o texto incluído depois do trecho i deve aparecer: a do trecho ou, no número do item, a do lado
function provaColuna(base, i) {
  const cel = (k) => (base.doc.pags.flatMap((pg) => pg.pars).find((p) => base.blocos[k] && p.id === base.blocos[k].id) || {}).cel;
  const c = cel(i);
  return c && c[1] - c[0] < 60 ? cel(i + 1) || c : c;
}
async function provaIncluir(cod, i, txt) {
  const { d, base, vals } = await provaBase(cod);
  const cel = provaColuna(base, i);
  const erros = [];
  const lista = copia(base.blocos);
  lista.splice(i + 1, 0, { novo: true, tipo: 'texto', txt });
  const r = await cveGerar(base, lista, vals);
  if (!provaProprio(await provaLinhas(r.bytes, cel), txt)) erros.push('guardado');
  if (!provaProprio(await provaLinhas(r.pronto, cel), txt)) erros.push('pdf');
  // reabrir: o incluído é um trecho só dele e os outros trechos são os mesmos de antes
  const dados = { ...copia(d), conteudo: r.conteudo, detectadas: r.detectadas, anexo: { editado: true, trechos: r.trechos } };
  const re = await cveBlocos(new Uint8Array(r.bytes).slice().buffer, dados.conteudo, dados.detectadas, dados.anexo.trechos);
  const meu = re.blocos.filter((b) => b.txt === txt);
  if (meu.length !== 1) erros.push('reaberto');
  const refeito = !!(r.montado || r.remontado);
  if (!r.montado) {
    const antes = base.blocos.map((b) => b.txt);
    const depois = re.blocos.filter((b) => b.txt !== txt).map((b) => b.txt);
    if (JSON.stringify(antes) !== JSON.stringify(depois)) erros.push('vizinhos');
  }
  return { cod, i, erros, refeito, motivo: r.montado || r.remontado || '', r, re, meu: meu[0] };
}
// "Apagar trecho" no reaberto apaga só o incluído: o texto do contrato volta a ser o de antes
async function provaApagar(cod, i, txt) {
  const { vals } = await provaBase(cod);
  const c = await provaIncluir(cod, i, txt);
  if (!c.meu) return 'sem trecho próprio';
  const lista = copia(c.re.blocos);
  lista.find((b) => b.id === c.meu.id).apagado = true;
  const r = await cveGerar(c.re, lista, vals);
  return cveJunta(r.conteudo) === cveJunta(c.r.conteudo).replace(cveJunta(txt), '') ? '' : 'mudou outro texto';
}`;

module.exports = { carregar, CONTRATOS, CURTO, LONGO, base };
