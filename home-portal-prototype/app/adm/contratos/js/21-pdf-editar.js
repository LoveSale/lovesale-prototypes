/* Contratos Digitáveis · EDITAR TEXTO DO CONTRATO: muda o texto dentro do próprio PDF (29/12/2026).
   1. lê cada página em elementos: letras, traços, áreas coloridas e imagens;
   2. junta as letras em blocos (título, parágrafo, linha de quadro), que é o que a pessoa edita;
   3. escreve de novo só o bloco que mudou, com a letra e a cor dele, e empurra o que vem abaixo; quando não cabe, segue na outra página;
   4. grava como atualização no fim do arquivo, lê o PDF pronto de volta e compara com o texto editado.
   Página sem mudança fica exatamente como está. Funções puras: usa js/13 (leitor) e js/14 (parágrafos e gravação). */

const CVE_TOK = /\[[^\[\]\n]{1,40}\]|\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu;
const cveJunta = (s) => String(s || '').replace(/\s+/g, '');
const cveErro = (msg, extra) => Object.assign(new Error(msg), extra || {});
const cveMed = (l, padrao) => (l.length ? l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)] : padrao);
// letra que a fonte do PDF não tem, mas com um equivalente comum
const cveSimples = (s) => cvpSimples(String(s || '').normalize('NFC')).replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/\u2044/g, '/').replace(/[\p{Cf}\uFE0F]/gu, '');
const cveTemLetra = (c) => c.length === 1 && (c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127 || c.charCodeAt(0) > 160 && c.charCodeAt(0) < 256 || !!CVF_WIN[c]);

// ---------- 1 · página em elementos ----------
// caixa de uma lista de pontos
const cveCaixa = (ps) => ({ x0: Math.min(...ps.map((p) => p[0])), x1: Math.max(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), y1: Math.max(...ps.map((p) => p[1])) });
// valor de um recurso da página (fonte, imagem, estado gráfico): referência ou dicionário escrito ali mesmo
function cveRecurso(objs, recursos, tipo, nome) {
  const dic = cvpDict(objs, cvpValor(String(recursos), tipo));
  return dic ? cvpValor(String(dic), nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : '';
}
// percorre o conteúdo e devolve os elementos na ordem do desenho. Comando que não dá para mover lança o motivo
function cveElementos(objs, pg) {
  const els = [];
  const pilha = [];
  let est = { ctm: [1, 0, 0, 1, 0, 0], cor: '0 g', corS: '0 G', lw: 1, traco: '', gs: '', tr: 0, corte: [] };
  let args = [];
  let arr = null;
  let cam = [];
  let corta = false;
  let op = 0;
  const naoMove = (oque) => cveErro(`a página usa ${oque}, que não dá para mover de lugar`, { naoMove: true });
  const pt = (x, y) => {
    const q = cvpMul([1, 0, 0, 1, x, y], est.ctm);
    return [q[4], q[5]];
  };
  const estilo = () => ({ cor: est.cor, corS: est.corS, lw: est.lw * Math.sqrt(Math.abs(est.ctm[0] * est.ctm[3] - est.ctm[1] * est.ctm[2])), traco: est.traco, gs: est.gs, corte: est.corte });
  const pintar = (como) => {
    if (corta && cam.length) est = { ...est, corte: est.corte.concat([{ cam, regra: corta }]) };
    corta = false;
    if (como && cam.length) {
      const ps = cam.flatMap((c) => c.p);
      if (ps.length) els.push({ k: 'g', cam, como, ...estilo(), ...cveCaixa(ps) });
    }
    cam = [];
  };
  for (const tk of cvpTokens(pg.conteudo)) {
    if (tk.t === '[') { arr = []; continue; }
    if (tk.t === ']') { args.push(arr); arr = null; continue; }
    if (arr) { arr.push(tk.v); continue; }
    if (tk.t !== 'op') { args.push(tk.t === 'n' ? '/' + tk.v : tk.v); continue; }
    const a = args;
    args = [];
    switch (tk.v) {
      case 'q': pilha.push(est); break;
      case 'Q': est = pilha.pop() || est; break;
      case 'cm': est = { ...est, ctm: cvpMul(a.slice(-6), est.ctm) }; break;
      case 'w': est = { ...est, lw: a[0] }; break;
      case 'd': est = { ...est, traco: `[${(a[0] || []).join(' ')}] ${a[1] || 0} d` }; break;
      case 'gs': est = { ...est, gs: cveRecurso(objs, pg.recursos, 'ExtGState', String(a[0]).slice(1)) }; break;
      case 'g': case 'rg': case 'k': est = { ...est, cor: a.join(' ') + ' ' + tk.v }; break;
      case 'G': case 'RG': case 'K': est = { ...est, corS: a.join(' ') + ' ' + tk.v }; break;
      case 'cs': case 'CS': if (!/^\/Device/.test(a[0])) est = { ...est, [tk.v === 'cs' ? 'esp' : 'espS']: cveRecurso(objs, pg.recursos, 'ColorSpace', String(a[0]).slice(1)) }; else est = { ...est, [tk.v === 'cs' ? 'esp' : 'espS']: '' }; break;
      case 'sc': case 'scn': case 'SC': case 'SCN': {
        const n = { 1: 'g', 3: 'rg', 4: 'k' }[a.length];
        if (!n || a.some((x) => typeof x !== 'number')) throw naoMove('um fundo com textura');
        const s = /^S/.test(tk.v);
        est = { ...est, [s ? 'corS' : 'cor']: a.join(' ') + ' ' + (s ? n.toUpperCase() : n) };
        break;
      }
      case 'm': cam.push({ o: ['m'], p: [pt(a[0], a[1])] }); break;
      case 'l': if (cam.length) { const c = cam[cam.length - 1]; c.o.push('l'); c.p.push(pt(a[0], a[1])); } break;
      case 'c': if (cam.length) { const c = cam[cam.length - 1]; c.o.push('c'); c.p.push(pt(a[0], a[1]), pt(a[2], a[3]), pt(a[4], a[5])); } break;
      case 'v': if (cam.length) { const c = cam[cam.length - 1]; c.o.push('c'); c.p.push(c.p[c.p.length - 1], pt(a[0], a[1]), pt(a[2], a[3])); } break;
      case 'y': if (cam.length) { const c = cam[cam.length - 1]; c.o.push('c'); c.p.push(pt(a[0], a[1]), pt(a[2], a[3]), pt(a[2], a[3])); } break;
      case 'h': if (cam.length) cam[cam.length - 1].o.push('h'); break;
      case 're': {
        const [x, y, w, h] = a.slice(-4);
        cam.push({ o: ['m', 'l', 'l', 'l', 'h'], p: [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)] });
        break;
      }
      case 'W': case 'W*': corta = tk.v; break;
      case 'n': pintar(''); break;
      case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': case 'S': case 's': pintar(tk.v === 'F' ? 'f' : tk.v); break;
      case 'Do': {
        const ref = cvpRef(cveRecurso(objs, pg.recursos, 'XObject', String(a[0]).slice(1)));
        const dic = ref && objs[ref] ? objs[ref].dict : '';
        let cx = [0, 0, 1, 1];
        if (/\/Subtype\s*\/Form\b/.test(dic)) {
          if (/\/Matrix\s*\[/.test(dic)) throw naoMove('um desenho pronto');
          cx = (cvpValor(dic, 'BBox').match(/-?[\d.]+/g) || cx).map(Number);
        }
        if (ref) els.push({ k: 'x', ref, m: est.ctm, ...estilo(), ...cveCaixa([pt(cx[0], cx[1]), pt(cx[2], cx[1]), pt(cx[2], cx[3]), pt(cx[0], cx[3])]) });
        break;
      }
      case 'sh': throw naoMove('um fundo em degradê');
      case 'Tr': est = { ...est, tr: a[0] }; break;
      case 'Tj': case 'TJ': case "'": case '"':
        if (est.tr === 3 || est.tr === 7) throw cveErro('as páginas são imagem, com o texto escondido por baixo: mudar o texto não mudaria o que aparece', { soImagem: true });
        if (est.tr) throw naoMove('letras com contorno');
        els.push({ k: 't', op: op++, cor: est.cor, gs: est.gs, corte: est.corte });
        break;
      default: break;
    }
  }
  // corte que não tira nada do elemento não precisa ir junto
  els.forEach((e) => {
    if (e.k === 't') return;
    e.corte = e.corte.filter((c) => {
      const cx = cveCaixa(c.cam.flatMap((k) => k.p));
      const ret = c.cam.length === 1 && c.cam[0].o.join('') === 'mlllh';
      return !ret || e.x0 < cx.x0 - 0.5 || e.x1 > cx.x1 + 0.5 || e.y0 < cx.y0 - 0.5 || e.y1 > cx.y1 + 0.5;
    });
  });
  if (/(^|\s)BI\s[\s\S]{0,400}?\sID\s/.test(pg.conteudo)) throw naoMove('uma imagem embutida no texto');
  return els;
}

// ---------- 2 · blocos ----------
// texto de um parágrafo com o caractere do PDF de cada letra (mesma regra de espaço de cvfCasar)
function cveTexto(p) {
  let t = '';
  const de = [];
  const por = (c, g) => { t += c; de.push(g); };
  p.l.forEach((l, k) => {
    if (k) por(' ', null);
    let ant = null;
    l.g.forEach((g) => {
      if (ant && g.x - ant.x2 > g.tam * 0.18 && g.ch !== ' ' && ant.ch !== ' ') por(' ', null);
      for (const c of g.ch) por(c, g);
      ant = g;
    });
  });
  return { t, de };
}
// texto que a pessoa vê, com o nome das variáveis, e o que cada pedaço é no PDF
function cveMostrar(p, achados) {
  const { t, de } = cveTexto(p);
  const vs = achados.filter((a) => a.p === p).map((a) => ({ a: Math.min(...a.us.map((u) => u.a)), z: Math.max(...a.us.map((u) => u.z)), nome: a.nome })).sort((x, y) => x.a - y.a);
  let txt = '';
  const mapa = [];
  let k = 0;
  const letra = (c, g) => {
    if (/\s/.test(c)) {
      if (!txt || txt[txt.length - 1] === ' ') return;
      txt += ' ';
      mapa.push(null);
      return;
    }
    txt += c;
    mapa.push({ g });
  };
  while (k < t.length) {
    const v = vs.find((x) => x.a === k);
    if (v) {
      const gl = de.slice(v.a, v.z).filter((g) => g && g.ch !== ' ');
      const orig = t.slice(v.a, v.z);
      [...`[${v.nome}]`].forEach((c) => { txt += c; mapa.push({ v: v.nome, gl, orig }); });
      k = v.z;
      continue;
    }
    letra(t[k], de[k]);
    k++;
  }
  while (txt.endsWith(' ')) { txt = txt.slice(0, -1); mapa.pop(); }
  return { txt, mapa };
}
// pedaços do texto mostrado: palavra, sinal ou variável, cada um com os caracteres do PDF
function cvePedacos(txt, mapa) {
  const out = [];
  let esp = false;
  for (const m of txt.matchAll(CVE_TOK)) {
    if (/^\s/.test(m[0])) { esp = true; continue; }
    const ms = mapa ? mapa.slice(m.index, m.index + m[0].length).filter(Boolean) : [];
    const v = ms.length && ms[0].v !== undefined ? ms[0] : null;
    const gl = v ? v.gl : [...new Set(ms.map((x) => x.g))].filter(Boolean);
    out.push({ t: m[0], esp, gl, orig: v ? v.orig : m[0] });
    esp = false;
  }
  return out;
}
// negrito é da fonte inteira: título só com letras de largura igual (DOS VENDEDORES) não engana
const cveNegrito = (doc, p) => !!doc.neg[cveEstilo(p).ref];
// estilo que mais aparece no parágrafo
function cveEstilo(p) {
  const conta = new Map();
  p.l.forEach((l) => l.g.forEach((g) => {
    if (!/[\p{L}\p{N}]/u.test(g.ch)) return;
    const k = [g.ref, g.cor, Math.round(g.tam * 10)].join('|');
    if (!conta.has(k)) conta.set(k, { g, n: 0 });
    conta.get(k).n++;
  }));
  const l = [...conta.values()].sort((a, b) => b.n - a.n);
  return l.length ? l[0].g : p.l[0].g[0];
}

async function cveAbrir(buf) {
  const pdf = await cvpAbrir(buf);
  const { objs } = pdf;
  const pags = [];
  let motivo = '';
  for (const ref of pdf.paginas) {
    const pg = await cvpLerPagina(pdf, ref);
    let d = objs[ref].dict;
    let mb = '';
    let giro = '';
    for (let i = 0; i < 9; i++) {
      mb = mb || cvpValor(d, 'MediaBox');
      giro = giro || cvpValor(d, 'Rotate');
      const pai = cvpRef(cvpValor(d, 'Parent'));
      if (!pai || !objs[pai]) break;
      d = objs[pai].dict;
    }
    const cx = (mb.match(/-?[\d.]+/g) || [0, 0, 595, 842]).map(Number);
    if (Number(giro)) motivo = motivo || 'a página está girada';
    if (cx[0] || cx[1]) motivo = motivo || 'a página tem uma margem deslocada';
    if (/\/Subtype\s*\/Widget\b/.test(cvpAnotacoes(objs, ref))) motivo = motivo || 'a página tem campos de formulário do PDF';
    pg.larg = cx[2];
    pg.alt = cx[3];
    pg.ref = ref;
    pags.push(pg);
    try { pg.els = cveElementos(objs, pg); } catch (e) {
      if (!e.naoMove) throw e;
      motivo = motivo || e.message;
    }
  }
  const letras = {};
  pags.forEach((pg) => pg.glifos.forEach((g) => {
    const l = letras[g.ref] = letras[g.ref] || {};
    if (g.ch.length === 1 && !l[g.ch]) l[g.ch] = { cod: g.cod, w: g.w };
  }));
  const neg = {};
  Object.keys(letras).forEach((ref) => {
    const nome = cvpValor((objs[ref] || {}).dict || '', 'BaseFont');
    neg[ref] = /Bold|Black|Semib|Demi/i.test(nome) || !/^\/(Helvetica|Arial)$/.test(nome) && cvfNegrito(pags.flatMap((pg) => pg.glifos.filter((g) => g.ref === ref)));
  });
  return { pdf, pags, letras, neg, motivo };
}
function cvpAnotacoes(objs, ref) {
  const v = cvpValor(objs[ref].dict, 'Annots');
  const lista = cvpRef(v) && !v.startsWith('[') ? (objs[cvpRef(v)] || {}).dict : v;
  return (String(lista || '').match(/\d+\s+\d+\s+R/g) || []).map((r) => (objs[cvpRef(r)] || {}).dict || '').join(' ');
}

const CVE_RODAPE = /P[áa]gina\s*\d|Page\s*\d|^\d+\s*\/\s*\d+$|Rubrica/i;
// texto que se repete no topo ou no pé das páginas não anda com o texto
function cveFixos(pags) {
  const chave = (p) => p.txt.replace(/\d+/g, '#');
  pags.forEach((pg) => {
    const faixa = (p) => p.l[0].y < pg.alt * 0.12 || p.l[0].y > pg.alt * 0.9;
    pg.pars.forEach((p) => {
      p.fixo = faixa(p) && pags.some((o) => o !== pg && o.pars.some((q) => chave(q) === chave(p) && Math.abs(q.l[0].y - p.l[0].y) < 2));
    });
    const pe = pg.pars.filter((p) => p.l[0].y < pg.alt * 0.09);
    if (pe.some((p) => CVE_RODAPE.test(p.txt))) pe.filter((p) => pe.some((q) => CVE_RODAPE.test(q.txt) && Math.abs(q.l[0].y - p.l[0].y) < 12)).forEach((p) => { p.fixo = true; });
  });
}
// blocos do contrato, na ordem do documento. { doc, blocos: [{ id, tipo, txt }], rodape: [textos] }
// trechos: linhas de cada parágrafo, guardadas com a versão que saiu deste editor (cveTrechos). Sem isso, vale a posição das linhas
async function cveBlocos(buf, conteudo, detectadas, trechos) {
  const doc = await cveAbrir(buf);
  doc.pags.forEach((pg, i) => { pg.marcas = trechos && trechos[i]; pg.pars = cvfParagrafos(pg, pg.marcas); });
  doc.pags.forEach((pg, i) => pg.pars.forEach((p) => { p.np = i; }));
  const todos = cvfEmOrdem(doc.pags.flatMap((pg) => pg.pars));
  doc.pags.forEach((pg) => pg.pars.sort((a, b) => a.ord - b.ord));
  if (!todos.length) throw cveErro('o PDF não tem texto', { soImagem: true });
  // colchete que atravessa linhas do quadro não é variável: fica como o texto do PDF
  const achados = cvfCasar(todos, conteudo, detectadas).achados.filter((a) => !/\n/.test(a.nome));
  cveFixos(doc.pags);
  const blocos = [];
  const donos = new Map();
  const livres = todos.filter((p) => !p.fixo);
  const tamTexto = cveMed(livres.filter((p) => !p.cel && p.l.length > 1).map((p) => p.l[0].tam), cveMed(livres.map((p) => p.l[0].tam), 10));
  todos.forEach((p) => {
    const m = cveMostrar(p, achados);
    p.show = m.txt;
    p.mapa = m.mapa;
    const curto = p.l.length <= 2 && p.show.length <= 110 && !/[;,:]$/.test(p.show);
    p.titulo = !p.cel && curto && (cveNegrito(doc, p) && (p.show === p.show.toUpperCase() || p.l[0].tam > tamTexto + 0.3) || p.l[0].tam > tamTexto * 1.25) && !/\[/.test(p.show);
    if (p.fixo || !p.show) return;
    // continuação do parágrafo que começou na página anterior: é o mesmo trecho
    const dono = p.n !== undefined && donos.get(p.n);
    if (dono) {
      const d = dono.inteiro = dono.inteiro || { show: dono.show, mapa: dono.mapa, partes: [] };
      d.show += ' ' + p.show;
      d.mapa = d.mapa.concat([null], p.mapa);
      d.partes.push(p);
      p.titulo = dono.titulo;
      p.id = `${dono.id}~${d.partes.length}`;
      blocos.find((b) => b.id === dono.id).txt = d.show;
      return;
    }
    if (p.n !== undefined) donos.set(p.n, p);
    p.id = 'b' + blocos.length;
    blocos.push({ id: p.id, tipo: p.cel ? 'quadro' : p.titulo ? 'titulo' : 'texto', txt: p.show, pag: p.np + 1 });
  });
  // texto do pé da página: aparece uma vez para editar e muda em todas. Número da página e rubricas não se editam
  const pes = [];
  todos.filter((p) => p.fixo && p.show && !CVE_RODAPE.test(p.show)).forEach((p) => {
    let r = pes.find((x) => x.txt === p.show);
    if (!r) pes.push(r = { id: 'r' + pes.length, tipo: 'rodape', txt: p.show, pag: 1 });
    p.id = r.id;
  });
  return { doc, blocos: blocos.concat(pes), conteudo, detectadas };
}

// ---------- 3 · escreve o bloco ----------
// um pedaço novo: usa a fonte do vizinho, se ela tiver todas as letras; se não, Helvetica com o mesmo tamanho e a mesma cor
function cvePecas(doc, t, g) {
  const da = doc.letras[g.ref] || {};
  const cs = [...t];
  const propria = cs.every((c) => da[c]);
  const neg = !!doc.neg[g.ref];
  if (!propria) {
    const ruim = cs.find((c) => !cveTemLetra(c));
    if (ruim) throw cveErro(`a letra ou o símbolo “${ruim}” não existe na fonte do PDF. Troque por outra letra`, { letra: ruim });
    if (/\p{L}|\d/u.test(t)) doc.outraFonte = true;
  }
  return cs.map((c) => (propria ? { g, novo: true, cod: da[c].cod, w: da[c].w * g.m[0], ch: c } : { g, novo: true, win: cvfWin(c), neg, w: cvfLarg(c, neg) / 1000 * g.m[0], ch: c }));
}
const cveDoPdf = (gl) => gl.map((g, i) => {
  const s = gl[i + 1];
  const vao = s && Math.abs(s.y - g.y) < 1 ? s.x - g.x : 0;
  return { g, cod: g.cod, w: vao > 0 && vao < (g.x2 - g.x) + g.tam * 0.18 ? vao : g.x2 - g.x, ch: g.ch, dy: 0 };
});
// compara o texto antigo com o novo: o que continua fica com os caracteres do próprio PDF; o novo segue o estilo do vizinho
function cvePalavras(doc, p, txt, estilo) {
  const era = p && (p.inteiro || p);
  const velho = p ? cvePedacos(era.show, era.mapa) : [];
  const novo = cvePedacos(txt);
  const n = velho.length;
  const m = novo.length;
  const L = m + 1;
  if ((n + 1) * L > 32000000) throw cveErro('o parágrafo é extenso demais para o espaço original', { naoMove: true });
  const T = new Uint16Array((n + 1) * L);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * L + j] = velho[i].t === novo[j].t ? T[(i + 1) * L + j + 1] + 1 : Math.max(T[(i + 1) * L + j], T[i * L + j + 1]);
  const fica = new Array(m).fill(null);
  const lugar = new Array(m).fill(null); // o que havia no lugar do pedaço novo
  for (let i = 0, j = 0; j < m;) {
    if (i < n && velho[i].t === novo[j].t) { fica[j++] = velho[i++]; continue; }
    if (i < n && T[(i + 1) * L + j] >= T[i * L + j + 1]) { i++; continue; }
    lugar[j++] = velho[i] || null;
  }
  const doVizinho = (j) => {
    for (let k = j - 1; k >= 0; k--) if (fica[k] && fica[k].gl.length) return fica[k].gl[fica[k].gl.length - 1];
    for (let k = j + 1; k < m; k++) if (fica[k] && fica[k].gl.length) return fica[k].gl[0];
    return null;
  };
  const pals = [];
  const escrito = [];
  novo.forEach((t, j) => {
    const f = fica[j];
    if (!pals.length || t.esp) { pals.push([]); if (pals.length > 1) escrito.push(' '); }
    const g = lugar[j] && lugar[j].gl.length && /[\p{L}\p{N}]/u.test(lugar[j].t) ? lugar[j].gl[0] : doVizinho(j) || estilo;
    const vindo = f && f.gl.length ? f.gl : null;
    // marcador com espaço no meio: cada palavra dele pode ir para outra linha
    const partes = vindo ? [] : (f ? f.orig : t.t).split(/\s+/).filter(Boolean);
    if (vindo) {
      let ant = null;
      let grupo = [];
      const solta = () => { if (grupo.length) pals[pals.length - 1].push(...cveDoPdf(grupo)); grupo = []; };
      vindo.forEach((x) => {
        if (ant && (Math.abs(x.y - ant.y) > 1 || x.x - ant.x2 > x.tam * 0.18)) {
          solta();
          pals.push([]);
          escrito.push(' ');
        }
        grupo.push(x);
        escrito.push(x.ch);
        ant = x;
      });
      solta();
    } else partes.forEach((w, k) => {
      if (k) { pals.push([]); escrito.push(' '); }
      pals[pals.length - 1].push(...cvePecas(doc, w, g));
      escrito.push(w);
    });
  });
  return { pals: pals.filter((x) => x.length), escrito: escrito.join('') };
}
// um pedaço mantido pode começar no meio de uma palavra quebrada em duas linhas: a largura vem sempre das peças
const cveSoma = (pal) => pal.reduce((s, q) => s + q.w, 0);
// quebra em linhas e posiciona. Devolve { linhas: [{ y, pcs: [{ x, q }], x0, x2 }], passo }
function cveCompor(doc, p, pals, y0, modelo) {
  const m = modelo || p;
  const tam = m.l[0].tam;
  const n0 = m.l.length;
  const x0 = m.l[0].x;
  const passo = n0 > 1 ? (m.l[0].y - m.l[n0 - 1].y) / (n0 - 1) : (doc.passo[Math.round(tam * 2)] || 1.45) * tam;
  const pg = doc.pags[m.np];
  const meio = m.cel ? (m.cel[0] + m.cel[1]) / 2 : pg.larg / 2;
  const centro = !m.fixo && m.l.every((l) => Math.abs((l.x + l.x2) / 2 - meio) < 2) && (m.cel ? x0 - m.cel[0] > 14 : m.l.every((l) => l.x > 0.18 * pg.larg));
  const direita = m.fixo ? x0 > pg.larg * 0.7 : !!m.cel && !centro && m.l.every((l) => m.cel[1] - l.x2 < 15 && l.x - m.cel[0] > 2 * (m.cel[1] - l.x2) + 6);
  const borda = m.l[0].x2;
  const lado = m.cel ? m.cel[0] + 4 : cveLadoLivre(doc, m);
  const larg = (direita ? borda - (m.cel ? m.cel[0] : pg.larg * 0.55) - 6 : centro ? 2 * (meio - lado) : m.limite - x0) + 0.6;
  const cheias = m.l.slice(0, -1);
  const just = !centro && !direita && !m.fixo && (n0 > 2 ? cheias.every((l) => Math.abs(l.x2 - m.limite) < 1.5) : !m.cel && doc.just);
  const da = doc.letras[cveEstilo(m).ref] || {};
  const esp = da[' '] ? da[' '].w * cveEstilo(m).m[0] : tam * 0.278;
  // palavra maior que a linha: parte em pedaços
  const cabem = pals.flatMap((pal) => {
    if (cveSoma(pal) <= larg) return [pal];
    doc.partidas = true;
    const out = [[]];
    pal.forEach((q) => {
      const u = out[out.length - 1];
      if (u.length && cveSoma(u) + q.w > larg) out.push([q]); else u.push(q);
    });
    return out;
  });
  const ls = [[]];
  let w = 0;
  cabem.forEach((pal) => {
    const u = ls[ls.length - 1];
    const mais = (u.length ? esp : 0) + cveSoma(pal);
    if (u.length && w + mais > larg) { ls.push([pal]); w = cveSoma(pal); } else { u.push(pal); w += mais; }
  });
  const linhas = ls.map((l, k) => {
    const soma = l.reduce((s, pal) => s + cveSoma(pal), 0);
    const vao = just && k < ls.length - 1 && l.length > 1 ? (larg - 0.6 - soma) / (l.length - 1) : esp;
    const cheio = soma + vao * (l.length - 1);
    let x = centro ? meio - cheio / 2 : direita ? borda - cheio : x0;
    const ini = x;
    const pcs = [];
    l.forEach((pal) => {
      pal.forEach((q) => { pcs.push({ x, q }); x += q.w; });
      x += vao;
    });
    return { y: y0 - k * passo, pcs, x0: ini, x2: ini + cheio, tam };
  });
  return { linhas, passo };
}
// título ao lado do logo: o texto maior não passa por cima da imagem
function cveLadoLivre(doc, p) {
  const pg = doc.pags[p.np];
  const topo = p.l[0].y + p.l[0].tam;
  const pe = p.l[p.l.length - 1].y - p.l[0].tam;
  const im = pg.els.filter((e) => e.k === 'x' && e.y0 < topo && e.y1 > pe && e.x1 < p.l[0].x + 2);
  return Math.max(45, ...im.map((e) => e.x1 + 6));
}
// linhas de um bloco que não mudou: os mesmos caracteres, no mesmo lugar
const cveIguais = (p) => p.l.map((l) => ({ y: l.y, x0: l.x, x2: l.x2, tam: l.tam, pcs: l.g.map((g) => ({ x: g.x, q: { g, cod: g.cod, w: g.x2 - g.x, ch: g.ch, dy: g.y - l.y } })) }));

// medidas do documento: distância entre linhas, parágrafos e títulos; margem; parágrafo justificado ou não
function cveMedidas(doc) {
  const razoes = {};
  const entre = [], antes = [], depois = [], just = [];
  const margem = Math.max(...doc.pags.flatMap((pg) => pg.pars.filter((p) => !p.fixo && !p.cel).flatMap((p) => p.l.map((l) => l.x2))), 0) || doc.pags[0].larg - 50;
  doc.pags.forEach((pg) => {
    const fl = pg.pars.filter((p) => !p.fixo);
    fl.forEach((p) => {
      const n = p.l.length;
      const t = p.l[0].tam;
      if (n > 1) (razoes[Math.round(t * 2)] = razoes[Math.round(t * 2)] || []).push((p.l[0].y - p.l[n - 1].y) / (n - 1) / t);
      const viz = fl.filter((q) => q !== p && q.l[0].x > p.l[0].x + 20 && q.l[0].y > p.l[n - 1].y - t && q.l[q.l.length - 1].y < p.l[0].y + t).map((q) => q.l[0].x);
      p.limite = p.cel || p.fixo ? p.lim : Math.max(viz.length ? Math.min(...viz) - t * 2.6 : margem, ...p.l.map((l) => l.x2));
      if (p.cel || p.fixo) return;
      if (n > 2) just.push(p.l.slice(0, -1).every((l) => Math.abs(l.x2 - p.limite) < 1.5) ? 1 : 0);
      const s = fl.filter((q) => q.l[0].y < p.l[n - 1].y - 1 && Math.abs(q.l[0].x - p.l[0].x) < 40).sort((a, b) => b.l[0].y - a.l[0].y)[0];
      if (!s || s.cel) return;
      const dist = p.l[n - 1].y - s.l[0].y;
      if (dist > 60) return;
      if (p.titulo && !s.titulo) depois.push(dist); else if (!p.titulo && s.titulo) antes.push(dist); else if (!p.titulo && t > 9) entre.push(dist);
    });
  });
  doc.passo = Object.fromEntries(Object.entries(razoes).map(([k, l]) => [k, cveMed(l, 1.45)]));
  doc.just = just.length > 0 && just.reduce((a, b) => a + b, 0) >= just.length / 2;
  const perto = entre.filter((d) => d <= 30); // o vão antes da data e das assinaturas não é o de um parágrafo comum
  doc.entre = cveMed(perto.length ? perto : entre, 17);
  doc.antesTit = cveMed(antes, 34);
  doc.depoisTit = cveMed(depois, 20);
  doc.margem = margem;
}

// ---------- 4 · faixas: o que sobe e desce junto ----------
const cveTopo = (l) => l.y + l.tam * 0.95;
const cvePe = (l) => l.y - l.tam * 0.25;
const cveFino = (e) => e.y1 - e.y0 <= 3;
function cveFaixas(pg) {
  const hor = [];
  pg.els.filter((e) => e.k === 'g' && !e.fixo && e.x1 - e.x0 >= 12).forEach((e) => {
    if (cveFino(e)) hor.push({ y: (e.y0 + e.y1) / 2, x0: e.x0, x1: e.x1 });
    else if (e.y1 - e.y0 <= pg.alt * 0.8) hor.push({ y: e.y0, x0: e.x0, x1: e.x1 }, { y: e.y1, x0: e.x0, x1: e.x1 });
  });
  const cx = pg.pars.filter((p) => !p.fixo).map((p) => {
    const topo = cveTopo(p.l[0]);
    const pe = cvePe(p.l[p.l.length - 1]);
    const c = { p, y1: topo, y0: pe, topoTxt: topo, peTxt: pe, cel: false };
    if (!p.cel) return c;
    const meio = p.l[0].x + 3;
    const em = hor.filter((h) => h.x0 <= meio && h.x1 >= meio);
    const cima = em.filter((h) => h.y >= p.l[0].y + p.l[0].tam * 0.6).map((h) => h.y);
    const baixo = em.filter((h) => h.y <= p.l[p.l.length - 1].y).map((h) => h.y);
    if (cima.length && baixo.length) Object.assign(c, { y1: Math.min(...cima), y0: Math.max(...baixo), cel: true });
    return c;
  });
  const faixas = [];
  cx.sort((a, b) => b.y1 - a.y1).forEach((c) => {
    const f = faixas[faixas.length - 1];
    if (f && c.y1 > f.y0 + 0.6) { f.c.push(c); f.y0 = Math.min(f.y0, c.y0); f.cel = f.cel || c.cel; } else faixas.push({ y1: c.y1, y0: c.y0, c: [c], cel: c.cel });
  });
  faixas.forEach((f) => {
    f.colunas = [];
    f.c.sort((a, b) => b.p.l[0].y - a.p.l[0].y || a.p.l[0].x - b.p.l[0].x).forEach((c) => {
      const p = c.p;
      const k = f.colunas.find((q) => (p.cel && q[0].cel ? Math.abs(p.cel[0] - q[0].cel[0]) < 3 : !p.cel === !q[0].cel && q[0].l[0].x < Math.max(...p.l.map((l) => l.x2)) && Math.max(...q[0].l.map((l) => l.x2)) > p.l[0].x));
      if (k) k.push(p); else f.colunas.push([p]);
      p.faixa = f;
    });
    f.topoTxt = Math.max(...f.c.map((c) => c.topoTxt));
  });
  return faixas;
}
// o que é do bloco: a bolinha do item, o risco embaixo do título, a linha de assinatura em cima do nome
function cveDoBloco(pg, p) {
  const l0 = p.l[0];
  const u = p.l[p.l.length - 1];
  return pg.els.filter((e) => {
    if (e.k !== 'g' || e.fixo) return false;
    if (e.x1 - e.x0 < 9 && e.y1 - e.y0 < 9 && e.x1 <= l0.x + 1 && e.x0 > l0.x - 24 && e.y0 > l0.y - 3 && e.y1 < l0.y + l0.tam) return true;
    if (p.cel || !cveFino(e) || Math.abs(e.x0 - l0.x) > 3) return false;
    if (p.titulo && e.y1 < u.y && e.y0 > u.y - 12) return true;
    return e.y0 > l0.y && e.y0 < l0.y + 26 && e.x1 - e.x0 < pg.larg * 0.5 && !pg.pars.some((q) => q !== p && !q.fixo && Math.abs(q.l[0].x - l0.x) < 3 && q.l[q.l.length - 1].y > l0.y && q.l[q.l.length - 1].y < e.y1);
  });
}
// a linha embaixo do título: vai de um lado ao outro e fica mais perto dele do que do texto seguinte
function cveRiscos(pg, p, seg) {
  const u = p.l[p.l.length - 1];
  const longe = seg ? Math.min(24, (u.y - seg.l[0].y) / 2) : 16;
  return p.titulo ? pg.els.filter((e) => e.k === 'g' && !e.fixo && cveFino(e) && e.x1 - e.x0 > 40 && e.x0 < u.x2 && e.x1 > u.x && e.y1 < u.y && u.y - e.y0 < longe) : [];
}
const cveBolinha = (p, e) => e.x1 - e.x0 < 9 && e.x1 <= p.l[0].x + 1;
// desloca um elemento; fy recebe a altura e devolve a nova
function cveMover(e, fy) {
  if (e.corte.length) {
    const c = fy((e.y0 + e.y1) / 2) - (e.y0 + e.y1) / 2;
    e = { ...e, corte: e.corte.map((k) => ({ ...k, cam: k.cam.map((q) => ({ o: q.o, p: q.p.map(([x, y]) => [x, y + c]) })) })) };
  }
  if (e.k === 'x') {
    const d = fy(e.y1) - e.y1;
    return { ...e, m: [...e.m.slice(0, 5), e.m[5] + d], y0: e.y0 + d, y1: e.y1 + d };
  }
  const alto = e.y1 - e.y0 >= 14;
  const d = fy((e.y0 + e.y1) / 2) - (e.y0 + e.y1) / 2;
  const f = alto ? fy : (y) => y + d;
  const cam = e.cam.map((c) => ({ o: c.o, p: c.p.map(([x, y]) => [x, f(y)]) }));
  return { ...e, cam, ...cveCaixa(cam.flatMap((c) => c.p)) };
}
const cveDescer = (o, d) => {
  o.atomos.forEach((a) => { a.y1 -= d; a.y0 -= d; a.linhas.forEach((l) => { l.y -= d; }); });
  o.graf = o.graf.map((e) => cveMover(e, (y) => y - d));
};

// distância entre um parágrafo comum e o vizinho: a do lugar, para o incluído não ficar mais solto nem mais apertado que os outros
function cveVao(doc, pg, p) {
  const u = p.l[p.l.length - 1];
  const viz = pg.pars.filter((q) => q !== p && !q.fixo && !q.cel && !q.titulo && Math.abs(q.l[0].x - p.l[0].x) < 3 && Math.abs(q.l[0].tam - u.tam) < 0.6);
  const vaos = p.titulo ? [] : viz.map((q) => (q.l[0].y < u.y ? u.y - q.l[0].y : q.l[q.l.length - 1].y - p.l[0].y));
  const passo = (doc.passo[Math.round(u.tam * 2)] || 1.45) * u.tam;
  return Math.max(passo + 2, Math.min(doc.entre, ...vaos.filter((v) => v > 0)));
}
// refaz uma página com a lista de blocos editada. Devolve { atomos, graf, fixos } já com as alturas novas
function cveRefazerPagina(doc, pg, ed, avisos) {
  const faixas = cveFaixas(pg);
  let desce = 0; // quanto o que vem abaixo desceu até aqui
  const nos = [];
  const some = new Set();
  const ganha = [];
  const presos = new Map(); // linha do título: anda com ele, e não com o que vem abaixo
  const atomos = [];
  faixas.forEach((f, i) => {
    const velhoPe = Math.min(...f.c.map((c) => c.peTxt));
    let novoPe = Infinity;
    const linhas = [];
    f.colunas.forEach((col) => {
      let d = 0;
      let cur = null;
      const saida = (ls, p, tit) => {
        ls.forEach((l, k) => { l.p = p; l.n = k; l.de = ls.length; l.tit = tit; linhas.push(l); });
        cur = ls[ls.length - 1].y;
        novoPe = Math.min(novoPe, cvePe(ls[ls.length - 1]));
      };
      col.forEach((p, k) => {
        const e = ed.get(p.id);
        const pri = p.l[0].y;
        const ult = p.l[p.l.length - 1].y;
        const prox = p.titulo && !e.apagado && e.depois.length && faixas[i + 1] ? faixas[i + 1].c[0].p : null;
        const riscos = p.titulo && !e.apagado && e.depois.length ? cveRiscos(pg, p, prox) : [];
        // com linha embaixo do título, o texto incluído entra depois dela, na distância que o contrato já usa
        const abaixoDoRisco = riscos.length ? Math.max(doc.depoisTit, prox && !prox.cel && ult - prox.l[0].y <= 30 ? ult - prox.l[0].y : 0, ult - Math.min(...riscos.map((x) => x.y0)) + (e.depois[0].modelo || p).l[0].tam * 1.4) : 0;
        const inserir = (nv, ordem) => {
          const mod = nv.modelo || p;
          const { pals, escrito } = cvePalavras(doc, null, nv.txt, cveEstilo(mod));
          const depoisDoTit = p.titulo && !nv.antes && nv === e.depois[0];
          const dist = nv.tipo === 'titulo' ? doc.antesTit : p.cel ? cveCompor(doc, p, pals, 0).passo : depoisDoTit ? abaixoDoRisco || doc.depoisTit : cveVao(doc, pg, p);
          const y0 = cur === null ? pri : cur - dist;
          const r = cveCompor(doc, p, pals, y0, mod);
          nv.escrito = escrito;
          r.linhas.forEach((l) => { l.ordem = ordem; });
          saida(r.linhas, p, nv.tipo === 'titulo');
          d += dist + (r.linhas.length - 1) * r.passo;
          if (nv.tipo === 'titulo') { const s = faixas[i + 1]; const vao = s ? ult - s.c[0].p.l[0].y : doc.depoisTit; d += Math.max(0, doc.depoisTit - vao); }
          // entre um título e o texto dele: o vão de baixo passa a ser o de dois parágrafos
          else if (depoisDoTit) { const s = faixas[i + 1]; const seg = s && s.c[0].p; const vao = seg ? ult - seg.l[0].y : 0; const quer = seg && cveVao(doc, pg, seg); if (seg && !seg.titulo && !seg.cel && vao < 30 && vao > quer) d -= vao - quer; }
          const g = cveDoBloco(pg, mod).filter((x) => cveBolinha(mod, x) || mod.titulo && x.y1 < mod.l[mod.l.length - 1].y && cveFino(x));
          if (doc.pags[mod.np] === pg || mod.titulo) (doc.pags[mod.np] === pg ? g : cveDoBloco(doc.pags[mod.np], mod).filter((x) => cveFino(x) && x.y1 < mod.l[0].y)).forEach((x) => ganha.push({ e: x, d: (cveBolinha(mod, x) ? mod.l[0].y - y0 : mod.l[mod.l.length - 1].y - cur), faixa: f }));
        };
        e.antes.forEach((nv, j) => inserir(nv, -1 + j / 100));
        if (e.apagado) {
          cveDoBloco(pg, p).forEach((x) => some.add(x));
          if (cur === null && !e.depois.length && !col[k + 1]) return;
          const s = col[k + 1];
          d -= s ? pri - s.l[0].y : k ? col[k - 1].l[col[k - 1].l.length - 1].y - ult : 0;
        } else {
          let ls;
          if (e.txt === p.show) {
            ls = cveIguais(p);
            ls.forEach((l) => { l.y -= d; });
            e.escrito = p.mapa.length ? cveOrig(p) : p.show;
          } else {
            const { pals, escrito } = cvePalavras(doc, p, e.txt, cveEstilo(p));
            const r = cveCompor(doc, p, pals, pri - d);
            ls = r.linhas;
            if (p.l.length > 1 && ls.length <= p.l.length) ls.forEach((l, q) => { l.y = p.l[q].y - d; });
            e.escrito = escrito;
            pg.els.filter((x) => x.k === 'g' && cveFino(x) && p.l.some((l) => x.y1 <= l.y + 0.5 && x.y0 > l.y - l.tam * 0.35 && x.x0 >= l.x - 2 && x.x1 <= l.x2 + 2)).forEach((x) => { some.add(x); avisos.add('sublinhado'); });
          }
          ls.forEach((l) => { l.ordem = 0; });
          saida(ls, p, p.titulo);
          riscos.forEach((x) => presos.set(x, { d: ult - cur, faixa: f }));
          d += (ls[0].y - cur) - (pri - ult);
        }
        e.depois.forEach((nv, j) => inserir(nv, 1 + j / 100));
      });
    });
    if (!linhas.length) { // a faixa inteira saiu: some com ela e com o menor dos dois espaços em volta
      const ant = faixas[i - 1];
      const s = faixas[i + 1];
      const va = ant ? Math.max(0, ant.y0 - f.y1) : 0;
      const vp = s ? Math.max(0, f.y0 - s.y1) : 0;
      const tira = f.y1 - f.y0 + (ant && s ? Math.min(va, vp) : 0);
      nos.push({ y1: f.y1, corte: f.y1 - tira, desce, delta: -tira });
      desce -= tira;
      return;
    }
    const delta = velhoPe - novoPe;
    nos.push({ y1: f.y1, corte: velhoPe, desce, delta, pe: velhoPe });
    linhas.forEach((l) => { l.y -= desce; });
    const at = { y1: f.y1 - desce, y0: f.y0 - desce - delta, linhas, cel: f.cel, f };
    atomos.push(at);
    desce += delta;
  });
  // altura nova de um ponto qualquer da página
  const fy = (y) => {
    let s = 0;
    for (const n of nos) {
      if (y > n.y1 + 0.05) break;
      s = n.desce;
      if (y > n.corte + 0.05) { if (n.delta < 0) return Math.max(y - s, n.corte - s - n.delta); return y - s; }
      s = n.desce + n.delta;
    }
    return y - s;
  };
  const graf = [];
  pg.els.forEach((e, k) => {
    if (e.k === 't' || e.fixo || some.has(e)) return;
    const preso = presos.get(e);
    const n = cveMover(e, preso ? (y) => y - preso.d - nos[faixas.indexOf(preso.faixa)].desce : fy);
    if (n.y1 - n.y0 < 0.3 && e.y1 - e.y0 > 2) return;
    graf.push({ ...n, ordem: k });
  });
  ganha.forEach(({ e, d, faixa }) => {
    const no = nos[faixas.indexOf(faixa)];
    graf.push({ ...cveMover(e, (y) => y - d - no.desce), ordem: 1e6 });
  });
  return { atomos: cveAtomos(atomos, pg), graf };
}
// texto que o parágrafo tem no arquivo, com o marcador original
function cveOrig(p) {
  return cvePedacos(p.show, p.mapa).map((t) => (t.esp ? ' ' : '') + t.orig).join('');
}
// menores partes que podem mudar de página: linha de quadro inteira; parágrafo por linhas (nunca uma sozinha); título com o que vem depois
function cveAtomos(faixas, pg) {
  const out = [];
  faixas.forEach((f, i) => {
    const livre = !f.cel && f.f.colunas.length === 1;
    const alta = f.y1 - f.y0 > pg.alt * (f.f.colunas.length > 1 ? 0.75 : 0.4);
    const s = faixas[i + 1];
    const u = f.linhas.reduce((a, l) => (l.y < a.y ? l : a), f.linhas[0]);
    const curta = !f.cel && s && !s.cel && f.y0 - s.y1 < u.tam * 0.55 && u.x2 - u.x0 < pg.larg * 0.45 && s.linhas.length <= 4;
    const tit = f.linhas.every((l) => l.tit) || !f.cel && !!s && s.cel && f.linhas.length < 3;
    const cab = f.cel && f.linhas.length === 1 && s && s.cel && f.f.colunas.length === 1;
    if (!livre && !alta) { out.push({ y1: f.y1, y0: f.y0, linhas: f.linhas, cel: f.cel, gruda: curta || tit || cab }); return; }
    const ls = f.linhas.slice().sort((a, b) => b.y - a.y);
    const grupos = [];
    ls.forEach((l) => { const g = grupos[grupos.length - 1]; if (g && g[0].y - l.y < 3) g.push(l); else grupos.push([l]); });
    grupos.forEach((g, k) => {
      const l = g[0];
      const ult = k === grupos.length - 1;
      out.push({ y1: k ? Math.max(...g.map(cveTopo)) : f.y1, y0: ult ? f.y0 : Math.min(...g.map(cvePe)), linhas: g, cel: f.cel, dentro: f.cel, gruda: ult ? curta || tit : l.de > 1 && (l.n === 0 || l.n === l.de - 2) || l.tit && l.n < l.de - 1 });
    });
  });
  return out;
}

// ---------- 5 · páginas: o que não cabe segue na próxima ----------
function cveCortar(o, piso) {
  const { atomos } = o;
  const k0 = atomos.findIndex((a) => a.y0 < piso - 0.05);
  if (k0 < 0) return null;
  let k = k0;
  for (let n = 0; k > 0 && atomos[k - 1].gruda && n < 8; n++) k--;
  if (!k) k = k0;
  if (!k) throw cveErro('um trecho ficou maior que a página');
  const cima = atomos[k - 1].y0;
  const baixo = atomos[k].y1;
  const meio = (cima + baixo) / 2;
  const fica = [];
  const vai = [];
  o.graf.forEach((e) => {
    const c = (e.y0 + e.y1) / 2;
    if (e.k === 'g' && cveFino(e) && Math.abs(c - meio) < 1.6 && Math.abs(cima - baixo) < 1.5) { fica.push(e); vai.push({ ...e }); return; }
    if (e.k === 'g' && e.y1 > meio + 1 && e.y0 < meio - 1 && !(c < cima && c > baixo)) {
      fica.push(cvePodar(e, (y) => Math.max(y, meio)));
      vai.push(cvePodar(e, (y) => Math.min(y, meio)));
      return;
    }
    const sobe = c > cima || c > baixo && cima - c < c - baixo;
    (sobe ? fica : vai).push(e);
  });
  o.graf = fica;
  o.atomos = atomos.slice(0, k);
  return { atomos: atomos.slice(k), graf: vai };
}
function cvePodar(e, f) {
  const cam = e.cam.map((c) => ({ o: c.o, p: c.p.map(([x, y]) => [x, f(y)]) }));
  return { ...e, cam, ...cveCaixa(cam.flatMap((c) => c.p)) };
}
const cveAlto = (o) => Math.max(...o.atomos.map((a) => a.y1), ...o.graf.map((e) => e.y1));
const cveBaixo = (o) => Math.min(...o.atomos.map((a) => a.y0), ...o.graf.map((e) => e.y0));
function cveRodarPaginas(doc, refeitas) {
  const { pags } = doc;
  const piso = pags.map((pg) => {
    const meus = pg.pars.filter((p) => !p.fixo).map((p) => p.faixa.y0);
    return Math.min(doc.piso, ...meus);
  });
  const topos = pags.slice(1).map((pg) => Math.max(0, ...pg.pars.filter((p) => !p.fixo).map((p) => p.faixa.y1)));
  const topo = Math.min(pags[0].alt - 30, Math.max(...topos.filter(Boolean), pags[0].alt - 57));
  const saida = [];
  let vem = null;
  for (let i = 0; i < pags.length || vem; i++) {
    if (i > pags.length + 40) throw cveErro('o texto ficou longo demais');
    const base = pags[i] || pags[pags.length - 1];
    let o = refeitas[i] || (vem && pags[i] ? cveRefazerPagina(doc, pags[i], doc.ed, new Set()) : null);
    if (vem) {
      const alto = cveAlto(vem);
      const alt = alto - cveBaixo(vem);
      cveDescer(vem, alto - topo);
      if (o && o.atomos.length) {
        const pri = o.atomos[0];
        const ult = vem.atomos[vem.atomos.length - 1];
        const doTit = !pri.cel && ult.linhas.every((l) => l.tit) && !pri.linhas[0].tit; // o texto fica junto do título que veio da outra página
        const vao = pri.cel && ult.cel ? 0 : pri.linhas[0].tit ? doc.antesTit - 12 : doTit ? 2 : Math.max(4, doc.entre - pri.linhas[0].tam * 1.2);
        const desce = Math.max(cveAlto(o) - (topo - alt - vao), doTit ? Math.max(...pri.linhas.map((l) => l.y)) - (Math.min(...ult.linhas.map((l) => l.y)) - doc.depoisTit) : -1e9);
        if (desce > 0) cveDescer(o, desce);
        o = { atomos: vem.atomos.concat(o.atomos), graf: vem.graf.concat(o.graf), deFora: vem.atomos.length };
      } else o = { atomos: vem.atomos, graf: vem.graf };
      vem = null;
    }
    const pag = { base, nova: !pags[i], o };
    if (o) vem = cveCortar(o, pags[i] ? piso[i] : doc.piso);
    saida.push(pag);
  }
  // página que ficou sem nenhum texto sai do documento
  return saida.filter((p, i) => !p.o || p.o.atomos.length || saida.length === 1 || i === 0);
}

// ---------- 6 · o que não anda: fundo, topo e pé repetidos ----------
function cveMarcarFixos(doc) {
  const { pags } = doc;
  const chave = (e) => [e.k, e.x0, e.x1, e.y0, e.y1].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join('|');
  const vezes = {};
  pags.forEach((pg) => new Set(pg.els.filter((e) => e.k !== 't').map(chave)).forEach((k) => { vezes[k] = (vezes[k] || 0) + 1; }));
  let piso = 0;
  pags.forEach((pg) => {
    const fx = pg.pars.filter((p) => p.fixo);
    const pe = Math.max(0, ...fx.filter((p) => p.l[0].y < pg.alt / 2).map((p) => cveTopo(p.l[0])));
    const cab = Math.min(pg.alt, ...fx.filter((p) => p.l[0].y > pg.alt / 2).map((p) => cvePe(p.l[p.l.length - 1])));
    const flui = pg.pars.filter((p) => !p.fixo).map((p) => cvePe(p.l[p.l.length - 1]));
    let alto = pe;
    pg.els.forEach((e) => {
      if (e.k === 't') return;
      if (e.y1 - e.y0 > pg.alt * 0.8) e.fixo = 'fundo';
      else if (e.y1 <= pe + 16 && e.y1 <= Math.min(...flui, Infinity)) { e.fixo = 'pe'; alto = Math.max(alto, e.y1); }
      else if (e.y0 >= cab - 6 || e.k === 'x' && vezes[chave(e)] > 1 && e.y0 > pg.alt * 0.85) e.fixo = 'topo';
    });
    if (pe) piso = Math.max(piso, alto + 6);
  });
  const menor = Math.min(...pags.flatMap((pg) => pg.pars.filter((p) => !p.fixo).map((p) => cvePe(p.l[p.l.length - 1]))));
  doc.piso = piso || Math.min(57, Math.max(30, menor));
}

// ---------- 7 · conteúdo novo da página ----------
function cveEscrever(doc, pag, num, total) {
  const { base, o, nova } = pag;
  const rec = { Font: {}, XObject: {}, ExtGState: {} };
  const f = cvfNum;
  let s = '';
  const estado = (e) => {
    if (!e.gs) return '';
    const k = Object.keys(rec.ExtGState).find((n) => rec.ExtGState[n] === e.gs) || 'LG' + Object.keys(rec.ExtGState).length;
    rec.ExtGState[k] = e.gs;
    return `/${k} gs `;
  };
  const caminho = (cam) => cam.map((c) => {
    let k = 0;
    return c.o.map((op) => {
      if (op === 'h') return 'h';
      const n = op === 'c' ? 3 : 1;
      const ps = c.p.slice(k, k + n).map((p) => f(p[0]) + ' ' + f(p[1])).join(' ');
      k += n;
      return ps + ' ' + op;
    }).join(' ');
  }).join(' ');
  const desenho = (e) => {
    s += 'q ' + e.corte.map((c) => `${caminho(c.cam)} ${c.regra} n `).join('') + estado(e);
    if (e.k === 'x') {
      rec.XObject['LX' + e.ref] = `${e.ref} 0 R`;
      s += `${e.cor} ${e.m.map(f).join(' ')} cm /LX${e.ref} Do Q\n`;
      return;
    }
    const risca = /[SsBb]/.test(e.como);
    s += `${e.cor} ${risca ? `${e.corS} ${f(e.lw)} w ${e.traco} ` : ''}${caminho(e.cam)} ${e.como} Q\n`;
  };
  const cores = (g, np) => doc.pags[np].tinta[g.op] || { cor: g.cor, gs: '' };
  let ult = '';
  const linha = (l, np) => {
    const pcs = l.pcs.slice().sort((a, b) => a.x - b.x);
    let run = null;
    const solta = () => {
      if (!run) return;
      if (run.estilo !== ult) s += run.estilo + '\n';
      ult = run.estilo;
      s += `${run.tm} [${run.arr.join(' ')}] TJ\n`;
      run = null;
    };
    pcs.forEach(({ x, q }) => {
      const g = q.g;
      const c = cores(g, g.np !== undefined ? g.np : np);
      const fonte = q.win !== undefined ? (q.neg ? 'LTB' : 'LTN') : 'LF' + g.ref;
      rec.Font[fonte] = q.win !== undefined ? doc.helv(q.neg) : `${g.ref} 0 R`;
      const y = l.y + (q.dy || 0);
      const estilo = `${estado(c)}${c.cor} /${fonte} 1 Tf`;
      const k = [estilo, f(g.m[0]), f(g.m[3]), f(y)].join('|');
      const w = q.novo ? q.w : g.w * g.m[0]; // avanço que a fonte dá sozinha
      if (run && run.k === k) {
        const vao = (x - run.x) / g.m[0] * 1000;
        if (Math.abs(vao) > 0.4) run.arr.push(f(-vao));
      } else {
        solta();
        run = { k, estilo, tm: `${f(g.m[0])} 0 0 ${f(g.m[3])} ${f(x)} ${f(y)} Tm`, arr: [] };
      }
      run.arr.push(cvfHex(q.win !== undefined ? q.win : q.cod));
      run.x = x + w;
    });
    solta();
  };
  const fixos = base.els.filter((e) => e.fixo);
  fixos.forEach(desenho);
  o.graf.forEach(desenho);
  s += 'BT\n';
  const linhas = o.atomos.flatMap((a) => a.linhas);
  linhas.sort((a, b) => a.p.np - b.p.np || a.p.ord - b.p.ord || a.ordem - b.ordem || a.n - b.n);
  linhas.forEach((l) => linha(l, l.p.np));
  // rodapé e cabeçalho: iguais, com o número da página certo
  const np = doc.pags.indexOf(base);
  pag.fixo = [];
  base.pars.filter((p) => p.fixo).forEach((p) => {
    const e = doc.ed.get(p.id);
    let txt = e ? e.txt : p.show;
    txt = txt.replace(/(P[áa]gina|Page)(\s*)(\d+)/i, (m, a, b, n) => a + b + (nova ? num : n)).replace(/(\d+)(\s*(?:de|of|\/)\s*)(\d+)(?!.*\d)/i, (m, a, b, c) => (CVE_RODAPE.test(p.show) ? (Number(c) === doc.pags.length ? (/^\d+\s*\//.test(txt) && nova ? num : a) + b + total : m) : m));
    let ls = cveIguais(p);
    let escrito = cveOrig(p);
    if (txt !== p.show) {
      const r = cvePalavras(doc, p, txt, cveEstilo(p));
      ls = cveCompor(doc, p, r.pals, p.l[0].y).linhas;
      escrito = r.escrito;
      if (ls.length > p.l.length) throw cveErro('o texto do rodapé não cabe na linha dele: diminua o texto');
    }
    pag.fixo.push(cveJunta(escrito));
    ls.forEach((l) => linha(l, np));
  });
  s += 'ET\n';
  // texto girado (marca-d'água) fica no lugar
  const dos = new Set(base.pars.flatMap((p) => p.l.flatMap((l) => l.g.map((g) => g.i))));
  pag.girado = 0;
  base.glifos.forEach((g, i) => {
    if (dos.has(i) || !g.ch.trim() || Math.abs(g.m[1]) < 0.01 && Math.abs(g.m[2]) < 0.01) return;
    const c = cores(g, np);
    rec.Font['LF' + g.ref] = `${g.ref} 0 R`;
    s += `BT ${estado(c)}${c.cor} /LF${g.ref} 1 Tf ${g.m.map(f).join(' ')} Tm ${cvfHex(g.cod)} Tj ET\n`;
    pag.girado++;
  });
  const recursos = `<< /ProcSet [/PDF /Text /ImageB /ImageC /ImageI] ${Object.entries(rec).filter(([, x]) => Object.keys(x).length).map(([k, x]) => `/${k} << ${Object.entries(x).map(([n, v]) => `/${n} ${v}`).join(' ')} >>`).join(' ')} >>`;
  return { conteudo: s, recursos };
}
// páginas a mais ou a menos: a lista de páginas do arquivo acompanha
function cveArvore(objs, novos, entra, sai) {
  const feito = {};
  const dic = (ref) => feito[ref] || objs[ref].dict.trim();
  const conta = (ref, n) => {
    for (let r = ref, i = 0; r && i < 20; i++) {
      const d = dic(r);
      feito[r] = d.replace(/\/Count\s+(\d+)/, (m, q) => `/Count ${Number(q) + n}`);
      r = cvpRef(cvpValor(d, 'Parent'));
    }
  };
  const filhos = (ref, fn) => {
    const d = dic(ref);
    const v = cvpValor(d, 'Kids');
    const lista = cvpRef(v) && !v.startsWith('[') ? objs[cvpRef(v)].dict : v;
    feito[ref] = `<< ${cvfMiolo(cvfSem(d, 'Kids'))} /Kids [${fn(lista.match(/\d+\s+\d+\s+R/g) || []).join(' ')}] >>`;
  };
  entra.forEach(({ depois, ref }) => {
    const pai = cvpRef(cvpValor(objs[depois.ref] ? dic(depois.ref) : depois.dict, 'Parent'));
    filhos(pai, (l) => l.flatMap((r) => (cvpRef(r) === String(depois.ref) ? [r, `${ref} 0 R`] : [r])));
    conta(pai, 1);
  });
  sai.forEach((ref) => {
    const pai = cvpRef(cvpValor(dic(ref), 'Parent'));
    filhos(pai, (l) => l.filter((r) => cvpRef(r) !== String(ref)));
    conta(pai, -1);
  });
  Object.entries(feito).forEach(([r, d]) => novos.push([Number(r), d]));
}

// ---------- 8 · texto do contrato (conteúdo) ----------
// troca no texto guardado só o trecho dos blocos que mudaram; se o trecho não for encontrado inteiro, o texto é montado pelos blocos
function cveConteudo(base, ed, lista) {
  const { conteudo, blocos } = base;
  const C = [...conteudo.matchAll(CVE_TOK)].filter((m) => m[0].trim()).map((m) => ({ t: m[0], a: m.index, z: m.index + m[0].length }));
  const B = blocos.flatMap((b) => cvePedacos(b.txt).map((x) => ({ t: x.t, b })));
  const n = C.length;
  const m = B.length;
  const L = m + 1;
  // Documentos extensos podem exceder a memória da aba. Os blocos já estão na ordem da tela.
  if ((n + 1) * L > 32000000) {
    return { conteudo: lista.filter(x => !x.apagado).map(x => x.txt).join('\n'), inteiro: true };
  }
  const T = new Uint16Array((n + 1) * L);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * L + j] = C[i].t === B[j].t ? T[(i + 1) * L + j + 1] + 1 : Math.max(T[(i + 1) * L + j], T[i * L + j + 1]);
  const de = new Map();
  const dono = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (C[i].t === B[j].t) { dono[i] = B[j].b; if (!de.has(B[j].b.id)) de.set(B[j].b.id, []); de.get(B[j].b.id).push(i); i++; j++; } else if (T[(i + 1) * L + j] >= T[i * L + j + 1]) i++; else j++;
  }
  const trocas = [];
  let ok = true;
  const lugar = (id) => {
    const b = blocos.find((x) => x.id === id);
    const is = de.get(id) || [];
    if (!is.length || is.length < cvePedacos(b.txt).length) return null;
    const a = is[0];
    const z = is[is.length - 1];
    if (z - a + 1 !== is.length) return null;
    return { a: C[a].a, z: C[z].z };
  };
  blocos.forEach((b) => {
    const e = ed.get(b.id);
    const novos = e.antes.concat(e.depois);
    if (e.txt === b.txt && !e.apagado && !novos.length) return;
    const l = lugar(b.id);
    if (!l) { ok = false; return; }
    const antes = e.antes.map((x) => x.txt + '\n').join('');
    const depois = e.depois.map((x) => '\n' + x.txt).join('');
    trocas.push({ ...l, txt: antes + (e.apagado ? '' : e.txt) + depois, some: e.apagado && !novos.length });
  });
  const soTexto = (l) => l.filter((x) => !x.apagado).map((x) => x.txt).join('\n');
  if (!ok) return { conteudo: soTexto(lista), inteiro: true };
  let txt = conteudo;
  trocas.sort((x, y) => y.a - x.a).forEach((t) => {
    let { a, z } = t;
    if (t.some) { // some também a linha vazia
      if ((a === 0 || txt[a - 1] === '\n') && (z === txt.length || txt[z] === '\n')) { if (z < txt.length) z++; else if (a) a--; } else if (txt[a - 1] === ' ') a--;
    }
    txt = txt.slice(0, a) + t.txt + txt.slice(z);
  });
  // confere: as palavras do texto novo são as do antigo, menos as que saíram, mais as que entraram
  const conta = (ts, q, r) => ts.forEach((t) => { r[t] = (r[t] || 0) + q; });
  const r = {};
  const toks = (t) => cvePedacos(t).map((x) => x.t);
  conta(toks(conteudo), 1, r);
  blocos.forEach((b) => {
    const e = ed.get(b.id);
    conta(toks(b.txt), -1, r);
    e.antes.concat(e.apagado ? [] : [e], e.depois).forEach((x) => conta(toks(x.txt), 1, r));
  });
  conta(toks(txt), -1, r);
  return Object.values(r).every((v) => !v) ? { conteudo: txt, inteiro: false } : { conteudo: soTexto(lista), inteiro: true };
}
const cveNomes = (t) => varsDoTexto(t);
function cveDetectadas(antes, conteudo, velho) {
  const out = {};
  const eram = cveNomes(velho);
  cveNomes(conteudo).forEach((n) => {
    const vezes = conteudo.split(`[${n}]`).length - 1;
    if (antes && antes[n]) out[n] = { ...antes[n], vezes };
    else if (!eram.includes(n)) out[n] = { originais: [n], vezes, conferir: '', contexto: '' };
  });
  return out;
}

// ---------- 9 · conferência: lê o PDF pronto e compara ----------
async function cveConferir(doc, bytes, saida, antes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
  const pdf = await cvpAbrir(buf);
  const erro = (m) => { throw cveErro(m || 'o PDF pronto não ficou igual ao texto editado', { conferencia: true }); };
  if (pdf.paginas.length !== saida.length) erro('o PDF pronto ficou com outro número de páginas');
  let corrido = '';
  const palavras = {};
  const conta = (t, n) => (t.match(/[\p{L}\p{N}]+/gu) || []).forEach((w) => { palavras[w] = (palavras[w] || 0) + n; });
  let tem = '';
  for (const [i, ref] of pdf.paginas.entries()) {
    const pg = await cvpLerPagina(pdf, ref);
    const s = saida[i];
    const gl = pg.glifos.filter((g) => g.ch.trim());
    const t = gl.map((g) => g.ch).join('').replace(/\s+/g, '');
    if (!s.feita) {
      if (t !== s.base.glifos.map((g) => g.ch).join('').replace(/\s+/g, '')) erro();
      continue;
    }
    const pe = s.fixo.join('');
    const nPe = [...pe].length;
    const girado = s.girado;
    const cs = [...t];
    const meio = cs.slice(0, cs.length - girado).join('');
    if (!meio.endsWith(pe)) erro();
    corrido += meio.slice(0, meio.length - pe.length);
    tem += meio.slice(0, meio.length - pe.length);
    // nada fora da página, em cima do rodapé ou em cima de outro texto
    const nFluxo = cs.length - girado - nPe;
    let q = 0;
    const flui = gl.filter((g) => { q += [...g.ch].length; return q <= nFluxo; });
    const lim = Math.max(doc.margem + 3, ...s.base.glifos.map((g) => g.x2)) + 1;
    if (flui.some((g) => g.x < 8 || g.x2 > Math.min(s.base.larg - 8, lim))) erro('uma parte do texto ficou fora da margem');
    if (flui.some((g) => g.y - g.tam * 0.25 < Math.min(doc.piso, s.minimo) - 0.6 || g.y > s.base.alt - 14)) erro('uma parte do texto ficou fora da página');
    if (cveSobrepoe(gl) > s.sobre) erro('um texto ficou em cima de outro');
    pg.larg = s.base.larg;
    cvfParagrafos(pg).forEach((p) => conta(cveTexto(p).t, 1));
    s.base.pars.length && conta(s.textoFixo, -1);
  }
  const partes = antes.filter(Boolean);
  if ([...partes.join('')].length !== [...tem].length) erro();
  let resto = corrido;
  partes.slice().sort((a, b) => b.length - a.length).forEach((x) => {
    let k = resto.indexOf(x);
    if (k >= 0) { resto = resto.slice(0, k) + '\u0002' + resto.slice(k + x.length); return; }
    // parágrafo dividido entre duas páginas, com outro texto no meio
    for (let c = x.length - 1; c > 0; c--) {
      const a = resto.indexOf(x.slice(0, c));
      if (a < 0) continue;
      const b = resto.indexOf(x.slice(c), a + c);
      if (b < 0) break;
      resto = resto.slice(0, a) + '\u0002' + resto.slice(a + c, b) + '\u0002' + resto.slice(b + x.length - c);
      return;
    }
    erro();
  });
  if (resto.replace(/\u0002/g, '')) erro();
  return palavras;
}
// pares de letras uma em cima da outra
function cveSobrepoe(gl) {
  const l = gl.filter((g) => Math.abs(g.m[1]) < 0.01).slice().sort((a, b) => b.y - a.y);
  let n = 0;
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[i].y - l[j].y < l[i].tam * 0.62; j++) {
    const a = l[i];
    const b = l[j];
    const w = Math.min(a.x2 - a.x, b.x2 - b.x);
    if (Math.min(a.x2, b.x2) - Math.max(a.x, b.x) > w * 0.5) n++;
  }
  return n;
}

// ---------- 10 · entrada ----------
const cveLimpo = (t) => cveSimples(t).replace(/\s+/g, ' ').trim();
// lista editada: { id, txt, apagado } dos blocos do arquivo e { novo, tipo, txt } dos incluídos, na ordem da tela
// célula só do número do item: estreita demais para um texto
const cveEstreita = (p) => !!p.cel && p.cel[1] - p.cel[0] < 60;
function cveEdicao(base, lista) {
  const ed = new Map(base.blocos.map((b) => [b.id, { txt: b.txt, apagado: true, antes: [], depois: [] }]));
  const pars = new Map(base.doc.pags.flatMap((pg) => pg.pars).filter((p) => p.id).map((p) => [p.id, p]));
  const plana = lista.flatMap((x) => {
    const ls = String(x.txt || '').split(/\n+/).map(cveLimpo).filter(Boolean);
    if (x.apagado || !ls.length) return x.id ? [{ id: x.id, txt: '', apagado: true }] : [];
    return [{ ...x, txt: ls[0] }, ...ls.slice(1).map((t) => ({ novo: true, tipo: x.tipo === 'titulo' && !x.id ? 'titulo' : 'texto', txt: t }))];
  });
  let ant = null;
  const espera = [];
  plana.forEach((x) => {
    if (x.id) {
      const e = ed.get(x.id);
      e.apagado = !!x.apagado;
      if (!x.apagado) e.txt = x.txt;
      e.antes.push(...espera.splice(0));
      ant = x.id;
      return;
    }
    const p = ant && pars.get(ant);
    const e = ant && ed.get(ant);
    if (e && e.apagado && !e.depois.length && p && !cveEstreita(p) && !!p.titulo === (x.tipo === 'titulo')) { e.apagado = false; e.txt = x.txt; return; }
    if (e) e.depois.push(x); else espera.push({ ...x, antes: true });
  });
  // estilo do parágrafo novo: o do vizinho; depois de um título, o do próximo texto; título novo segue os títulos das cláusulas
  const fluxo = base.blocos.filter((b) => b.tipo !== 'rodape').map((b) => pars.get(b.id));
  // no quadro, o que entra depois do número do item vai para a célula ao lado, antes do texto dela
  fluxo.forEach((p, i) => {
    const seg = fluxo[i + 1];
    if (cveEstreita(p) && seg && seg.cel && !cveEstreita(seg)) ed.get(seg.id).antes.unshift(...ed.get(p.id).depois.splice(0).map((nv) => ({ ...nv, antes: true })));
  });
  const tits = fluxo.filter((p) => p.titulo);
  const clau = tits.filter((p) => /^(\d|CL[ÁA]USULA)/i.test(p.show));
  fluxo.forEach((p, i) => {
    const e = ed.get(p.id);
    e.antes.concat(e.depois).forEach((nv) => {
      if (p.cel) return;
      if (nv.tipo === 'titulo') { nv.modelo = clau.slice().sort((a, b) => Math.abs(fluxo.indexOf(a) - i) - Math.abs(fluxo.indexOf(b) - i))[0] || tits[tits.length - 1]; return; }
      if (p.titulo) nv.modelo = fluxo.slice(i + 1).find((q) => !q.titulo && !q.cel) || fluxo.slice(0, i).reverse().find((q) => !q.titulo && !q.cel);
    });
  });
  return { ed, plana };
}
// Devolve { bytes, conteudo, detectadas, visual: [avisos], paginas: [antes, depois], mudou: [páginas] } ou lança o motivo.
// logo: imagem usada só quando o documento precisa ser montado de novo
async function cveMontar(base, lista, logo) {
  const { doc } = base;
  const { ed, plana } = cveEdicao(base, lista);
  if (!plana.some((x) => !x.apagado && (!x.id || x.id[0] === 'b'))) throw cveErro('o contrato ficou sem texto');
  const novo = cveConteudo(base, ed, plana);
  const texto = { conteudo: novo.conteudo, detectadas: cveDetectadas(base.detectadas, novo.conteudo, base.conteudo) };
  let motivo = doc.motivo;
  if (!motivo) try { return { ...await cveNoArquivo(base, ed), ...texto }; } catch (e) {
    if (e.letra || e.soImagem || !(e.naoMove || e.conferencia || /página|margem/.test(e.message))) throw e;
    motivo = e.message;
  }
  // o visual do arquivo não pôde ser mantido: monta de novo no padrão Love Sale e avisa
  if (!logo) throw cveErro(motivo);
  const r = await cvTextoParaPdf(novo.conteudo, {}, logo);
  if (r.fora.length) throw cveErro(`a letra ou o símbolo “${r.fora[0]}” não existe na fonte do PDF. Troque por outra letra`, { letra: r.fora[0] });
  const pdf = await cvpAbrir(r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.length));
  return { bytes: r.bytes, ...texto, trechos: r.trechos, montado: motivo, visual: [], paginas: [doc.pags.length, pdf.paginas.length], mudou: [] };
}
// parágrafo dividido entre duas páginas: sem mudança, cada parte fica onde está; com mudança, a primeira leva o texto todo
function cvePartes(doc, ed) {
  doc.pags.forEach((pg) => pg.pars.filter((p) => p.inteiro).forEach((p) => {
    const e = ed.get(p.id);
    const { show, partes } = p.inteiro;
    const igual = !e.apagado && e.txt === show;
    if (igual) e.txt = p.show;
    partes.forEach((q, k) => ed.set(q.id, { txt: q.show, apagado: !igual, antes: [], depois: igual && k === partes.length - 1 ? e.depois.splice(0) : [] }));
  }));
}
// onde ficou cada linha dos parágrafos nas páginas refeitas: [página: [[número do parágrafo, x0, x1, y]]]. Guardado com a versão, para
// ninguém precisar adivinhar os parágrafos pela posição. Página que nunca mudou fica sem marcas e é lida como sempre
function cveTrechos(saida) {
  const r = (v) => Math.round(v * 10) / 10;
  const chave = ({ p, ordem }) => `${String(p.id || p.np + ':' + p.ini).split('~')[0]}|${ordem}`;
  const pags = saida.map(({ o, base }) => {
    if (o) return o.atomos.flatMap((a) => a.linhas);
    return base.marcas ? base.pars.filter((p) => !p.fixo).flatMap((p) => p.l.map((l) => ({ p, ordem: 0, x0: l.x, x2: l.x2, y: l.y }))) : null;
  });
  // o número segue a ordem do contrato
  const num = new Map();
  pags.flatMap((ls) => ls || []).sort((a, b) => a.p.ord - b.p.ord || a.ordem - b.ordem).forEach((l) => { if (!num.has(chave(l))) num.set(chave(l), num.size + 1); });
  return pags.map((ls) => ls && ls.map((l) => [num.get(chave(l)), r(l.x0), r(l.x2), r(l.y)]));
}
async function cveNoArquivo(base, ed) {
  const { doc } = base;
  cvePartes(doc, ed);
  const { pdf, pags } = doc;
  const { objs } = pdf;
  const visual = new Set();
  doc.ed = ed;
  doc.outraFonte = doc.partidas = false;
  pags.forEach((pg, i) => {
    pg.tinta = {};
    pg.els.forEach((e) => { if (e.k === 't') pg.tinta[e.op] = { cor: e.cor, gs: e.gs }; });
    pg.glifos.forEach((g) => { g.np = i; });
    pg.pars.forEach((p) => p.l.forEach((l) => l.g.forEach((g) => { g.np = i; })));
    pg.larg = pg.larg || 595;
  });
  cveMarcarFixos(doc);
  cveMedidas(doc);
  pags.forEach((pg) => { cveFaixas(pg); });
  const mexe = (p) => { const e = ed.get(p.id); return !!e && (e.apagado || e.txt !== p.show || e.antes.length || e.depois.length); };
  const refeitas = pags.map((pg) => (pg.pars.some((p) => !p.fixo && mexe(p)) ? cveRefazerPagina(doc, pg, ed, visual) : null));
  const saida = cveRodarPaginas(doc, refeitas);
  const total = saida.length;
  const outroTotal = total !== pags.length && pags.some((pg) => pg.pars.some((p) => p.fixo && /\d+\s*(?:de|of|\/)\s*\d+/i.test(p.show)));
  const peMuda = pags.some((pg) => pg.pars.some((p) => p.fixo && mexe(p)));
  const novos = [];
  let livre = Math.max(...Object.keys(objs).map(Number)) + 1;
  const helv = {};
  doc.helv = (neg) => {
    const k = neg ? 'Helvetica-Bold' : 'Helvetica';
    if (!helv[k]) {
      helv[k] = livre++;
      novos.push([helv[k], `<< /Type /Font /Subtype /Type1 /BaseFont /${k} /Encoding /WinAnsiEncoding >>`]);
    }
    return `${helv[k]} 0 R`;
  };
  const entra = [];
  const partes = [];
  let ante = null;
  for (const [i, pag] of saida.entries()) {
    const { base: pg } = pag;
    if (!pag.o && (outroTotal || peMuda)) pag.o = cveRefazerPagina(doc, pg, ed, visual);
    pag.ref = pag.nova ? livre++ : Number(pg.ref);
    if (pag.o) {
      const c = cveEscrever(doc, pag, i + 1, total);
      const st = livre++;
      novos.push([st, '<< /Filter /FlateDecode /Length @ >>', await cvfComprimir(c.conteudo)]);
      const limpo = ['Contents', 'Resources', 'StructParents', 'Annots', 'MediaBox', 'Tabs'].reduce(cvfSem, objs[pg.ref].dict.trim());
      if (/\/Annots/.test(objs[pg.ref].dict)) visual.add('links');
      const dict = `<< ${cvfMiolo(limpo)} /MediaBox [0 0 ${pg.larg} ${pg.alt}] /Contents ${st} 0 R /Resources ${c.recursos} >>`;
      novos.push([pag.ref, dict]);
      if (pag.nova) entra.push({ depois: { ref: ante.ref, dict: ante.dict }, ref: pag.ref });
      pag.dict = dict;
      pag.feita = true;
      pag.minimo = Math.min(...pg.pars.filter((p) => !p.fixo).map((p) => cvePe(p.l[p.l.length - 1])), doc.piso);
      pag.sobre = cveSobrepoe(pg.glifos.filter((g) => g.ch.trim()));
      pag.textoFixo = '';
    }
    ante = pag;
  }
  const sai = pags.filter((pg) => !saida.some((p) => p.base === pg && !p.nova)).map((pg) => pg.ref);
  if (entra.length || sai.length) cveArvore(objs, novos, entra, sai);
  // texto esperado nas páginas refeitas: os blocos delas, na ordem, e os que vieram de outra
  const feitas = new Set(saida.filter((p) => p.feita && !p.nova).map((p) => p.base));
  pags.filter((pg) => feitas.has(pg) || sai.includes(pg.ref)).forEach((pg) => pg.pars.filter((p) => !p.fixo && p.id).forEach((p) => {
    const e = ed.get(p.id);
    e.antes.concat(e.apagado ? [] : [e], e.depois).forEach((x) => {
      const pd = cvePedacos(x === e ? p.show : '', p.mapa);
      const orig = (n) => { const t = pd.find((q) => q.t === n); return t ? t.orig : n; };
      partes.push({ x, p, e, orig });
    });
  }));
  const bytes = cvfAnexar(pdf.bin, pdf.lat, cveUnicos(novos), livre);
  // o texto esperado vem do que a pessoa editou, com o marcador do arquivo no lugar do nome da variável
  const esperado = partes.map(({ x, p, e }) => {
    const seq = x === e ? cveMarcas(p, x.txt) : x.txt;
    return cveJunta(seq);
  });
  await cveConferir(doc, bytes, saida, esperado);
  if (doc.outraFonte) visual.add('fonte');
  if (total !== pags.length) visual.add('paginas');
  return { bytes, trechos: cveTrechos(saida), visual: [...visual], paginas: [pags.length, total], mudou: saida.map((p, i) => (p.feita ? i + 1 : 0)).filter(Boolean) };
}
// objeto escrito duas vezes: vale o último
const cveUnicos = (l) => [...new Map(l.map((x) => [x[0], x])).values()];
// o texto editado com o marcador que o arquivo tem ([Número]) no lugar do nome da variável
function cveMarcas(p, txt) {
  const fila = {};
  const era = p.inteiro || p;
  cvePedacos(era.show, era.mapa).forEach((t) => { if (t.orig !== t.t) (fila[t.t] = fila[t.t] || []).push(t.orig); });
  return txt.replace(/\[[^\[\]\n]{1,40}\]/g, (m) => (fila[m] && fila[m].length ? fila[m].shift() : m));
}
if (typeof module !== 'undefined') module.exports = { cveBlocos, cveMontar };
