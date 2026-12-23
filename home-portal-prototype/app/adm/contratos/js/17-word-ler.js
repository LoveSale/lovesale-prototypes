/* Contratos Digitáveis · ler o Word inteiro (23/12/2026).
   Lê parágrafos, negrito, tabelas, numeração automática, notas, caixas de texto, cabeçalho e rodapé do .docx.
   Conteúdo que não pode ser levado para o PDF gera erro ou aviso; nunca some em silêncio.
   Funções puras (testes em tests/contratos-word.test.cjs). O PDF é montado em js/18-word-pdf.js. */

const CVW_LACUNA = '_______________';

// ---------- XML ----------
function cvwXml(txt) {
  const raiz = { n: '', a: {}, c: [] };
  const pilha = [raiz];
  const rx = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (const m of txt.matchAll(rx)) {
    const topo = pilha[pilha.length - 1];
    if (m[5] !== undefined) {
      topo.c.push({ n: '#', t: cvdEnt(m[5]) });
    } else if (m[2] && m[1]) {
      if (pilha.length > 1) pilha.pop();
    } else if (m[2]) {
      const a = {};
      for (const x of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1]] = cvdEnt(x[2] !== undefined ? x[2] : x[3]);
      const no = { n: m[2], a, c: [] };
      topo.c.push(no);
      if (!m[4]) pilha.push(no);
    }
  }
  return raiz;
}
const cvwFilho = (no, nome) => (no ? no.c.find((x) => x.n === nome) : undefined);
const cvwVal = (no, nome) => {
  const f = cvwFilho(no, nome);
  return f ? f.a['w:val'] : undefined;
};
const cvwLiga = (no, nome) => {
  const f = cvwFilho(no, nome);
  return f ? !/^(0|false|off|none)$/.test(f.a['w:val'] || '') : undefined;
};
function cvwAchar(no, nome, lista = []) {
  no.c && no.c.forEach((x) => {
    if (x.n === nome) lista.push(x);
    else cvwAchar(x, nome, lista);
  });
  return lista;
}

// ---------- estilos ----------
function cvwEstilos(xml) {
  const crus = {};
  if (xml) cvwAchar(cvwXml(xml), 'w:style').forEach((s) => { crus[s.a['w:styleId']] = s; });
  const prontos = {};
  const ler = (id, prof = 0) => {
    if (!id || !crus[id] || prof > 15) return {};
    if (prontos[id]) return prontos[id];
    const s = crus[id];
    const r = cvwFilho(s, 'w:rPr');
    const p = cvwFilho(s, 'w:pPr');
    const num = cvwFilho(p, 'w:numPr');
    const proprio = {
      b: cvwLiga(r, 'w:b'),
      i: cvwLiga(r, 'w:i'),
      caps: cvwLiga(r, 'w:caps'),
      jc: cvwVal(p, 'w:jc'),
      nivel: cvwVal(p, 'w:outlineLvl'),
      numId: cvwVal(num, 'w:numId'),
      ilvl: cvwVal(num, 'w:ilvl'),
      titulo: /^(title|t[íi]tulo)$/i.test(cvwVal(s, 'w:name') || '') || undefined
    };
    const pai = ler(cvwVal(s, 'w:basedOn'), prof + 1);
    const junto = { ...pai };
    Object.entries(proprio).forEach(([k, v]) => { if (v !== undefined) junto[k] = v; });
    prontos[id] = junto;
    return junto;
  };
  return ler;
}

// ---------- numeração automática ----------
const cvwRomano = (n) => {
  let s = '';
  [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
    .forEach(([v, l]) => { while (n >= v) { s += l; n -= v; } });
  return s;
};
const cvwLetra = (n) => String.fromCharCode(65 + ((n - 1) % 26)).repeat(Math.floor((n - 1) / 26) + 1);
function cvwOrdinal(n) {
  const un = ['', 'Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto', 'Sexto', 'Sétimo', 'Oitavo', 'Nono'];
  const dz = ['', 'Décimo', 'Vigésimo', 'Trigésimo', 'Quadragésimo', 'Quinquagésimo', 'Sexagésimo', 'Septuagésimo', 'Octogésimo', 'Nonagésimo'];
  if (n < 1 || n > 99) return '';
  const u = un[n % 10];
  return n < 10 ? u : dz[Math.floor(n / 10)] + (u ? ' ' + u.toLowerCase() : '');
}
const CVW_FORMATOS = {
  decimal: String,
  decimalZero: (n) => String(n).padStart(2, '0'),
  upperRoman: cvwRomano,
  lowerRoman: (n) => cvwRomano(n).toLowerCase(),
  upperLetter: cvwLetra,
  lowerLetter: (n) => cvwLetra(n).toLowerCase(),
  ordinal: (n) => n + 'º',
  ordinalText: cvwOrdinal,
  none: () => ''
};
function cvwNumeracao(xml) {
  const abstratos = {};
  const nums = {};
  if (xml) {
    const doc = cvwXml(xml);
    cvwAchar(doc, 'w:abstractNum').forEach((a) => {
      const niveis = {};
      a.c.filter((x) => x.n === 'w:lvl').forEach((l) => {
        niveis[l.a['w:ilvl']] = {
          ini: Number(cvwVal(l, 'w:start') || 1),
          fmt: cvwVal(l, 'w:numFmt') || 'decimal',
          txt: cvwVal(l, 'w:lvlText') || '',
          legal: cvwLiga(l, 'w:isLgl'),
          estilo: cvwVal(l, 'w:pStyle')
        };
      });
      abstratos[a.a['w:abstractNumId']] = niveis;
    });
    cvwAchar(doc, 'w:num').forEach((n) => {
      const trocas = {};
      n.c.filter((x) => x.n === 'w:lvlOverride').forEach((o) => {
        const v = cvwVal(o, 'w:startOverride');
        if (v !== undefined) trocas[o.a['w:ilvl']] = Number(v);
        if (cvwFilho(o, 'w:lvl')) throw new Error('usa uma numeração automática que o conversor não conhece');
      });
      nums[n.a['w:numId']] = { abs: cvwVal(n, 'w:abstractNumId'), trocas };
    });
  }
  const conta = {};
  const vistos = new Set();
  // devolve { txt, marcador, nivel } do próximo item da lista
  return (numId, ilvl, estilo) => {
    if (!numId || numId === '0' || !nums[numId]) return null;
    const { abs, trocas } = nums[numId];
    const niveis = abstratos[abs];
    if (!niveis) throw new Error('usa uma numeração automática que o conversor não conhece');
    if (ilvl === undefined) ilvl = Object.keys(niveis).find((k) => estilo && niveis[k].estilo === estilo) || '0';
    const n = Number(ilvl);
    const nv = niveis[n];
    if (!nv) return null;
    if (nv.fmt === 'bullet') return { txt: '•', marcador: true, nivel: n };
    const c = conta[abs] = conta[abs] || {};
    if (!vistos.has(numId)) {
      vistos.add(numId);
      Object.entries(trocas).forEach(([k, v]) => { c[k] = v - 1; });
    }
    c[n] = (c[n] === undefined ? nv.ini - 1 : c[n]) + 1;
    Object.keys(c).forEach((k) => { if (Number(k) > n) delete c[k]; });
    const txt = nv.txt.replace(/%(\d)/g, (_, d) => {
      const k = Number(d) - 1;
      const o = niveis[k];
      if (!o) return '';
      if (c[k] === undefined) c[k] = o.ini;
      const f = CVW_FORMATOS[nv.legal ? 'decimal' : o.fmt];
      const v = f && f(c[k]);
      if (v === undefined || (v === '' && o.fmt !== 'none')) throw new Error('usa uma numeração automática que o conversor não conhece');
      return v;
    });
    return txt.trim() ? { txt: txt.trim(), nivel: n } : null;
  };
}

// ---------- texto ----------
// símbolos de caixa de marcar e sinais sem equivalente na letra do PDF
const CVW_TROCAS = [[/[☐□❑❒]/g, '[ ]'], [/[☑☒]/g, '[X]'], [/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' '], [/[\u200b-\u200f\u2060\ufe0e\ufe0f\ufeff\u00ad]/g, ''], [/[\u2010\u2011\u2212]/g, '-']];
const cvwLimpo = (s) => CVW_TROCAS.reduce((t, [de, para]) => t.replace(de, para), String(s).normalize('NFC'));
const CVW_SIMBOLOS = { A8: '[ ]', '6F': '[ ]', 71: '[ ]', FE: '[X]', FD: '[X]', 78: '[X]', FC: '✓', A7: '•', B7: '•' };

function cvwLeitor({ estilos, numerar, notas, avisos }) {
  const extras = []; // caixas de texto do parágrafo atual
  function trechos(no, base, saida, est) {
    for (const x of no.c) {
      switch (x.n) {
        case 'w:del': case 'w:moveFrom':
          avisos.revisao = true;
          break;
        case 'w:ins': case 'w:moveTo':
          avisos.revisao = true;
          trechos(x, base, saida, est);
          break;
        case 'w:pPr': case 'w:sdtPr': case 'mc:Fallback':
          break;
        case 'm:oMath': case 'm:oMathPara':
          throw new Error('tem uma fórmula matemática');
        case 'w:altChunk':
          throw new Error('tem outro documento embutido');
        case 'w:r':
          corrida(x, base, saida, est);
          break;
        default:
          if (x.c) trechos(x, base, saida, est);
      }
    }
  }
  function corrida(r, base, saida, est) {
    const rp = cvwFilho(r, 'w:rPr');
    if (cvwLiga(rp, 'w:vanish')) {
      if (cvwAchar(r, 'w:t').length) avisos.oculto = true;
      return;
    }
    const st = estilos(cvwVal(rp, 'w:rStyle'));
    const um = (k) => {
      const v = cvwLiga(rp, 'w:' + k);
      return !!(v !== undefined ? v : st[k] !== undefined ? st[k] : base[k]);
    };
    const b = um('b'), i = um('i'), caps = um('caps');
    const sub = cvwLiga(rp, 'w:u');
    const por = (t, gen) => { if (t && !est.pula) saida.push({ t, b, i, gen: !!gen }); };
    const dentro = (no) => {
      for (const x of no.c) {
        switch (x.n) {
          case 'w:t': {
            const cru = x.c.map((y) => y.t || '').join('');
            const t = cvwLimpo(caps ? cru.toUpperCase() : cru);
            if (est.campo && t.trim()) est.campo.cheio = true;
            if (sub && t.length > 3 && !t.trim()) por(CVW_LACUNA, true); // espaço sublinhado = linha para preencher
            else por(t);
            break;
          }
          case 'w:tab': case 'w:ptab':
            if (sub) por(CVW_LACUNA, true); else por('\t');
            break;
          case 'w:br': case 'w:cr':
            por(x.a['w:type'] === 'page' || x.a['w:type'] === 'column' ? ' ' : '\n');
            break;
          case 'w:noBreakHyphen':
            por('-', true);
            break;
          case 'w:sym': {
            const c = String(x.a['w:char'] || '').slice(-2).toUpperCase();
            if (!CVW_SIMBOLOS[c] || !/wingdings|symbol/i.test(x.a['w:font'] || '')) throw new Error('usa um símbolo que não existe na letra do PDF');
            por(CVW_SIMBOLOS[c], true);
            break;
          }
          case 'w:footnoteReference': case 'w:endnoteReference': {
            const id = (x.n === 'w:footnoteReference' ? 'f' : 'e') + x.a['w:id'];
            if (notas.textos[id]) {
              if (!notas.usadas.includes(id)) notas.usadas.push(id);
              por(`(${notas.usadas.indexOf(id) + 1})`, true);
            }
            break;
          }
          case 'w:fldChar': campo(x, por, est); break;
          case 'w:instrText':
            if (est.campo) est.campo.cmd += x.c.map((y) => y.t || '').join('');
            break;
          case 'w:drawing': case 'w:pict': case 'w:object': {
            const caixas = cvwAchar(x, 'w:txbxContent');
            caixas.forEach((c) => extras.push(...blocos(c).map((y) => ({ ...y, caixa: true }))));
            if (!caixas.length) avisos.imagens = (avisos.imagens || 0) + 1;
            break;
          }
          case 'mc:AlternateContent': {
            const e = cvwFilho(x, 'mc:Choice') || cvwFilho(x, 'mc:Fallback');
            if (e) dentro(e);
            break;
          }
          default:
        }
      }
    };
    dentro(r);
  }
  // campos do Word: caixa de marcar e campo de formulário vazio; número de página fica de fora (o PDF tem o dele)
  function campo(x, por, est) {
    const tipo = x.a['w:fldCharType'];
    if (tipo === 'begin') {
      const ff = cvwFilho(x, 'w:ffData');
      const marca = cvwFilho(ff, 'w:checkBox');
      if (marca) {
        const on = cvwFilho(marca, 'w:checked') ? cvwLiga(marca, 'w:checked') : cvwLiga(marca, 'w:default');
        por(on ? '[X]' : '[ ]', true);
      }
      est.campo = { cmd: '', texto: !!cvwFilho(ff, 'w:textInput'), cheio: false, pai: est.campo };
    } else if (tipo === 'separate' && est.campo) {
      if (est.semPagina && /\b(PAGE|NUMPAGES|SECTIONPAGES)\b/.test(est.campo.cmd)) est.pula = true;
    } else if (tipo === 'end' && est.campo) {
      est.pula = false;
      if (est.campo.texto && !est.campo.cheio) por(CVW_LACUNA, true);
      est.campo = est.campo.pai;
    }
  }
  function paragrafo(p, est) {
    const pp = cvwFilho(p, 'w:pPr');
    const idEst = cvwVal(pp, 'w:pStyle');
    const st = estilos(idEst);
    const r = [];
    trechos(p, st, r, est);
    const num = cvwFilho(pp, 'w:numPr');
    const texto = r.map((x) => x.t).join('');
    const bloco = { tipo: 'p', r, jc: cvwVal(pp, 'w:jc') || st.jc || '', nivel: cvwVal(pp, 'w:outlineLvl') || st.nivel, titulo: !!st.titulo };
    if (texto.trim()) {
      const rot = numerar(cvwVal(num, 'w:numId') || st.numId, cvwVal(num, 'w:ilvl') || st.ilvl, idEst);
      if (rot) bloco.rot = rot;
    }
    const saida = texto.trim() ? [bloco] : [];
    return saida.concat(extras.splice(0));
  }
  function tabela(t, est) {
    const tp = cvwFilho(t, 'w:tblPr');
    const bs = cvwFilho(tp, 'w:tblBorders');
    const algumaCel = cvwAchar(t, 'w:tcBorders').some((b) => b.c.some((x) => !/^(nil|none)$/.test(x.a['w:val'] || 'nil')));
    const temBorda = bs ? bs.c.some((x) => !/^(nil|none)$/.test(x.a['w:val'] || 'nil')) : /grid|grade|table|tabela/i.test(cvwVal(tp, 'w:tblStyle') || '');
    const larg = (cvwFilho(t, 'w:tblGrid') || { c: [] }).c.filter((x) => x.n === 'w:gridCol').map((x) => Number(x.a['w:w']) || 0);
    const linhas = [];
    const ver = (no) => no.c.forEach((x) => {
      if (x.n === 'w:tr') {
        const trp = cvwFilho(x, 'w:trPr');
        if (cvwFilho(trp, 'w:del')) { avisos.revisao = true; return; }
        const cels = [];
        const pegar = (n) => n.c.forEach((c) => {
          if (c.n === 'w:tc') {
            const cp = cvwFilho(c, 'w:tcPr');
            const vm = cvwFilho(cp, 'w:vMerge');
            cels.push({ span: Number(cvwVal(cp, 'w:gridSpan') || 1), cont: !!vm && vm.a['w:val'] !== 'restart', pars: cvwPlano(blocos(c, est)) });
          } else if (/^(w:sdt|w:sdtContent|w:customXml|w:ins)$/.test(c.n)) pegar(c);
        });
        pegar(x);
        if (cels.length) linhas.push({ cels, cab: !!cvwLiga(trp, 'w:tblHeader') });
      } else if (/^(w:sdt|w:sdtContent|w:customXml|w:ins)$/.test(x.n)) ver(x);
    });
    ver(t);
    return { tipo: 't', linhas, larg, semBorda: !temBorda && !algumaCel };
  }
  function blocos(no, est = {}) {
    const out = [];
    for (const x of no.c) {
      if (x.n === 'w:p') out.push(...paragrafo(x, est));
      else if (x.n === 'w:tbl') out.push(tabela(x, est));
      else if (x.n === 'w:altChunk') throw new Error('tem outro documento embutido');
      else if (x.n === 'm:oMathPara') throw new Error('tem uma fórmula matemática');
      else if (/^(w:sdt|w:sdtContent|w:customXml|w:ins|w:moveTo|w:smartTag)$/.test(x.n)) out.push(...blocos(x, est));
      else if (x.n === 'mc:AlternateContent') { const e = cvwFilho(x, 'mc:Choice') || cvwFilho(x, 'mc:Fallback'); if (e) out.push(...blocos(e, est)); }
    }
    return out;
  }
  return blocos;
}
// tabela dentro de célula vira parágrafos, na mesma ordem
const cvwPlano = (bs) => bs.flatMap((b) => (b.tipo === 'p' ? [b] : b.linhas.flatMap((l) => l.cels.flatMap((c) => c.pars))));
const cvwTxt = (b) => ((b.rot ? b.rot.txt + ' ' : '') + b.r.map((x) => x.t).join('')).replace(/[ \t]+/g, ' ').trim();

// ---------- documento ----------
async function cvwLer(buf) {
  const parte = async (nome) => { try { return await cvZipArquivo(buf, 'word/' + nome); } catch (e) { return ''; } };
  const xml = await cvZipArquivo(buf, 'word/document.xml');
  const [est, num, pe, fim] = await Promise.all(['styles.xml', 'numbering.xml', 'footnotes.xml', 'endnotes.xml'].map(parte));
  const avisos = {};
  const notas = { textos: {}, usadas: [] };
  const comum = { estilos: cvwEstilos(est), numerar: cvwNumeracao(num), notas, avisos };
  const ler = cvwLeitor(comum);
  const notaDe = (x, letra, tag) => x && cvwAchar(cvwXml(x), tag).forEach((n) => {
    if (!n.a['w:type']) notas.textos[letra + n.a['w:id']] = cvwPlano(ler(n));
  });
  notaDe(pe, 'f', 'w:footnote');
  notaDe(fim, 'e', 'w:endnote');
  const corpo = cvwAchar(cvwXml(xml), 'w:body')[0];
  if (!corpo) throw new Error('não tem texto');
  const blocos = ler(corpo);
  const doCorpo = blocos.slice();
  notas.usadas.forEach((id, k) => notas.textos[id].forEach((p, j) => blocos.push(j ? p : { ...p, rot: { txt: `(${k + 1})`, nivel: 0 } })));
  // cabeçalho e rodapé do Word: o texto vai para o rodapé do PDF, sem repetir e sem o número da página
  const bordas = [];
  for (const tipo of ['header', 'footer']) {
    for (let k = 1; k <= 9; k++) {
      const x = await parte(`${tipo}${k}.xml`);
      if (!x) continue;
      const antes = avisos.imagens;
      cvwPlano(ler(cvwXml(x).c.find((n) => n.n !== '#') || { c: [] }, { semPagina: true })).map(cvwTxt).forEach((t) => {
        const semPag = t.replace(/^p[áa]g(ina|\.)?\s*(\d+)?\s*(de|\/)?\s*\d*\s*$/i, '').trim();
        if (/[\p{L}\d_]/u.test(semPag) && !bordas.includes(semPag)) bordas.push(semPag);
      });
      if (antes !== avisos.imagens) avisos.logo = true;
      avisos.imagens = antes;
    }
  }
  cvwConferirLeitura(xml, doCorpo);
  return { blocos, bordas, avisos };
}

// ---------- conferência 1: o que foi lido × o texto bruto do arquivo, por outro caminho ----------
const cvwChave = (s) => cvwLimpo(s).toLowerCase().replace(/\s+/g, '');
function cvwConferirLeitura(xml, blocos) {
  let bruto = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '').replace(/<w:(del|moveFrom)(?:\s[^>]*)?\/>/g, '').replace(/<w:(del|moveFrom)(?:\s[^>]*)?>[\s\S]*?<\/w:\1>/g, '')
    .replace(/<w:r(?: [^>]*)?>(?:(?!<\/w:r>)[\s\S])*?<w:vanish\/>(?:(?!<\/w:r>)[\s\S])*<\/w:r>/g, '');
  const caixas = [];
  bruto = bruto.replace(/<w:txbxContent>([\s\S]*?)<\/w:txbxContent>/g, (_, c) => { caixas.push(c); return ''; });
  const junta = (x) => cvwChave([...x.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => cvdEnt(m[1])).join(''));
  const pars = blocos.flatMap((b) => cvwPlano([b]).map((p) => ({ r: p.r, caixa: b.caixa || p.caixa })));
  const lido = (caixa) => cvwChave(pars.filter((p) => !!p.caixa === caixa).flatMap((p) => p.r).filter((r) => !r.gen).map((r) => r.t).join(''));
  if (junta(bruto) !== lido(false) || junta(caixas.join('')) !== lido(true)) {
    throw new Error('tem um trecho que o conversor não conseguiu ler com segurança');
  }
}

if (typeof module !== 'undefined') module.exports = { cvwLer, cvwTxt, cvwNumeracao };
