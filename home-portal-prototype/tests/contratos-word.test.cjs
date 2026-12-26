/* Contratos Digitáveis · Word vira PDF no padrão Love Sale sem perder texto, numeração nem campos (23/12/2026).
   Os .docx são fictícios e montados aqui. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const base = path.join(__dirname, '..', 'app/adm/contratos');
const js = (n) => fs.readFileSync(path.join(base, 'js', n), 'utf8');
const ctx = { module: { exports: {} }, console, DecompressionStream, CompressionStream, Response, Blob, TextDecoder, DataView, Uint8Array };
vm.createContext(ctx);
vm.runInContext(['12-variaveis-contexto.js', '13-importar-arquivos.js', '14-pdf-valores.js', '17-word-ler.js', '18-word-pdf.js'].map(js).join(';\n') + ';\nthis.E = { cvWordParaPdf, cvTextoParaPdf, cvLerPdf, cvPdfValores, cvLacunas, cvDetectarVariaveis, cvpAbrir };', ctx);
const E = ctx.E;
const logo = new Uint8Array(fs.readFileSync(path.join(base, 'arquivos/padrao/logo-love-sale.png')));

// ---------- .docx mínimo ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const r = (t, pr = '') => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const p = (c, pr = '') => `<w:p>${pr ? `<w:pPr>${pr}</w:pPr>` : ''}${/^</.test(c) ? c : r(c)}</w:p>`;
const neg = (t) => r(t, '<w:b/>');
const num = (id, nv = 0) => `<w:numPr><w:ilvl w:val="${nv}"/><w:numId w:val="${id}"/></w:numPr>`;
const tab = (linhas, pr = '<w:tblStyle w:val="TableGrid"/>') => `<w:tbl><w:tblPr>${pr}</w:tblPr>${linhas.map((l) => `<w:tr>${l.map((c) => `<w:tc>${typeof c === 'string' ? p(c) : `<w:tcPr>${c.pr}</w:tcPr>${p(c.t)}`}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const nivel = (i, fmt, txt) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${txt}"/></w:lvl>`;
const NUM = `<w:numbering ${W}><w:abstractNum w:abstractNumId="0">${nivel(0, 'decimal', '%1.')}${nivel(1, 'decimal', '%1.%2')}${nivel(2, 'lowerLetter', '%3)')}</w:abstractNum>
  <w:abstractNum w:abstractNumId="1">${nivel(0, 'bullet', '\uf0b7')}</w:abstractNum><w:abstractNum w:abstractNumId="2">${nivel(0, 'chineseCounting', '%1')}</w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num></w:numbering>`;
function docx(corpo, partes = {}) {
  const arqs = { 'word/document.xml': `<?xml version="1.0"?><w:document ${W}><w:body>${corpo}</w:body></w:document>`, 'word/numbering.xml': NUM, ...partes };
  const loc = [], cen = [];
  let pos = 0;
  Object.entries(arqs).forEach(([nome, txt]) => {
    const n = Buffer.from(nome), d = Buffer.from(txt, 'utf8');
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt32LE(d.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    loc.push(l, n, d); cen.push(c, n); pos += 30 + n.length + d.length;
  });
  const cd = Buffer.concat(cen), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(Object.keys(arqs).length, 10); f.writeUInt32LE(cd.length, 12); f.writeUInt32LE(pos, 16);
  const b = Buffer.concat([...loc, cd, f]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const buf = (u) => u.buffer.slice(u.byteOffset, u.byteOffset + u.length);
const converter = async (corpo, partes) => {
  const w = await E.cvWordParaPdf(docx(corpo, partes), logo);
  if (w.bytes) w.pdf = (await E.cvLerPdf(buf(w.bytes))).replace(/\s+/g, ' ');
  return w;
};

const LONGO = 'As partes declaram que leram, entenderam e aceitam todas as condições deste instrumento, firmado em caráter irrevogável e irretratável, obrigando herdeiros e sucessores a qualquer título. ';
const completo = p(neg('CONTRATO DE INTERMEDIAÇÃO'), '<w:jc w:val="center"/>') + p('VENDA DE IMÓVEL', '<w:jc w:val="center"/>')
  + p(neg('QUADRO INICIAL DE INFORMAÇÕES'))
  + tab([[{ t: 'PARTES E IMÓVEL', pr: '<w:gridSpan w:val="3"/>' }], ['1', 'Proprietário(s)', '[NOME COMPLETO DO PROPRIETÁRIO 1], CPF [CPF DO PROPRIETÁRIO 1], e-mail: [E-MAIL DO PROPRIETÁRIO 1].'], ['2', 'Valor de venda', 'R$ [VALOR DE VENDA] ([VALOR DE VENDA POR EXTENSO]).']])
  + p(neg('DO OBJETO'), num(1)) + p(r('O ') + neg('PROPRIETÁRIO') + r(' autoriza a venda do imóvel de matrícula nº [MATRÍ') + r('CULA DO IMÓVEL], “livre” de ônus – conforme cláusula 2ª.'), num(1, 1)) + p(LONGO.repeat(3), num(1, 1))
  + p(neg('DO PRAZO'), num(1)) + p('Prazo de [PRAZO DE VIGÊNCIA] dias.', num(1, 1)) + p('prorrogável por escrito;', num(1, 2)) + p('sem multa.', num(1, 2)) + p('Chaves entregues na assinatura.', num(2))
  + p('[CIDADE DA ASSINATURA], [DIA DA ASSINATURA] de [MÊS DA ASSINATURA] de [ANO DA ASSINATURA].')
  + tab([['____________________________', '____________________________'], ['PROPRIETÁRIO 1', 'CORRETOR'], ['Nome: [NOME COMPLETO DO PROPRIETÁRIO 1]', 'Nome: [NOME COMPLETO DO CORRETOR]']], '');

test('contrato completo: numeração automática, campos, tabelas e assinaturas entram no PDF', async () => {
  const w = await converter(completo);
  assert.equal(w.motivo, undefined);
  ['CONTRATO DE INTERMEDIAÇÃO', '1. DO OBJETO', '1.1 O PROPRIETÁRIO autoriza', '1.2 As partes declaram', '2. DO PRAZO', '2.1 Prazo de', 'a) prorrogável', 'b) sem multa.', '“livre” de ônus – conforme cláusula 2ª.'].forEach((t) => assert.ok(w.pdf.includes(t), t));
  const campos = [...new Set(completo.replace(/<[^>]+>/g, '').match(/\[[^\]]+\]/g))];
  assert.equal(campos.length, 12);
  campos.forEach((c) => { assert.ok(w.pdf.replace(/ /g, '').includes(c.replace(/ /g, '')), `${c} no PDF`); assert.ok(w.texto.includes(c), `${c} no texto`); });
});

test('valores preenchidos são escritos em todos os trechos do PDF gerado', async () => {
  const w = await converter(completo);
  const vals = { 'NOME COMPLETO DO PROPRIETÁRIO 1': 'Ana Exemplo de Souza', 'CPF DO PROPRIETÁRIO 1': '111.222.333-44', 'MATRÍCULA DO IMÓVEL': '48291', 'VALOR DE VENDA': '450.000,00', 'NOME COMPLETO DO CORRETOR': 'Bruno Exemplo' };
  const f = await E.cvPdfValores(buf(w.bytes), w.texto, vals, {});
  assert.deepEqual([...f.faltaram], []);
  const t = (await E.cvLerPdf(buf(f.bytes))).replace(/\s+/g, ' ');
  assert.equal(t.split('Ana Exemplo de Souza').length - 1, 2);
  ['111.222.333-44', 'matrícula nº 48291', 'R$ 450.000,00', 'Nome: Bruno Exemplo', '[PRAZO DE VIGÊNCIA]'].forEach((x) => assert.ok(t.includes(x), x));
});

test('contrato longo ocupa várias páginas, com cada cláusula uma vez e na ordem', async () => {
  const n = 60;
  const w = await converter(p(neg('CONTRATO LONGO'), '<w:jc w:val="center"/>') + Array.from({ length: n }, (_, i) => p(neg(`CLÁUSULA ${i + 1} - DA REGRA ${i + 1}`)) + p(`Regra número ${i + 1}: ${LONGO}`)).join(''));
  assert.equal(w.motivo, undefined);
  assert.ok(w.conta.paginas > 5);
  const ordem = [...w.pdf.matchAll(/Regra número (\d+):/g)].map((m) => Number(m[1]));
  assert.deepEqual(ordem, Array.from({ length: n }, (_, i) => i + 1));
  assert.ok(w.pdf.includes(`Página ${w.conta.paginas} de ${w.conta.paginas}`));
});

test('linha de tabela maior que a página continua na seguinte', async () => {
  const w = await converter(tab([['Condições', LONGO.repeat(60) + 'FIM DA CÉLULA'], ['Prazo', '[PRAZO]']]));
  assert.equal(w.motivo, undefined);
  assert.ok(w.conta.paginas >= 3);
  assert.ok(w.pdf.includes('FIM DA CÉLULA') && w.pdf.includes('[PRAZO]'));
});

test('nota, caixa de texto, rodapé do Word e espaço sublinhado não somem', async () => {
  const caixa = '<w:r><w:pict><w:txbxContent>' + p('Aviso dentro da caixa [CAMPO DA CAIXA]') + '</w:txbxContent></w:pict></w:r>';
  const w = await converter(p(r('Texto com nota') + '<w:r><w:footnoteReference w:id="2"/></w:r>') + p(r('Antes da caixa') + caixa) + p(r('CPF: ') + r('            ', '<w:u w:val="single"/>')) + p('Outro parágrafo do contrato.'), {
    'word/footnotes.xml': `<w:footnotes ${W}><w:footnote w:type="separator" w:id="0">${p('x')}</w:footnote><w:footnote w:id="2">${p('Conteúdo da nota.')}</w:footnote></w:footnotes>`,
    'word/footer1.xml': `<w:ftr ${W}>${p('Termo nº [Nº DO TERMO]')}${p('Página 1 de 2')}</w:ftr>`
  });
  assert.equal(w.motivo, undefined);
  ['Texto com nota(1)', '(1) Conteúdo da nota.', '[CAMPO DA CAIXA]', 'Termo nº [Nº DO TERMO]'].forEach((t) => assert.ok(w.pdf.includes(t), t));
  assert.match(w.texto, /CPF: _{5,}/);
  assert.doesNotMatch(w.pdf, /Página 1 de 2/);
});

test('texto apagado na revisão do Word fica de fora; o inserido entra; imagem gera aviso', async () => {
  const w = await converter(p(r('Multa de ') + '<w:del w:id="1"><w:r><w:delText>dez</w:delText></w:r></w:del>' + '<w:ins w:id="2">' + r('vinte') + '</w:ins>' + r(' por cento do valor.')) + p('<w:r><w:drawing/></w:r>'));
  assert.equal(w.motivo, undefined);
  assert.ok(w.pdf.includes('Multa de vinte por cento do valor.'));
  assert.equal(w.avisos.revisao, true);
  assert.equal(w.avisos.imagens, 1);
});

test('tabela vazia: o título do grupo não vira campo e os nomes ganham a parte certa', async () => {
  for (const estilo of ['<w:tblStyle w:val="TableGrid"/>', '']) { // com e sem borda
    const w = await converter(tab([['PROPRIETÁRIO', ''], ['Nome completo', ''], ['CPF', ''], ['E-mail', '']], estilo));
    assert.equal(w.motivo, undefined);
    const lac = E.cvLacunas(w.texto);
    assert.deepEqual([...lac.variaveis.map((v) => v.nome)], ['NOME COMPLETO DO PROPRIETÁRIO', 'CPF DO PROPRIETÁRIO', 'E-MAIL DO PROPRIETÁRIO']);
  }
});

test('coração da marca e sinais comuns entram no PDF', async () => {
  const w = await converter(p('Rede Love ❤️ Sale: ☑ aceito ☐ não aceito → “ok” ✔ • R$ 10,00 (50%) – 1º/2ª…'));
  assert.equal(w.motivo, undefined);
  assert.match(w.pdf, /\[X\] aceito \[ \] não aceito/);
});

test('o que não dá para levar com segurança não vira PDF: avisa o motivo', async () => {
  const w = await converter(p('Valor em grego: Ω do contrato.'));
  assert.equal(w.bytes, undefined);
  assert.match(w.motivo, /símbolo “Ω”/);
  assert.match(w.texto, /Valor em grego/);
  await assert.rejects(E.cvWordParaPdf(docx(p('Item', num(3))), logo), /numeração automática/);
  await assert.rejects(E.cvWordParaPdf(docx(p('<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>')), logo), /fórmula/);
});

test('contrato guardado só como texto vira PDF: todo o texto, campos preenchidos e páginas na ordem', async () => {
  const texto = 'AUTORIZAÇÃO DE VENDA\nQUADRO INICIAL DE INFORMAÇÕES\n1 Proprietário 1 / Vendedor Nome: [NOME COMPLETO DO PROPRIETÁRIO 1]\nE-mail: [E-MAIL DO PROPRIETÁRIO 1]\nDADOS DO IMÓVEL\n2 Imóvel ☐ ocupado\n'
    + Array.from({ length: 40 }, (_, i) => `${i + 1}. Regra número ${i + 1}: ${LONGO}`).join('\n') + '\n____________________\nNome: [NOME COMPLETO DO PROPRIETÁRIO 1]';
  const u = await E.cvTextoParaPdf(texto, { 'NOME COMPLETO DO PROPRIETÁRIO 1': 'HELENA EXEMPLO ALVES' }, logo);
  assert.deepEqual([...u.fora], []);
  assert.ok((await E.cvpAbrir(buf(u.bytes))).paginas.length > 1);
  const t = (await E.cvLerPdf(buf(u.bytes))).replace(/\s+/g, ' ');
  assert.equal(t.split('HELENA EXEMPLO ALVES').length - 1, 2);
  assert.ok(t.includes('[E-MAIL DO PROPRIETÁRIO 1]') && t.includes('[ ] ocupado') && t.includes('DADOS DO IMÓVEL')); // sem valor, o campo continua à vista
  assert.deepEqual([...t.matchAll(/Regra número (\d+):/g)].map((m) => Number(m[1])), Array.from({ length: 40 }, (_, i) => i + 1));
});

test('contrato só com texto nunca deixa de abrir: letra fora da fonte vira equivalente ou “?”, e a tela diz qual foi', async () => {
  const u = await E.cvTextoParaPdf('Letra Ω e ﬁm\u200b do\u2011texto [NOME]', { NOME: 'Łukasz Ω' }, logo);
  assert.deepEqual([...u.fora].sort(), ['Ł', 'Ω'].sort());
  assert.match(await E.cvLerPdf(buf(u.bytes)), /Letra \? e fim do-texto \?ukasz \?/);
  await assert.rejects(E.cvTextoParaPdf(' \n ', {}, logo), /não tem texto/);
});

test('ABRIR, versões e PRÉ-VISUALIZAR usam sempre as páginas; a tela de texto não existe mais', () => {
  const src = js('11-site-v3.js');
  const tela = vm.runInNewContext(`const cvPdfDe = (d) => d.pdf || null; ${src.match(/const cvPdfTexto = [^\n]+/)[0]} ${src.match(/const cvPdfTela = [^\n]+/)[0]} cvPdfTela`);
  assert.equal(tela({ pdf: 'guardado', conteudo: 'x' }), 'guardado');
  assert.deepEqual({ ...tela({ conteudo: 'x', titulo: 'A' }) }, { texto: 'x', arquivo: 'A.pdf' });
  ['function cvAbrir(', 'function cvAbrirVersao(', 'function cvPrevia('].forEach((f) => assert.match(src.slice(src.indexOf(f), src.indexOf(f) + 1200), /cvMostrarPdf\(/));
  assert.doesNotMatch(src, /cvFicha|cv-texto/);
  assert.match(js('4-previa.js'), /function abrirPreviaPop[\s\S]{0,300}cvAbrirVersao\(/);
});

test('o que mostrar: PDF guardado; sem ele, o da planilha se for o mesmo documento; senão, páginas com o texto', async () => {
  const src = js('11-site-v3.js'); const trecho = src.slice(src.indexOf('const cvPdfTexto ='), src.indexOf('// PDF enviado em CRIAR CONTRATO: guardado'));
  const modelo = 'CLÁUSULA 1 O vendedor [NOME] paga a comissão combinada no prazo de dez dias. ' + LONGO;
  const c = vm.createContext({ console, RX_VAR: /\[([^\[\]\n]{1,40})\]/g, CV_PLANILHA_MODELOS: [{ linha: 9, texto: modelo, arquivo: 'a.pdf', tamanho: 10 }], CV_PLANILHA_PDFS: { 9: { arquivo: 'a.pdf', paginas: 1 } },
    cvPdfDe: (d) => d.pdf || null, cvNomeArq: (n) => n, cvDetectarImportacao: (t) => ({ conteudo: t }), cvLimparTexto: (t) => t, cvLerPdf: async (b) => b, cvValoresPdf: (t, v) => v,
    cvPdfBytes: async (p) => { if (p.enviado === 'sumiu') throw new Error('não achado'); return p.enviado || modelo; }, fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }), cvTextoParaPdf: async (t) => ({ bytes: new Uint8Array(2), fora: [] }) });
  vm.runInContext(trecho + ';this.f = cvPdfAchar; this.tela = cvPdfTela;', c);
  const acha = async (d) => { const r = await c.f({ pdf: c.tela(d), dados: d, vals: {} }); return r.pronto ? 'texto' : r.pdf.enviado || r.pdf.arquivo; };
  assert.equal(await acha({ conteudo: 'x', pdf: { enviado: 'meu' } }), 'meu');
  assert.equal(await acha({ conteudo: 'outro contrato', pdf: { enviado: 'sumiu' } }), 'texto');
  assert.equal(await acha({ conteudo: modelo.replace('[NOME]', '[NOME DO VENDEDOR]') }), 'a.pdf'); // só o nome do campo mudou
  assert.equal(await acha({ conteudo: modelo.replace('dez dias', 'vinte dias'), original: modelo, anexo: { nome: 'a.pdf', tamanho: 10 } }), 'texto'); // cláusula editada
  assert.equal(await acha({ conteudo: modelo.replace('[NOME]', 'João') }), 'texto');
  c.CV_PLANILHA_MODELOS[0].texto = '[ ] sim ' + modelo; c.cvPdfBytes = async () => '[ ] sim ' + modelo;
  assert.deepEqual([await acha({ conteudo: '[ ] sim ' + modelo }), await acha({ conteudo: '[X] sim ' + modelo })], ['a.pdf', 'texto']); // caixa marcada
});
