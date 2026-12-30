/* Contratos Digitáveis · editor de texto. Amostra que roda no npm test: posições em que o parágrafo incluído se juntava ao vizinho, no
   PDF com valores ou ao reabrir. Todas as posições dos seis contratos: npm run varredura:contratos (uns seis minutos). */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { carregar, CURTO, LONGO } = require('./contratos-editor-apoio.cjs');

const w = carregar();
const roda = (codigo, m = w) => vm.runInContext(`(async () => { ${codigo} })()`, m);
const simples = (v) => JSON.parse(JSON.stringify(v));

// [contrato, posição, tamanho]: lista com marcadores, cláusula, parágrafo que atravessa páginas e quadro (0021/5 é o número do item: o texto vai para a célula ao lado)
const AMOSTRA = [['0025', 49, CURTO], ['0025', 58, CURTO], ['0025', 63, LONGO], ['0025', 75, LONGO], ['0021', 5, CURTO], ['0021', 37, CURTO], ['0021', 55, LONGO], ['0024', 5, LONGO], ['0024', 34, LONGO], ['0018', 32, LONGO], ['0020', 33, LONGO]];
for (const [cod, i, txt] of AMOSTRA) {
  test(`contrato ${cod}: parágrafo ${txt === CURTO ? 'curto' : 'longo'} depois do trecho ${i} é só dele no PDF guardado, no PDF com valores e ao reabrir`, async () => {
    const r = await w.provaIncluir(cod, i, txt);
    assert.deepEqual(simples(r.erros), []);
    assert.equal(r.motivo, '', 'o PDF do contrato foi mantido, sem remontar');
    assert.equal(await w.provaApagar(cod, i, txt), '', 'apagar o incluído não mexe em mais nada');
  });
}

test('editar de novo uma versão já editada: os dois incluídos continuam separados', async () => {
  w.T1 = CURTO; w.T2 = 'Segundo parágrafo incluído depois, em outra versão do contrato.';
  const r = simples(await roda(`
    const { vals } = await provaBase('0025'); const c = await provaIncluir('0025', 58, T1);
    const lista = copia(c.re.blocos); const k = lista.findIndex((b) => b.id === c.meu.id); lista.splice(k + 1, 0, { novo: true, tipo: 'texto', txt: T2 });
    const r = await cveGerar(c.re, lista, vals);
    const re = await cveBlocos(new Uint8Array(r.bytes).slice().buffer, r.conteudo, r.detectadas, r.trechos);
    const n = re.blocos.findIndex((b) => b.txt === T1);
    const linhas = await provaLinhas(r.pronto);
    return [n > 0, re.blocos[n + 1].txt === T2, re.blocos.length - c.re.blocos.length, !!provaProprio(linhas, T1), !!provaProprio(linhas, T2)];`));
  assert.deepEqual(r, [true, true, 1, true, true]);
});

test('versão salva antes, sem o começo dos trechos guardado, continua abrindo e aceita edição', async () => {
  w.T1 = CURTO;
  const r = simples(await roda(`
    const { vals } = await provaBase('0024'); const c = await provaIncluir('0024', (await provaBase('0024')).textos[3], T1);
    const re = await cveBlocos(new Uint8Array(c.r.bytes).slice().buffer, c.r.conteudo, c.r.detectadas, undefined);
    const lista = copia(re.blocos); const b = lista.find((x) => x.tipo === 'texto' && x.txt.length > 60); b.txt += ' Mudança pequena.';
    const g = await cveGerar(re, lista, vals);
    return [re.blocos.length > 10, g.conteudo.includes('Mudança pequena.'), cveJunta(g.conteudo).includes(cveJunta(T1)), Array.isArray(g.trechos)];`));
  assert.deepEqual(r, [true, true, true, true]);
});

test('o parágrafo incluído fica à mesma distância dos vizinhos que os outros do contrato', async () => {
  for (const [cod, k] of [['0021', 2], ['0024', 1], ['0024', 4], ['0025', 3]]) {
    w.C = cod; w.K = k; w.T1 = CURTO;
    const r = simples(await roda(`
      const { textos } = await provaBase(C); const c = await provaIncluir(C, textos[K], T1);
      const p = c.re.doc.pags.flatMap((pg) => pg.pars).find((q) => q.id === c.meu.id);
      const col = p.pag.pars.filter((q) => !q.fixo && Math.abs(q.l[0].x - p.l[0].x) < 3).sort((a, b) => b.l[0].y - a.l[0].y); const n = col.indexOf(p);
      const vao = (a, b) => (a && b && !a.titulo && !b.titulo ? a.l[a.l.length - 1].y - b.l[0].y : null);
      return [vao(col[n - 1], p), vao(p, col[n + 1])];`));
    r.filter((v) => v !== null).forEach((v) => assert.ok(v >= 10 && v <= 26, `${cod}: ${v.toFixed(1)} pontos até o vizinho`));
  }
});

// a linha que sublinha o título anda com ele: o texto incluído fica abaixo dela, nunca entre o título e a linha
for (const cod of ['0021', '0011']) {
  test(`contrato ${cod}: texto incluído depois de um título fica abaixo da linha do título`, async () => {
    w.C = cod;
    const r = simples(await roda(`
      const { base, vals } = await provaBase(C); const titulos = base.blocos.map((b, i) => i).filter((i) => base.blocos[i].tipo === 'titulo').slice(0, 6); const fora = []; let vistos = 0;
      for (const i of titulos) {
        const lista = copia(base.blocos); lista.splice(i + 1, 0, { novo: true, tipo: 'texto', txt: 'Texto ZQXJ incluído depois do título.' });
        const d = await cveAbrir(new Uint8Array((await cveGerar(base, lista, vals)).pronto).slice().buffer);
        d.pags.forEach((pg) => {
          const gl = pg.glifos.filter((g) => g.ch.trim()); const k = gl.map((g) => g.ch).join('').indexOf('ZQXJ'); if (k < 0) return;
          const y = gl[k].y; const acima = Math.min(...gl.filter((g) => g.y > y + 2).map((g) => g.y)); const abaixo = Math.max(0, ...gl.filter((g) => g.y < y - 2).map((g) => g.y));
          const riscos = pg.els.filter((e) => e.k === 'g' && cveFino(e) && e.x1 - e.x0 > 40 && e.y1 < acima + 1 && e.y0 > abaixo);
          if (riscos.some((e) => e.y0 > y)) vistos++; else if (riscos.some((e) => e.y1 < y && e.y1 > abaixo + 6)) fora.push(base.blocos[i].txt);
        });
      }
      return [vistos, fora];`));
    assert.ok(r[0] > 0, 'nenhum título com linha foi conferido');
    assert.deepEqual(r[1], [], 'a linha ficou embaixo do texto incluído');
  });
}

// ---------- rascunho, avisos e falhas ----------
// uma cópia do módulo por teste, com a janela trocada por um registro do que ela mostrou
function tela(cod) {
  const m = carregar(`globalThis.JANELAS = []; modal = (titulo, corpo, botoes, fechar) => { JANELAS.push({ titulo, corpo, botoes, fechar }); }; toast = () => {}; render = () => {}; fecharModal = () => {};
    var abreEditor = async (cod) => { S.rasc = { cod, v3: true, modo: 'editar', dados: copia(dadosAtuais(ctrPorCod(cod))), erros: {} }; S.rasc.inicial = JSON.stringify(S.rasc.dados); S.view = { t: 's-cad', cod, texto: true };
      const versao = versaoAtual(ctrPorCod(cod)).versao; cveSessao = { cod, versao, chave: cveChave(cod, versao) }; await cvePreparar(cveSessao); return cveSessao; };
    var rascunho = (s, txt) => { s.lista.find((b) => b.tipo === 'texto').txt += txt; localStorage.setItem(s.chave, JSON.stringify(s.lista)); };`);
  m.C = cod;
  return m;
}
test('rascunho do texto continua depois de salvar só o nome do contrato', async () => {
  const m = tela('0024');
  const r = simples(await roda(`
    rascunho(await abreEditor(C), ' RASCUNHO');
    gravarContrato({ cod: C, dados: { ...copia(dadosAtuais(ctrPorCod(C))), titulo: 'NOME NOVO' }, motivo: 'nome' });
    const s = await abreEditor(C);
    return [s.versao, /RASCUNHO/.test(JSON.stringify(s.lista)), s.estado, JANELAS.length];`, m));
  assert.equal(r[1], true, 'o rascunho sumiu');
  assert.deepEqual([r[2], r[3]], ['Rascunho recuperado.', 0]);
});
test('rascunho que não vale na versão nova: a tela avisa, mostra o texto e só apaga se a pessoa descartar', async () => {
  const m = tela('0024');
  const r = simples(await roda(`
    const a = await abreEditor(C); rascunho(a, ' RASCUNHO');
    const d = copia(dadosAtuais(ctrPorCod(C))); d.conteudo += '\\nOutro texto.'; gravarContrato({ cod: C, dados: d, motivo: 'outro arquivo' });
    const s = await abreEditor(C); const j = JANELAS[0]; const antes = !!localStorage.getItem(a.chave);
    cveEntrar(); for (let i = 0; i < 100 && JANELAS.length < 2; i++) await new Promise((ok) => setTimeout(ok, 50)); // manteve, saiu e voltou
    if (j) j.botoes[0].fn();
    return { aplicou: /RASCUNHO/.test(JSON.stringify(s.lista)), titulo: j && j.titulo, mostra: j && /RASCUNHO/.test(j.corpo), nomes: j && [j.botoes[0].n, j.fechar], denovo: JANELAS.length === 2 && JANELAS[1].titulo === j.titulo, antes, depois: !!localStorage.getItem(a.chave) };`, m));
  assert.deepEqual(r, { aplicou: false, titulo: 'Há um rascunho de outra versão', mostra: true, nomes: ['Descartar rascunho', 'Manter e decidir depois'], denovo: true, antes: true, depois: false });
});
test('gravação do PDF recusada pelo navegador: mensagem simples, texto e versão continuam', async () => {
  const m = tela('0024');
  const r = simples(await roda(`
    const s = await abreEditor(C); rascunho(s, ' Mudança.'); cvValidar = () => true; document.getElementById = () => ({ innerHTML: '' }); cvMostrarPdf = async () => {}; popup = () => {};
    cvGuardarPdf = async () => { const e = new Error('Failed to execute transaction on IDBDatabase'); e.name = 'InvalidStateError'; throw e; };
    const n = ctrPorCod(C).versoes.length; await cveFinalizar(s, true); await cveFinalizar(s, true);
    return [s.estado, ctrPorCod(C).versoes.length - n, /Mudança/.test(JSON.stringify(s.lista))];`, m));
  assert.deepEqual(r, ['Não foi possível concluir. O navegador não deixou guardar o PDF. O texto continua no editor. Tente de novo.', 0, true]);
});
test('contrato em assinatura: o aviso do editor fala em editar o texto; o da troca, em trocar o arquivo', async () => {
  const m = tela('0024');
  const r = simples(await roda(`
    cvEnviadoAssinatura = () => ({ em: '20/12/2026' }); S.rasc = { cod: C }; lerDeOutraAba = () => {}; cveEntrar(); cvTrocaBloqueada(C);
    return JANELAS.map((j) => [/Editar o texto agora/.test(j.corpo), /Trocar o arquivo agora/.test(j.corpo)]);`, m));
  assert.deepEqual(r, [[true, false], [false, true]]);
});
test('sair pelo menu com rascunho que o navegador não guardou: pergunta antes; com rascunho guardado, sai direto', async () => {
  const m = tela('0024');
  const r = simples(await roda(`
    const s = await abreEditor(C); rascunho(s, ' Mudança.'); s.falha = true; cvIr('s-ver');
    const ficou = [S.view.t, JANELAS.length, JANELAS[0] && JANELAS[0].titulo, !!cveSessao.lista];
    JANELAS[0] && JANELAS[0].botoes[0].fn(); await new Promise((ok) => setTimeout(ok, 5)); const saiu = S.view.t;
    rascunho(await abreEditor(C), ' Mudança.'); cvIr('s-ver'); return [ficou, saiu, S.view.t, JANELAS.length];`, m));
  assert.deepEqual(r, [['s-cad', 1, 'Sair e perder o texto?', true], 's-ver', 's-ver', 1]);
});
