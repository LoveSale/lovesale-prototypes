/* Contratos Digitáveis · Word vira PDF no padrão Love Sale (23/12/2026).
   Medidas e cores do modelo em arquivos/padrao/padrao-formatacao.txt. O texto não é reescrito: só muda a forma.
   Depois de montar, o PDF é lido de volta e comparado com o Word. Se faltar uma letra, o PDF não é usado. */

const CVP_PAG = { l: 595.28, a: 841.89, esq: 45, dir: 550.28, topo: 802, pe: 62 };
const CVP_COR = { azul: '0 0.337 0.702', verm: '0.851 0.016 0.161', texto: '0.2 0.255 0.333', forte: '0.059 0.09 0.165', cinza: '0.392 0.455 0.545', grupo: '0.278 0.333 0.412', borda: '0.796 0.835 0.882', risco: '0.886 0.91 0.941', fundo: '0.973 0.98 0.988', fundo2: '0.945 0.961 0.976', branco: '1 1 1' };
// letra → byte da Helvetica padrão (Windows-1252)
const CVP_BYTE = Object.fromEntries(Object.entries({ 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' }).map(([k, v]) => [v, Number(k)]));
// símbolos da fonte ZapfDingbats, também padrão do PDF: letra → [byte, largura]
const CVP_SIMB = { '❤': [164, 910], '♥': [170, 694], '✓': [51, 755], '✔': [52, 846], '✖': [54, 760], '✗': [55, 759], '✘': [56, 759], '→': [213, 838], '➔': [212, 894], '■': [110, 761], '★': [72, 816], '☎': [37, 719], '✉': [41, 690] };
// letras que a Helvetica não tem e que têm um equivalente comum
const cvpSimples = (s) => s.replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/[●▪◦‣∙]/g, '•').replace(/′/g, "'").replace(/″/g, '"');
function cvpCod(s) {
  return [...s].map((c) => {
    const n = c.codePointAt(0);
    if (CVP_SIMB[c]) return String.fromCharCode(CVP_SIMB[c][0]);
    if (CVP_BYTE[c]) return String.fromCharCode(CVP_BYTE[c]);
    if ((n >= 32 && n < 127) || (n > 160 && n < 256)) return c;
    const e = new Error(`usa a letra ou o símbolo “${c}”, que a fonte do PDF não tem`);
    throw e;
  }).join('');
}
const cvpLargTxt = (s, neg, tam) => [...s].reduce((t, c) => t + (CVP_SIMB[c] ? CVP_SIMB[c][1] : cvfLarg(c, neg)), 0) * tam / 1000;

// ---------- quebra de linha ----------
// trechos com negrito/itálico → linhas { pal: [{ pc: [{ t, b, i }], w }], fim }
function cvpQuebrar(runs, larg, tam, forca = {}) {
  const pals = [];
  let pal = null;
  const fechar = () => { if (pal) pals.push(pal); pal = null; };
  runs.forEach((r) => {
    const b = forca.b !== undefined ? forca.b : r.b;
    for (const p of cvpSimples(r.t).match(/\n|\t| +|_+|[^\s_]+/g) || []) {
      if (p === '\n') { fechar(); pals.push({ nl: true }); continue; }
      if (p === '\t') { fechar(); pals.push({ vao: true, pc: [], w: 0 }); continue; }
      if (p[0] === ' ') { fechar(); continue; }
      let t = p;
      if (p[0] === '_') while (t.length > 3 && cvpLargTxt(t, b, tam) > larg * 0.98) t = t.slice(1); // linha para preencher cabe na coluna
      if (!pal) pal = { pc: [], w: 0 };
      pal.pc.push({ t, b, i: r.i });
      pal.w += cvpLargTxt(t, b, tam);
    }
  });
  fechar();
  // palavra maior que a coluna: parte em pedaços
  const cabe = pals.flatMap((p) => {
    if (p.nl || p.vao || p.w <= larg) return [p];
    const out = [];
    let at = { pc: [], w: 0 };
    p.pc.forEach((pc) => [...pc.t].forEach((c) => {
      const w = cvpLargTxt(c, pc.b, tam);
      if (at.w + w > larg && at.pc.length) { out.push(at); at = { pc: [], w: 0, cola: true }; }
      const u = at.pc[at.pc.length - 1];
      if (u && u.b === pc.b && u.i === pc.i) u.t += c; else at.pc.push({ t: c, b: pc.b, i: pc.i });
      at.w += w;
    }));
    out.push(at);
    return out;
  });
  const esp = cvpLargTxt(' ', false, tam);
  const linhas = [];
  let l = { pal: [], w: 0 };
  const nova = (fim) => { linhas.push({ ...l, fim }); l = { pal: [], w: 0 }; };
  cabe.forEach((p) => {
    if (p.nl) { nova(true); return; }
    const w = p.vao ? tam * 1.5 : p.w;
    const mais = l.pal.length ? esp : 0;
    if (l.pal.length && l.w + mais + w > larg + 0.01) nova(false);
    l.w += (l.pal.length ? esp : 0) + w;
    l.pal.push(p.vao ? { ...p, w } : p);
  });
  if (l.pal.length) nova(true);
  const uteis = linhas.filter((x) => x.pal.some((p) => p.pc.length));
  // conferência 2: a quebra de linha não perdeu nenhuma letra
  const junta = (s) => s.replace(/\s+/g, '').replace(/_+/g, '_');
  if (junta(runs.map((r) => cvpSimples(r.t)).join('')) !== junta(uteis.map((x) => x.pal.map((p) => p.pc.map((q) => q.t).join('')).join('')).join(''))) throw new Error('não coube na página sem perder texto');
  return uteis;
}

// ---------- o que cada parágrafo é ----------
const cvpNeg = (b) => b.r.filter((x) => x.t.trim()).every((x) => x.b);
const cvpMai = (t) => t === t.toUpperCase() && /[A-ZÀ-Ú]{2}/.test(t);
const cvpCurto = (t, n) => t.length <= n && !/[\[\]_\n]/.test(t);
function cvpClassificar(blocos) {
  const out = blocos.map((b) => ({ ...b, papel: b.tipo === 't' ? 'tabela' : 'par' }));
  const p0 = out[0];
  let k = 0;
  if (p0 && p0.tipo === 'p' && !p0.rot && !p0.caixa) {
    const t = cvwTxt(p0);
    if (cvpCurto(t, 110) && !/[:;.]$/.test(t) && (p0.titulo || p0.nivel !== undefined || cvpNeg(p0) || cvpMai(t) || p0.jc === 'center')) {
      p0.papel = 'titulo';
      k = 1;
      const p1 = out[1];
      if (p1 && p1.tipo === 'p' && !p1.rot && !p1.caixa && p1.jc === 'center' && p0.jc === 'center' && cvpCurto(cvwTxt(p1), 110) && !/QUADRO|^\d/i.test(cvwTxt(p1))) { p1.papel = 'sub'; k = 2; }
    }
  }
  let assina = false;
  for (; k < out.length; k++) {
    const b = out[k];
    if (b.tipo !== 'p') continue;
    const t = cvwTxt(b);
    if (/^_{15,}$/.test(t)) { assina = true; b.papel = 'linha'; continue; }
    if (b.rot && b.rot.marcador) { b.papel = 'item'; continue; }
    const destaque = b.nivel !== undefined || cvpNeg(b) || cvpMai(t);
    const numerado = /^(CL[ÁA]USULA\b|\d{1,2}\s*[.)ªº–-]|[IVX]{1,5}\s*[.)–-])/i.test(t);
    if (!cvpCurto(t, 110) || !destaque || /[;,]$/.test(t)) continue;
    if (/^QUADRO\b/i.test(t) && out[k + 1] && out[k + 1].tipo === 't') b.papel = 'faixa';
    else if (numerado || (!assina && !/:./.test(t))) b.papel = 'clausula';
  }
  return out;
}

// ---------- desenho ----------
function cvpMontador() {
  const pags = [];
  let y = 0, pg = null, par = 0;
  const n = (v) => String(Math.round(v * 100) / 100);
  const api = {
    pags,
    get y() { return y; },
    set y(v) { y = v; },
    par() { return ++par; }, // número do parágrafo que as linhas seguintes escrevem (o.par)
    nova() { pg = { ops: '', ordem: '', trechos: [] }; pags.push(pg); y = CVP_PAG.topo; },
    cabe(alt) { if (y - alt < CVP_PAG.pe) api.nova(); },
    ret(x, y0, w, h, cor) { pg.ops += `${cor} rg ${n(x)} ${n(y0)} ${n(w)} ${n(h)} re f\n`; },
    risco(x0, y0, x1, y1, cor, esp = 0.75) { pg.ops += `${cor} RG ${esp} w ${n(x0)} ${n(y0)} m ${n(x1)} ${n(y1)} l S\n`; },
    logo(x, y0, w, h) { pg.ops += `q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(y0)} cm /Logo Do Q\n`; },
    linha(l, x, yb, larg, o) {
      const pal = l.pal;
      const vaos = pal.length - 1;
      const just = o.jc === 'just' && !l.fim && vaos > 0 && !pal.some((p) => p.vao) ? (larg - l.w) / vaos : 0;
      const x0 = o.jc === 'center' ? x + (larg - l.w) / 2 : o.jc === 'right' ? x + larg - l.w : x;
      if (o.par) pg.trechos.push([o.par, x0, x0 + l.w + just * vaos, yb].map((v) => Math.round(v * 10) / 10));
      let s = `BT ${o.cor} rg ${n(just)} Tw ${n(x0)} ${n(yb)} Td`;
      let fonte = '', buf = '';
      const solta = () => { if (buf) s += ` (${cvpCod(buf).replace(/[\\()]/g, '\\$&')}) Tj`; buf = ''; };
      pal.forEach((p, i) => {
        if (i) buf += ' ';
        if (p.vao) { buf += ' '.repeat(Math.max(1, Math.round(p.w / cvpLargTxt(' ', false, o.tam)))); return; }
        p.pc.forEach((q) => [...q.t].forEach((c) => {
          const f = CVP_SIMB[c] ? 'F5' : 'F' + (1 + (q.b ? 1 : 0) + (q.i ? 2 : 0));
          if (f !== fonte) { solta(); s += ` /${f} ${o.tam} Tf`; fonte = f; }
          buf += c;
          pg.ordem += cvpCod(c);
        }));
      });
      solta();
      pg.ops += s + ' 0 Tw ET\n';
    }
  };
  api.nova();
  return api;
}

function cvpDesenhar(blocos, bordas, troca = (b) => b) {
  const m = cvpMontador();
  const { esq, dir } = CVP_PAG;
  const L = dir - esq;
  const bs = cvpClassificar(blocos).map((b) => troca(b));
  const runs = (b) => (b.rot && !b.rot.marcador ? [{ t: b.rot.txt + ' ', b: cvpNeg(b), i: false }] : []).concat(b.r);
  // cabeçalho: logo, título e subtítulo
  const tit = bs[0] && bs[0].papel === 'titulo' ? bs[0] : null;
  const sub = tit && bs[1] && bs[1].papel === 'sub' ? bs[1] : null;
  const lt = tit ? cvpQuebrar(tit.r, L - 60, 14, { b: true }) : [];
  const ls = sub ? cvpQuebrar(sub.r, L - 60, 9, { b: true }) : [];
  const altT = Math.max(36.5, lt.length * 17 + ls.length * 12);
  m.logo(esq, m.y - (altT + 36.5) / 2, 54.75, 36.5);
  let yt = m.y - (altT - lt.length * 17 - ls.length * 12) / 2;
  const pTit = m.par(), pSub = m.par();
  lt.forEach((l) => { m.linha(l, esq + 60, yt - 13.5, L - 60, { par: pTit, tam: 14, cor: CVP_COR.azul, jc: 'center' }); yt -= 17; });
  ls.forEach((l) => { m.linha(l, esq + 60, yt - 9.5, L - 60, { par: pSub, tam: 9, cor: CVP_COR.verm, jc: 'center' }); yt -= 12; });
  m.y -= altT + 6;
  m.risco(esq, m.y, dir, m.y, CVP_COR.azul, 1.5);
  m.y -= 10;

  const escrever = (b, o) => {
    const x = esq + (o.rec || 0);
    const w = dir - x;
    const li = cvpQuebrar(o.runs || runs(b), w, o.tam, o.forca);
    o = { ...o, par: m.par() };
    // nunca deixa só uma linha do parágrafo no fim ou no começo da página
    li.forEach((l, i) => {
      const junto = i === 0 && li.length > 1 ? (li.length === 3 ? 3 : 2) : i === li.length - 2 && li.length > 2 ? 2 : 1;
      m.cabe(o.passo * junto + (i === 0 ? o.depois || 0 : 0));
      if (i === 0 && b.rot && b.rot.marcador) m.linha({ pal: [{ pc: [{ t: '•', b: false }], w: 3 }], w: 3, fim: true }, x - 11, m.y - o.tam, 10, { ...o, jc: 'left', par: 0 });
      m.linha(l, x, m.y - o.tam, w, o);
      m.y -= o.passo;
    });
  };
  bs.forEach((b, k) => {
    if (b.papel === 'titulo' || b.papel === 'sub') return;
    const jc = b.jc === 'center' ? 'center' : /^(right|end)$/.test(b.jc) ? 'right' : 'just';
    if (b.papel === 'tabela') { cvpTabela(m, b); return; }
    if (b.papel === 'faixa') {
      const li = cvpQuebrar(runs(b), L - 12, 9, { b: true });
      m.cabe(60);
      const h = li.length * 12 + 5;
      m.ret(esq, m.y - h, L, h, CVP_COR.azul);
      const par = m.par();
      li.forEach((l, i) => m.linha(l, esq + 6, m.y - 12 - i * 12, L - 12, { par, tam: 9, cor: CVP_COR.branco, jc: 'left' }));
      m.y -= h + 10;
      return;
    }
    if (b.papel === 'clausula') {
      const li = cvpQuebrar(runs(b), L, 10, { b: true });
      m.y -= m.y < CVP_PAG.topo ? 9 : 0;
      m.cabe(li.length * 12 + 42);
      const par = m.par();
      li.forEach((l) => { m.linha(l, esq, m.y - 9.5, L, { par, tam: 10, cor: CVP_COR.azul, jc: jc === 'center' ? 'center' : 'left' }); m.y -= 12; });
      m.y -= 2;
      m.risco(esq, m.y, dir, m.y, CVP_COR.risco);
      m.y -= 5;
      return;
    }
    if (b.papel === 'linha') { // linha de assinatura: fica na mesma página dos dados de quem assina
      let seg = 0;
      while (seg < 5 && bs[k + 1 + seg] && bs[k + 1 + seg].papel === 'par' && cvwTxt(bs[k + 1 + seg]).length < 90) seg++;
      m.y -= 20;
      m.cabe(16 + seg * 17);
    }
    const nivel = b.rot ? Math.min(b.rot.nivel, 5) : 0;
    escrever(b, { tam: 9.5, passo: 13.8, cor: CVP_COR.texto, jc: b.papel === 'linha' && jc === 'just' ? 'left' : jc, rec: b.papel === 'item' ? 14 + nivel * 12 : nivel * 12 });
    m.y -= 3.75;
  });
  // rodapé em todas as páginas: texto do cabeçalho/rodapé do Word, rubricas e número da página
  const temRub = bordas.some((t) => /RUBRICA/i.test(t));
  const pe = bordas.length ? cvpQuebrar([{ t: bordas.join('   ·   '), b: false }], L * 0.62, 8.5) : [];
  if (pe.length > 3) throw new Error('tem um cabeçalho ou rodapé longo demais');
  const total = m.pags.length;
  const pags = m.pags.slice();
  pags.forEach((p, i) => {
    const r = cvpRodape(pe, temRub, i + 1, total);
    p.ops += r.ops;
    p.ordem += r.ordem;
  });
  return { pags, blocos: bs };
}
function cvpRodape(pe, temRub, num, total) {
  const m = cvpMontador();
  const { esq, dir } = CVP_PAG;
  const o = { tam: 8.5, cor: CVP_COR.cinza, jc: 'left' };
  m.risco(esq, 52, dir, 52, CVP_COR.risco);
  pe.forEach((l, i) => m.linha(l, esq, 38 - i * 10, dir - esq, o));
  const solta = (t, x, jc) => { const [l] = cvpQuebrar([{ t, b: false }], 200, 8.5); m.linha(l, x, 38, 200, { ...o, jc }); };
  if (!temRub) {
    const x = pe.length ? esq + (dir - esq) * 0.64 : esq;
    solta('Rubricas:', x, 'left');
    m.risco(x + 40, 36.5, x + (pe.length ? 105 : 140), 36.5, CVP_COR.cinza, 0.5);
  }
  solta(`Página ${num} de ${total}`, dir - 200, 'right');
  return m.pags[0];
}

// ---------- tabela ----------
// tabela sem borda só com assinaturas lado a lado: fica sem borda e o texto é lido coluna por coluna
function cvpAssinaturas(t) {
  if (!t.semBorda) return false;
  return t.linhas.some((l) => l.cels.filter((c) => /_{8,}|^(nome|assinatura|cpf)\s*:/i.test(c.pars.map(cvwTxt).join(' '))).length >= 2);
}
function cvpTabela(m, t) {
  const { esq, dir } = CVP_PAG;
  const L = dir - esq;
  const nCol = Math.max(...t.linhas.map((l) => l.cels.reduce((s, c) => s + c.span, 0)));
  const txt = (c) => c.pars.map(cvwTxt).join(' ');
  const cheias = t.linhas.filter((l) => l.cels.length === nCol);
  const col = (k) => cheias.map((l) => txt(l.cels[k]));
  const quadro = !t.semBorda && nCol === 3 && cheias.length && col(0).every((x) => /^\d{0,3}[.)]?$/.test(x)) && col(1).every((x) => x.length <= 60);
  const ficha = !t.semBorda && !t.itens && nCol === 2 && cheias.length && col(0).every((x) => x.length <= 45);
  let ws;
  if (quadro) ws = [24, 120, L - 144];
  else if (t.itens) ws = [24, L - 24];
  else if (ficha) ws = [130, L - 130];
  else {
    const g = t.larg.length === nCol && t.larg.every((x) => x > 0) ? t.larg : Array(nCol).fill(1);
    const s = g.reduce((a, b) => a + b, 0);
    ws = g.map((x) => Math.max(26, x / s * L));
    const s2 = ws.reduce((a, b) => a + b, 0);
    ws = ws.map((x) => x / s2 * L);
  }
  const pad = t.semBorda ? 2 : 6;
  const passo = t.semBorda ? 12 : 10.5;
  const tam = t.semBorda ? 8.5 : 9;
  const prontas = t.linhas.map((l, iL) => {
    const t1 = l.cels.length === 1 ? txt(l.cels[0]) : '';
    const grupo = !t.semBorda && l.cels.length === 1 && t1 && cvpCurto(t1, 90) && (nCol > 1 || cvpMai(t1));
    const cab = !t.semBorda && !quadro && !ficha && nCol > 1 && (l.cab || (iL === 0 && l.cels.every((c) => txt(c) && c.pars.every(cvpNeg))));
    let c0 = 0;
    const cels = l.cels.map((c, k) => {
      const ult = k === l.cels.length - 1;
      const x = esq + ws.slice(0, c0).reduce((a, b) => a + b, 0);
      const fim = ult ? dir : esq + ws.slice(0, c0 + c.span).reduce((a, b) => a + b, 0);
      const rotulo = (quadro && c0 < 2 && !grupo && l.cels.length > 1) || (t.itens && c0 === 0 && l.cels.length > 1) || (ficha && c0 === 0 && l.cels.length > 1);
      const num = (quadro || t.itens) && c0 === 0 && l.cels.length > 1;
      c0 += c.span;
      const vazia = cvpCelVazia(l, k);
      const pars = vazia ? [{ r: [{ t: vazia, b: false }] }] : c.pars;
      const lin = pars.map((p) => [p, m.par()]).flatMap(([p, par]) => cvpQuebrar((p.rot ? [{ t: p.rot.txt + ' ', b: cvpNeg(p) }] : []).concat(p.r), fim - x - pad * 2, tam, grupo || rotulo || cab ? { b: true } : {})
        .map((y) => ({ y, par, jc: num || p.jc === 'center' ? 'center' : /^(right|end)$/.test(p.jc || '') ? 'right' : 'left' })));
      return { x, fim, lin, cont: c.cont, fundo: grupo || cab ? CVP_COR.fundo2 : rotulo ? CVP_COR.fundo : '', cor: grupo || cab ? CVP_COR.grupo : CVP_COR.forte };
    });
    return { cels, grupo, alt: Math.max(1, ...cels.map((c) => c.lin.length)) * passo + (t.semBorda ? 2 : 8) };
  });
  const maxPag = CVP_PAG.topo - CVP_PAG.pe;
  const pintar = (cels, alt) => {
    const y0 = m.y - alt;
    if (!t.semBorda) cels.forEach((c) => c.fundo && m.ret(c.x, y0, c.fim - c.x, alt, c.fundo));
    cels.forEach((c) => c.lin.forEach((l, i) => m.linha(l.y, c.x + pad, m.y - (t.semBorda ? 1 : 4) - tam * 0.86 - i * passo, c.fim - c.x - pad * 2, { par: l.par, tam, cor: c.cor, jc: l.jc })));
    if (!t.semBorda) {
      cels.forEach((c) => { if (!c.cont) m.risco(c.x, m.y, c.fim, m.y, CVP_COR.borda); m.risco(c.x, y0, c.x, m.y, CVP_COR.borda); });
      m.risco(dir, y0, dir, m.y, CVP_COR.borda);
    }
    m.y = y0;
  };
  const fechar = () => { if (!t.semBorda) m.risco(esq, m.y, dir, m.y, CVP_COR.borda); };
  if (t.semBorda) { m.y -= 8; const tot = prontas.reduce((s, l) => s + l.alt, 0); if (tot < maxPag) m.cabe(tot); }
  prontas.forEach((l, i) => {
    const pede = l.alt + ((l.grupo || i === 0) && prontas[i + 1] ? Math.min(prontas[i + 1].alt, 80) : 0); // título do grupo e cabeçalho não ficam sozinhos no fim da página
    if (l.alt <= maxPag) {
      if (m.y - pede < CVP_PAG.pe && m.y < CVP_PAG.topo) { fechar(); m.nova(); }
      pintar(l.cels, l.alt);
      return;
    }
    // linha maior que uma página: continua na seguinte
    let resto = l.cels;
    while (resto.some((c) => c.lin.length)) {
      let n = Math.floor((m.y - CVP_PAG.pe - 8) / passo);
      if (n < 3) { fechar(); m.nova(); n = Math.floor((m.y - CVP_PAG.pe - 8) / passo); }
      const parte = resto.map((c) => ({ ...c, lin: c.lin.slice(0, n) }));
      pintar(parte, Math.max(...parte.map((c) => c.lin.length)) * passo + 8);
      resto = resto.map((c) => ({ ...c, lin: c.lin.slice(n) }));
    }
  });
  fechar();
  m.y -= 12;
}
// "Rótulo | (vazio)" ganha a linha para preencher, para o campo existir no PDF; título de grupo não
function cvpCelVazia(l, k) {
  if (l.semBorda || l.cels.length !== 2 || k !== 1 || l.cels[1].pars.length || l.cels[1].cont || !l.cels[0].pars.length) return '';
  const rot = l.cels[0].pars.map(cvwTxt).join(' ');
  return cvpMai(rot) && !/:$/.test(rot) && cvlParte(rot) && !cvlCampo(rot) ? '' : CVW_LACUNA;
}

// ---------- texto para achar os campos (mesma ordem e mesmo formato da importação) ----------
function cvpTextoWord(blocos, bordas) {
  const linhas = blocos.flatMap((b) => {
    if (b.tipo === 'p') return [cvwTxt(b)];
    const cel = (c) => c.pars.map(cvwTxt).join('\n').trim();
    const nCol = Math.max(...b.linhas.map((l) => l.cels.length));
    if (b.semBorda && nCol > 1) return Array.from({ length: nCol }, (_, k) => b.linhas.map((l) => (l.cels[k] ? cel(l.cels[k]) : '')).filter(Boolean)).flat();
    return b.linhas.map((l) => {
      const c = l.cels.map((x, k) => cel(x) || cvpCelVazia(l, k));
      const uteis = c.filter(Boolean);
      if (uteis.length <= 1) return uteis[0] || '';
      if (c.length === 2) return `${c[0]}${/:$/.test(c[0]) ? '' : ':'} ${c[1]}`;
      if (/^\d{1,3}[.)]?$/.test(c[0])) return `${c[0]} ${c[1]}\n${c.slice(2).join('\n')}`;
      return c.join(' | ');
    });
  });
  return cvpSimples(linhas.concat(bordas).filter(Boolean).join('\n'));
}

// ---------- arquivo ----------
// logo PNG (RGB, sem transparência) entra como está no arquivo
function cvpPng(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const dados = [];
  let p = 8, w = 0, h = 0;
  while (p < u8.length) {
    const n = dv.getUint32(p);
    const tipo = String.fromCharCode(...u8.subarray(p + 4, p + 8));
    if (tipo === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); if (u8[p + 16] !== 8 || u8[p + 17] !== 2 || u8[p + 20]) throw new Error('logo em formato não aceito'); }
    if (tipo === 'IDAT') dados.push(u8.subarray(p + 8, p + 8 + n));
    p += 12 + n;
  }
  const junto = new Uint8Array(dados.reduce((s, d) => s + d.length, 0));
  let k = 0;
  dados.forEach((d) => { junto.set(d, k); k += d.length; });
  return { w, h, dados: junto };
}
async function cvpArquivo(pags, logo) {
  const g = cvpPng(logo);
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', ''];
  ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'].forEach((f) => objs.push(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
  objs.push([`<< /Type /XObject /Subtype /Image /Width ${g.w} /Height ${g.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${g.w} >> /Length ${g.dados.length} >>`, g.dados]);
  const largs = Array.from({ length: 224 }, (_, i) => (Object.values(CVP_SIMB).find((x) => x[0] === i + 32) || [0, 278])[1]);
  objs.push(`<< /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats /FirstChar 32 /LastChar 255 /Widths [${largs.join(' ')}] >>`);
  const kids = [];
  for (const p of pags) {
    const st = await cvfComprimir(p.ops);
    objs.push([`<< /Filter /FlateDecode /Length ${st.length} >>`, st]);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${CVP_PAG.l} ${CVP_PAG.a}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 8 0 R >> /XObject << /Logo 7 0 R >> >> /Contents ${objs.length} 0 R >>`);
    kids.push(`${objs.length} 0 R`);
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  const partes = [];
  let tam = 0;
  const por = (x) => { const u = typeof x === 'string' ? Uint8Array.from(x, (c) => c.charCodeAt(0) & 255) : x; partes.push(u); tam += u.length; };
  por('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const pos = objs.map((o, i) => {
    const ini = tam;
    por(`${i + 1} 0 obj\n`);
    if (Array.isArray(o)) { por(`${o[0]}\nstream\n`); por(o[1]); por('\nendstream\nendobj\n'); } else por(`${o}\nendobj\n`);
    return ini;
  });
  const xr = tam;
  por(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
  const out = new Uint8Array(tam);
  let k = 0;
  partes.forEach((u) => { out.set(u, k); k += u.length; });
  return out;
}

// ---------- conferência 3: abre o PDF pronto e compara com o Word ----------
async function cvpConferirPdf(bytes, pags, blocos, bordas) {
  const pdf = await cvpAbrir(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const erro = () => { throw new Error('ficou diferente do Word na conferência'); };
  if (pdf.paginas.length !== pags.length) erro();
  let noPdf = '';
  for (const [i, ref] of pdf.paginas.entries()) {
    const { glifos } = await cvpLerPagina(pdf, ref);
    const letras = glifos.filter((g) => g.cod !== ' ');
    if (letras.map((g) => g.cod).join('') !== pags[i].ordem.replace(/ /g, '')) erro();
    if (letras.some((g) => g.x < CVP_PAG.esq - 1 || g.x2 > CVP_PAG.dir + 1 || g.y < 10 || g.y > CVP_PAG.topo)) erro(); // nada cortado na borda
    noPdf += letras.filter((g) => g.y > CVP_PAG.pe - 8).map((g) => g.cod).join('');
  }
  // toda letra do Word está no PDF, na mesma quantidade (linha para preencher conta como uma)
  const pars = blocos.flatMap((b) => (b.tipo === 'p' ? [b] : b.linhas.flatMap((l) => l.cels.flatMap((c, k) => (c.pars.length ? c.pars : [{ r: [{ t: cvpCelVazia(l, k) }] }])))));
  const conta = (s) => { const c = {}; for (const x of s.replace(/_+/g, '_')) c[x] = (c[x] || 0) + 1; delete c._; return JSON.stringify(Object.entries(c).sort()); };
  const doWord = pars.map((p) => (p.rot ? p.rot.txt : '') + p.r.map((r) => r.t).join('')).join(' ');
  if (conta(noPdf) !== conta(cvpCod(cvpSimples(doWord).replace(/\s+/g, '')))) erro();
}

// ---------- entrada ----------
// Devolve { texto, bytes, conta, avisos }; sem PDF possível, { texto, motivo }. Word ilegível: lança o erro.
async function cvWordParaPdf(buf, logo) {
  const lido = await cvwLer(buf);
  const { bordas, avisos } = lido;
  const blocos = lido.blocos.map((b) => {
    if (b.tipo !== 't') return b;
    const semBorda = cvpAssinaturas(b);
    return { ...b, semBorda, linhas: b.linhas.map((l) => ({ ...l, semBorda })) };
  });
  if (!blocos.length) throw new Error('não tem texto');
  const texto = cvpTextoWord(blocos, bordas);
  const conta = { paragrafos: blocos.filter((b) => b.tipo === 'p').length, tabelas: blocos.filter((b) => b.tipo === 't').length };
  try {
    const { pags } = cvpDesenhar(blocos, bordas);
    const bytes = await cvpArquivo(pags, logo);
    await cvpConferirPdf(bytes, pags, blocos, bordas);
    return { texto, bytes, conta: { ...conta, paginas: pags.length }, avisos, bordas };
  } catch (e) {
    return { texto, motivo: e.message, avisos, conta, bordas };
  }
}

// ---------- contrato que só tem o texto (26/12/2026) ----------
// Sem arquivo guardado, as páginas são montadas com o texto do contrato, no mesmo padrão do Word.
const CVP_TROCAS = { '\u00a0': ' ', '☑': '[X]', '☒': '[X]', '☐': '[ ]', '‐': '-', '‑': '-', '−': '-', '⁄': '/' };
// letra que a fonte do PDF não tem: usa a equivalente sem acento; sem equivalente, “?” (a tela avisa quais foram)
function cvpLimpar(s, fora) {
  return [...cvpSimples(String(s || '').normalize('NFC'))].map((c) => {
    if (CVP_TROCAS[c]) return CVP_TROCAS[c];
    if (c === '\n' || c === '\t') return c;
    if (/[\p{Cc}\p{Cf}\uFE0F]/u.test(c)) return '';
    try { cvpCod(c); return c; } catch (e) { /* tenta a letra equivalente */ }
    const s2 = c.normalize('NFKD').replace(/\p{M}/gu, '');
    try { cvpCod(s2); if (s2) return s2; } catch (e) { /* sem equivalente */ }
    fora.add(c);
    return '?';
  }).join('');
}
const cvpPar = (t, jc) => ({ tipo: 'p', r: [{ t, b: false, i: false }], ...(jc ? { jc } : {}) });
// "QUADRO INICIAL" com itens numerados (1 Proprietário…, 2 Imobiliária…) vira a faixa azul com a tabela. Só quando dá para
// saber onde o quadro termina (a primeira cláusula); na dúvida, tudo continua como parágrafo.
function cvpQuadroTexto(linhas) {
  const q = linhas.findIndex((l) => /^QUADRO\b/i.test(l) && l.length <= 90);
  if (q < 0 || q > 8) return null;
  const f = linhas.findIndex((l, i) => i > q && /^(CL[ÁA]USULA\b|\d{1,2}\s*[.)ªº–-])/i.test(l));
  if (f < 0) return null;
  const rows = [];
  let n = 0;
  linhas.slice(q + 1, f).forEach((l) => {
    const m = l.match(/^(\d{1,2})\s+(\D.*)$/);
    if (m && Number(m[1]) === n + 1) { n++; rows.push([[m[1]], [m[2]]]); return; }
    const grupo = cvpMai(l) && cvpCurto(l, 90) && !/[:;,.]$/.test(l);
    if (grupo || !n || rows[rows.length - 1].length === 1) rows.push([[l]]);
    else rows[rows.length - 1][1].push(l);
  });
  if (n < 2) return null;
  const cel = (ls, span) => ({ span, pars: ls.map((t) => cvpPar(t)) });
  return { q, f, tabela: { tipo: 't', itens: true, larg: [], linhas: rows.map((r) => ({ cels: r.length === 1 ? [cel(r[0], 2)] : r.map((c) => cel(c, 1)) })) } };
}
async function cvTextoParaPdf(texto, vals, logo) {
  const fora = new Set();
  const linhas = String(texto || '').split(/\r?\n/).map((l) => cvpLimpar(l, fora).trim()).filter(Boolean);
  if (!linhas.length) throw new Error('não tem texto');
  const v = Object.fromEntries(Object.entries(vals || {}).map(([k, x]) => [cvpLimpar(k, fora).trim(), cvpLimpar(x, fora).trim()]).filter(([, x]) => x));
  // o valor entra depois de decidido o que é título: nome em maiúsculas não vira cláusula
  const par = (p) => ({ ...p, r: p.r.map((r) => ({ ...r, t: r.t.replace(/\[([^\[\]\n]{1,40})\]/g, (m, n) => (Object.hasOwn(v, n.trim()) ? v[n.trim()] : m)) })) });
  const troca = (b) => (b.tipo === 'p' ? par(b) : { ...b, linhas: b.linhas.map((l) => ({ ...l, cels: l.cels.map((c) => ({ ...c, pars: c.pars.map(par) })) })) });
  const quadro = cvpQuadroTexto(linhas);
  const topo = quadro ? quadro.q : 1;
  const pars = linhas.map((l, i) => cvpPar(l, i < topo && cvpCurto(l, 110) ? 'center' : ''));
  const blocos = quadro ? [...pars.slice(0, quadro.q + 1), quadro.tabela, ...pars.slice(quadro.f)] : pars;
  const { pags, blocos: prontos } = cvpDesenhar(blocos, [], troca);
  const bytes = await cvpArquivo(pags, logo);
  await cvpConferirPdf(bytes, pags, prontos, []);
  // trechos: linhas de cada parágrafo, por página, para o editor e os valores não juntarem dois parágrafos (js/14 · cvfParagrafos)
  return { bytes, fora: [...fora], trechos: pags.map((p) => p.trechos) };
}

if (typeof module !== 'undefined') module.exports = { cvWordParaPdf, cvTextoParaPdf };
