// ===== VALORES DENTRO DO PDF (22/12/2026) =====
// Devolve o próprio PDF com cada marcador trocado pelo valor. Só os parágrafos com valor mudam: logo, cores, tabelas, bordas e o resto
// do texto são os do arquivo. O texto vizinho reaproveita a fonte do PDF; o valor também, se ela tiver as letras, ou usa Helvetica.
// 1. junta os caracteres em parágrafos (respeitando as células); 2. casa os marcadores com as variáveis do contrato, na ordem do texto;
// 3. tira do conteúdo da página os caracteres do parágrafo e escreve de novo, quebrando linha na mesma largura; 4. grava como
// atualização no fim do arquivo (o original fica intacto embaixo). Funções puras; usa o leitor de js/13-importar-arquivos.js.

// larguras da Helvetica (milésimos), de espaço a "~"; letra com acento tem a largura da letra sem acento
const CVF_W = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const CVF_WB = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const cvfLarg = (ch, neg) => {
  if (ch === 'º' || ch === 'ª') return 368;
  if (/[íìîï]/.test(ch)) return 278;
  const c = ch.normalize('NFD').charCodeAt(0) - 32;
  return (neg ? CVF_WB : CVF_W)[c] || 556;
};
const cvfNorm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '');
const cvfNum = (n) => String(Math.round(n * 1000) / 1000);
const cvfHex = (s) => '<' + [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('') + '>';
// caractere → byte WinAnsi (fonte Helvetica padrão); fora da tabela vira "?"
const CVF_WIN = Object.fromEntries(Object.entries({ 0x80: '€', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—' }).map(([k, v]) => [v, Number(k)]));
const cvfWin = (s) => [...s].map((c) => String.fromCharCode(CVF_WIN[c] || (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))).join('');

// ---------- 1 · parágrafos de uma página ----------
// marcas: linhas que o editor de texto escreveu nesta página, cada uma com o número do parágrafo dela: [[n, x0, x1, y]] (js/21 ·
// cveTrechos). Linha marcada fica no parágrafo da marca; só as outras são juntadas pela posição.
function cvfParagrafos(pag, marcas) {
  const { glifos, tracos } = pag;
  const gl = glifos.map((g, i) => ({ ...g, i })).filter((g) => Math.abs(g.m[1]) < 0.01 && Math.abs(g.m[2]) < 0.01 && g.m[0] > 0 && g.m[3] > 0); // texto girado fica como está
  const linhas = [];
  gl.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((g) => {
    const l = linhas.find((x) => Math.abs(x.y - g.y) <= 1);
    if (l) l.g.push(g); else linhas.push({ y: g.y, g: [g] });
  });
  // divisórias verticais: traços finos e lados de áreas de célula
  const div = [];
  tracos.forEach((r) => {
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    if (w <= 3 && h >= 6) div.push({ x: (r.x0 + r.x1) / 2, y0: r.y0, y1: r.y1 }); else if (w >= 12 && h >= 10 && h <= 420) div.push({ x: r.x0, y0: r.y0, y1: r.y1 }, { x: r.x1, y0: r.y0, y1: r.y1 });
  });
  const hor = tracos.filter((r) => r.x1 - r.x0 >= 12).flatMap((r) => (r.y1 - r.y0 <= 3 ? [{ y: (r.y0 + r.y1) / 2, x0: r.x0, x1: r.x1 }] : [{ y: r.y0, x0: r.x0, x1: r.x1 }, { y: r.y1, x0: r.x0, x1: r.x1 }]));
  const segs = [];
  linhas.forEach((l) => {
    l.g.sort((a, b) => a.x - b.x);
    const ds = div.filter((d) => d.y0 <= l.y + 1 && d.y1 >= l.y + 1).map((d) => d.x);
    let s = null;
    const ms = (marcas || []).filter((m) => Math.abs(m[3] - l.y) <= 1);
    l.g.forEach((g) => {
      const m = ms.find((q) => g.x >= q[1] - 1 && g.x <= q[2] + 0.5);
      if (s && (m || s.m ? g.ch !== ' ' && m !== s.m : g.x - s.x2 > g.tam * 2.2 || ds.some((x) => x >= s.x2 - 1 && x <= g.x + 1))) s = null;
      if (!s) {
        if (g.ch === ' ') return;
        s = { y: l.y, x: g.x, x2: g.x2, tam: g.tam, g: [], ds, m };
        segs.push(s);
      }
      s.g.push(g);
      if (g.ch.trim()) {
        s.x2 = Math.max(s.x2, g.x2);
        s.tam = Math.max(s.tam, g.tam);
      }
    });
  });
  const margem = Math.max(0, ...segs.map((s) => s.x2));
  segs.forEach((s) => {
    const dir = s.ds.filter((x) => x > s.x2 - 1), esq = s.ds.filter((x) => x < s.x + 1);
    s.cel = dir.length && esq.length ? [Math.max(...esq), Math.min(...dir)] : null;
    if (s.cel) s.lim = s.cel[1] - Math.min(12, Math.max(2, s.x - s.cel[0]));
    else {
      const viz = segs.filter((o) => o.x > s.x2 && Math.abs(o.y - s.y) < 45).map((o) => o.x);
      s.lim = viz.length ? Math.min(...viz) - 6 : margem;
      const linha = hor.filter((h) => h.y > s.y && h.y < s.y + 60 && Math.abs(h.x0 - s.x) < 3 && h.x1 < s.lim);
      if (linha.length) s.lim = linha[0].x1;
    } // linha da assinatura em cima: a coluna acaba nela
    s.lim = Math.max(s.lim, s.x2);
  });
  // linhas seguidas da mesma coluna: continuam o parágrafo só se a primeira palavra não caberia na linha de cima
  const pars = [];
  segs.sort((a, b) => b.y - a.y || a.x - b.x).forEach((s) => {
    const p = pars.find((q) => {
      if (s.m || q.n !== undefined) return !!s.m && s.m[0] === q.n;
      const u = q.l[q.l.length - 1];
      const dy = u.y - s.y;
      if (dy < u.tam * 0.8 || dy > u.tam * 2 || Math.abs(q.l[0].x - s.x) > 1.5 || Math.abs(u.tam - s.tam) > 0.6 || (u.cel && s.cel && Math.abs(u.cel[0] - s.cel[0]) > 2) || !!u.cel !== !!s.cel) return false;
      if (hor.some((h) => h.y < u.y - 0.5 && h.y > s.y + s.tam * 0.7 && h.x0 < s.x + 5 && h.x1 > s.x + 5)) return false;
      const t = q.l.map((x) => x.g.map((g) => g.ch).join('')).join(' ');
      if (t.lastIndexOf('[') > t.lastIndexOf(']')) return true;
      const k = s.g.findIndex((g) => g.ch === ' ');
      const pal = k < 0 ? s.g : s.g.slice(0, k);
      return u.x2 + u.tam * 0.25 + (pal[pal.length - 1].x2 - s.x) > Math.min(u.lim, s.cel ? u.lim : margem) - 1;
    });
    if (p) p.l.push(s); else pars.push({ l: [s], cel: s.cel, n: s.m ? s.m[0] : undefined });
  });
  pars.forEach((p) => {
    p.pag = pag;
    p.ini = Math.min(...p.l.flatMap((l) => l.g.map((g) => g.i)));
    p.lim = Math.min(...p.l.map((l) => l.lim).concat(p.cel ? [] : []));
    p.lim = Math.max(p.lim, ...p.l.map((l) => l.x2));
    // folga embaixo: até a borda da célula ou o próximo texto da coluna
    const u = p.l[p.l.length - 1];
    const b = p.cel ? hor.filter((h) => h.y < u.y && h.x0 < u.x + 5 && h.x1 > u.x + 5).map((h) => h.y + u.tam * 0.3) : [];
    const o = segs.filter((s) => s.y < u.y - 1 && s.x < p.lim && s.x2 > u.x).map((s) => s.y + s.tam * 1.05);
    p.folga = Math.max(0, u.y - Math.max(p.cel && b.length ? Math.max(...b) : -1e9, o.length ? Math.max(...o) : u.y - u.tam * 1.3));
  });
  pars.sort((a, b) => a.ini - b.ini);
  return pars;
}

// parágrafos do documento todo. Os marcados seguem a ordem do contrato, que nas assinaturas lado a lado não é a do desenho. O que sobra
// sem marca numa página marcada é cabeçalho ou rodapé: vai para o fim, para não separar um campo do vizinho dele na página seguinte
function cvfEmOrdem(pars) {
  const daMarca = pars.filter((p) => p.n !== undefined).sort((a, b) => a.n - b.n);
  const marcadas = new Set(daMarca.map((p) => p.pag));
  const pe = pars.filter((p) => p.n === undefined && marcadas.has(p.pag));
  return pars.filter((p) => !pe.includes(p)).map((p) => (p.n === undefined ? p : daMarca.shift())).concat(pe).map((p, i) => Object.assign(p, { ord: i }));
}

// ---------- 2 · quais caracteres são cada variável ----------
const CVF_UNID = /\[[^\[\]]{0,200}\]|_{3,}|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu;
const cvfUnid = (t) => [...t.matchAll(CVF_UNID)].map((m) => ({ t: m[0], a: m.index, z: m.index + m[0].length, vaga: /^(\[.*\]|_{3,})$/s.test(m[0]), k: /^\[.*\]$|^_{3,}$/s.test(m[0]) ? '□' : m[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() }));
// 26/12/2026 · assinaturas lado a lado: no PDF elas vêm linha a linha e no texto, uma pessoa por vez. O bloco inteiro de cada
// pessoa ("TESTEMUNHA 1 Nome: [ ] CPF: [ ]") que aparece uma vez só no PDF e no texto liga os seus campos antes do resto,
// para o CPF de uma pessoa não ir para a outra. Marca as unidades ligadas com "fixo"
function cvfAssinaturas(pars, C, G) {
  const x = (p) => p.l[0].x;
  const topo = (p) => p.l[0].y;
  const pe = (p) => p.l[p.l.length - 1].y;
  const fora = pars.filter((p) => !p.cel);
  const usados = new Set();
  const colunas = [];
  fora.slice().sort((a, b) => topo(b) - topo(a)).forEach((p) => {
    const c = colunas.find((q) => { const u = q[q.length - 1]; const d = pe(u) - topo(p); return u.pag === p.pag && Math.abs(x(u) - x(p)) < 1.5 && d > 0 && d < p.l[0].tam * 2.6; });
    if (c) c.push(p); else colunas.push([p]);
  });
  const aoLado = (c) => c.some((p) => fora.some((q) => q.pag === p.pag && Math.abs(topo(q) - topo(p)) < 2 && Math.abs(x(q) - x(p)) > 100));
  const unid = new Map(pars.map((p) => [p, G.filter((u) => u.p === p)]));
  const vezes = (lista, us) => { const r = []; for (let i = 0; i + us.length <= lista.length; i++) if (us.every((u, k) => lista[i + k].k === u.k)) r.push(i); return r; };
  const seqs = colunas.map((c) => c.flatMap((p) => unid.get(p)));
  colunas.filter((c) => c.length > 1 && aoLado(c)).forEach((c) => {
    for (let tam = c.length; tam > 1; tam--) for (let a = 0; a + tam <= c.length; a++) {
      const ps = c.slice(a, a + tam);
      const us = ps.flatMap((p) => unid.get(p));
      if (ps.some((p) => usados.has(p)) || !us.some((u) => u.vaga) || us.filter((u) => /\p{L}/u.test(u.k)).length < 2) continue;
      const noTexto = vezes(C, us);
      if (noTexto.length !== 1 || seqs.reduce((t, s) => t + vezes(s, us).length, 0) !== 1) continue;
      const alvo = C.slice(noTexto[0], noTexto[0] + us.length);
      if (alvo.some((u) => u.fixo)) continue;
      us.forEach((u, k) => { u.fixo = alvo[k]; alvo[k].fixo = u; });
      ps.forEach((p) => usados.add(p));
    }
  });
}
function cvfCasar(pars, conteudo, detectadas, porBloco) {
  const G = [];
  pars.forEach((p) => {
    let t = '';
    const de = [];
    p.l.forEach((l, k) => {
      if (k) {
        t += ' ';
        de.push(null);
      }
      let ant = null;
      l.g.forEach((g) => {
        if (ant && g.x - ant.x2 > g.tam * 0.18 && g.ch !== ' ' && ant.ch !== ' ') {
          t += ' ';
          de.push(null);
        }
        for (const c of g.ch) {
          t += c;
          de.push(g);
        }
        ant = g;
      });
    });
    p.txt = t;
    cvfUnid(t).forEach((u) => G.push({ ...u, p, gl: de.slice(u.a, u.z).filter(Boolean) }));
  });
  const C = cvfUnid(conteudo).map((u) => ({ ...u, nome: u.t[0] === '[' ? u.t.slice(1, -1).trim() : '' }));
  const n = C.length, m = G.length, L = m + 1;
  if (porBloco) cvfAssinaturas(pars, C, G);
  const igual = (c, g) => c.k === g.k && !c.fixo && !g.fixo;
  const T = new Uint16Array((n + 1) * L); // maior sequência comum
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * L + j] = igual(C[i], G[j]) ? T[(i + 1) * L + j + 1] + 1 : Math.max(T[(i + 1) * L + j], T[i * L + j + 1]);
  const par = new Int32Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (igual(C[i], G[j])) { par[i++] = j++; } else if (T[(i + 1) * L + j] >= T[i * L + j + 1]) i++; else j++;
  }
  const achados = [];
  const usados = new Set();
  // variável renomeada à mão (ajustes da planilha): o marcador do arquivo tem outro nome, vale a posição no texto
  const semOrig = (nome) => {
    const d = detectadas && detectadas[nome];
    return !d || !d.originais || !d.originais.length || d.originais.every((o) => cvfNorm(o) === cvfNorm(nome));
  };
  const originais = new Set(Object.values(detectadas || {}).flatMap((d) => d.originais || []).map(cvfNorm)); // marcador que é de outra variável não serve
  const doOutro = (nome, u) => u.vaga && cvfNorm(u.t) !== cvfNorm(nome) && originais.has(cvfNorm(u.t)) && !/^(NUMERO|VALOR|EMAIL)$/.test(cvfNorm(u.t));
  const serve = (nome, u) => {
    const d = detectadas && detectadas[nome];
    if (!d || !d.originais || !d.originais.length || u.t[0] !== '[') return true;
    const k = cvfNorm(u.t);
    return d.originais.some((o) => cvfNorm(o) === k) || cvfNorm(nome) === k;
  };
  const pegar = (nome, us) => {
    if (!us.length || us.some((u) => u.p !== us[0].p || usados.has(u))) return false;
    us.forEach((u) => usados.add(u));
    achados.push({ nome, p: us[0].p, us, gl: us.flatMap((u) => u.gl) });
    return true;
  };
  C.forEach((c) => { if (c.fixo && c.nome) pegar(c.nome, [c.fixo]); });
  const soltos = [];
  C.forEach((c, i) => {
    if (!c.nome || c.fixo) return;
    if (par[i] >= 0 && !serve(c.nome, G[par[i]]) && semOrig(c.nome) && par[i - 1] >= 0 && par[i + 1] >= 0) {
      const v = G.slice(par[i - 1] + 1, par[i + 1]);
      if (v.length <= 30 && v.filter((u) => u.vaga).length === 1 && !v.some((u) => doOutro(c.nome, u)) && pegar(c.nome, v)) return;
    }
    if (par[i] >= 0 && serve(c.nome, G[par[i]])) {
      pegar(c.nome, [G[par[i]]]);
      return;
    }
    soltos.push([c, i]);
  });
  soltos.forEach(([c, i]) => { // valor já escrito no documento, ou marcador fora de ordem: o que está entre os vizinhos casados
    let a = i - 1, z = i + 1;
    while (a >= 0 && par[a] < 0) a--;
    while (z < n && par[z] < 0) z++;
    const vao = G.slice(a >= 0 ? par[a] + 1 : 0, z < n ? par[z] : m).filter((u) => !usados.has(u));
    if (z - a === 2 && vao.length && vao.length <= 30 && !vao.some((u) => u.vaga && (!semOrig(c.nome) || doOutro(c.nome, u))) && pegar(c.nome, vao)) return;
    // assinaturas lado a lado podem estar em outra ordem no arquivo: marcador com o mesmo original e o mesmo trecho antes dele
    const nota = G.map((u, j) => {
      if (!u.vaga || usados.has(u) || semOrig(c.nome) && cvfNorm(u.t) !== cvfNorm(c.nome) || !serve(c.nome, u)) return null;
      let q = 1;
      while (q < 14 && i - q >= 0 && j - q >= 0 && C[i - q].k === G[j - q].k) q++;
      return [q - 1, u];
    }).filter(Boolean).sort((x, y) => y[0] - x[0]);
    const semPag = (u) => u.p.txt.replace(/P[áa]gina \d+/i, ''); // empate só vale entre rodapés iguais de páginas diferentes
    if (nota.length && nota[0][0] >= 3 && (nota.length < 2 || nota[0][0] > nota[1][0] || nota.filter((x) => x[0] === nota[0][0]).every((x) => semPag(x[1]) === semPag(nota[0][1])))) pegar(c.nome, [nota[0][1]]);
  });
  // sobrou um marcador e uma variável com o mesmo original: só pode ser ele
  const faltam = [...new Set(soltos.map(([c]) => c.nome))].filter((n) => !achados.some((a) => a.nome === n) && detectadas && detectadas[n]);
  const tira = (n) => detectadas[n].originais.map(cvfNorm);
  faltam.forEach((n) => {
    const os = tira(n);
    const us = G.filter((u) => u.vaga && !usados.has(u) && os.includes(cvfNorm(u.t)));
    if (us.length === 1 && faltam.filter((m) => tira(m).some((o) => os.includes(o))).length === 1) pegar(n, us);
  });
  // rodapé repetido: o texto do contrato traz uma vez só; as outras páginas seguem a mesma ligação
  pars.forEach((p) => {
    if (!/[\[_]/.test(p.txt) || achados.some((a) => a.p === p)) return;
    const chave = p.txt.replace(/P[áa]gina \d+/i, '');
    const o = pars.find((q) => q !== p && q.pag !== p.pag && q.txt.replace(/P[áa]gina \d+/i, '') === chave && achados.some((a) => a.p === q));
    if (!o) return;
    const uo = G.filter((u) => u.p === o), up = G.filter((u) => u.p === p);
    achados.filter((a) => a.p === o).forEach((a) => pegar(a.nome, a.us.map((u) => up[uo.indexOf(u)])));
  });
  // campo de uma assinatura ligado a outra pessoa: refaz com cada bloco de assinatura ligado primeiro
  if (!porBloco) {
    cvfAssinaturas(pars, C, G);
    if (achados.some((a) => a.us.some((u) => u.fixo && u.fixo.nome && u.fixo.nome !== a.nome))) return cvfCasar(pars, conteudo, detectadas, true);
  }
  return { achados, vagas: G.filter((u) => u.vaga && !usados.has(u) && u.t[0] === '[' && /[\p{L}\d]/u.test(u.t)) };
}

// ---------- 3 · refaz um parágrafo com os valores ----------
function cvfRefazer(p, trocas, letras) {
  const troca = new Map();
  trocas.forEach((t) => t.gl.forEach((g, k) => troca.set(g.i, k ? null : t)));
  const l0 = p.l[0];
  const tam = l0.tam;
  const n0 = p.l.length;
  const x0 = l0.x;
  const passo = n0 > 1 ? (l0.y - p.l[n0 - 1].y) / (n0 - 1) : tam * 1.25;
  // palavras: lista de peças (caracteres do PDF ou valor) com a largura no tamanho original
  const pals = [];
  let pal = null;
  const fim = () => {
    if (pal && pal.pc.length) pals.push(pal);
    pal = null;
  };
  const por = (pc, li) => {
    if (!pal) pal = { pc: [], w: 0, li };
    pc.dx = pal.w;
    pal.pc.push(pc);
    pal.w += pc.w;
  };
  let vaos = [];
  p.l.forEach((l, li) => {
    let ant = null;
    const cont = li && troca.has(l.g[0].i) && troca.get(l.g[0].i) === null;
    if (!cont) fim();
    l.g.forEach((g) => {
      const vao = ant ? g.x - ant.x2 : 0;
      if (troca.has(g.i)) {
        const t = troca.get(g.i);
        if (t) {
          if (vao > g.tam * 0.18) fim();
          cvfValor(t, g, letras).forEach((v, k) => {
            if (k) fim();
            por(v, li);
          });
        }
        ant = g;
        return;
      }
      if (g.ch === ' ') {
        fim();
        ant = ant && { x2: ant.x2, ch: ' ' };
        return;
      }
      if (vao > g.tam * 0.18) {
        fim();
        vaos.push(vao / g.tam);
      }
      por({ g, w: g.x2 - g.x + (pal && ant && ant.i !== undefined && !troca.has(ant.i) && vao < g.tam * 0.18 ? vao : 0), kern: pal && ant && ant.i !== undefined && !troca.has(ant.i) ? vao : 0 }, li);
      ant = g;
    });
  });
  fim();
  vaos.sort((a, b) => a - b);
  const cheias = p.l.slice(0, -1);
  const encosta = n0 > 1 && cheias.every((l) => Math.abs(l.x2 - p.lim) < 1.5);
  const just = encosta && (n0 > 2 || (vaos[vaos.length - 1] || 0) > 0.3 && vaos[vaos.length - 1] - vaos[0] > 0.01);
  const esp = tam * 0.278;
  const meio = p.cel ? (p.cel[0] + p.cel[1]) / 2 : p.pag.larg / 2; // linha centralizada continua centralizada
  const centro = p.l.every((l) => Math.abs((l.x + l.x2) / 2 - meio) < 2) && (p.cel ? x0 - p.cel[0] > 14 : p.l.every((l) => l.x > 0.18 * p.pag.larg));
  const direita = !!p.cel && !centro && p.l.every((l) => p.cel[1] - l.x2 < 15 && l.x - p.cel[0] > 2 * (p.cel[1] - l.x2) + 6 && Math.abs(l.x2 - l0.x2) < 1.5);
  const borda = l0.x2;
  const larg = direita ? borda - p.cel[0] - 6 : (centro ? 2 * Math.min(meio - (p.cel ? p.cel[0] + 4 : 45), 1e9) : p.lim - x0) + 0.6;
  const quebrar = (s) => {
    const ls = [[]];
    let w = 0;
    pals.forEach((q) => {
      const u = ls[ls.length - 1];
      const mais = (u.length ? esp * s : 0) + q.w * s;
      if (u.length && w + mais > larg) {
        ls.push([q]);
        w = q.w * s;
      } else {
        u.push(q);
        w += mais;
      }
    });
    return ls;
  };
  let s = 1, ls = quebrar(1), pl = passo;
  const cabe = () => (ls.length - 1) * pl * s <= (n0 - 1) * passo + p.folga + 0.1 && ls.every((l) => l.length > 1 || l[0].w * s <= larg);
  const aperta = () => {
    pl = passo;
    if (!cabe()) {
      const q = (((n0 - 1) * passo + p.folga) / Math.max(1, ls.length - 1)) / s;
      if (q >= tam * 1.06) pl = Math.min(passo, q);
    }
    return cabe();
  };
  while (!aperta() && s > 0.5) {
    s -= 0.04;
    ls = quebrar(s);
  }
  const saida = []; // { x, y, s, pc }
  ls.forEach((l, k) => {
    const y = s === 1 && pl === passo && p.l[k] ? p.l[k].y : l0.y - k * pl * s;
    const soma = l.reduce((a, q) => a + q.w * s, 0);
    const vao = just && k < ls.length - 1 && l.length > 1 ? (p.lim - x0 - soma) / (l.length - 1) : esp * s;
    const cheio = soma + vao * (l.length - 1);
    let x = centro ? meio - cheio / 2 : direita ? borda - cheio : x0;
    l.forEach((q) => {
      q.pc.forEach((pc) => saida.push({ x: x + (pc.dx + (pc.kern || 0)) * s, y, s, pc }));
      x += q.w * s + vao;
    });
  });
  return { saida, escala: s };
}
// valor em pedaços (um por palavra), com a fonte do próprio PDF quando ela tem todas as letras do valor
function cvfValor(t, g, letras) {
  const txt = String(t.valor).replace(/\s+/g, ' ').trim();
  const neg = cvfNegrito(t.gl);
  const da = letras[g.ref] || {};
  const propria = [...txt.replace(/ /g, '')].every((c) => da[c]);
  return txt.split(' ').map((w) => ({ v: w, g, neg, w: [...w].reduce((a, c) => a + (propria ? da[c].w : cvfLarg(c, neg) / 1000), 0) * g.m[0], cods: propria ? [...w].map((c) => da[c]) : null }));
}
const cvfNegrito = (gl) => {
  let a = 0, b = 0;
  gl.forEach((g) => {
    if (!/[\p{L}\[\]]/u.test(g.ch)) return;
    a += Math.abs(g.w * 1000 - cvfLarg(g.ch, false));
    b += Math.abs(g.w * 1000 - cvfLarg(g.ch, true));
  });
  return b < a;
};

// ---------- 4 · grava ----------
async function cvfComprimir(s) {
  const u = Uint8Array.from(s, (c) => c.charCodeAt(0));
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
const cvfSem = (dict, chave) => {
  const m = dict.match(new RegExp('/' + chave + '(?![A-Za-z])\\s*'));
  if (!m) return dict;
  const v = cvpValor(dict, chave);
  return dict.slice(0, m.index) + ' ' + dict.slice(m.index + m[0].length + v.length);
};
const cvfMiolo = (d) => {
  const s = String(d || '').trim();
  return s.startsWith('<<') ? s.slice(2, s.lastIndexOf('>>')) : '';
};
// valores: { NOME: texto já pronto }. Devolve { bytes, postos, faltaram, paginas: [{ apagar, escrever }] }
// trechos: marcas do editor, por página (cvfParagrafos)
async function cvPdfValores(buf, conteudo, valores, detectadas, conferir = false, trechos = null) {
  const pdf = await cvpAbrir(buf);
  const { bin, lat, objs } = pdf;
  const pags = [];
  for (const ref of pdf.paginas) {
    const pg = await cvpLerPagina(pdf, ref);
    let d = objs[ref].dict, mb = '';
    for (let i = 0; i < 9 && !mb; i++) {
      mb = cvpValor(d, 'MediaBox');
      const pai = cvpRef(cvpValor(d, 'Parent'));
      if (!pai || !objs[pai]) break;
      d = objs[pai].dict;
    }
    const cx = (mb.match(/-?[\d.]+/g) || [0, 0, 595, 842]).map(Number);
    pg.larg = cx[2] - cx[0];
    pg.alt = cx[3] - cx[1];
    pg.ref = ref;
    pags.push(pg);
  }
  const letras = {};
  pags.forEach((pg) => pg.glifos.forEach((g) => {
    const l = letras[g.ref] = letras[g.ref] || {};
    if (g.ch.length === 1 && !l[g.ch]) l[g.ch] = { cod: g.cod, w: g.w };
  }));
  const pars = cvfEmOrdem(pags.flatMap((pg, i) => cvfParagrafos(pg, trechos && trechos[i])));
  const { achados, vagas } = cvfCasar(pars, conteudo, detectadas);
  const trocas = achados.filter((a) => String(valores[a.nome] || '').trim()).map((a) => ({ ...a, valor: valores[a.nome] })).filter((a) => a.us.map((u) => u.t).join(' ').replace(/\s/g, '') !== String(a.valor).replace(/\s/g, ''))
    .filter((a) => a.us.some((u) => u.vaga) || !cvfNorm(a.gl.map((g) => g.ch).join('')).includes(cvfNorm(a.valor))); // o valor já está escrito no arquivo: o trecho fica como veio
  const nomes = new Set(achados.map((a) => a.nome));
  const novos = [];
  let livre = Math.max(...Object.keys(objs).map(Number)) + 1;
  const saida = { postos: trocas.length, nomes: [...nomes], pagDe: Object.fromEntries(achados.map((a) => [a.nome, pags.indexOf(a.p.pag) + 1]).reverse()), faltaram: Object.keys(valores).filter((n) => String(valores[n] || '').trim() && conteudo.includes('[' + n + ']') && !nomes.has(n)), vagas: vagas.map((v) => v.t), escalas: [], paginas: pags.map((pg) => ({ larg: pg.larg, alt: pg.alt, apagar: [], escrever: [] })) };
  if (!trocas.length) return { ...saida, bytes: bin };
  const fonte = {};
  for (const [k, b] of [['LSN', 'Helvetica'], ['LSB', 'Helvetica-Bold']]) {
    fonte[k] = livre++;
    novos.push([fonte[k], `<< /Type /Font /Subtype /Type1 /BaseFont /${b} /Encoding /WinAnsiEncoding >>`]);
  }
  for (const [ip, pg] of pags.entries()) {
    const meus = [...new Set(trocas.filter((t) => t.p.pag === pg).map((t) => t.p))];
    if (!meus.length) continue;
    const some = new Set();
    let des = '';
    meus.forEach((p) => {
      const r = cvfRefazer(p, trocas.filter((t) => t.p === p), letras);
      saida.escalas.push(r.escala);
      p.l.forEach((l) => {
        l.g.forEach((g) => some.add(g.i));
        saida.paginas[ip].apagar.push({ x0: l.x - 0.5, x1: l.x2 + 0.5, y0: l.y - l.tam * 0.24, y1: l.y + l.tam * 0.92 });
      });
      r.saida.forEach(({ x, y, s, pc }) => {
        const g = pc.g;
        const mt = `${cvfNum(g.m[0] * s)} 0 0 ${cvfNum(g.m[3] * s)} ${cvfNum(x)} ${cvfNum(y)} Tm`;
        const txt = pc.v !== undefined ? pc.v : g.ch;
        const [f, h] = pc.v === undefined ? [g.f, cvfHex(g.cod)] : pc.cods ? [g.f, cvfHex(pc.cods.map((c) => c.cod).join(''))] : [pc.neg ? 'LSB' : 'LSN', cvfHex(cvfWin(pc.v))];
        des += `${g.cor} /${f} 1 Tf ${mt} ${h} Tj\n`;
        saida.paginas[ip].escrever.push({ x, y, tam: g.tam * s, txt, cor: g.cor, neg: pc.v === undefined ? cvfNegrito([g]) : pc.neg, w: pc.w * s, g: pc.v === undefined ? g.i : -1 });
      });
    });
    // tira os caracteres refeitos: no lugar entra só o avanço, para o resto do comando não sair da posição
    if (conferir) {
      saida.paginas[ip].esperado = pg.glifos.filter((g, i) => !some.has(i)).map(g => g.ch).join('') +
        saida.paginas[ip].escrever.map(g => g.txt).join('');
      saida.paginas[ip].sobre = cveSobrepoe(pg.glifos.filter(g => g.ch.trim()));
    }
    let c = '', pos = 0;
    pg.ops.forEach((o) => {
      if (!o.partes.some((q) => some.has(q.g))) return;
      const arr = o.partes.map((q) => (q.num !== undefined ? cvfNum(q.num) : some.has(q.g) ? cvfNum(q.adv) : cvfHex(q.cod))).join(' ');
      c += pg.conteudo.slice(pos, o.a) + (o.tipo === '"' ? `${o.tw} Tw ${o.tc} Tc T* ` : o.tipo === "'" ? 'T* ' : '') + `[${arr}] TJ `;
      pos = o.e;
    });
    c = 'q\n' + c + pg.conteudo.slice(pos) + '\n' + 'Q '.repeat(pg.aberto + 1) + '\nq BT\n' + des + 'ET Q\n';
    const st = livre++;
    novos.push([st, `<< /Filter /FlateDecode /Length @ >>`, await cvfComprimir(c)]);
    const fd = cvfMiolo(cvpDict(objs, cvpValor(pg.recursos, 'Font')));
    const rec = `<< ${cvfMiolo(cvfSem(String(pg.recursos).trim(), 'Font'))} /Font << ${fd} /LSN ${fonte.LSN} 0 R /LSB ${fonte.LSB} 0 R >> >>`;
    novos.push([Number(pg.ref), `<< ${cvfMiolo(cvfSem(cvfSem(objs[pg.ref].dict.trim(), 'Contents'), 'Resources'))} /Contents ${st} 0 R /Resources ${rec} >>`]);
  }
  return { ...saida, bytes: cvfAnexar(bin, lat, novos, livre) };
}
// atualização incremental: objetos novos no fim do arquivo + tabela (ou stream) de referências ligada à anterior
function cvfAnexar(bin, lat, novos, livre) {
  const partes = [bin];
  let tam = bin.length;
  const pos = [];
  const por = (x) => {
    const u = typeof x === 'string' ? Uint8Array.from(x, (c) => c.charCodeAt(0) & 255) : x;
    partes.push(u);
    tam += u.length;
  };
  por('\n');
  novos.sort((a, b) => a[0] - b[0]).forEach(([n, d, st]) => {
    pos.push([n, tam]);
    por(`${n} 0 obj\n${st ? d.replace('@', st.length) : d}\n`);
    if (st) {
      por('stream\n');
      por(st);
      por('\nendstream\n');
    }
    por('endobj\n');
  });
  const ant = Number((lat.match(/startxref\s+(\d+)\s+%%EOF\s*$/) || lat.match(/startxref\s+(\d+)(?![\s\S]*startxref)/) || [])[1]) || 0;
  const raiz = [...lat.matchAll(/\/Root\s+(\d+\s+\d+\s+R)/g)].pop();
  const info = [...lat.matchAll(/\/Info\s+(\d+\s+\d+\s+R)/g)].pop();
  const comum = `/Root ${raiz ? raiz[1] : ''} ${info ? '/Info ' + info[1] : ''} /Prev ${ant}`;
  const xr = tam;
  if (lat.slice(ant, ant + 20).trimStart().startsWith('xref')) {
    por('xref\n');
    pos.forEach(([n, o]) => por(`${n} 1\n${String(o).padStart(10, '0')} 00000 n \n`));
    por(`trailer\n<< /Size ${livre} ${comum} >>\n`);
  } else {
    pos.push([livre, xr]);
    const b = new Uint8Array(pos.length * 7);
    pos.forEach(([, o], i) => {
      b[i * 7] = 1;
      for (let k = 0; k < 4; k++) b[i * 7 + 1 + k] = (o >>> (24 - 8 * k)) & 255;
    });
    por(`${livre} 0 obj\n<< /Type /XRef /Size ${livre + 1} /W [1 4 2] /Index [${pos.map(([n]) => n + ' 1').join(' ')}] ${comum} /Length ${b.length} >>\nstream\n`);
    por(b);
    por('\nendstream\nendobj\n');
  }
  por(`startxref\n${xr}\n%%EOF\n`);
  const out = new Uint8Array(tam);
  let k = 0;
  partes.forEach((u) => {
    out.set(u, k);
    k += u.length;
  });
  return out;
}
if (typeof module !== 'undefined') module.exports = { cvPdfValores };
