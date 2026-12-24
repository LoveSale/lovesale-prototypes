/* Contratos Digitáveis · planilha do Armando × contratos cadastrados × PDFs originais (22/12/2026). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const base = path.join(__dirname, '..', 'app/adm/contratos');
const js = (n) => fs.readFileSync(path.join(base, 'js', n), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(js('1b-planilha-contratos.js') + js('1c-planilha-pdfs.js') + ';this.M = CV_PLANILHA_MODELOS; this.P = CV_PLANILHA_PENDENTES; this.F = CV_PLANILHA_PDFS;', ctx);

test('cada linha de documento da planilha (9 a 39) aparece uma vez: cadastrada ou pendente com motivo', () => {
  const linhas = [...ctx.M, ...ctx.P].map((x) => x.linha).sort((a, b) => a - b);
  assert.deepEqual(linhas, Array.from({ length: 31 }, (_, i) => i + 9));
  ctx.P.forEach((p) => assert.ok(p.motivo, 'linha ' + p.linha));
});

test('todo contrato cadastrado tem o PDF original, com o tamanho do arquivo do Drive, e todas as páginas em imagem', () => {
  assert.equal(Object.keys(ctx.F).length, ctx.M.length);
  ctx.M.forEach((m) => {
    const f = ctx.F[m.linha]; assert.ok(f, 'linha ' + m.linha);
    const b = fs.readFileSync(path.join(base, 'arquivos/planilha', f.arquivo));
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    if (![13, 18].includes(m.linha)) assert.equal(b.length, m.tamanho, 'linha ' + m.linha); // 13 e 18: cópia sem o corretor real
    for (let i = 1; i <= f.paginas; i++) assert.ok(fs.existsSync(path.join(base, 'arquivos/planilha/paginas', `${String(m.linha).padStart(2, '0')}-${i}.webp`)), `linha ${m.linha}, página ${i}`);
  });
});

test('os PDFs 13 e 18 e o texto da carga não trazem o corretor real', () => {
  const zlib = require('node:zlib');
  assert.doesNotMatch(js('1b-planilha-contratos.js'), /CRECI:? ?37/);
  [13, 18].forEach((l) => {
    const bin = fs.readFileSync(path.join(base, 'arquivos/planilha', ctx.F[l].arquivo));
    const lat = bin.toString('latin1');
    // cópia regravada por inteiro: uma tabela só, sem a versão anterior guardada dentro do arquivo
    assert.equal(lat.split('startxref').length - 1, 1, 'linha ' + l);
    let tudo = lat;
    for (const m of lat.matchAll(/stream\r?\n/g)) {
      try { tudo += zlib.inflateSync(bin.subarray(m.index + m[0].length)).toString('latin1'); } catch { /* não é compactado */ }
    }
    assert.doesNotMatch(tudo, /Ferrari|37\.301/i, 'linha ' + l);
  });
});

test('a ordem da carga não muda o número dos contratos que já existiam (linhas novas só no fim)', () => {
  assert.deepEqual([...ctx.M].map((m) => m.linha), [30, 11, 13, 14, 15, 17, 19, 20, 21, 22, 28, 29, 31, 32, 33, 35, 36, 37, 38, 9, 18]);
});

test('lateral sem Cadastrar contrato e sem Variáveis; CRIAR CONTRATO e Completar variáveis continuam', () => {
  const t = js('11-site-v3.js'); const lateral = t.slice(t.indexOf('const CV_BOTOES'), t.indexOf('];', t.indexOf('const CV_BOTOES')));
  assert.doesNotMatch(lateral, /s-cad|s-vars/); assert.match(lateral, /s-todos/);
  assert.match(t, /data-v="s-cad"><span aria-hidden="true">＋<\/span> CRIAR CONTRATO/); assert.match(t, /COMPLETAR VARIÁVEIS/);
});

test('Editar e Criar contrato: sem o texto do contrato, a lista de variáveis e os campos em branco; o arquivo é obrigatório', () => {
  const src = js('11-site-v3.js');
  const tela = src.slice(src.indexOf('function cvCadHTML()'), src.indexOf('function cvGruposRevisao'));
  assert.match(tela, /ed \? cvTrocaHTML\(r\) : cvImpHTML\(r\)/); // EDITAR troca o arquivo; CRIAR envia o primeiro
  assert.doesNotMatch(src, /id="cv-cont"|id="cv-vtxt"|CAMPOS EM BRANCO|IMPORTAR TEXTO/);
  assert.match(src, /modo !== 'editar' && !\(S\.rasc\.det && d\.conteudo\.trim\(\)\)\) e\.conteudo = 'Envie o arquivo do contrato/);
  const grava = src.slice(src.indexOf('function cvDadosParaGravar()'), src.indexOf('function cvSalvar('));
  assert.match(grava, /S\.rasc\.det \? cvDadosTrocados\(atual, S\.rasc\) : atual/); // sem trocar o arquivo, o conteúdo gravado não muda
});

test('linha amarela só logo depois de salvar: some ao trocar de tela e não fica gravada', () => {
  assert.match(js('11-site-v3.js'), /S\.recemSalvo === cod \? 'nova'/);
  assert.match(js('5-telas.js'), /S\.view\.t !== 's-todos'\) S\.recemSalvo = ''/);
  assert.doesNotMatch(js('2-base.js'), /recemSalvo/);
});

test('Todos os contratos: a planilha fica só com o botão e o resumo, sem a lista de pendentes', () => {
  const src = js('11-site-v3.js');
  assert.match(src, /PLANILHA DE CONTRATOS<\/a>/);
  assert.doesNotMatch(src, /modelo\(s\) pendente\(s\)|cv-pend/);
});

test('Variáveis: sem o aviso de vínculo pendente na tela; o trecho mostra o nome do campo no lugar do marcador interno', () => {
  const src = js('11-site-v3.js');
  assert.doesNotMatch(src, /⏳ vínculo pendente|pendente em todas<|tabelas do Diego pendente<|cv-st pend">⏳/);
  assert.match(src, /PENDENTE · as variáveis ainda não estão ligadas às tabelas do Diego/);
  const c = vm.createContext({});
  vm.runInContext(src.match(/const cvTrecho = .*/)[0] + ';this.f = cvTrecho;', c);
  assert.equal(c.f('NOME', '▢, pessoa jurídica'), '[NOME], pessoa jurídica');
  assert.equal(c.f('NOME', undefined), '');
});

test('Variáveis: o quadro do topo só aparece quando há algo a fazer', () => {
  const src = js('11-site-v3.js');
  assert.doesNotMatch(src, /class="cv-nota"|detectadas na importação\$|caixa\(s\) de marcar|tarefa anterior/);
  const ini = src.indexOf('function cvDetResumoHTML(');
  const c = vm.createContext({ esc: (x) => x, cvConferir: (d) => d.conf || [] });
  vm.runInContext(src.slice(ini, src.indexOf('\n}\n', ini) + 2), c);
  const vs = ['A', 'B', 'C'];
  assert.equal(c.cvDetResumoHTML({ detectadas: {} }, vs), '');
  assert.match(c.cvDetResumoHTML({ detectadas: {}, conf: ['A'] }, vs), /1 variável para conferir/);
  assert.match(c.cvDetResumoHTML({ detectadas: {}, planilha: { aviso: 'Falta o modelo' } }, []), /^<div class="cv-det"><p>⚠ Falta o modelo<\/p><\/div>$/);
  assert.match(c.cvDetResumoHTML({ detectadas: {} }, ['A']), /poucos campos/);
});

test('Variáveis: as preenchidas vêm primeiro, sem mudar a ordem do contrato dentro de cada grupo', () => {
  const src = js('11-site-v3.js');
  const ini = src.indexOf('function cvOrdemVars(');
  const c = vm.createContext({ cvDet: (d, n) => d[n] });
  vm.runInContext(src.slice(ini, src.indexOf('function cvVarsHTML(')), c);
  const ordem = c.cvOrdemVars(['A', 'B', 'C', 'D', 'E'], { C: { conferir: 'x' }, E: { conferir: 'x' } }, { B: '1', D: '2', E: '3', A: ' ' });
  assert.deepEqual([...ordem], ['E', 'B', 'D', 'C', 'A']);
});

test('Abrir: só Histórico e Fechar; Variáveis fica na lista e Assinatura na lateral', () => {
  const src = js('11-site-v3.js');
  const abrir = src.slice(src.indexOf('function cvAbrir('), src.indexOf('function cvPedirEdicao('));
  assert.doesNotMatch(abrir, /data-v="s-vars"|data-v="s-ass"/);
  assert.match(abrir, /data-v="s-ver"/);
  assert.doesNotMatch(src, /Abrir → Variáveis/);
});

// EDITAR CONTEÚDO · trocar o arquivo (js/16-trocar-arquivo.js)
function telaTroca(assin = {}) {
  const c = vm.createContext({
    DB: { cv: { assin } },
    cvVarsDe: (d) => [...d.conteudo.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]),
    cvPdfDe: (d) => d.pdf || null
  });
  vm.runInContext(js('16-trocar-arquivo.js') + ';this.enviado = cvEnviadoAssinatura;', c);
  return c;
}

test('trocar o arquivo: valor salvo continua no campo de mesmo nome e vence o do arquivo novo', () => {
  const det = { detectadas: { NOME: {}, CPF: {}, PRAZO: {} }, valores: { NOME: 'Outro nome', PRAZO: '90' } };
  const { valores, diferentes } = telaTroca().cvManterValores(det, { NOME: 'Helena', CPF: '000.000.000-00', ANTIGO: 'x', PRAZO: ' ' });
  assert.deepEqual({ ...valores }, { NOME: 'Helena', CPF: '000.000.000-00', PRAZO: '90' });
  assert.deepEqual([...diferentes], ['NOME']);
  assert.equal(det.valores.NOME, 'Outro nome');
});

test('trocar o arquivo: mostra o que continua, entra e sai, com aviso do que estava preenchido', () => {
  const c = telaTroca().cvComparaCampos({ conteudo: '[A] [B] [C]' }, { conteudo: '[A] [D]' }, { B: 'valor' });
  assert.deepEqual([[...c.ficam], [...c.entram], [...c.saem], [...c.saemComValor], c.textoIgual], [['A'], ['D'], ['B', 'C'], ['B'], false]);
});

test('trocar o arquivo: a versão nova usa o arquivo novo, sem o vínculo da planilha, e a anterior não muda', () => {
  const atual = { titulo: 'T', conteudo: '[A]', varsExtras: ['E'], planilha: { linha: 9 }, anexo: { nome: 'velho.pdf' } };
  const r = { dados: { conteudo: '[B]' }, det: { detectadas: { B: {} }, ignoradas: {}, original: '[B]', arquivo: { nome: 'novo.pdf' } } };
  const novo = telaTroca().cvDadosTrocados(atual, r);
  assert.equal(novo.planilha, undefined);
  assert.deepEqual([novo.titulo, novo.conteudo, novo.anexo.nome, novo.varsExtras[0]], ['T', '[B]', 'novo.pdf', 'E']);
  assert.deepEqual([atual.planilha.linha, atual.conteudo], [9, '[A]']);
});

test('trocar o arquivo: contrato enviado para assinatura fica bloqueado na tela, na leitura do arquivo e ao salvar', () => {
  assert.ok(telaTroca({ '0001': { em: 'hoje' } }).enviado('0001'));
  assert.equal(telaTroca().enviado('0001'), null);
  const src = js('11-site-v3.js');
  const corpo = (nome) => src.slice(src.indexOf('function ' + nome), src.indexOf('\n}', src.indexOf('function ' + nome)));
  assert.match(corpo('cvImportarArquivo('), /cvEnviadoAssinatura\(r\.cod\)\) \{ cvTrocaBloqueada/);
  assert.match(corpo('cvSalvar('), /cvEnviadoAssinatura\(S\.rasc\.cod\)\) \{ cvTrocaBloqueada/);
});

test('Variáveis sem TESTAR PREENCHIMENTO e NOVA VARIÁVEL; senha master sem código do autenticador, com tentativas e bloqueio', () => {
  assert.doesNotMatch(js('11-site-v3.js'), /TESTAR PREENCHIMENTO|NOVA VARIÁVEL/);
  const senha = js('8-senha.js');
  assert.doesNotMatch(senha, /data-dig|CODIGO_DEMO|Código de 6 dígitos/);
  assert.match(senha, /TENTATIVAS = 3, BLOQUEIO_MIN = 15/);
});

test('Padrão de formatação: botão logo acima de Envios registrados e arquivos no lugar, sem dado real', () => {
  const src = js('11-site-v3.js');
  assert.match(src, /'s-ver',[^\n]*\n  \['s-fmt',[^\n]*\n\];/); // último da lista; Envios registrados vem depois dela
  const pasta = path.join(base, 'arquivos/padrao');
  const texto = fs.readFileSync(path.join(pasta, 'padrao-formatacao.txt'), 'utf8');
  assert.match(texto, /<!DOCTYPE html>[\s\S]*<\/html>/); assert.match(texto, /logo-love-sale\.png/);
  assert.doesNotMatch(texto, /[\w.]+@[\w-]+\.\w+/);
  ['logo-love-sale.png', 'exemplo-padrao-love-sale.pdf', 'exemplo-1.webp', 'exemplo-2.webp'].forEach((n) => assert.ok(fs.existsSync(path.join(pasta, n)), n));
});

test('o PDF de exemplo é lido pela importação com todos os campos do modelo', async () => {
  const pasta = path.join(base, 'arquivos/padrao');
  const b = fs.readFileSync(path.join(pasta, 'exemplo-padrao-love-sale.pdf'));
  const lido = (await cp.E.cvLerPdf(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))).replace(/\s+/g, ' ');
  const modelo = fs.readFileSync(path.join(pasta, 'padrao-formatacao.txt'), 'utf8').split('MODELO HTML')[1];
  const campos = [...new Set([...modelo.matchAll(/\[([A-ZÀ-Ú][^\[\]\n]*)\]/g)].map((m) => m[0]))];
  assert.ok(campos.length > 25);
  assert.deepEqual(campos.filter((c) => !lido.includes(c)), []);
});

// PDF fictício montado aqui: fonte Helvetica, um parágrafo com dois marcadores e um texto fixo
function pdfFicticio() {
  const c = 'BT 0.1 0.2 0.3 rg /F1 10 Tf 50 700 Td (Nome: [Nome Completo], CPF [N\\372mero].) Tj ET\nBT /F1 10 Tf 50 600 Td (Texto fixo do contrato que nunca muda.) Tj ET';
  let o = '%PDF-1.4\n'; const pos = []; ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', `<< /Length ${c.length} >>\nstream\n${c}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'].forEach((x, i) => { pos.push(o.length); o += `${i + 1} 0 obj\n${x}\nendobj\n`; });
  const x = o.length; o += `xref\n0 6\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const b = Buffer.from(o, 'latin1'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const cp = { module: { exports: {} }, console, DecompressionStream, CompressionStream, Response, Blob, Uint8Array };
vm.createContext(cp); vm.runInContext(js('13-importar-arquivos.js') + ';\n' + js('14-pdf-valores.js') + ';this.E = { cvPdfValores, cvLerPdf };', cp);

test('valores são escritos dentro do PDF, no lugar do marcador; o resto e o arquivo original não mudam', async () => {
  const b = pdfFicticio(); const det = { 'NOME DO CLIENTE': { originais: ['Nome Completo'] }, 'CPF DO CLIENTE': { originais: ['Número'] } };
  const txt = 'Nome: [NOME DO CLIENTE], CPF [CPF DO CLIENTE].\nTexto fixo do contrato que nunca muda.';
  const r = await cp.E.cvPdfValores(b, txt, { 'NOME DO CLIENTE': 'João Fictício', 'CPF DO CLIENTE': '' }, det);
  assert.equal(r.postos, 1); assert.equal(r.faltaram.length, 0);
  assert.deepEqual(Buffer.from(r.bytes.subarray(0, b.byteLength)), Buffer.from(b)); // atualização no fim: o original segue intacto
  const t = await cp.E.cvLerPdf(r.bytes.buffer.slice(0)); // o leitor vê a última versão da página
  assert.match(t, /Nome: João Fictício, CPF \[Número\]\./); assert.match(t, /Texto fixo do contrato que nunca muda\./); assert.doesNotMatch(t, /Nome Completo/);
  const vazio = await cp.E.cvPdfValores(b, txt, {}, det); assert.equal(vazio.bytes.length, b.byteLength); // sem valor = o próprio arquivo
});

test('Variáveis: e-mail vazio ou inválido fica vermelho; preenchido fica normal', () => {
  const s = js('11-site-v3.js');
  const c = vm.createContext({ cvEhEmail: (n) => /E-?MAIL/.test(n) });
  vm.runInContext(s.match(/const CV_RX_EMAIL = [^\n]+/)[0] + s.slice(s.indexOf('function cvEmailRuim'), s.indexOf('\n}', s.indexOf('function cvEmailRuim')) + 2) + ';this.f = cvEmailRuim;', c);
  assert.equal(c.f('E-MAIL DO CORRETOR', ''), 'falta preencher');
  assert.equal(c.f('E-MAIL DO CORRETOR', 'corretor@'), 'e-mail inválido');
  assert.equal(c.f('E-MAIL DO CORRETOR', 'corretor@example.invalid'), '');
  assert.equal(c.f('NOME DO CORRETOR', ''), '');
});

test('Todos os contratos: contrato novo na primeira linha; os que já estavam seguem a arrumação de 24/12/2026', () => {
  const src = js('11-site-v3.js'); const ini = src.indexOf('const CV_ARRUMACAO'); const fim = src.indexOf('function cvCodsRecentes(');
  const fonte = src.slice(ini, src.indexOf('\n}', fim) + 2);
  const linhas = [...ctx.M].map((m) => m.linha); const ctrs = {};
  const novo = (linha) => { const k = String(Object.keys(ctrs).length + 1).padStart(4, '0'); ctrs[k] = { versoes: [{ dados: linha ? { planilha: { linha } } : {} }] }; };
  [0, 0, 0, 0, ...linhas].forEach(novo);
  const roda = () => new Function('DB', 'cvCods', fonte + '; return [cvCodsRecentes(), CV_ARRUMACAO];')({ ctrs }, () => Object.keys(ctrs).sort());
  const [antes, lista] = roda();
  assert.deepEqual([...lista].sort((a, b) => a - b), [0, ...linhas].sort((a, b) => a - b)); // nenhuma linha de fora ou repetida
  assert.deepEqual([antes[0], antes[1], antes.at(-1)], ['0007', '0009', '0025']);
  novo(0); novo(0);
  ctrs['0025'].versoes.push({ dados: {} }); // editar ou trocar o arquivo não tira o contrato do lugar
  assert.deepEqual(roda()[0], ['0027', '0026', ...antes]);
});
