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

const SEM_EMAIL = [9, 11, 14, 15, 17, 19, 22, 28, 29, 30, 37, 38]; // endereço nominal trocado por um fictício (24/12/2026)
test('todo contrato cadastrado tem o PDF original, com o tamanho do arquivo do Drive, e todas as páginas em imagem', () => {
  assert.equal(Object.keys(ctx.F).length, ctx.M.length);
  ctx.M.forEach((m) => {
    const f = ctx.F[m.linha]; assert.ok(f, 'linha ' + m.linha);
    const b = fs.readFileSync(path.join(base, 'arquivos/planilha', f.arquivo));
    assert.equal(b.subarray(0, 5).toString(), '%PDF-');
    if (![...SEM_EMAIL, 13, 18].includes(m.linha)) assert.equal(b.length, m.tamanho, 'linha ' + m.linha); // cópias regravadas sem o dado real
    for (let i = 1; i <= f.paginas; i++) assert.ok(fs.existsSync(path.join(base, 'arquivos/planilha/paginas', `${String(m.linha).padStart(2, '0')}-${i}.webp`)), `linha ${m.linha}, página ${i}`);
  });
});

test('nenhum PDF servido nem o texto da carga traz o e-mail nominal, nem escondido em versão anterior do arquivo', () => {
  const zlib = require('node:zlib');
  assert.doesNotMatch(js('1b-planilha-contratos.js'), /@lovesale\.com/i);
  for (const { arquivo } of Object.values(ctx.F)) {
    const bin = fs.readFileSync(path.join(base, 'arquivos/planilha', arquivo));
    let tudo = bin.toString('latin1');
    for (const m of tudo.matchAll(/stream\r?\n/g)) {
      try { tudo += zlib.inflateSync(bin.subarray(m.index + m[0].length)).toString('latin1'); } catch { /* não é compactado */ }
    }
    assert.doesNotMatch(tudo, /armando@/i, arquivo);
  }
  SEM_EMAIL.forEach((l) => assert.equal(fs.readFileSync(path.join(base, 'arquivos/planilha', ctx.F[l].arquivo)).toString('latin1').split('startxref').length - 1, 1));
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
    cvPdfDe: (d) => d.pdf || null,
    cvRegAssinado: (r) => Object.values(r.partes || {}).length > 0 && Object.values(r.partes).every((p) => p.status === 'ASSINADO')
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

test('trocar o arquivo: bloqueado na tela, na leitura do arquivo e ao salvar enquanto falta assinatura; liberado quando todos assinam', () => {
  const partes = (...st) => ({ '0001': { em: 'hoje', partes: Object.fromEntries(st.map((status, i) => ['P' + i, { status }])) } });
  assert.ok(telaTroca(partes('ENVIADO · AGUARDANDO')).enviado('0001'));
  assert.ok(telaTroca(partes('ASSINADO', 'ENVIADO · AGUARDANDO')).enviado('0001'));
  assert.equal(telaTroca(partes('ASSINADO', 'ASSINADO')).enviado('0001'), null);
  const cancelado = partes('ASSINADO', 'ENVIADO · AGUARDANDO'); cancelado['0001'].cancelado = { em: 'hoje' };
  assert.equal(telaTroca(cancelado).enviado('0001'), null);
  assert.match(js('6-cadastro.js'), /const travada = \(\) => cvEnviadoAssinatura\(cod\) && !cvMesmoArquivo/); // voltar versão também troca o arquivo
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

test('Padrão de formatação: botão logo acima da Assinatura digital e arquivos no lugar, sem dado real', () => {
  const src = js('11-site-v3.js');
  assert.match(src, /'s-ver',[^\n]*\n  \['s-fmt',[^\n]*\n  \['s-ass',[^\n]*\n\];/); // Assinatura digital é o último da lista; Enviados pelo D4SIGN vem depois dela
  assert.match(src, /Enviados pelo D4SIGN/); assert.doesNotMatch(src, /Envios registrados/);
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

const numeracao = () => {
  const src = js('11-site-v3.js');
  const fonte = src.slice(src.indexOf('const CV_ARRUMACAO'), src.indexOf('const cvCodPadrao'));
  const varsDoTexto = (t) => [...new Set([...t.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))];
  return (db, S = {}) => new Function('DB', 'S', 'varsDoTexto', 'dadosAtuais', 'agoraTxt', fonte + '; return { cvExemplosTela, cvNumerar, cvNumerarTela, cvOrdemArrumada, cvCodsRecentes, CV_ARRUMACAO };')(db, S, varsDoTexto, (c) => c.versoes.at(-1).dados, () => 'agora');
};
const campos = (n) => Array.from({ length: n }, (_, i) => `[C${i}]`).join(' ');
function baseNumeros() {
  const ctrs = {};
  const novo = (linha, data, nVars, nome) => { const k = String(Object.keys(ctrs).length + 1).padStart(4, '0'); ctrs[k] = { cod: k, nome: nome || 'L' + linha, data_cadastro: data, versoes: [{ dados: { conteudo: campos(nVars), ...(linha ? { planilha: { linha } } : {}) } }] }; return k; };
  ['10/11/2026', '18/11/2026', '25/11/2026', '13/12/2026'].forEach((d, i) => novo(0, d, 3, 'EX' + (i + 1)));
  const M = [...ctx.M].map((m) => m.linha);
  return { ctrs, novo, M };
}

test('Todos os contratos: do maior número para o menor, com a arrumação de 24/12/2026 e o contrato novo na primeira linha', () => {
  const { ctrs, novo, M } = baseNumeros();
  M.forEach((l) => novo(l, '26/12/2026', 5));
  const DB = { ctrs, cv: {}, enviados: [] }; const E = numeracao()(DB);
  assert.deepEqual([...E.CV_ARRUMACAO].sort((a, b) => a - b), [0, ...M].sort((a, b) => a - b)); // nenhuma linha de fora ou repetida
  E.cvNumerar(DB, true);
  const l = E.cvCodsRecentes(); const nomes = () => E.cvCodsRecentes().map((k) => DB.ctrs[k].nome);
  assert.deepEqual(l, [...l].sort().reverse());
  assert.deepEqual([nomes()[0], nomes()[1], nomes().at(-1)], ['L13', 'L15', 'L18']);
  assert.ok(l.every((k) => DB.ctrs[k].cod === k && !DB.ctrs[k].eventos)); // navegador novo: sem aviso de troca
  const antes = nomes(); DB.ctrs['0026'] = { cod: '0026', nome: 'NOVO', versoes: [{ dados: { conteudo: '' } }] };
  DB.ctrs['0003'].versoes.push({ dados: { conteudo: '' } }); // editar não tira o contrato do lugar
  E.cvNumerar(DB); // a troca de números acontece uma vez só
  assert.deepEqual(nomes(), ['NOVO', ...antes]);
});

test('Variáveis e Assinatura: módulo, título e número seguem a ordem de Todos os contratos', () => {
  const src = js('11-site-v3.js'); const ini = src.indexOf('function cvSeletor(');
  const ctr = (modulo, titulo) => ({ modulo, titulo });
  const DB = { ctrs: { '0001': ctr('Captação', 'a'), '0002': ctr('Vendas', 'b'), '0003': ctr('Locação', 'c'), '0004': ctr('Vendas', 'd') } };
  const html = new Function('DB', 'dadosAtuais', 'ctrPorCod', 'cvCodsRecentes', 'esc', src.slice(ini, src.indexOf('\n}', ini) + 2) + '; return cvSeletor("0002");')(DB, (c) => c, (k) => DB.ctrs[k], () => ['0004', '0003', '0002', '0001'], String);
  const opcoes = html.split('</select>').slice(0, 3).map((s) => [...s.matchAll(/<option[^>]*>([^<]*)/g)].map((x) => x[1]));
  assert.deepEqual(opcoes, [['Vendas', 'Locação', 'Captação'], ['d', 'b'], ['0004', '0003', '0002', '0001']]);
  assert.match(html, /<option value="0002" selected>/); // o contrato em uso continua escolhido
  assert.match(src, /id === 'cv-s-mod'\) \{ const k = cvCodsRecentes\(\)\.find/); // trocar o módulo abre o primeiro da lista
});

test('Variáveis: os 5 primeiros contratos vêm preenchidos; o que a pessoa digitou e o que já foi enviado não mudam', () => {
  const src = js('11-site-v3.js'); const ini = src.indexOf('function cvPreencherExemplos(');
  const E = new Function('versaoAtual', 'cvVarsDe', 'cvExtensoReais', 'agoraTxt', js('1d-valores-exemplo.js') + src.slice(ini, src.indexOf('\n}', ini) + 2) + '; return { f: cvPreencherExemplos, linhas: CV_EXEMPLO_LINHAS, valores: CV_EXEMPLO_VALORES };')((c) => c.versoes.at(-1), (d) => d.vs, (x) => (x ? 'extenso de ' + x : null), () => 'agora');
  const arr = src.match(/const CV_ARRUMACAO = \[([^\]]+)\]/)[1].split(',').map(Number); assert.deepEqual([...E.linhas], arr.slice(0, 5)); // os mesmos do topo da lista
  const vs = ['CPF DO COMPRADOR', 'PREÇO TOTAL DA COMPRA E', 'CAMPO SEM EXEMPLO']; // o campo por extenso é calculado: não entra em cvVarsDe
  const ctr = (cod, linha) => ({ cod, versoes: [{ versao: 1, dados: { vs, ...(linha ? { planilha: { linha } } : {}) } }] });
  const db = { ctrs: { a: ctr('a', 13), b: ctr('b', 15), c: ctr('c', 18), d: ctr('d', 0) }, cv: { valores: { a: { 'PREÇO TOTAL DA COMPRA E': '10,00' } }, assin: { b: { versao: 1 } } } };
  E.f(db);
  assert.deepEqual(db.cv.valores, { a: { 'CPF DO COMPRADOR': '000.000.001-00', 'PREÇO TOTAL DA COMPRA E': '10,00' } });
  db.cv.valores.a = {}; E.f(db); assert.deepEqual(db.cv.valores.a, {}); // apagou: não volta
  Object.entries(E.valores).filter(([n]) => /E-MAIL|PIX/.test(n)).forEach(([, v]) => assert.match(v, /@example\.invalid$/));
});

test('Todos os contratos: os 5 com valores ficam em cima até dos enviados pela pessoa; o criado depois vai para a primeira linha', () => {
  const DB = { ctrs: Object.fromEntries(['0001', '0002', '0003', '0004'].map((k) => [k, { cod: k, versoes: [{ dados: { conteudo: '' } }] }])), cv: { exemplos: 'x', topo: { cods: ['0002', '0003'], ate: 4 } } };
  const S = { destaque: '0001', view: { t: 's-vars', cod: '0001' } }; const E = numeracao()(DB, S);
  assert.deepEqual(E.cvCodsRecentes(), ['0003', '0002', '0004', '0001']);
  DB.ctrs['0005'] = DB.ctrs['0001']; assert.deepEqual(E.cvCodsRecentes(), ['0005', '0003', '0002', '0004', '0001']);
  E.cvExemplosTela(); assert.deepEqual([S.destaque, S.view.cod], ['', undefined]); // abre no primeiro da lista
  S.destaque = '0004'; E.cvExemplosTela(); assert.equal(S.destaque, '0004'); // depois disso, segue com o contrato em uso
});

test('Todos os contratos: enviado em 22/12 entra pela quantidade de variáveis; enviado desde 24/12 fica em cima', () => {
  const { ctrs, novo } = baseNumeros();
  novo(0, '22/12/2026', 7, 'DIA22'); // antes de a planilha ser carregada neste navegador
  novo(13, '23/12/2026', 61); novo(15, '23/12/2026', 9); novo(18, '23/12/2026', 1); novo(0, '23/12/2026', 2, 'DIA23'); novo(0, '24/12/2026', 1, 'DIA24');
  const DB = { ctrs, cv: {}, enviados: [] };
  assert.deepEqual(numeracao()(DB).cvOrdemArrumada(DB).map((k) => ctrs[k].nome), ['DIA24', 'L13', 'L15', 'DIA22', 'EX4', 'EX3', 'EX2', 'EX1', 'DIA23', 'L18']);
});

test('Troca de números: valores, assinaturas, envios e a tela aberta continuam no mesmo contrato', () => {
  const { ctrs, novo } = baseNumeros();
  const a = novo(18, '23/12/2026', 1); const b = novo(13, '23/12/2026', 9);
  ctrs['0004'].versoes[0].dados.conteudo = 'CONTRATO DE CESSÃO DE DIREITOS Nº 0004\nx';
  const marca = () => Object.fromEntries(Object.keys(ctrs).map((k) => [k, ctrs[k].nome]));
  const chaves = ['valores', 'valoresEm', 'emailsAss', 'destAss', 'assin', 'assinAnt'];
  const DB = { ctrs, enviados: Object.keys(ctrs).map((k) => ({ cod: k, de: ctrs[k].nome })), cv: { planilha: { cods: [a, b] }, ...Object.fromEntries(chaves.map((k) => [k, marca()])) } };
  const S = { destaque: a, view: { t: 's-ass', cod: a }, rasc: { cod: b } }; const E = numeracao()(DB, S);
  E.cvNumerar(DB); E.cvNumerarTela(); E.cvNumerarTela();
  assert.deepEqual([DB.ctrs['0006'].nome, DB.ctrs['0001'].nome], ['L13', 'L18']);
  chaves.forEach((k) => Object.entries(DB.cv[k]).forEach(([cod, nome]) => assert.equal(DB.ctrs[cod].nome, nome, k)));
  DB.enviados.forEach((e) => assert.equal(DB.ctrs[e.cod].nome, e.de));
  assert.deepEqual(DB.cv.planilha.cods, ['0001', '0006']);
  assert.deepEqual([S.destaque, S.view.cod, S.rasc.cod], ['0001', '0001', '0006']);
  const ces = Object.values(DB.ctrs).find((c) => c.nome === 'EX4');
  assert.equal(ces.versoes[0].dados.conteudo, `CONTRATO DE CESSÃO DE DIREITOS Nº ${ces.cod}\nx`);
  assert.match(DB.ctrs['0001'].eventos[0].txt, /Número trocado de 0005 para 0001/);
});

test('Troca de números: aba aberta antes da troca não mistura contratos; dados e envios novos ficam em outra chave', () => {
  const a = js('3-armazenamento.js'); const loja = {};
  const c = vm.createContext({ toast() {}, versaoAtual: (x) => x.versoes.at(-1), localStorage: { getItem: (k) => loja[k] ?? null, setItem: (k, v) => { loja[k] = v; } } });
  vm.runInContext('var DB = null;' + a.slice(a.indexOf('const CHAVE_DB'), a.indexOf('let DB = carregarDB')) + a.slice(a.indexOf('function carregarDB'), a.indexOf('function restaurarDemonstracao')) + ';this.K = [CHAVE_DB, CHAVE_DB_ANTES, CHAVE_ENVIOS, CHAVE_ENVIOS_N];', c);
  const [novo, antes, envAntes, envNovo] = c.K; assert.equal(antes, 'lovesale_previa_contratos_dados_v1');
  const reg = { versao: 1, partes: { A: { status: 'ASSINADO' } } }; const ctr = (nome) => ({ nome, versoes: [{ versao: 1 }] });
  const velho = JSON.stringify({ enviados: [], ctrs: { '0001': ctr('x'), '0002': ctr('y') }, cv: { assin: {} } });
  loja[antes] = velho; loja[envAntes] = JSON.stringify({ '0001': [reg] }); // só a cópia tinha a assinatura do contrato x
  c.DB = c.carregarDB(); c.juntarEnvios();
  c.DB = { enviados: [], ctrs: { '0001': ctr('y'), '0002': ctr('x') }, cv: { assin: { '0002': c.DB.cv.assin['0001'] }, numeros: { para: {} } } }; // o que cvNumerar faz
  assert.equal(c.gravarDB(), true);
  assert.deepEqual(Object.keys(c.DB.cv.assin), ['0002']); assert.deepEqual(Object.keys(JSON.parse(loja[envNovo])), ['0002']);
  assert.equal(loja[antes], velho); // a chave antiga não recebe os números novos
  loja[antes] = '{}'; c.lerDeOutraAba(); assert.equal(c.carregarDB().ctrs['0002'].nome, 'x'); // e o que a aba antiga gravar não entra na nova
  assert.ok(loja[novo]);
});

test('Variáveis: só os campos do documento atual; e-mail fora do documento não vira variável', () => {
  const src = js('11-site-v3.js');
  const c = vm.createContext({
    varsDoTexto: (t) => [...new Set([...t.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))],
    CV_PARTES: [['COMPRADOR', 'Comprador'], ['VENDEDOR', 'Vendedor']]
  });
  const trecho = src.slice(src.indexOf('const cvNorm ='), src.indexOf('// valor em reais por extenso')) + src.slice(src.indexOf('function cvSugestaoEmail('), src.indexOf('// 22/12/2026 · envio para assinatura'));
  vm.runInContext(trecho + ';this.f = cvVarsDe;', c);
  const extras = ['E-MAIL DO VENDEDOR', 'ANO DO DOCUMENTO'];
  assert.deepEqual([...c.f({ conteudo: '[NOME DO VENDEDOR]', varsExtras: extras, escolhidas: ['CPF ANTIGO'] })], ['NOME DO VENDEDOR']);
  assert.doesNotMatch(src, /\+ Incluir|cv-var-add|cvVarIncluir/);
  assert.deepEqual([...c.f({ conteudo: '[NOME DO COMPRADOR]', varsExtras: extras })], ['NOME DO COMPRADOR']);
});

test('Assinatura: sem campo de e-mail no documento, o endereço preenchido na tela libera o envio; com campo, vale só o das variáveis', () => {
  const src = js('11-site-v3.js');
  const c = vm.createContext({
    DB: { cv: { valores: {} } },
    varsDoTexto: (t) => [...new Set([...t.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))],
    CV_PARTES: [['LIDER', 'Líder'], ['VENDEDOR', 'Vendedor']],
    cvValores: (cod) => c.DB.cv.valores[cod] || {}
  });
  vm.runInContext(src.slice(src.indexOf('const cvNorm ='), src.indexOf('// valor em reais por extenso')) + src.slice(src.indexOf('function cvSugestaoEmail('), src.indexOf('const cvBloqueioTxt'))
    + ';this.b = cvBloqueiaEnvio; this.v = cvVarsDe;', c);
  const d = { conteudo: '[NOME DO LIDER] [NOME DO VENDEDOR] [E-MAIL DO VENDEDOR]' }; const antes = JSON.stringify([d, [...c.v(d)]]);
  const quem = () => [...c.b('0011', d)].map((x) => x.parte);
  assert.deepEqual(quem(), ['Líder', 'Vendedor']);
  c.DB.cv.emailsAss = { '0011': { LIDER: 'invalido', VENDEDOR: 'v@example.invalid' } };
  assert.deepEqual(quem(), ['Líder', 'Vendedor']); // inválido não vale; quem tem campo no documento não usa o endereço de envio
  c.DB.cv.emailsAss['0011'].LIDER = 'lider@example.invalid';
  assert.deepEqual(quem(), ['Vendedor']);
  c.DB.cv.valores['0011'] = { 'E-MAIL DO VENDEDOR': 'v@example.invalid' };
  assert.deepEqual(quem(), []);
  assert.equal(JSON.stringify([d, [...c.v(d)]]), antes);
  assert.doesNotMatch(src.slice(src.indexOf('function cvMailSalvar('), src.indexOf('function cvAssHTML(')), /gravarContrato|varsExtras|cvGuardarValor/);
});

test('Assinatura: depois de assinar, o endereço não troca nem com o campo aberto; cada envio guarda no histórico o endereço usado', () => {
  const src = js('11-site-v3.js');
  const campo = { value: 'novo@example.invalid', focus() {} };
  const c = vm.createContext({
    DB: { cv: { assin: { '0011': { versao: 1, partes: { LIDER: { status: 'ENVIADO · AGUARDANDO', email: 'a@example.invalid' } } } }, emailsAss: { '0011': { LIDER: 'a@example.invalid' } } } },
    CV_RX_EMAIL: /@/, lerDeOutraAba() {}, CSS: { escape: (x) => x }, document: { querySelector: () => campo }, ctrPorCod: () => ({}), dadosAtuais: () => ({}), versaoAtual: () => ({ versao: 1 }), CV_ST: {},
    cvSignatarios: () => [{ chave: 'LIDER', parte: 'Líder', email: '' }], gravarDB: () => true, render() {}, toast() {}
  });
  vm.runInContext(src.slice(src.indexOf('const CV_MAIL = {}'), src.indexOf('function cvAssHTML(')) + ';this.salvar = cvMailSalvar;', c);
  const parte = c.DB.cv.assin['0011'].partes.LIDER;
  c.salvar('0011', 'LIDER');
  assert.deepEqual([c.DB.cv.emailsAss['0011'].LIDER, parte.email], ['novo@example.invalid', 'a@example.invalid']); // o envio registrado não muda
  parte.status = 'ASSINADO'; campo.value = 'outro@example.invalid';
  c.salvar('0011', 'LIDER');
  assert.equal(c.DB.cv.emailsAss['0011'].LIDER, 'novo@example.invalid');
  assert.match(src, /Enviado para assinatura digital[^\n]+map\(\(p\) => p\.email\)/);
});

test('Assinatura: versão assinada por todos não é reenviada; a versão nova é, e a anterior continua assinada', () => {
  const src = js('11-site-v3.js');
  const ctr = { versoes: [{ versao: 1, dados: {} }], eventos: [] };
  const avisos = [];
  const valores = { NOME: 'Antigo' };
  const c = vm.createContext({
    DB: { cv: { assin: {} } }, CV_ST: { ASSINADO: 'x' }, S: {}, ADM_NOME: 'ADM', esc: String, agoraTxt: () => 'agora',
    ctrPorCod: () => ctr, versaoAtual: (x) => x.versoes.at(-1), dadosAtuais: (x) => x.versoes.at(-1).dados,
    cvSignatarios: () => [{ chave: 'LIDER', valor: 'a@example.invalid' }, { chave: 'VENDEDOR', valor: 'b@example.invalid' }],
    gravarDB: () => true, render() {}, fecharModal() {}, toast: (t) => avisos.push(t),
    copia: (x) => JSON.parse(JSON.stringify(x)), cvValores: () => ({}), cvValoresAtuais: () => valores, lerDeOutraAba() {}, cvEnviadoAssinatura: () => null
  });
  vm.runInContext(src.slice(src.indexOf('const CV_MAIL = {}'), src.indexOf('const cvMailCampo =')) + src.slice(src.indexOf('function cvAssConfirmar('), src.indexOf('// ----- 6 ·'))
    + ';this.enviar = cvAssConfirmar; this.assinada = (cod) => cvRegAssinado(cvRegAtual(cod)); this.selo = cvSeloAssinada; this.reg = cvRegDaVersao;', c);
  const reg = () => c.DB.cv.assin['0011'];
  c.enviar('0011');
  reg().partes.LIDER.status = 'ASSINADO';
  assert.equal(c.assinada('0011'), false); // falta uma parte: ainda pode reenviar
  reg().partes.VENDEDOR.status = 'ASSINADO';
  const antes = JSON.stringify([c.DB, ctr]);
  c.enviar('0011'); // confirmação que já estava aberta
  assert.equal(JSON.stringify([c.DB, ctr]), antes);
  assert.equal(avisos.at(-1), 'Esta versão já foi assinada. Para enviar novamente, crie uma nova versão do contrato.');
  ctr.versoes.push({ versao: 2, dados: {} });
  assert.equal(c.assinada('0011'), false);
  c.enviar('0011');
  assert.deepEqual([reg().versao, reg().partes.LIDER.status], [2, 'ENVIADO · AGUARDANDO']);
  valores.NOME = 'Novo';
  assert.equal(c.reg('0011', 1).valores.NOME, 'Antigo'); // a versão assinada guarda os valores do envio dela
  assert.match(c.selo('0011', 1), /ASSINADO/);
  assert.equal(c.selo('0011', 2), '');
});

test('Editar variáveis: versão enviada ou assinada fica só para leitura, também ao gravar e com a tela aberta em outra aba', () => {
  const src = js('11-site-v3.js');
  const ctr = { versoes: [{ versao: 1 }] }; const avisos = []; let gravado = null;
  const c = vm.createContext({
    DB: { cv: { assin: {}, valores: { '0011': { NOME: 'Antigo' } } } }, CV_ST: {}, S: { view: {} }, CHAVE_DB: 'x', window: { addEventListener() {} },
    document: { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null }, CSS: { escape: String }, esc: String, agoraTxt: () => 'agora', cvEhEmail: () => false, cvValorRuim: () => '', cvTemAviso: () => false, dadosAtuais: () => ({ conteudo: '' }),
    ctrPorCod: () => ctr, versaoAtual: (x) => x.versoes.at(-1), render() {}, gravarDB: () => true, toast: (t) => avisos.push(t),
    lerDeOutraAba: () => { if (gravado) c.DB = gravado; }
  });
  vm.runInContext(src.slice(src.indexOf('const cvRegAtual ='), src.indexOf('const cvSeloAssinada')) + src.slice(src.indexOf('const cvValores = (cod)'), src.indexOf('// resumo da importação'))
    + ';this.editar = cvEditarValor; this.guardar = cvGuardarValor; this.vals = cvValores;', c);
  c.editar('0011', 'NOME', 'Enviado');
  assert.equal(c.vals('0011').NOME, 'Enviado');
  gravado = JSON.parse(JSON.stringify(c.DB)); // outra aba envia a versão enquanto esta continua com a tela aberta
  gravado.cv.assin['0011'] = { versao: 1, valores: { NOME: 'Enviado' }, partes: { P: { status: 'ENVIADO · AGUARDANDO' } } };
  c.editar('0011', 'NOME', 'Trocado');
  assert.match(avisos.at(-1), /só para leitura até existir uma nova versão/);
  c.guardar('0011', 'NOME', 'Trocado');
  assert.deepEqual([c.vals('0011').NOME, c.DB.cv.valores['0011'].NOME], ['Enviado', 'Enviado']);
  gravado.cv.assin['0011'].partes.P.status = 'ASSINADO';
  c.editar('0011', 'NOME', 'Trocado');
  assert.equal(c.vals('0011').NOME, 'Enviado');
  ctr.versoes.push({ versao: 2 });
  c.editar('0011', 'NOME', 'Da versão 2');
  assert.deepEqual([c.vals('0011').NOME, c.DB.cv.assin['0011'].valores.NOME], ['Da versão 2', 'Enviado']);
});

test('Cancelar envio: guarda destinatários, valores e assinaturas; não vale com todos assinados; a versão corrigida é nova e Não enviada', () => {
  const src = js('11-site-v3.js');
  const ctr = { versoes: [{ versao: 1, dados: { t: 1 } }], eventos: [] }; const avisos = []; let janela = '';
  const c = vm.createContext({
    DB: { cv: { assin: {}, valores: { '0008': { NOME: 'Enviado' } } } }, CV_ST: { ASSINADO: 'v', CANCELADO: 'r' }, S: {}, ADM_NOME: 'ADM', esc: String, agoraTxt: () => 'agora', CV_MAIL: {},
    ctrPorCod: () => ctr, versaoAtual: (x) => x.versoes.at(-1), dadosAtuais: (x) => x.versoes.at(-1).dados, copia: (x) => JSON.parse(JSON.stringify(x)),
    cvSignatarios: () => [{ chave: 'VENDEDOR', parte: 'Vendedor', valor: 'v@example.invalid' }, { chave: 'COMPRADOR', parte: 'Comprador', valor: 'c@example.invalid' }],
    cvValores: () => c.DB.cv.valores['0008'], cvValoresAtuais: () => c.DB.cv.valores['0008'], cvPdfDe: () => null, lerDeOutraAba() {}, gravarDB: () => true, render() {}, fecharModal() {}, cvIr() {}, cvCaixa: (t) => t, popup: (t) => { janela = t; }, toast: (t) => avisos.push(t),
    gravarContrato: ({ dados, motivo }) => ctr.versoes.push({ versao: ctr.versoes.length + 1, dados, motivo })
  });
  vm.runInContext(js('mensagens.js') + src.slice(src.indexOf('const cvRegAtual ='), src.indexOf('const cvMailCampo =')) + src.slice(src.indexOf('function cvAssConfirmar('), src.indexOf('// ----- 6 ·')) + js('16-trocar-arquivo.js')
    + ';this.enviar = cvAssConfirmar; this.cancelar = cvAssCancelar; this.corrigir = cvCriarCorrigida; this.selo = cvSeloAssinada; this.txt = cvAssinaturasTxt;', c);
  const reg = () => c.DB.cv.assin['0008'];
  c.enviar('0008'); reg().partes.VENDEDOR.status = 'ASSINADO'; reg().partes.VENDEDOR.em = 'ontem';
  c.enviar('0008'); // reenvio com assinatura parcial
  assert.deepEqual([reg().partes.VENDEDOR.status, reg().partes.VENDEDOR.em], ['ASSINADO', 'ontem']);
  c.cancelar('0008'); assert.match(janela, /CANCELAR ENVIO/); assert.equal(reg().cancelado, undefined); // só pede confirmação
  c.cancelar('0008', 1); c.cancelar('0008', 1); assert.equal(reg().cancelado.por, 'ADM');
  assert.equal(ctr.eventos.filter((e) => /Envio cancelado/.test(e.txt)).length, 1); // clique repetido: um registro só
  c.enviar('0008'); assert.ok(reg().cancelado); // a mesma versão não é reenviada
  c.corrigir('0008', 1); c.corrigir('0008', 1); // o segundo clique não cria outra
  assert.deepEqual([ctr.versoes.length, ctr.versoes.at(-1).versao], [2, 2]);
  c.DB.cv.valores['0008'].NOME = 'Corrigido'; c.enviar('0008');
  assert.match(c.selo('0008', 1), /CANCELADO/); assert.equal(c.DB.cv.assinAnt['0008'][0].valores.NOME, 'Enviado');
  assert.match(c.txt('0008', 1), /Vendedor · v@example\.invalid · assinou em ontem[\s\S]*Comprador · c@example\.invalid · não assinou/);
  assert.ok(Object.values(reg().partes).every((p) => p.status !== 'ASSINADO')); // a corrigida começa sem assinaturas
  c.cancelar('0008', 1); assert.equal(reg().cancelado, undefined); // confirmação antiga não cancela o envio da versão 2
  Object.values(reg().partes).forEach((p) => { p.status = 'ASSINADO'; });
  c.cancelar('0008', 2); assert.equal(reg().cancelado, undefined); assert.match(avisos.at(-1), /Todos já assinaram/);
});

test('Registro de envio não some: Recomeçar saiu e o que uma aba antiga apagar volta da cópia', () => {
  assert.doesNotMatch(js('11-site-v3.js'), /cv-ass-zerar|Recomeçar a simulação/);
  const a = js('3-armazenamento.js'); const loja = {};
  const c = vm.createContext({ DB: null, toast() {}, versaoAtual: (x) => x.versoes.at(-1), localStorage: { getItem: (k) => loja[k] ?? null, setItem: (k, v) => { loja[k] = v; } } });
  vm.runInContext(a.slice(a.indexOf('const CHAVE_DB'), a.indexOf('let DB = carregarDB')) + a.slice(a.indexOf('let DB_GRAVOU'), a.indexOf('function restaurarDemonstracao')) + ';this.K = CHAVE_DB;', c);
  const parte = (status) => ({ status, email: 'a@example.invalid', em: 'ontem' });
  const base = (assin, assinAnt) => ({ enviados: [], ctrs: { '0008': { versoes: [{ versao: 1 }, { versao: 2 }] } }, cv: { assin, ...(assinAnt ? { assinAnt } : {}) } });
  const v1 = { versao: 1, cancelado: { em: 'ontem' }, partes: { A: parte('ASSINADO'), B: parte('ENVIADO') } };
  const v2 = { versao: 2, partes: { A: parte('ASSINADO'), B: parte('ENVIADO') } };
  c.DB = base({ '0008': v2 }, { '0008': [v1] }); c.gravarDB();
  loja[c.K] = JSON.stringify(base({})); c.lerDeOutraAba(); // a aba antiga apagou
  assert.equal(c.DB.cv.assin['0008'].partes.A.status, 'ASSINADO'); assert.ok(c.DB.cv.assinAnt['0008'][0].cancelado);
  c.DB = base({ '0008': { versao: 2, partes: { A: parte('ENVIADO'), B: parte('ASSINADO') } } }); c.gravarDB(); // aba antiga reenviou: as assinaturas se somam
  assert.deepEqual(Object.values(c.DB.cv.assin['0008'].partes).map((p) => p.status), ['ASSINADO', 'ASSINADO']);
});

test('Enviar D4Sign: na lista de contratos, aparência normal e sem ação; Editar variáveis sem o PDF ao lado', () => {
  const src = js('11-site-v3.js');
  assert.match(src, /<button class="gb" type="button"><span aria-hidden="true">✍️<\/span>Enviar D4Sign<\/button>/);
  const vars = src.slice(src.indexOf('function cvVarsHTML('), src.indexOf('// valores digitados em VARIÁVEIS'));
  assert.doesNotMatch(vars, /cvPdfQuadro|cvMostrarPdf|cv-val-prev/);
  assert.doesNotMatch(src, /Cada campo vale para todos os trechos/);
});

test('PDF no computador e no celular: páginas desenhadas pelo módulo, sem o leitor do navegador (a opção "duas páginas" dele deixava uma área cinza ao lado)', () => {
  const src = js('11-site-v3.js'); const f = src.slice(src.indexOf('async function cvMostrarPdf('), src.indexOf('function cvPdfColuna('));
  assert.doesNotMatch(f, /iframe|view=Fit/); assert.match(f, /await cvPdfTelas\(q, x, bytes/);
  assert.match(fs.readFileSync(path.join(base, 'css/14-site-v3.css'), 'utf8'), /\.cv-pdf-pags\{display:flex;flex-direction:column/);
});

test('PDF enviado abre dentro do módulo no celular, com o leitor servido pelo próprio site', () => {
  const tela = js('11-site-v3.js');
  assert.match(tela, /await cvPdfTelas\(q, x, bytes/);
  assert.doesNotMatch(tela, /para ver o PDF neste aparelho/);
  const pasta = path.join(base, '../../../public/vendor/pdfjs');
  ['compat.mjs', 'pdf.mjs', 'pdf.worker.mjs', 'standard_fonts/LiberationSans-Regular.ttf', 'wasm/openjpeg.wasm', 'wasm/jbig2.wasm'].forEach((f) => assert.ok(fs.existsSync(path.join(pasta, f)), f));
});

test('Destinatário que o documento não identifica: fica só no envio, sem variável nem versão; o e-mail antigo incluído como variável é aproveitado', () => {
  const src = js('11-site-v3.js');
  assert.doesNotMatch(src.slice(src.indexOf('let CV_DEST ='), src.indexOf('function cvAssHTML(')), /gravarContrato|varsExtras|cvGuardarValor/);
  const c = vm.createContext({
    varsDoTexto: (t) => [...new Set([...t.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))], versaoAtual: (x) => x.versoes.at(-1),
    CV_PARTES: [['VENDEDOR', 'Vendedor'], ['CLIENTE', 'Cliente']]
  });
  vm.runInContext(src.slice(src.indexOf('const cvNorm ='), src.indexOf('// valor em reais por extenso')) + src.slice(src.indexOf('function cvSugestaoEmail('), src.indexOf('// 22/12/2026 · envio para assinatura'))
    + src.slice(src.indexOf('function cvExtrasParaEnvio('), src.indexOf('function cvMigrarTudo(')) + ';this.migra = cvExtrasParaEnvio;', c);
  const ctr = (cod, conteudo, n) => ({ cod, versoes: [{ versao: 2, dados: { conteudo, varsExtras: [n] } }] });
  const db = { ctrs: { a: ctr('a', '[NOME DO VENDEDOR]', 'E-MAIL DO VENDEDOR'), b: ctr('b', '[data]', 'E-MAIL DO CLIENTE') }, cv: { valores: { a: { 'E-MAIL DO VENDEDOR': 'v@example.invalid' }, b: { 'E-MAIL DO CLIENTE': 'c@example.invalid' } } } };
  c.migra(db); c.migra(db); // recarregar não repete
  assert.deepEqual(JSON.parse(JSON.stringify([db.cv.emailsAss, db.cv.destAss, db.cv.valores])), [{ a: { VENDEDOR: 'v@example.invalid' }, b: { CLIENTE: 'c@example.invalid' } }, { b: [{ chave: 'CLIENTE', nome: 'Cliente' }] }, { a: {}, b: {} }]);
  assert.equal(db.ctrs.b.versoes.length, 1);
});

test('Assinatura digital segue com o contrato em uso: o que veio da tela anterior ou foi aberto na lista vence o padrão', () => {
  const src = js('11-site-v3.js');
  const c = vm.createContext({ S: { view: { t: 's-vars', cod: '0009' }, destaque: '' }, DB: { ctrs: { '0007': {}, '0009': {}, '0014': { retirado: {} } } }, cvCodPadrao: () => '0007',
    CHAVE: '', fecharModal() {}, salvarTela() {}, render() {}, cvMudou: () => false, cveSemGuardar: () => false, window: { scrollTo() {} } });
  const linha = (i) => src.slice(src.indexOf(i), src.indexOf('\n', src.indexOf(i)));
  const telas = js('5-telas.js');
  vm.runInContext(linha('const cvValido =') + '\n' + linha('const cvCodDaTela =') + '\n' + telas.slice(telas.indexOf('function ir('), telas.indexOf("document.addEventListener('click'")) + ';this.tela = cvCodDaTela; this.ir = ir;', c);
  c.ir({ t: 's-ass' }); assert.equal(c.tela(), '0009');
  c.S.view.cod = '0009'; c.ir({ t: 's-todos' }); c.ir({ t: 's-ass' }); assert.equal(c.tela(), '0009'); // passando pela lista
  c.ir({ t: 's-ass', cod: '0007' }); assert.equal(c.tela(), '0007'); // escolha explícita
  c.S.view = { t: 's-ass' }; c.S.destaque = '0014'; assert.equal(c.tela(), '0007'); // fora do grid não vale
  assert.match(src.slice(src.indexOf('function cvAbrir('), src.indexOf('function cvAbrir(') + 500), /S\.destaque = cod; salvarTela\(\)/);
  assert.match(src.slice(src.indexOf('function cvVarsHTML('), src.indexOf('// valores digitados em VARIÁVEIS')), /data-v="s-ass" data-cod="\$\{cod\}"><span aria-hidden="true">✍️<\/span> IR PARA ASSINATURA DO Nº/);
});

test('Enviar: campos vazios aparecem na confirmação, com as lacunas à parte; tudo preenchido não mostra aviso', () => {
  const src = js('11-site-v3.js'); const vals = {};
  const c = vm.createContext({ esc: (x) => String(x), cvValores: () => vals, cvVarsDe: () => ['NOME', 'CPF', 'VALOR', 'LACUNA 1', 'LACUNA 2'], cvCalculadas: () => [['VALOR POR EXTENSO', 'VALOR']], cvExtensoTxt: (n, t, v) => (v.VALOR === 'dez' ? '' : 'um real'), cvValorRuim: (n, v) => (v === 'abc' ? 'Digite os 11 números do CPF.' : '') });
  vm.runInContext(src.slice(src.indexOf('function cvVaziosTxt('), src.indexOf('function cvAssEnviar(')) + ';this.f = cvVaziosTxt;', c);
  vals.NOME = 'Ana Exemplo'; vals.VALOR = '  ';
  const t = c.f('0026', {}); assert.match(t, /Falta preencher 2 campos/); assert.match(t, /<li>CPF<\/li><li>VALOR<\/li>/); assert.match(t, /2 espaços sem nome/); assert.doesNotMatch(t, /<li>(NOME|LACUNA)/);
  vals.CPF = 'x'; vals.VALOR = '1'; assert.match(c.f('0026', {}), /Há espaço em branco/);
  vals.CPF = 'abc'; assert.match(c.f('0026', {}), /<li>CPF<\/li>/); vals.CPF = 'x'; // CPF errado não entra no contrato: conta como campo em branco
  vals['LACUNA 1'] = 'a'; vals['LACUNA 2'] = 'b'; assert.equal(c.f('0026', {}), '');
  vals.VALOR = 'dez'; assert.match(c.f('0026', {}), /<li>VALOR POR EXTENSO<\/li>/); // não é um número: o extenso fica sem valor
  const env = src.slice(src.indexOf('function cvAssEnviar('), src.indexOf('function cvAssConfirmar('));
  assert.match(env, /cvTravaTxt\(cod\) \? '' : cvVaziosTxt/); assert.match(env, /ENVIAR MESMO ASSIM/); assert.match(env, /PREENCHER CAMPOS/);
});

// ----- 26/12/2026 · correções do QA -----
// assinaturas em duas colunas: no PDF vêm linha a linha (as duas pessoas juntas); no texto, uma pessoa por vez e em outra ordem
function pdfAssinaturas(pessoas) {
  const e = (t) => [...t].map((ch) => (ch.charCodeAt(0) > 126 ? '\\' + ch.charCodeAt(0).toString(8) : /[()\\]/.test(ch) ? '\\' + ch : ch)).join('');
  const c = [];
  for (let i = 0; i < pessoas.length; i += 2) [0, 1, 2].forEach((l) => pessoas.slice(i, i + 2).forEach((p, k) => c.push(`BT /F1 8 Tf ${k ? 310 : 50} ${700 - i * 40 - l * 12} Td (${e([p, 'Nome: [Nome Completo]', 'CPF: [Número] | E-mail: [E-mail]'][l])}) Tj ET`)));
  const t = c.join('\n');
  let o = '%PDF-1.4\n'; const pos = []; ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', `<< /Length ${t.length} >>\nstream\n${t}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'].forEach((x, i) => { pos.push(o.length); o += `${i + 1} 0 obj\n${x}\nendobj\n`; });
  const x = o.length; o += `xref\n0 6\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const b = Buffer.from(o, 'latin1'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
test('assinaturas lado a lado: nome, CPF e e-mail ficam no bloco da própria pessoa, em qualquer ordem', async () => {
  const pessoas = ['FIADOR(A) 1', 'CÔNJUGE / FIADOR(A) 2', 'LOCADOR(A)', 'LOCATÁRIO(A)'];
  const chave = { 'FIADOR(A) 1': 'FIADOR 1', 'CÔNJUGE / FIADOR(A) 2': 'FIADOR 2', 'LOCADOR(A)': 'LOCADOR', 'LOCATÁRIO(A)': 'LOCATÁRIO' };
  for (const ordem of [[0, 1, 2, 3], [0, 2, 1, 3], [3, 2, 1, 0], [2, 3, 0, 1]]) {
    const det = {}; const vals = {};
    const txt = ordem.map((i) => { const k = chave[pessoas[i]]; [['NOME DO ', 'Nome Completo', 'nome'], ['CPF DO ', 'Número', 'cpf'], ['E-MAIL DO ', 'E-mail', 'mail']].forEach(([a, o, v]) => { det[a + k] = { originais: [o] }; vals[a + k] = `${v}${i}`; });
      return `${pessoas[i]} Nome: [NOME DO ${k}] CPF: [CPF DO ${k}] | E-mail: [E-MAIL DO ${k}]`; }).join('\n\n');
    const r = await cp.E.cvPdfValores(pdfAssinaturas(pessoas), txt, vals, det); assert.equal(r.faltaram.length, 0);
    const linhas = r.paginas[0].escrever.map((w) => w.txt).join(' ');
    const lido = r.paginas[0].escrever; const em = (t) => { const w = lido.find((q) => q.txt.includes(t)); return [w.x > 200 ? 1 : 0, w.y]; };
    pessoas.forEach((p, i) => { const topo = 700 - Math.floor(i / 2) * 80; ['nome', 'cpf', 'mail'].forEach((v) => { const [col, y] = em(v + i); assert.equal(col, i % 2, `${v} ${p} · ${ordem}: ${linhas}`); assert.ok(y < topo && y > topo - 40, `${v} ${p} · ${ordem}`); }); });
  }
});

// conferência de CPF, CNPJ e dinheiro (29/12/2026)
const trechoConferencia = (src) => src.slice(src.indexOf('const CV_NAO_E_SO_CPF ='), src.indexOf('// aviso do campo antes de salvar'));
function extensos() {
  const src = js('11-site-v3.js'); const c = vm.createContext({});
  vm.runInContext(js('3-armazenamento.js').match(/const RX_VAR =[^\n]*\n/)[0] + js('3-armazenamento.js').match(/const varsDoTexto =[\s\S]*?;\n/)[0] + src.slice(src.indexOf('const cvNorm ='), src.indexOf('const cvTabela = (modulo)')) + trechoConferencia(src)
    + ';this.E = { calc: cvComExtenso, vars: cvVarsDe, numero: cvExtensoNumero, ruim: cvValorRuim };', c);
  return c.E;
}
test('valor por extenso acompanha o número: reais, porcentagem e dias; a origem é o campo escrito antes dele', () => {
  const E = extensos(); const um = (t, v) => E.calc(t, v);
  const t = 'Aluguel de R$ [ALUGUEL] ([ALUGUEL (EXTENSO)]) mensais.';
  assert.equal(um(t, { ALUGUEL: '4.100,00', 'ALUGUEL (EXTENSO)': 'dois mil e quinhentos reais' })['ALUGUEL (EXTENSO)'], 'quatro mil e cem reais'); // o texto antigo guardado não vale mais
  assert.deepEqual([...E.vars({ conteudo: t })], ['ALUGUEL']);
  assert.equal('ALUGUEL (EXTENSO)' in um(t, { ALUGUEL: 'a combinar', 'ALUGUEL (EXTENSO)': 'dois mil reais' }), false);
  assert.equal(um('TOTAL: R$ [TOTAL DO DÉBITO] ([VALORES EM ABERTO (EXTENSO)]) [VALORES EM ABERTO]', { 'TOTAL DO DÉBITO': '900', 'VALORES EM ABERTO': '700' })['VALORES EM ABERTO (EXTENSO)'], 'novecentos reais');
  assert.equal(um('[COMISSÃO (%)]% ([COMISSÃO (%) (EXTENSO)]) da venda', { 'COMISSÃO (%)': '5,5' })['COMISSÃO (%) (EXTENSO)'], 'cinco vírgula cinco por cento');
  assert.equal(um('Prazo de [PRAZO] ([PRAZO (EXTENSO)]) dias', { PRAZO: '120' })['PRAZO (EXTENSO)'], 'cento e vinte');
  assert.equal(um('RECEBIDO ([RECEBIDO (EXTENSO)])\n\nR$ [RECEBIDO]', { RECEBIDO: '1' })['RECEBIDO (EXTENSO)'], 'um real');
  assert.equal(um('R$ [A] ([A POR EXTENSO]) mensais. Multa de [A] ([A POR EXTENSO]).', { A: '900' })['A POR EXTENSO'], 'novecentos reais'); // repetido sem R$
  // sem saber o que é o número, ou com origens diferentes, o campo continua para preencher
  assert.equal(E.vars({ conteudo: '[QTD] ([QTD (EXTENSO)]) parcelas' }).length, 2);
  assert.equal(E.vars({ conteudo: 'R$ [A] ([X (EXTENSO)]) e R$ [B] ([X (EXTENSO)])' }).length, 3);
  assert.deepEqual(['6', '6,00', '5,05', 'x', ''].map((x) => E.numero(x, true)), ['seis por cento', 'seis por cento', 'cinco vírgula zero cinco por cento', null, null]);
});
test('CPF, CNPJ e dinheiro: valor fora do formato ganha uma frase e não entra no contrato', () => {
  const E = extensos();
  const t = 'CPF nº [CPF DO LOCADOR], CNPJ nº [CNPJ DA IMOBILIÁRIA], CNPJ/CPF nº [CPF DO CORRETOR], CPF/CNPJ: [CPF/CNPJ DO LOCATÁRIO]. Aluguel de R$ [ALUGUEL] ([ALUGUEL (EXTENSO)]), pelo valor de [VALOR DA VENDA].';
  const ok = (n, ...vs) => vs.forEach((v) => assert.equal(E.ruim(n, v, t), '', `${n} aceita "${v}"`));
  const ruim = (n, frase, ...vs) => vs.forEach((v) => assert.match(E.ruim(n, v, t), frase, `${n} recusa "${v}"`));
  ok('CPF DO LOCADOR', '', '  ', '000.000.001-00', '00000000100', ' 000 000 001 00 ');
  ruim('CPF DO LOCADOR', /11 números do CPF/, 'abc', '000.000.001-0', '000.000.001-000', '00.000.000/0001-00', 'CPF 000.000.001-00');
  ok('CNPJ DA IMOBILIÁRIA', '00.000.000/0001-00', '00000000000100'); ruim('CNPJ DA IMOBILIÁRIA', /14 números do CNPJ/, '000.000.001-00', 'xyz');
  ['CPF DO CORRETOR', 'CPF/CNPJ DO LOCATÁRIO'].forEach((n) => { ok(n, '000.000.001-00', '00.000.000/0001-00'); ruim(n, /CPF ou os 14 números do CNPJ/, 'abc', '123'); });
  ['ALUGUEL', 'VALOR DA VENDA'].forEach((n) => { ok(n, '', '2.500,00', '2500', 'R$ 2.500,00', '0,00'); ruim(n, /só o valor em números/, 'xyz', '2.500,00 por mês', '-'); });
  const v = E.calc(t, { 'CPF DO LOCADOR': 'abc', 'CNPJ DA IMOBILIÁRIA': '00.000.000/0001-00', ALUGUEL: 'xyz', 'VALOR DA VENDA': '10,00' });
  assert.deepEqual({ ...v }, { 'CNPJ DA IMOBILIÁRIA': '00.000.000/0001-00', 'VALOR DA VENDA': '10,00' }); // o espaço continua como não preenchido
});
test('dinheiro com a pontuação trocada fica em vermelho, fora do contrato e sem valor por extenso', () => {
  const E = extensos(); const t = 'Aluguel de R$ [ALUGUEL] ([ALUGUEL (EXTENSO)]).';
  ['2,500.00', '1.5,00', '25.00,00', '2.5000,00', '2,500', '.500', '2.500,', '1.250.00,00'].forEach((v) => {
    assert.match(E.ruim('ALUGUEL', v, t), /só o valor em números/, v); assert.deepEqual({ ...E.calc(t, { ALUGUEL: v }) }, {}, v); });
  Object.entries({ 2500: 'dois mil e quinhentos reais', '2500,00': 'dois mil e quinhentos reais', '2.500': 'dois mil e quinhentos reais', '2.500,00': 'dois mil e quinhentos reais', '2500.00': 'dois mil e quinhentos reais',
    '320.000,00': 'trezentos e vinte mil reais', '1.250.000,50': 'um milhão, duzentos e cinquenta mil reais e cinquenta centavos' })
    .forEach(([v, e]) => [v, 'R$ ' + v, 'R$' + v].forEach((x) => { assert.equal(E.ruim('ALUGUEL', x, t), '', x); assert.equal(E.calc(t, { ALUGUEL: x })['ALUGUEL (EXTENSO)'], e, x); }));
});
test('N/A é aceito em CPF, CNPJ e dinheiro, vai como foi digitado e não conta como campo vazio', () => {
  const E = extensos(); const t = 'CPF nº [CPF DO LOCADOR], CNPJ nº [CNPJ DA IMOBILIÁRIA]. Aluguel de R$ [ALUGUEL] ([ALUGUEL (EXTENSO)]).';
  ['N/A', 'n/a', 'NA', 'não se aplica', 'Não se aplica', ' N/A '].forEach((v) => {
    ['CPF DO LOCADOR', 'CNPJ DA IMOBILIÁRIA', 'ALUGUEL'].forEach((n) => assert.equal(E.ruim(n, v, t), '', n + ' ' + v));
    const r = E.calc(t, { 'CPF DO LOCADOR': v, ALUGUEL: v }); assert.equal(r['CPF DO LOCADOR'], v); assert.equal(r.ALUGUEL, v);
    assert.equal(r['ALUGUEL (EXTENSO)'], v.trim(), 'o espaço do extenso repete o que foi digitado, sem valor por extenso'); });
  ['N/B', 'nada', 'NA 123'].forEach((v) => assert.ok(E.ruim('ALUGUEL', v, t) && E.ruim('CPF DO LOCADOR', v, t), v));
  const src = js('11-site-v3.js');
  const c = vm.createContext({ esc: (x) => x, vals: {}, cvValores: () => c.vals });
  vm.runInContext(js('3-armazenamento.js').match(/const RX_VAR =[^\n]*\n/)[0] + js('3-armazenamento.js').match(/const varsDoTexto =[\s\S]*?;\n/)[0] + src.slice(src.indexOf('const cvNorm ='), src.indexOf('const cvTabela = (modulo)')) + trechoConferencia(src) + src.slice(src.indexOf('function cvVaziosTxt('), src.indexOf('function cvAssEnviar(')) + ';this.f = cvVaziosTxt;', c);
  c.vals = { 'CPF DO LOCADOR': 'N/A', 'CNPJ DA IMOBILIÁRIA': 'n/a', ALUGUEL: 'NA' }; assert.equal(c.f('1', { conteudo: t }), '');
  c.vals = { 'CPF DO LOCADOR': 'N/A', 'CNPJ DA IMOBILIÁRIA': 'n/a', ALUGUEL: '2,500.00' }; assert.match(c.f('1', { conteudo: t }), /Falta preencher 2 campos/);
});
test('valor inválido não vai no documento enviado, mas continua em Variáveis e na versão corrigida', () => {
  const src = js('11-site-v3.js'); const conteudo = 'CPF nº [CPF DO LOCADOR], R$ [ALUGUEL] ([ALUGUEL (EXTENSO)])';
  const contrato = { eventos: [], versoes: [{ versao: 1, dados: { conteudo } }] };
  const c = vm.createContext({ DB: { cv: { assin: {}, valores: { '0001': { 'CPF DO LOCADOR': '123', ALUGUEL: '2.500,00' } } } }, CV_MAIL: {}, S: {}, ADM_NOME: 'ADM', ctrPorCod: () => contrato, versaoAtual: (x) => x.versoes.at(-1), dadosAtuais: (x) => x.versoes.at(-1).dados,
    copia: (x) => JSON.parse(JSON.stringify(x)), agoraTxt: () => '29/12/2026 10:00', lerDeOutraAba() {}, cvRecusaReenvio: () => false, cvSignatarios: () => [{ chave: 'LOCADOR', parte: 'Locador', valor: 'a@example.invalid' }], cvAssinou: () => null, cvIr() {},
    gravarDB: () => true, fecharModal() {}, render() {}, toast() {}, gravarContrato: () => contrato.versoes.push({ versao: 2, dados: { conteudo } }), cvEnvioCancelado: () => true });
  const corte = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
  vm.runInContext(js('3-armazenamento.js').match(/const RX_VAR =[^\n]*\n/)[0] + js('3-armazenamento.js').match(/const varsDoTexto =[\s\S]*?;\n/)[0] + corte('const cvNorm =', 'const cvTabela = (modulo)') + trechoConferencia(src) + corte('function cvValoresDaVersao(', '// campos preenchidos com outro valor')
    + corte('const cvValores = (cod)', 'const cvTravaTxt') + corte('const cvRegAtual =', 'const cvRegAssinado') + corte('const cvRegDaVersao =', '\n') + ';\n' + corte('function cvAssConfirmar(', '// 24/12/2026 · CANCELAR ENVIO') + corte('function cvCriarCorrigida(', '// ----- 6 ·')
    + ';this.E = { enviar: cvAssConfirmar, corrigir: cvCriarCorrigida, tela: cvValores, doc: cvValoresAtuais };', c);
  c.E.enviar('0001');
  assert.equal('CPF DO LOCADOR' in c.E.doc('0001'), false); assert.equal(c.E.doc('0001')['ALUGUEL (EXTENSO)'], 'dois mil e quinhentos reais');
  assert.equal(c.E.tela('0001')['CPF DO LOCADOR'], '123');
  c.DB.cv.valores['0001'] = {}; c.E.corrigir('0001', 1); assert.equal(contrato.versoes.length, 2);
  assert.deepEqual({ ...c.E.tela('0001') }, { 'CPF DO LOCADOR': '123', ALUGUEL: '2.500,00' }); assert.equal('CPF DO LOCADOR' in c.E.doc('0001'), false);
  assert.match(src, /const errado = soLeitura \? '' : cvValorRuim/); // enviado: o vermelho continua à vista
});
test('na dúvida sobre o tipo do campo, nada é bloqueado', () => {
  const E = extensos();
  [['CPF E RG DO CÔNJUGE', 'CPF e RG nº [CPF E RG DO CÔNJUGE]'], ['CHAVE PIX (CPF)', 'Pix: [CHAVE PIX (CPF)]'], ['COMISSÃO (%)', 'R$ [COMISSÃO (%)]'],
    ['SALDO FINANCIADO', 'R$ [SALDO FINANCIADO], junto ao [SALDO FINANCIADO]'], ['INSCRIÇÃO IPTU DO IMÓVEL', 'R$ [INSCRIÇÃO IPTU DO IMÓVEL]'], ['VALOR DA MULTA', 'multa: [VALOR DA MULTA]'], ['NOME', 'Nome: [NOME]']]
    .forEach(([n, t]) => assert.equal(E.ruim(n, 'texto livre', t), '', n));
});
test('o aviso aparece em Editar variáveis, no VARIÁVEIS do cadastro e na revisão do arquivo, sem apagar o que foi digitado', () => {
  const src = js('11-site-v3.js'); const jan = js('20-consulta-e-envio.js');
  const vars = src.slice(src.indexOf('function cvVarsHTML('), src.indexOf('// valores digitados em VARIÁVEIS'));
  assert.match(vars, /cvValorRuim\(n, vals\[n\], d\.conteudo\)/); assert.match(vars, /value="\$\{esc\(vals\[n\] \|\| ''\)\}"/);
  assert.match(jan.slice(jan.indexOf('function cvImpVars('), jan.indexOf('function cvImpVarsMudou(')), /email-ruim[\s\S]*cvAvisoHTML[\s\S]*aria-invalid="true"/);
  const guardar = src.slice(src.indexOf('function cvGuardarValor('), src.indexOf('// resumo da importação'));
  assert.ok(guardar.indexOf('vals[nome] = valor') < guardar.indexOf('cvValorRuim('), 'guarda o que foi digitado, mesmo errado');
});
test('nos contratos da planilha, todo campo por extenso é calculado', () => {
  const E = extensos(); let n = 0;
  const l = vm.createContext({ module: { exports: {} } }); vm.runInContext(js('12-variaveis-contexto.js') + ';this.f = cvDetectarVariaveis;', l);
  ctx.M.forEach((m) => { const t = l.f(m.texto).conteudo; const todos = (t.match(/\[[^\[\]\n]*(?: \(EXTENSO\)| POR EXTENSO)\]/g) || []).length; n += todos;
    assert.deepEqual([...E.vars({ conteudo: t })].filter((v) => / \(EXTENSO\)$| POR EXTENSO$/.test(v)), [], 'linha ' + m.linha); });
  assert.ok(n >= 15, String(n));
});
test('versão já enviada continua com o texto do envio; a versão em edição é recalculada', () => {
  const src = js('11-site-v3.js'); const conteudo = 'R$ [A] ([A (EXTENSO)]) e R$ [B] ([B POR EXTENSO])';
  const c = vm.createContext({ reg: null, cvValores: () => ({ A: '10', 'A (EXTENSO)': 'cinco reais', B: '3' }), cvRegDaVersao: () => c.reg, versaoAtual: () => c.v, ctrPorCod: () => ({}), v: { versao: 1, dados: { conteudo } } });
  vm.runInContext(js('3-armazenamento.js').match(/const RX_VAR =[^\n]*\n/)[0] + js('3-armazenamento.js').match(/const varsDoTexto =[\s\S]*?;\n/)[0] + src.slice(src.indexOf('const cvNorm ='), src.indexOf('const cvTabela = (modulo)')) + trechoConferencia(src) + src.slice(src.indexOf('function cvValoresDaVersao('), src.indexOf('// campos preenchidos com outro valor')) + ';this.f = cvValoresAtuais;', c);
  const ver = () => { const r = c.f('0001'); return [r['A (EXTENSO)'], r['B POR EXTENSO']]; };
  assert.deepEqual(ver(), ['dez reais', 'três reais']);
  c.reg = { valores: { A: '10', 'A (EXTENSO)': 'cinco reais', B: '3' } }; assert.deepEqual(ver(), ['cinco reais', 'três reais']); // envio antigo
  c.reg = { extenso: true, valores: { A: '10', 'A (EXTENSO)': 'dez reais', B: 'x' } }; assert.deepEqual(ver(), ['dez reais', undefined]);
});
test('importação: mudar o nome da variável mantém o valor lido; ligar a outra com valor diferente pede escolha', () => {
  const src = js('11-site-v3.js');
  const c = vm.createContext({ S: {}, salvarTela() {}, render() {}, toast() {} });
  vm.runInContext(src.slice(src.indexOf('function cvRenomear('), src.indexOf('function cvValidar(')) + ';this.f = cvRenomear;', c);
  const novo = (valores) => { c.S.rasc = { dados: { conteudo: '[A] e [B]' }, det: { detectadas: { A: { originais: ['x'], vezes: 1, doc: valores.A ? [valores.A] : undefined }, B: { originais: ['y'], vezes: 1 } }, valores: { ...valores }, valoresDoc: { ...valores } } }; return c.S.rasc; };
  let r = novo({ A: 'Maria' }); c.f('A', 'comprador');
  assert.deepEqual([r.dados.conteudo, { ...r.det.valores }, { ...r.det.valoresDoc }], ['[COMPRADOR] e [B]', { COMPRADOR: 'Maria' }, { COMPRADOR: 'Maria' }]);
  r = novo({ A: 'Maria' }); c.f('A', 'B'); assert.equal(r.det.valores.B, 'Maria'); assert.equal(r.det.detectadas.B.conferir, '');
  r = novo({ A: 'Maria', B: 'João' }); c.f('A', 'B');
  assert.equal(r.det.valores.B, 'João'); assert.deepEqual([...r.det.detectadas.B.opcoes], ['João', 'Maria']); assert.match(r.det.detectadas.B.conferir, /escolha/);
  // a pergunta sem resposta não some ao renomear nem ao ligar um terceiro campo
  c.f('B', 'C'); assert.deepEqual([[...r.det.detectadas.C.opcoes], /escolha/.test(r.det.detectadas.C.conferir)], [['João', 'Maria'], true]);
  r.det.detectadas.D = { originais: ['z'], vezes: 1 }; r.det.valores.D = 'João'; c.f('D', 'C');
  assert.deepEqual([[...r.det.detectadas.C.opcoes], /escolha/.test(r.det.detectadas.C.conferir)], [['João', 'Maria'], true]);
  r.det.detectadas.C.conferir = ''; r.det.detectadas.E = { originais: ['w'], vezes: 1 }; r.det.valores.E = 'João'; c.f('E', 'C'); assert.equal(r.det.detectadas.C.conferir, ''); // já escolhido e igual: não pergunta de novo
});

test('Consulta de contratos: abre vazia na Assinatura digital; módulo, título, número e pessoas filtram; o locatário não conta como proprietário', () => {
  const dados = { '0001': { modulo: 'Vendas', titulo: 'Venda A' }, '0002': { modulo: 'Locação', titulo: 'Locação B' }, '0016': { modulo: 'Vendas', titulo: 'Venda C' } };
  const valores = { '0001': { 'NOME DO COMPRADOR': 'Helena Souza', 'NOME DO VENDEDOR': 'Márcio Lima', 'QUALIFICAÇÃO DO COMPRADOR': 'Helena Souza, brasileira' },
    '0002': { 'NOME DO LOCATÁRIO': 'Helena Prado', 'NOME DO LOCADOR': 'Rui Alves', 'NOME DO CORRETOR': 'Carla Dias', 'CPF DO LOCADOR': '000' }, '0016': {} };
  const c = vm.createContext({ S: { view: { t: 's-ass' } }, DB: { ctrs: Object.fromEntries(Object.keys(dados).map((k) => [k, dados[k]])) }, document: { addEventListener() {} }, window: {},
    dadosAtuais: (x) => x, ctrPorCod: (k) => dados[k], cvValoresAtuais: (k) => valores[k], cvCods: () => Object.keys(dados), cvCodsRecentes: () => Object.keys(dados).reverse(), esc: String,
    resumoTexto: (x) => x, semAcento: (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() });
  vm.runInContext(js('20-consulta-e-envio.js') + ';this.T = { cvQ, cvConsultaLinhas, cvConsultar, cvFiltrosHTML, cvQPreparar, CV_Q_VAZIA };', c);
  const T = c.T; const achar = (q) => [...T.cvConsultar({ ...T.CV_Q_VAZIA, ...q }, Object.keys(dados))];
  assert.match(T.cvConsultaLinhas(), /Preencha um dos campos/); assert.doesNotMatch(T.cvConsultaLinhas(), /<table/);
  assert.equal((T.cvFiltrosHTML('ass').match(/>Nenhum</g) || []).length, 2); assert.doesNotMatch(T.cvFiltrosHTML('ass'), /type="date"/);
  assert.match(T.cvFiltrosHTML('ver'), /type="date"/); assert.match(T.cvFiltrosHTML('ver'), />Todos</);
  assert.deepEqual(achar({ comprador: 'helena' }), ['0001']); assert.deepEqual(achar({ proprietario: 'marcio' }), ['0001']); assert.deepEqual(achar({ proprietario: 'helena' }), []);
  assert.deepEqual(achar({ corretor: 'CARLA' }), ['0002']); assert.deepEqual(achar({ num: '16' }), ['0016']); assert.deepEqual(achar({ modulo: 'Vendas' }), ['0001', '0016']);
  assert.deepEqual(achar({ modulo: 'Vendas', titulo: 'Venda C' }), ['0016']); assert.deepEqual(achar({ modulo: 'Locação', comprador: 'helena' }), []);
  T.cvQ('ass').comprador = 'helena'; const html = T.cvConsultaLinhas();
  assert.deepEqual([...html.matchAll(/<\/span>([^<]+)<\/button>/g)].map((x) => x[1]), ['Abrir', 'Enviar D4Sign']); // só os dois botões
  assert.match(html, /Comprador: Helena Souza ·/); assert.doesNotMatch(html, /brasileira/);
});

test('Histórico de versões consulta também por data, e o padrão de formatação tem COPIAR SCRIPT', () => {
  const src = js('11-site-v3.js'); const ini = src.indexOf('function cvVerLinhas(');
  const v = (versao, em) => ({ versao, em, motivo: 'm', dados: { titulo: 't' } }); const q = { data: '' };
  const DB = { ctrs: { '0001': { versoes: [v(1, '20261220'), v(2, '20261227')] } } };
  const f = new Function('DB', 'cvQ', 'cvConsultar', 'cvCods', 'cvData', 'esc', 'cvSeloAssinada', 'dataHora', 'dataBR', src.slice(ini, src.indexOf('\n}', ini) + 2) + '; return cvVerLinhas;');
  const linhas = f(DB, () => q, (_, c) => c, () => ['0001'], String, String, () => '', String, String);
  assert.equal((linhas().match(/nav-hist/g) || []).length, 2);
  q.data = '2026-12-20'; assert.equal((linhas().match(/nav-hist/g) || []).length, 1);
  q.data = '2020-01-01'; assert.match(linhas(), /Nenhuma versão encontrada/);
  assert.match(js('15-padrao-formatacao.js'), /COPIAR SCRIPT/);
});

test('Cadastro: ENVIAR ARQUIVO DO CONTRATO abre direto a escolha do arquivo e VARIÁVEIS fica ao lado, desligado sem arquivo', () => {
  const src = js('11-site-v3.js');
  assert.match(src, /ENVIAR ARQUIVO DO CONTRATO/); assert.match(src, /data-act="cv-imp-vars" \$\{r\.det && !cvImpZero\(r\) \? '' : 'disabled'\}/);
  assert.match(src, /Excluir definitivamente/);
  // o clique no botão segue para o seletor do navegador; só a troca de um arquivo já revisado pede confirmação antes
  const ini = src.indexOf('  // trocar o arquivo depois de editar/revisar'); const fim = src.indexOf("  const el = ev.target.closest('[data-act]')", ini);
  assert.ok(ini > 0 && fim > ini);
  const clique = (alterado) => {
    const r = { parado: false, aviso: false };
    const ev = { target: { closest: (s) => (s === '.cv-imp-arq' ? {} : null) }, preventDefault: () => { r.parado = true; } };
    new Function('ev', 'CV_TROCA_OK', 'S', 'cvImpAlterado', 'cvAvisoTroca', src.slice(ini, fim))(ev, false, { rasc: { modo: 'nova' } }, () => alterado, () => { r.aviso = true; });
    return r;
  };
  assert.deepEqual(clique(false), { parado: false, aviso: false }); assert.deepEqual(clique(true), { parado: true, aviso: true });
  const pasta = fs.readdirSync(path.join(base, 'js')).map(js).join('\n') + fs.readFileSync(path.join(base, 'css/14-site-v3.css'), 'utf8');
  assert.doesNotMatch(pasta, /EDITAR MENSAGEM|cvMsg|CV_MSG|cv-msg-(texto|campo|editar|salvar|arquivo)/);
  const baloes = require('../lib/baloes-textos.js');
  assert.ok(!Object.values(baloes.areas).some((a) => Object.keys(a.textos).some((k) => k.startsWith('cv-msg-'))));
  const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
  assert.ok(html.indexOf('20-consulta-e-envio.js') > 0 && html.indexOf('20-consulta-e-envio.js') < html.indexOf('11-site-v3.js'));
});
