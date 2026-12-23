// ===== IMPORTAR CONTRATO · leitura de .TXT, .DOCX e .PDF no navegador, sem biblioteca (21/12/2026) =====
// .PDF  · só PDF com texto selecionável: lê os objetos, aplica os filtros na ordem declarada (ASCII85, ASCIIHex, Flate) e monta o texto pela posição de cada
//         caractere (ToUnicode). Tabelas (retângulos preenchidos) viram "1 Rótulo" + valor, no formato da carga da planilha,
//         e blocos em colunas (assinaturas lado a lado) saem coluna por coluna, para o contexto achar a parte certa.
//         PDF 1.5+ com object streams (/ObjStm) também é lido (cvpObjStm).
//         PDF só com imagem (digitalizado): avisa que o texto precisa ser extraído antes (OCR ou exportar como .docx/.txt).
// .DOCX · lê word/document.xml preservando as tabelas: linha "Rótulo | valor" vira "Rótulo: valor"; célula de valor vazia
//         vira lacuna. Lacunas (CPF: _____) ganham nome pelo rótulo, pela tabela e pela seção/parte (cvLacunas).
// Dados fixos (valores já escritos) e linhas de assinatura (só sublinhado, longas) ficam como estão.
// Funções puras exportadas no fim, para os testes em Node (tests/contratos-importar.test.cjs).

// ---------------------------------------------------------------- PDF ----------------------------------------------------------------
const CVP_LAT = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
async function cvpInflar(u8) {
  for (const tipo of ['deflate', 'deflate-raw']) {
    try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(tipo))).arrayBuffer()); } catch (e) { /* tenta o próximo */ }
  }
  return null;
}
// objetos "n 0 obj ... endobj": dicionário (texto) e stream (bytes), sem object streams (PDF 1.5+ comprimido)
function cvpObjetos(bin, lat) {
  const objs = {}; const rx = /(\d+)\s+(\d+)\s+obj\b/g; let m;
  while ((m = rx.exec(lat))) {
    const ini = m.index + m[0].length; const st = lat.indexOf('stream', ini); const eo = lat.indexOf('endobj', ini);
    if (st >= 0 && (eo < 0 || st < eo) && !/endstream$/.test(lat.slice(st - 3, st + 6))) {
      const dict = lat.slice(ini, st); let d0 = st + 6; if (lat[d0] === '\r') d0++; if (lat[d0] === '\n') d0++;
      const lm = dict.match(/\/Length\s+(\d+)(\s+\d+\s+R)?/); let fim = -1;
      if (lm && !lm[2]) fim = d0 + Number(lm[1]);
      if (fim < 0 || lat.slice(fim, fim + 12).indexOf('endstream') < 0) fim = lat.indexOf('endstream', d0);
      objs[m[1]] = { dict, bytes: bin.subarray(d0, fim) }; rx.lastIndex = Math.max(fim, ini);
    } else { objs[m[1]] = { dict: lat.slice(ini, eo < 0 ? undefined : eo) }; if (eo > 0) rx.lastIndex = eo; }
  }
  return objs;
}
// 22/12/2026 · ASCII85 (<~ ... ~>): grupos de 5 caracteres "!".."u" = 4 bytes; "z" = 4 zeros; espaços ignorados
function cvpAscii85(u8) {
  let s = CVP_LAT(u8).replace(/^\s*<~/, ''); const fim = s.indexOf('~>'); if (fim >= 0) s = s.slice(0, fim);
  s = s.replace(/\s+/g, ''); const out = []; let g = [];
  const grupo = (n) => { let v = 0; for (let i = 0; i < 5; i++) v = v * 85 + ((i < g.length ? g[i] : 84)); for (let i = 0; i < n; i++) out.push((v >>> (24 - 8 * i)) & 255); };
  for (const ch of s) {
    if (ch === 'z' && !g.length) { out.push(0, 0, 0, 0); continue; }
    const c = ch.charCodeAt(0) - 33; if (c < 0 || c > 84) return null;
    g.push(c); if (g.length === 5) { grupo(4); g = []; }
  }
  if (g.length === 1) return null; if (g.length) grupo(g.length - 1);
  return new Uint8Array(out);
}
function cvpAsciiHex(u8) {
  let s = CVP_LAT(u8); const fim = s.indexOf('>'); if (fim >= 0) s = s.slice(0, fim); s = s.replace(/\s+/g, '');
  if (/[^0-9a-fA-F]/.test(s)) return null; if (s.length % 2) s += '0';
  const out = new Uint8Array(s.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(2 * i, 2), 16); return out;
}
// lista de filtros na ordem declarada: "/FlateDecode" ou "[ /ASCII85Decode /FlateDecode ]" (abreviações A85, AHx, Fl também)
const cvpFiltros = (dict) => { const f = (String(dict).match(/\/Filter\s*(\[[^\]]*\]|\/\w+)/) || [])[1] || ''; return (f.match(/\/\w+/g) || []).map((x) => x.slice(1)); };
const CVP_FILTRO = { FlateDecode: cvpInflar, Fl: cvpInflar, ASCII85Decode: cvpAscii85, A85: cvpAscii85, ASCIIHexDecode: cvpAsciiHex, AHx: cvpAsciiHex };
// filtros de imagem: o stream não é texto (não conta como formato incompatível)
const CVP_FILTRO_IMG = /^(DCTDecode|DCT|JPXDecode|JBIG2Decode|CCITTFaxDecode|CCF)$/;
async function cvpStream(o, avisos) {
  if (!o || !o.bytes) return '';
  if (o._txt !== undefined) return o._txt;
  let u8 = o.bytes;
  for (const f of cvpFiltros(o.dict)) {
    if (CVP_FILTRO_IMG.test(f)) { u8 = null; break; }
    const dec = CVP_FILTRO[f];
    if (!dec) { u8 = null; if (avisos) avisos.add(f); break; }            // LZW, RunLength, Crypt etc.: não sabe ler
    u8 = await dec(u8);
    if (!u8) { if (avisos) avisos.add(f + ' (dados inválidos)'); break; }
  }
  o._txt = u8 ? CVP_LAT(u8) : '';
  return o._txt;
}
const cvpRef = (s) => { const m = String(s || '').match(/^\s*(\d+)\s+\d+\s+R/); return m ? m[1] : null; };
// valor de uma chave do dicionário: referência, dicionário << >>, array [ ] ou nome/número
function cvpValor(dict, chave) {
  const i = dict.search(new RegExp('/' + chave + '(?![A-Za-z])')); if (i < 0) return '';
  let s = dict.slice(i + chave.length + 1).replace(/^\s+/, '');
  if (s.startsWith('<<')) { let n = 0, k = 0; for (; k < s.length - 1; k++) { if (s[k] === '<' && s[k + 1] === '<') { n++; k++; } else if (s[k] === '>' && s[k + 1] === '>') { n--; k++; if (!n) break; } } return s.slice(0, k + 1); }
  if (s.startsWith('[')) return s.slice(0, s.indexOf(']') + 1);
  const r = s.match(/^\d+\s+\d+\s+R/); if (r) return r[0];
  return (s.match(/^[^\s/<>\[\]]+|^\/[^\s/<>\[\]]+/) || [''])[0];
}
const cvpDict = (objs, v) => { const r = cvpRef(v); return r ? (objs[r] ? objs[r].dict : '') : v; };
// ToUnicode: bfchar e bfrange (códigos de 1 ou 2 bytes)
function cvpCMap(txt) {
  const mapa = {}; let bytes = 1;
  const cs = txt.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/); if (cs) bytes = cs[1].length / 2;
  const u = (h) => { let s = ''; for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return s; };
  for (const b of txt.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const m of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) mapa[parseInt(m[1], 16)] = u(m[2]);
  for (const b of txt.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of b[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]+>|\[[^\]]*\])/g)) {
      const a = parseInt(m[1], 16), z = parseInt(m[2], 16);
      if (m[3][0] === '<') { const base = m[3].slice(1, -1); const ini = parseInt(base.slice(-4), 16); for (let c = a; c <= z && c - a < 5000; c++) mapa[c] = u(base.slice(0, -4)) + String.fromCharCode(ini + c - a); }
      else [...m[3].matchAll(/<([0-9a-fA-F]+)>/g)].forEach((x, k) => { mapa[a + k] = u(x[1]); });
    }
  }
  return { mapa, bytes };
}
// WinAnsi (acentos do português) para fontes simples sem ToUnicode
const CVP_WIN = { 0x80: '€', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0xA0: ' ' };
async function cvpFonte(objs, ref, cache) {
  if (cache[ref]) return cache[ref];
  const d = objs[ref] ? objs[ref].dict : ''; const f = { cmap: null, bytes: 1, larg: {}, escala: 0.001 };
  const tu = cvpRef(cvpValor(d, 'ToUnicode')); if (tu) { const c = cvpCMap(await cvpStream(objs[tu])); f.cmap = c.mapa; f.bytes = c.bytes; }
  if (/\/Subtype\s*\/Type0/.test(d)) { // fonte composta (CID): larguras no /W da fonte descendente, padrão /DW
    f.bytes = 2; const desc = cvpValor(d, 'DescendantFonts'); const ref = cvpRef(desc.replace(/^\[\s*/, '')) || cvpRef((cvpDict(objs, desc).match(/\d+\s+\d+\s+R/) || [''])[0]);
    const dd = ref && objs[ref] ? objs[ref].dict : ''; f.padrao = Number(cvpValor(dd, 'DW')) || 1000;
    const iw = dd.search(/\/W\s*\[/);
    if (iw >= 0) { let k = dd.indexOf('[', iw), n = 0, j = k; for (; j < dd.length; j++) { if (dd[j] === '[') n++; else if (dd[j] === ']' && !--n) break; }
      const toks = dd.slice(k + 1, j).match(/\[|\]|-?[\d.]+/g) || []; let t = 0;
      while (t < toks.length) { const c0 = Number(toks[t]);
        if (toks[t + 1] === '[') { t += 2; let c = c0; while (t < toks.length && toks[t] !== ']') f.larg[c++] = Number(toks[t++]); t++; }
        else { const c1 = Number(toks[t + 1]), w = Number(toks[t + 2]); for (let c = c0; c <= c1 && c - c0 < 65536; c++) f.larg[c] = w; t += 3; } } }
  }
  const fm = cvpValor(d, 'FontMatrix').match(/-?[\d.]+/); if (fm && /Type3/.test(d)) f.escala = Math.abs(Number(fm[0])) || 0.001;
  const w = cvpDict(objs, cvpValor(d, 'Widths')); const fc = Number(cvpValor(d, 'FirstChar')) || 0;
  (String(w).match(/-?[\d.]+/g) || []).forEach((x, i) => { f.larg[fc + i] = Number(x); });
  // Helvetica/Arial padrão sem tabela de larguras no arquivo: usa as larguras conhecidas (js/14-pdf-valores.js)
  if (!Object.keys(f.larg).length && f.bytes === 1 && typeof cvfLarg === 'function' && /\/(Helvetica|Arial)/.test(cvpValor(d, 'BaseFont'))) { const neg = /Bold/i.test(cvpValor(d, 'BaseFont')); for (let c = 32; c < 256; c++) f.larg[c] = cvfLarg(CVP_WIN[c] || String.fromCharCode(c), neg); }
  cache[ref] = f; return f;
}
// tokens do conteúdo da página: números, nomes, strings (literal/hex), arrays e operadores (a = posição onde o token começa)
function* cvpTokens(s) {
  const n = s.length; let i = 0;
  while (i < n) {
    const c = s[i];
    if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '(') { let prof = 1, j = i + 1, out = ''; while (j < n && prof) { const x = s[j];
        if (x === '\\') { const y = s[j + 1]; const esc = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
          if (/[0-7]/.test(y)) { const o = s.slice(j + 1, j + 4).match(/^[0-7]{1,3}/)[0]; out += String.fromCharCode(parseInt(o, 8)); j += 1 + o.length; continue; }
          if (y === '\r' || y === '\n') { j += 2; continue; } out += esc[y] !== undefined ? esc[y] : y; j += 2; continue; }
        if (x === '(') prof++; else if (x === ')') { prof--; if (!prof) break; } out += x; j++; }
      yield { t: 's', v: out, a: i }; i = j + 1; continue; }
    if (c === '<' && s[i + 1] === '<') { yield { t: 'op', v: '<<', a: i }; i += 2; continue; }
    if (c === '>' && s[i + 1] === '>') { yield { t: 'op', v: '>>', a: i }; i += 2; continue; }
    if (c === '<') { const j = s.indexOf('>', i); const h = s.slice(i + 1, j).replace(/\s+/g, ''); let out = ''; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt((h.slice(k, k + 2) + '0').slice(0, 2), 16)); yield { t: 's', v: out, a: i }; i = j + 1; continue; }
    if (c === '[' || c === ']') { yield { t: c, a: i }; i++; continue; }
    if (c === '/') { let j = i + 1; while (j < n && !/[\s/\[\]<>(){}%]/.test(s[j])) j++; yield { t: 'n', v: s.slice(i + 1, j), a: i }; i = j; continue; }
    let j = i; while (j < n && !/[\s/\[\]<>(){}%]/.test(s[j])) j++; if (j === i) { i++; continue; }
    const w = s.slice(i, j); i = j;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) yield { t: 'num', v: Number(w), a: i - w.length };
    else if (w === 'BI') { const k = s.indexOf('EI', i); i = k < 0 ? n : k + 2; } // imagem embutida: pula
    else yield { t: 'op', v: w, a: i - w.length };
  }
}
const cvpMul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
// percorre uma página: glifos { x, y, x2, tam, ch } e retângulos preenchidos { x0, y0, x1, y1 } (coordenadas da página).
// Para escrever valores no PDF (js/14-pdf-valores.js) cada glifo leva também a fonte, o código, a matriz, a cor e o comando de origem;
// ops = comandos de texto com a posição no conteúdo; tracos = linhas e áreas desenhadas (bordas de tabela); aberto = "q" sem "Q".
async function cvpPagina(objs, conteudo, fontes, cache) {
  const glifos = [], rets = [], ops = [], tracos = []; let cor = '0 g', nomeF = '', op = null, cam = [], pt = null; let pilha = [], ctm = [1, 0, 0, 1, 0, 0]; const gs = [];
  let tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0], fonte = null, tam = 0, tc = 0, tw = 0, th = 1, tl = 0, trise = 0; let arr = null, retPend = [];
  const mostrar = (str) => {
    if (!fonte) return; const nb = fonte.bytes;
    for (let k = 0; k < str.length; k += nb) {
      const cod = nb === 2 ? (str.charCodeAt(k) << 8) | str.charCodeAt(k + 1) : str.charCodeAt(k);
      let ch = fonte.cmap ? fonte.cmap[cod] : undefined;
      if (ch === undefined) ch = fonte.cmap && nb === 2 ? '' : (CVP_WIN[cod] || String.fromCharCode(cod));
      const w0 = (fonte.larg[cod] !== undefined ? fonte.larg[cod] : fonte.padrao || 500) * fonte.escala;
      const trm = cvpMul([tam * th, 0, 0, tam, 0, trise], cvpMul(tm, ctm));
      const adv = (w0 * tam + tc + (ch === ' ' ? tw : 0)) * th;
      const fim = cvpMul([1, 0, 0, 1, adv, 0], cvpMul(tm, ctm));
      const tamReal = Math.hypot(trm[2], trm[3]) || tam;
      const parte = { cod: str.slice(k, k + nb), adv: -adv * 1000 / (tam * th || 1), g: -1 };
      if (ch && ch !== '\u0000') { parte.g = glifos.length; glifos.push({ x: trm[4], y: trm[5], x2: fim[4], tam: tamReal, ch, f: nomeF, ref: fonte.ref, cod: parte.cod, w: w0, m: trm, cor, op: ops.length }); }
      if (op) op.partes.push(parte);
      tm = cvpMul([1, 0, 0, 1, adv, 0], tm);
    }
  };
  const ponto = (x, y) => { const q = cvpMul([1, 0, 0, 1, x, y], ctm); return [q[4], q[5]]; };
  const pintar = (area) => { cam.forEach((c) => { const cx = (ps) => ({ x0: Math.min(...ps.map((v) => v[0])), y0: Math.min(...ps.map((v) => v[1])), x1: Math.max(...ps.map((v) => v[0])), y1: Math.max(...ps.map((v) => v[1])) });
    if (area) tracos.push(cx(c)); else for (let i = 1; i < c.length; i++) tracos.push(cx([c[i - 1], c[i]])); }); };
  const texto = (tk, ini, fn) => { op = { a: ini, e: tk.a + tk.v.length, tipo: tk.v, partes: [] }; fn(); ops.push(op); op = null; };
  let ini = -1;
  for (const tk of cvpTokens(conteudo)) {
    if (ini < 0) ini = tk.a;
    if (tk.t === '[') { arr = []; continue; }
    if (tk.t === ']') { pilha.push({ t: 'arr', v: arr }); arr = null; continue; }
    if (arr) { arr.push(tk); continue; }
    if (tk.t !== 'op') { pilha.push(tk); continue; }
    const p = pilha.map((x) => x.v); pilha = []; const de = ini; ini = -1;
    switch (tk.v) {
      case 'q': gs.push([ctm.slice(), cor]); break;
      case 'Q': [ctm, cor] = gs.pop() || [[1, 0, 0, 1, 0, 0], '0 g']; break;
      case 'g': case 'rg': case 'k': cor = p.join(' ') + ' ' + tk.v; break;
      case 'sc': case 'scn': { const v = p.filter((x) => typeof x === 'number'); const o = { 1: 'g', 3: 'rg', 4: 'k' }[v.length]; if (o && v.length === p.length) cor = v.join(' ') + ' ' + o; break; }
      case 'm': pt = ponto(p[0], p[1]); cam.push([pt]); break; case 'l': if (cam.length) cam[cam.length - 1].push(ponto(p[0], p[1])); break; case 'c': if (cam.length) cam[cam.length - 1].push(ponto(p[4], p[5])); break;
      case 'cm': if (p.length >= 6) ctm = cvpMul(p.slice(-6), ctm); break;
      case 're': { const [x, y, w, h] = p.slice(-4); cam.push([ponto(x, y), ponto(x + w, y), ponto(x + w, y + h), ponto(x, y + h), ponto(x, y)]); const a = cvpMul([1, 0, 0, 1, x, y], ctm), b = cvpMul([1, 0, 0, 1, x + w, y + h], ctm);
        retPend.push({ x0: Math.min(a[4], b[4]), y0: Math.min(a[5], b[5]), x1: Math.max(a[4], b[4]), y1: Math.max(a[5], b[5]) }); break; }
      case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': rets.push(...retPend); retPend = []; pintar(true); cam = []; break;
      case 'n': case 'S': case 's': case 'W': case 'W*': if (tk.v === 'S' || tk.v === 's') pintar(false); if (tk.v !== 'W' && tk.v !== 'W*') { retPend = []; cam = []; } break;
      case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': { const nome = p[p.length - 2]; tam = p[p.length - 1]; const ref = fontes[nome]; fonte = ref ? await cvpFonte(objs, ref, cache) : null; if (fonte) fonte.ref = ref; nomeF = nome; break; }
      case 'Tc': tc = p[0]; break; case 'Tw': tw = p[0]; break; case 'Tz': th = p[0] / 100; break; case 'TL': tl = p[0]; break; case 'Ts': trise = p[0]; break;
      case 'Td': tlm = cvpMul([1, 0, 0, 1, p[0], p[1]], tlm); tm = tlm.slice(); break;
      case 'TD': tl = -p[1]; tlm = cvpMul([1, 0, 0, 1, p[0], p[1]], tlm); tm = tlm.slice(); break;
      case 'Tm': tlm = p.slice(-6); tm = tlm.slice(); break;
      case 'T*': tlm = cvpMul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); break;
      case 'Tj': texto(tk, de, () => mostrar(p[p.length - 1] || '')); break;
      case "'": tlm = cvpMul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); texto(tk, de, () => mostrar(p[p.length - 1] || '')); break;
      case '"': tw = p[0]; tc = p[1]; tlm = cvpMul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); texto(tk, de, () => mostrar(p[2] || '')); ops[ops.length - 1].tw = tw; ops[ops.length - 1].tc = tc; break;
      case 'TJ': texto(tk, de, () => (p[p.length - 1] || []).forEach((x) => { if (x.t === 's') mostrar(x.v); else if (x.t === 'num') { op.partes.push({ num: x.v }); tm = cvpMul([1, 0, 0, 1, (-x.v / 1000) * tam * th, 0], tm); } })); break;
      default: break;
    }
  }
  return { glifos, rets, ops, tracos, aberto: gs.length };
}
// glifos → linhas (mesma altura) → trechos separados por espaço grande
function cvpLinhas(gl) {
  const ord = gl.slice().sort((a, b) => b.y - a.y || a.x - b.x); const linhas = [];
  ord.forEach((g) => { const l = linhas.find((x) => Math.abs(x.y - g.y) <= Math.max(1.5, g.tam * 0.25)); if (l) l.g.push(g); else linhas.push({ y: g.y, g: [g] }); });
  linhas.forEach((l) => {
    l.g.sort((a, b) => a.x - b.x); const trechos = []; let t = null;
    l.g.forEach((g) => {
      const vao = t ? g.x - t.x2 : 0;
      if (!t || vao > g.tam * 2.2) { t = { x: g.x, x2: g.x2, txt: g.ch, tam: g.tam }; trechos.push(t); return; }
      if (vao > g.tam * 0.18 && !/\s$/.test(t.txt) && g.ch !== ' ') t.txt += ' ';
      t.txt += g.ch; t.x2 = Math.max(t.x2, g.x2);
    });
    trechos.forEach((x) => { x.txt = x.txt.replace(/\s+/g, ' ').trim(); });
    l.trechos = trechos.filter((x) => x.txt);
  });
  return linhas.filter((l) => l.trechos.length).sort((a, b) => b.y - a.y);
}
// junta linhas quebradas de um mesmo parágrafo (a linha seguinte continua a frase)
const CVP_FIXA = '\u0001'; // marca de linha de tabela (não junta com a vizinha); sai no fim
// texto de uma célula: linhas quebradas pela largura da célula se juntam; parágrafos da célula ficam em linhas próprias
function cvpCelula(gl, x0, x1) {
  const out = []; let ultX2 = 0;
  cvpLinhas(gl).forEach((l) => { const t = l.trechos.map((x) => x.txt).join(' '); const x2 = Math.max(...l.trechos.map((x) => x.x2));
    if (out.length && !/[.:;!?]$/.test(out[out.length - 1]) && ultX2 > x0 + 0.7 * (x1 - x0)) out[out.length - 1] += ' ' + t; else out.push(t); ultX2 = x2; });
  return out;
}
// tabela com bordas (retângulos finos, sem fundo): cada linha entre dois traços horizontais, células pelos traços verticais.
// 2 células = "Rótulo: valor" (valor vazio = lacuna, como no Word); 1 célula = título; 3+ = "a | b | c".
function cvpTabelasBorda(glifos, rets, usados) {
  const hs = rets.filter((r) => r.y1 - r.y0 <= 2.5 && r.x1 - r.x0 >= 20), vs = rets.filter((r) => r.x1 - r.x0 <= 2.5 && r.y1 - r.y0 >= 6);
  const ys = hs.map((r) => (r.y0 + r.y1) / 2).sort((a, b) => b - a).filter((v, i, a) => !i || a[i - 1] - v > 2);
  const blocos = [];
  for (let k = 0; k + 1 < ys.length; k++) {
    const yA = ys[k], yB = ys[k + 1]; if (yA - yB < 8 || yA - yB > 260) continue;
    const bordas = vs.filter((v) => v.y0 <= yB + 3 && v.y1 >= yA - 3).map((v) => (v.x0 + v.x1) / 2).sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 3);
    if (bordas.length < 2) continue;
    const idx = []; glifos.forEach((g, i) => { if (!usados.has(i) && g.y < yA && g.y > yB && g.x >= bordas[0] - 1 && g.x <= bordas[bordas.length - 1] + 1) idx.push(i); });
    const cels = bordas.slice(0, -1).map((x0, c) => { const x1 = bordas[c + 1]; return cvpCelula(idx.map((i) => glifos[i]).filter((g) => g.x >= x0 - 1 && g.x < x1 - 1), x0, x1); });
    const cheias = cels.filter((c) => c.length);
    if (!cheias.length) continue;
    idx.forEach((i) => usados.add(i));
    let linhas;
    if (cels.length === 2 && cels[0].length) linhas = [`${cels[0].join(' ')}${/:$/.test(cels[0].join(' ')) ? '' : ':'} ${cels[1].length ? cels[1].join(' ') : '_______________'}`];
    else if (cheias.length === 1) linhas = cheias[0];
    else linhas = [cels.map((c) => c.join(' ')).join(' | ')];
    blocos.push({ y: yA, linhas: linhas.map((t) => CVP_FIXA + t) });
  }
  return blocos;
}
function cvpJuntar(linhas) {
  const out = [];
  linhas.forEach((t) => {
    const ant = out[out.length - 1];
    const quebra = ant && t && ant[0] !== CVP_FIXA && t[0] !== CVP_FIXA && !/[.:;!?]$/.test(ant) && (/^[a-zà-ú\[(]/.test(t) || (/R\$$/.test(ant) && /^_{3,}/.test(t)) || (ant.length >= 70 && /[a-zà-úA-ZÀ-Ú,)]$/.test(ant) && !/^\d{1,2}\.\s/.test(t)));
    if (quebra) out[out.length - 1] = ant + ' ' + t;
    else out.push(t);
  });
  return out;
}
// uma página em texto: faixas de tabela (retângulos preenchidos) e o resto, em ordem de cima para baixo
function cvpTextoPagina(glifos, rets) {
  const cel = rets.filter((r) => r.x1 - r.x0 >= 12 && r.y1 - r.y0 >= 10 && r.y1 - r.y0 <= 160);
  const faixas = [];
  cel.forEach((r) => { const f = faixas.find((x) => Math.abs(x.y0 - r.y0) < 1.5 && Math.abs(x.y1 - r.y1) < 1.5); if (f) f.cels.push(r); else faixas.push({ y0: r.y0, y1: r.y1, cels: [r] }); });
  // faixa que cobre quase a página inteira (fundo) não é linha de tabela
  const uteis = faixas.filter((f) => f.cels.every((c) => c.x1 - c.x0 < 560 || f.y1 - f.y0 < 60));
  const blocos = []; const usados = new Set();
  uteis.forEach((f) => {
    const dentro = glifos.filter((g, i) => !usados.has(i) && g.y >= f.y0 - 1 && g.y <= f.y1 + 1 && (usados.add(i), true));
    if (!dentro.length) return;
    const cortes = f.cels.map((c) => c.x0).concat(f.cels.map((c) => c.x1)).sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 3);
    const cols = {}; dentro.forEach((g) => { let k = 0; cortes.forEach((c, i) => { if (g.x >= c - 1) k = i; }); (cols[k] = cols[k] || []).push(g); });
    const textos = Object.keys(cols).map(Number).sort((a, b) => a - b).map((k) => cvpLinhas(cols[k]).map((l) => l.trechos.map((t) => t.txt).join(' ')).join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
    let linhasF;
    if (textos.length >= 3 && /^\d{1,2}$/.test(textos[0])) linhasF = [textos[0] + ' ' + textos[1], ...textos.slice(2)];
    else if (textos.length === 2 && /^\d{1,2}\s/.test(textos[0]) === false && /^\d{1,2}$/.test(textos[0])) linhasF = [textos.join(' ')];
    else linhasF = textos;
    blocos.push({ y: f.y1, linhas: linhasF });
  });
  blocos.push(...cvpTabelasBorda(glifos, rets, usados));
  const resto = glifos.filter((g, i) => !usados.has(i));
  const ls = cvpLinhas(resto); let i = 0;
  while (i < ls.length) {
    // bloco em colunas: linhas seguidas com 2+ trechos começando nas mesmas posições → sai coluna por coluna
    const xs = ls[i].trechos.map((t) => t.x);
    let j = i + 1;
    if (xs.length >= 2) while (j < ls.length && ls[j].trechos.length >= 1 && ls[j].trechos.every((t) => xs.some((x) => Math.abs(x - t.x) < 12)) && ls[j - 1].y - ls[j].y < ls[j].trechos[0].tam * 2.6) j++;
    if (xs.length >= 2 && j - i >= 2) {
      const linhas = [];
      xs.forEach((x) => { ls.slice(i, j).forEach((l) => { const t = l.trechos.find((tr) => Math.abs(tr.x - x) < 12); if (t) linhas.push(t.txt); }); });
      blocos.push({ y: ls[i].y, linhas }); i = j; continue;
    }
    blocos.push({ y: ls[i].y, linhas: [ls[i].trechos.map((t) => t.txt).join('   ')] }); i++;
  }
  blocos.sort((a, b) => b.y - a.y);
  return cvpJuntar(blocos.flatMap((b) => b.linhas)).join('\n').split(CVP_FIXA).join('');
}
// PDF 1.5+: dicionários (catálogo, páginas, fontes) guardados compactados dentro de /Type /ObjStm. A tabela xref
// em stream não é necessária: os objetos são achados pela varredura. Objeto avulso no arquivo vale mais (atualização).
async function cvpObjStm(objs, avisos) {
  for (const k of Object.keys(objs)) {
    const o = objs[k]; if (!o.bytes || !/\/Type\s*\/ObjStm\b/.test(o.dict)) continue;
    const txt = await cvpStream(o, avisos); const n = Number(cvpValor(o.dict, 'N')) || 0; const first = Number(cvpValor(o.dict, 'First')) || 0;
    if (!txt || !first) continue;
    const cab = txt.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < n && 2 * i + 1 < cab.length; i++) {
      const num = cab[2 * i], ini = first + cab[2 * i + 1], fim = 2 * i + 3 < cab.length ? first + cab[2 * i + 3] : txt.length;
      if (!objs[num]) objs[num] = { dict: txt.slice(ini, fim).trim() };
    }
  }
}
async function cvpAbrir(buf) {
  const bin = new Uint8Array(buf); const lat = CVP_LAT(bin);
  if (!lat.startsWith('%PDF')) throw new Error('não é um PDF válido');
  if (/\/Encrypt\s/.test(lat)) throw new Error('o PDF está protegido por senha: exporte uma cópia sem senha');
  const objs = cvpObjetos(bin, lat);
  const avisos = new Set(); await cvpObjStm(objs, avisos);
  // páginas na ordem da árvore /Pages
  const paginas = []; const visitar = (ref, prof) => { const o = objs[ref]; if (!o || prof > 20) return;
    if (/\/Type\s*\/Pages\b/.test(o.dict)) (cvpValor(o.dict, 'Kids').match(/\d+\s+\d+\s+R/g) || []).forEach((k) => visitar(cvpRef(k), prof + 1));
    else if (/\/Type\s*\/Page\b/.test(o.dict)) paginas.push(ref); };
  const cat = Object.keys(objs).find((k) => /\/Type\s*\/Catalog\b/.test(objs[k].dict));
  if (cat) visitar(cvpRef(cvpValor(objs[cat].dict, 'Pages')), 0);
  if (!paginas.length) Object.keys(objs).filter((k) => /\/Type\s*\/Page\b/.test(objs[k].dict)).forEach((k) => paginas.push(k));
  if (!paginas.length) throw new Error('não foi possível achar as páginas deste PDF: exporte o original como .docx ou .txt');
  return { bin, lat, objs, avisos, paginas, cache: {} };
}
// conteúdo e recursos de uma página, já percorridos
async function cvpLerPagina({ objs, avisos, cache }, pg) {
    const d = objs[pg].dict; let res = cvpDict(objs, cvpValor(d, 'Resources'));
    if (!res) { const pai = cvpRef(cvpValor(d, 'Parent')); res = pai && objs[pai] ? cvpDict(objs, cvpValor(objs[pai].dict, 'Resources')) : ''; }
    const fontes = {}; const fd = cvpDict(objs, cvpValor(res, 'Font'));
    for (const m of String(fd).matchAll(/\/([^\s/<>\[\]]+)\s+(\d+)\s+\d+\s+R/g)) fontes[m[1]] = m[2];
    const cont = cvpValor(d, 'Contents'); const refs = (cont.match(/\d+\s+\d+\s+R/g) || []).map(cvpRef);
    let s = ''; for (const r of refs) s += (await cvpStream(objs[r], avisos)) + '\n';
    return { ...(await cvpPagina(objs, s, fontes, cache)), conteudo: s, recursos: res };
}
async function cvLerPdf(buf) {
  const pdf = await cvpAbrir(buf); const { lat, avisos } = pdf; const temImagem = /\/Subtype\s*\/Image\b/.test(lat); const textos = [];
  for (const pg of pdf.paginas) { const { glifos, rets } = await cvpLerPagina(pdf, pg); textos.push(cvpTextoPagina(glifos, rets)); }
  const texto = textos.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (texto.replace(/\s/g, '').length < 20) {
    // 22/12/2026 · mensagens distintas: formato de leitura incompatível (compressão que o importador não lê) × PDF sem texto extraível
    if (avisos.size) { const e = new Error('formato de leitura incompatível: o texto deste PDF usa uma compressão que o importador não lê (' + [...avisos].join(', ') + '). Salve uma cópia do PDF (Imprimir › Salvar como PDF) ou exporte o original como .docx ou .txt'); e.formatoIncompativel = true; throw e; }
    const e = new Error(temImagem ? 'este PDF é só imagem (documento digitalizado): o texto precisa ser extraído antes, por OCR ou exportando o original como .docx ou .txt' : 'este PDF não tem texto extraível (as páginas não trazem texto selecionável): exporte o original como .docx ou .txt');
    e.soImagem = temImagem; e.semTexto = true; throw e;
  }
  return texto;
}

// ---------------------------------------------------------------- DOCX ----------------------------------------------------------------
async function cvZipArquivo(buf, alvo) {
  const dv = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('não é um .docx válido');
  const total = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < total; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (nome === alvo) {
      const ini = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true); const dados = new Uint8Array(buf, ini, tam);
      if (metodo === 0) return new TextDecoder().decode(dados);
      if (metodo === 8) return await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      throw new Error('compressão não suportada');
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('texto do documento não encontrado');
}
const cvdEnt = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&');
const cvdPar = (xml) => cvdEnt([...xml.replace(/<w:tab\/>/g, '<w:t>\t</w:t>').replace(/<w:br[^>]*\/>/g, '<w:t>\n</w:t>').matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join(''))
  .replace(/[\t\u00a0]+/g, ' ').replace(/ {2,}/g, ' ').trim();
// blocos do documento: { p: texto } ou { tab: [[célula, célula…], …] } (tabelas aninhadas viram texto da célula)
function cvDocxBlocos(xml) {
  const corpo = (xml.match(/<w:body>([\s\S]*)<\/w:body>/) || [, xml])[1];
  const blocos = []; const rx = /<w:tbl>|<w:tbl\s[^>]*>|<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g; let m;
  while ((m = rx.exec(corpo))) {
    if (m[0].startsWith('<w:tbl')) {
      let prof = 1, i = rx.lastIndex; const re2 = /<w:tbl[ >]|<\/w:tbl>/g; re2.lastIndex = i; let x;
      while (prof && (x = re2.exec(corpo))) { prof += x[0] === '</w:tbl>' ? -1 : 1; i = re2.lastIndex; }
      const tbl = corpo.slice(m.index, i); rx.lastIndex = i;
      const linhas = [...tbl.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((tr) => [...tr[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>|<w:tc\s[\s\S]*?<\/w:tc>/g)]
        .map((tc) => [...tc[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) => cvdPar(p[0])).filter(Boolean).join('\n')));
      blocos.push({ tab: linhas });
    } else { const t = cvdPar(m[0]); if (t) blocos.push({ p: t }); }
  }
  return blocos;
}
async function cvLerDocx(buf) { return cvDocxTexto(cvDocxBlocos(await cvZipArquivo(buf, 'word/document.xml'))); }

// ---------------------------------------------------------------- LACUNAS ----------------------------------------------------------------
const CVL_LACUNA = /_{3,}(?:\s*\/\s*_{2,}\s*\/\s*_{2,})?/g; // "_____" ou data "__/__/____"
const CVL_MARCADOR = /\[[^\[\]\n]{0,80}\]/g;                     // mesmo marcador que o js/12 lê (RX de cvDetectarVariaveis)
const CVL_ASSINATURA = /^\s*_{25,}\s*$/;                        // linha só de sublinhado longa = assinatura (fica como está)
// linha que fica como está: assinatura (sublinhado longo) ou rubrica
const cvlPula = (s) => CVL_ASSINATURA.test(s) || /RUBRICA/i.test(s) && !/[A-Za-z]{3,}\s*_{3,}.*_{3,}/.test(s.replace(/RUBRICAS?:?/i, ''));
const cvlNorm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
// parte citada num trecho: CONTRATADO 1/2, CONTRATANTE (e as partes dos contratos imobiliários, pelo js/12)
function cvlParte(txt) {
  const t = cvlNorm(txt);
  const m = t.match(/\bCONTRATAD[OA]S?\s*(\d)\b/); if (m) return 'CONTRATADO ' + m[1];
  if (/\bCONTRATANTE\b/.test(t)) return 'CONTRATANTE';
  if (typeof cvxParteDe === 'function') { const p = cvxParteDe(txt); if (p) return p.nome + (p.num ? ' ' + p.num : ''); }
  return '';
}
// campo pelo rótulo (tabela ou texto antes da lacuna) · ordem importa
const CVL_CAMPOS = [
  [/NOME COMPLETO|^NOME$|NOME:?$/, 'NOME COMPLETO'], [/RAZAO SOCIAL/, 'RAZÃO SOCIAL'], [/NACIONALIDADE/, 'NACIONALIDADE'], [/ESTADO CIVIL/, 'ESTADO CIVIL'], [/PROFISSAO/, 'PROFISSÃO'],
  [/\bCPF\b/, 'CPF'], [/\bCNPJ\b/, 'CNPJ'], [/\bRG\b/, 'RG'], [/TELEFONE|CELULAR|WHATSAPP/, 'TELEFONE'], [/E-?MAIL/, 'E-MAIL'],
  [/ENDERECO|RESIDENTE|DOMICILIAD|COM SEDE/, 'ENDEREÇO'], [/CHAVE PIX|TIPO DE CONTA|CONTA BANCARIA/, 'TIPO DE CONTA (PIX)'], [/AGENCIA/, 'AGÊNCIA'],
  [/CONTA CORRENTE|^CONTA$/, 'CONTA CORRENTE'], [/\bBANCO\b/, 'BANCO'], [/FAVORECIDO/, 'FAVORECIDO'], [/CRECI/, 'CRECI'], [/RESPONSAVEL/, 'RESPONSÁVEL']
];
// campos do contrato (sem parte): data, módulo, número, valores
function cvlCampoContrato(rot, antes) {
  const t = cvlNorm(rot); const a = cvlNorm(antes || rot);
  if (/MODULO/.test(t) && !/DATA/.test(t)) return 'NOME DO MÓDULO';
  if (/CONTRATO N|N[º°O]? DO CONTRATO/.test(t)) return 'Nº DO CONTRATO';
  if (/INICIO/.test(t)) return 'DATA DE INÍCIO';
  if (/ENTREGA/.test(t) && /DATA|^ENTREGA/.test(t) && !/R\$|VALOR|%/.test(t)) return 'DATA DE ENTREGA';
  if (/DATA DA ASSINATURA/.test(t)) return 'DATA DA ASSINATURA';
  if (/MATRICULA/.test(t) && !/R\$|VALOR/.test(t)) return 'MATRÍCULA DO IMÓVEL'; // 22/12/2026 · mesmo nome do js/12
  if (/R\$|VALOR|SINAL|%/.test(a)) {
    if (/75\s*%|PRODUTO FINAL|SALDO/.test(a)) return 'SALDO NA ENTREGA (75%)';
    if (/25\s*%|SINAL/.test(a)) return 'SINAL DO CONTRATADO 1 (25%)';
    if (/20\s*%|CONTRATADO 2/.test(a)) return 'VALOR DO CONTRATADO 2 (20%)';
    if (/VALOR TOTAL DESTE CONTRATO|VALOR TOTAL DO CONTRATO/.test(a)) return 'VALOR TOTAL DO CONTRATO';
    if (/CONTRATADO 1|CONTRATADO AO|TOTAL CONTRATADO/.test(a)) return 'VALOR TOTAL DO CONTRATADO 1';
  }
  return '';
}
function cvlCampo(rot) { const t = cvlNorm(rot).replace(/[:\-–\s]+$/, '').trim(); for (const [rx, n] of CVL_CAMPOS) if (rx.test(t)) return n; return ''; }
// artigo da parte pela lista do js/12 (DA IMOBILIÁRIA, DA TESTEMUNHA 1); CONTRATANTE leva DA, as demais DO
const cvlArt = (parte) => { const p = typeof CVX_PARTES !== 'undefined' && CVX_PARTES.find((x) => parte === x[1] || parte.startsWith(x[1] + ' ')); return p ? p[2] : /^CONTRATANTE/.test(parte) ? 'DA' : 'DO'; };
const cvlNome = (campo, parte) => (typeof cvxCurto === 'function' ? cvxCurto : (s) => s)(campo + (parte && !/\bDO (CONTRATADO|CONTRATANTE)/.test(campo) ? ' ' + cvlArt(parte) + ' ' + parte : ''));
// texto do docx com as tabelas em "Rótulo: valor" (lacuna quando o valor está vazio)
function cvDocxTexto(blocos) {
  return blocos.map((b) => {
    if (b.p !== undefined) return b.p;
    return b.tab.map((cels) => {
      const c = cels.map((x) => x.trim());
      if (c.length === 1 || c.slice(1).every((x) => !x) && c.length > 2) return c[0];
      if (c.length === 2) return `${c[0]}: ${c[1] || '_______________'}`;
      return c.join(' | ');
    }).join('\n');
  }).join('\n');
}
// troca as lacunas por variáveis com nome sugerido. Devolve o texto e a lista { nome, original, contexto, conferir, vezes }.
function cvLacunas(texto) {
  const linhas = String(texto || '').split('\n'); const vars = {}; let n = 0; const marcas = []; // marcas: nome de cada lacuna, na ordem
  const ordemTab = {}; // parte → campos da tabela da parte, em ordem (para lacunas sem rótulo: "____, ____, ____")
  const posicoes = []; // 22/12/2026 · onde ficou cada lacuna: linha e ordem do marcador [..] na linha (para achar o nome final depois do js/12)
  let secao = ''; // título de tabela / cabeçalho com parte
  // 1ª passada: tabelas "Rótulo: ____" por seção
  let titAnt = false; // linha anterior foi título com parte: um título sem parte logo abaixo é a continuação dele
  linhas.forEach((l) => {
    const s = l.trim(); if (!s) return;
    if (!/_{3,}/.test(s) && !/:/.test(s) && s === s.toUpperCase() && s.length <= 80) { const p = cvlParte(s); if (p || !titAnt) secao = p || ''; titAnt = !!p; return; }
    titAnt = false;
    const m = s.match(/^([^:]{2,45}):\s*(.*)$/); if (m && secao) { const campo = cvlCampo(m[1]); if (campo) (ordemTab[secao] = ordemTab[secao] || []).includes(campo) || ordemTab[secao].push(campo); }
  });
  const registrar = (nome, original, contexto, conferir) => { const v = vars[nome] = vars[nome] || { nome, originais: [], contexto, conferir: '', vezes: 0 };
    v.vezes++; if (!v.originais.includes(original)) v.originais.push(original); if (conferir && !v.conferir) { v.conferir = conferir; v.contexto = contexto; } };
  secao = ''; let parteTitulo = ''; let tituloEm = -9;
  const saida = linhas.map((l, i) => {
    const s = l.trim();
    if (!s) return l;
    if (!/_{3,}/.test(s) && !/:/.test(s) && s === s.toUpperCase() && s.length <= 80) { const p = cvlParte(s); secao = p || (/CONTRATO|DADOS/.test(cvlNorm(s)) ? '' : secao); if (p) { parteTitulo = p; tituloEm = i; } else if (i - tituloEm === 1 && parteTitulo) { secao = parteTitulo; tituloEm = i; } else if (s.length > 3) secao = ''; return l; }
    if (cvlPula(s)) return l;
    if (!/_{3,}/.test(s)) return l;
    // parte do parágrafo: citada na linha, ou "doravante denominado … CONTRATADO 1" nas linhas seguintes, ou título logo acima
    let parteP = '';
    // linha de quadro ("Rótulo: ____") dentro de uma seção com parte: vale a seção, não o "doravante" de um parágrafo logo abaixo
    if (!(secao && /^[^:]{2,45}:/.test(s))) for (let k = i; k < Math.min(linhas.length, i + 4); k++) { const mm = cvlNorm(linhas[k]).match(/DORAVANTE DENOMINAD[OA]\s+(?:SIMPLESMENTE\s+)?(CONTRATAD[OA]\s*\d|CONTRATANTE)/); if (mm) { parteP = cvlParte(mm[1]); break; } if (k > i && /DORAVANTE/i.test(linhas[k - 1]) ) break; }
    if (!parteP && i - tituloEm <= 3) parteP = parteTitulo;
    const usados = new Set(); const achados = [];
    let fim = 0; for (const m of l.matchAll(CVL_LACUNA)) { achados.push({ ini: m.index, fim: m.index + m[0].length, txt: m[0], antes: l.slice(fim, m.index) }); fim = m.index + m[0].length; }
    // rótulo de cada lacuna
    achados.forEach((a, k) => {
      const antes = a.antes.replace(/[\s,]+$/, ''); const rotLinha = antes.replace(/\b(de n[uú]mero|n[º°]|sob n[º°]?|de)\s*$/i, '').replace(/[\s:\-–(]+$/, '');
      const data = /\//.test(a.txt); const extenso = /^\s*\(\s*$/.test(a.antes) && k > 0 && /R\$\s*$/.test(achados[k - 1].antes);
      const doTrecho = rotLinha.split(/[;.]|,\s(?=[a-zà-ú])/).pop();
      const pRot = cvlParte(doTrecho.slice(-40)); const parte = pRot || parteP || secao;
      if (extenso) { a.nome = achados[k - 1].nome ? achados[k - 1].nome + ' POR EXTENSO' : ''; a.conferir = achados[k - 1].conferir; return; }
      if (/R\$\s*$/.test(a.antes)) { const trecho = l.slice(k ? achados[k - 1].fim : 0, a.ini); const c = cvlCampoContrato('VALOR', trecho);
        // 22/12/2026 · item do quadro "6 Valor de venda autorizado R$ ____": o nome do item é o nome do campo
        const itq = !c && !k && trecho.match(/^\s*\d{1,2}\s+([A-Za-zÀ-ú][^:\[\]|]{2,60}?)\s+R\$\s*$/);
        if (itq) { a.nome = cvxCurto(itq[1]); return; }
        a.nome = c || cvlNome('VALOR', parte); if (!c) a.conferir = 'valor sem rótulo conhecido'; return; }
      if (/^\s*de\s*$/i.test(a.antes) && k > 0 && /(DIA|MÊS) DA ASSINATURA$/.test(achados[k - 1].nome || '')) { a.nome = /DIA/.test(achados[k - 1].nome) ? 'MÊS DA ASSINATURA' : 'ANO DA ASSINATURA'; return; }
      if (/^[A-Za-zÀ-ú ]+,\s*$/.test(a.antes) && k === 0 && /\bde\s*_{3,}\s*de\s*_{3,}/.test(l)) { a.nome = 'DIA DA ASSINATURA'; return; }
      const cc = cvlCampoContrato(doTrecho, doTrecho);
      if (cc && !/R\$/.test(doTrecho)) { a.nome = cc; return; }
      if (data) { a.nome = /DATA:?$/i.test(doTrecho.trim()) || !doTrecho.trim() ? 'DATA' : cvlNome('DATA DE ' + cvlNorm(doTrecho).trim().replace(/^DATA\s+(DE\s+)?/, ''), ''); a.conferir = /^DATA$/.test(a.nome) ? 'data sem rótulo: confirmar qual data' : ''; return; }
      const campo = cvlCampo(doTrecho.slice(-30));
      if (campo === 'RESPONSÁVEL' && pRot) { a.nome = cvxCurto('RESPONSÁVEL PELO ' + pRot); return; }
      if (campo) { a.nome = cvlNome(campo, parte); usados.add(campo); if (!parte) a.conferir = 'sem a parte no trecho: confirmar de quem é'; return; }
      a.semRotulo = true; a.parte = parte;
    });
    // lacunas sem rótulo: campos da tabela da parte, na ordem, pulando os que já têm rótulo na linha
    const fila = (ordemTab[parteP] || ordemTab[secao] || []).filter((c) => !usados.has(c));
    achados.filter((a) => a.semRotulo).forEach((a) => {
      if (!a.antes.trim() && s.replace(CVL_LACUNA, '').trim() === '' && (parteTitulo && i - tituloEm <= 3)) { a.nome = cvlNome('NOME COMPLETO', parteTitulo); return; }
      const campo = fila.shift();
      if (campo) { a.nome = cvlNome(campo, a.parte); a.conferir = 'sem rótulo: sugerido pela ordem da tabela da parte'; }
      else { n++; a.nome = 'LACUNA ' + n + (a.parte ? ' ' + (/^CONTRATANTE/.test(a.parte) ? 'DA ' : 'DO ') + a.parte : ''); a.conferir = 'lacuna sem rótulo: dar um nome'; }
    });
    let out = '', ult = 0;
    achados.forEach((a) => {
      const ctx = (l.slice(Math.max(0, a.ini - 40), a.ini) + '▢' + l.slice(a.fim, a.fim + 40)).replace(/_{3,}(\s*\/\s*_{2,}\s*\/\s*_{2,})?/g, '___').trim(); // ▢ = onde está a lacuna
      const rotOrig = a.antes.trim().split(/[,;]/).pop().trim(); const corte = rotOrig.length > 32 ? rotOrig.slice(rotOrig.indexOf(' ', rotOrig.length - 32) + 1) : rotOrig;
      const original = corte ? ((corte.length < rotOrig.length ? '… ' : '') + corte + ' ' + a.txt.replace(/_{6,}/g, '_____')).trim() : 'lacuna sem rótulo ' + a.txt.replace(/_{6,}/g, '_____');
      registrar(a.nome, original, ctx, a.conferir || ''); marcas.push(a.nome);
      out += l.slice(ult, a.ini); posicoes.push({ l: i, k: (out.match(CVL_MARCADOR) || []).length });
      out += '[' + a.nome + ']'; ult = a.fim;
    });
    return out + l.slice(ult);
  });
  return { texto: saida.join('\n'), variaveis: Object.values(vars), marcas, posicoes };
}

// ------------------------------------------------- VALORES JÁ PREENCHIDOS (23/12/2026) -------------------------------------------------
// Documento já preenchido: cada valor reconhecido (rótulo, quadro, seção da parte) vira lacuna; o cvLacunas dá o nome pelo contexto e o
// valor volta para o campo (slots, na mesma ordem das lacunas). Seções "(dados fixos)" e as partes delas ficam como estão.
const CVV_CPF = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, CVV_CNPJ = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, CVV_MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const CVV_DATA = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/;
const CVV_PROTEGE = /(\u0003\d+D?\u0004|\[[^\]\n]*\])/; // já ligado ou marcador do modelo ([…]): não mexe
const cvvVazio = (v) => !v || /_{3,}|^\[.*\]$|^[-–—.\s]*$|^N\/?A$/i.test(v.trim());
// valor que identifica sozinho a pessoa (pode ser ligado em qualquer trecho): documento, e-mail, telefone, nome com 2+ palavras, endereço, valor
const cvvForte = (v) => /^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$|@|^\(?\d{2}\)?\s?\d{4,5}-?\d{4}$/.test(v) || /\d/.test(v) && v.length >= 6
  || /^[A-ZÀ-Ú][a-zà-ú]+(\s+(d[aeo]s?|[A-ZÀ-Ú][a-zà-ú]+))+$/.test(v) || v.length >= 18;
const cvvEsc = (v) => v.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
function cvValoresDoc(texto) {
  const linhas = String(texto || '').split('\n'); const fixas = new Set(); const secaoDe = []; const fixaLinha = [];
  // seções: título curto sem ":" (maiúsculas ou "(dados fixos)"); a parte do título vale até o próximo título
  let secao = '', secFixa = false;
  linhas.forEach((l, i) => { const s = l.trim();
    if (s && !/_{3,}/.test(s) && !/:/.test(s) && s.length <= 80 && (s === s.toUpperCase() || /dados fixos/i.test(s))) {
      const p = cvlParte(s); const fx = /FIXO/i.test(cvlNorm(s)); if (p && fx) fixas.add(p);
      if (p) { secao = p; secFixa = fx; } else if (s.length > 3 && !/^(CONTRATANTE|CONTRATAD)/.test(cvlNorm(s))) { secao = ''; secFixa = false; } }
    secaoDe[i] = secao; fixaLinha[i] = secFixa; });
  const parteDa = (i) => { // parte do parágrafo: "doravante denominado … X" nas próximas linhas, parte citada na linha, ou a seção
    if (secaoDe[i] && /^[^:]{2,45}:/.test(linhas[i].trim())) return secaoDe[i]; // linha de quadro: a seção manda
    for (let k = i; k < Math.min(linhas.length, i + 4); k++) { const mm = cvlNorm(linhas[k]).match(/DORAVANTE DENOMINAD[OA]S?\s+(?:SIMPLESMENTE\s+)?([A-Z]+(?:\s*\(?\d\)?)?)/); if (mm) return cvlParte(mm[1]) || ''; if (k > i && /DORAVANTE/i.test(linhas[k])) break; }
    return cvlParte(linhas[i]) || secaoDe[i] || ''; };
  const ehFixa = (i, p) => fixaLinha[i] || (p && fixas.has(p));
  const vals = []; const tok = (v, data) => { vals.push(v); return '\u0003' + (vals.length - 1) + (data ? 'D' : '') + '\u0004'; };
  const conhecidos = []; // { v, parte, forte }
  const out = linhas.map((l, i) => {
    if (!l.trim() || cvlPula(l.trim())) return l; const parte = parteDa(i); if (ehFixa(i, parte)) return l;
    // 1. "Rótulo: valor" (também "CPF: x | E-mail: y")
    return l.split(' | ').map((seg) => {
      const m = seg.match(/^(\s*)([^:]{2,60}):\s*(.+?)\s*$/); if (!m || cvvVazio(m[3].replace(/[.;]$/, '')) || /\[|\u0003/.test(m[3]) || m[3].length > 120) return seg;
      const rot = m[2]; const pRot = cvlParte(rot); if (pRot && fixas.has(pRot)) return seg;
      const v = m[3].replace(/[.;]$/, ''); const fim = m[3].slice(v.length);
      const contrato = cvlCampoContrato(rot, rot); const pessoal = cvlCampo(rot); const data = CVV_DATA.test(v);
      if (!contrato && !(pessoal && (pRot || parte)) && !(data && /DATA|INICIO|ENTREGA|VENCIMENTO/.test(cvlNorm(rot)))) return seg;
      const rs = v.match(/^R\$\s*(.+)$/); const valor = rs ? rs[1] : v;
      conhecidos.push({ v: valor, parte: pRot || parte, forte: cvvForte(valor) || !!rs || data });
      return `${m[1]}${rot}: ${rs ? 'R$ ' : ''}${tok(valor, data)}${fim}`;
    }).join(' | ')
    // 1b. (22/12/2026) dados escritos sem "Rótulo:": valor em R$ no item do quadro ("6 Valor de venda autorizado R$ 485.000,00")
    //     e matrícula no meio da frase ("Matrícula nº 48291 do Registro"); o extenso entre parênteses é ligado no passo 4
      .replace(/^(\s*\d{1,2}\s+[A-Za-zÀ-ú][^:\[\]|\u0003]{2,60}?\s+R\$\s*)(\d{1,3}(?:\.\d{3})*,\d{2})(?![\d,])/, (x, a, n) => { conhecidos.push({ v: n, parte, forte: true }); return a + tok(n); })
      .replace(/(\bMatr[íi]cula\s+(?:n[º°o.]?\s*)?)(\d[\d.]{2,14}\d)(?![\d\w])/gi, (x, a, n) => { conhecidos.push({ v: n, parte: '', forte: n.length >= 6 }); return a + tok(n); })
    //     e CRECI no meio da linha ("CRECI nº 98765 | E-mail: …"); "CRECI J-[Número]" (marcador do modelo) fica como está
      .replace(/(\bCRECI\s+(?:n[º°o.]?\s*)?)(\d[\d.\-\/]{2,12}[\dA-Z])(?![\d\w])/g, (x, a, n) => { conhecidos.push({ v: n, parte, forte: false }); return a + tok(n); });
  });
  conhecidos.sort((a, b) => b.v.length - a.v.length);
  const final = out.map((l, i) => {
    if (!l.trim() || cvlPula(l.trim())) return l; const parte = parteDa(i); if (ehFixa(i, parte)) return l;
    let t = l;
    // 2. o mesmo dado em outros trechos: valor forte em qualquer trecho; os demais só no parágrafo da mesma parte
    // (fracos como "brasileiro" ou "programador" só no parágrafo de qualificação: mesma parte e já com um dado forte ligado na linha)
    const ligar = (c) => {
      t = t.split(CVV_PROTEGE).map((pd) => (/^[\u0003[]/.test(pd) ? pd : pd.replace(new RegExp('(^|[^\\w@.\\-À-ú])' + cvvEsc(c.v) + '(?![\\w@À-ú]|[.,]\\d)', 'g'), (x, a) => a + tok(c.v, CVV_DATA.test(c.v))))).join(''); };
    conhecidos.filter((c) => c.forte).forEach(ligar);
    if (//.test(t)) conhecidos.filter((c) => !c.forte && c.parte === parte).forEach(ligar);
    // 3. CPF, CNPJ e e-mail no parágrafo de uma parte (não fixa)
    if (parte) [CVV_CPF, CVV_CNPJ, CVV_MAIL].forEach((rx) => { t = t.split(CVV_PROTEGE).map((pd) => (/^[\u0003[]/.test(pd) ? pd : pd.replace(rx, (x) => tok(x)))).join(''); });
    // 4. valores em R$ da mesma frase de um valor reconhecido; extenso entre parênteses logo depois
    if (/R\$\s*\u0003/.test(t)) t = t.replace(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g, (x, n) => 'R$ ' + tok(n));
    t = t.replace(/(R\$\s*\u0003\d+\u0004\s*)\(([^()_\u0003]{3,80})\)/g, (x, a, ext) => a + '(' + tok(ext.trim()) + ')');
    // 5. data da assinatura por extenso: "Cidade, 4 de janeiro de 2027."
    const dt = t.match(/^(\s*[A-ZÀ-Ú][\wÀ-ú .\/-]{1,40},\s*)(\d{1,2}) de ([a-zç]+) de (\d{4})(\.?\s*)$/);
    if (dt && /^(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)$/i.test(dt[3])) t = dt[1] + tok(dt[2]) + ' de ' + tok(dt[3]) + ' de ' + tok(dt[4]) + dt[5];
    return t;
  });
  // troca os marcadores por lacunas e anota a ordem (mesma ordem em que o cvLacunas encontra as lacunas)
  const slots = []; const saida = final.map((l) => {
    const pula = cvlPula(l.replace(/\u0003\d+D?\u0004/g, '_______________').trim());
    return l.replace(/\u0003(\d+)(D?)\u0004|_{3,}(?:\s*\/\s*_{2,}\s*\/\s*_{2,})?/g, (x, id, d) => {
      if (id === undefined) { if (!pula) slots.push(null); return x; }
      if (!pula) slots.push(vals[+id]); return d ? '____/____/______' : '_______________'; });
  }).join('\n');
  return { texto: saida, slots, total: vals.length };
}

if (typeof module !== 'undefined') module.exports = { cvLerPdf, cvpAbrir, cvpLerPagina, cvDocxBlocos, cvDocxTexto, cvLacunas, cvValoresDoc, cvZipArquivo, cvlParte };
