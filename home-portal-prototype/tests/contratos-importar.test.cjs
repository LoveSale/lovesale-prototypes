/* Contratos Digitáveis · importar contrato (.txt, .docx, .pdf), lacunas do Word e nomes pelo contexto (21/12/2026).
   Dados fictícios montados no próprio teste (sem documentos reais). Não substitui a conferência no navegador. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const js = (n) => fs.readFileSync(path.join(__dirname, '..', 'app/adm/contratos/js', n), 'utf8');
const ctx = { module: { exports: {} }, console, DecompressionStream, Response, Blob, TextDecoder, DataView, Uint8Array };
vm.createContext(ctx);
vm.runInContext(js('12-variaveis-contexto.js') + ';\n' + js('13-importar-arquivos.js') + ';\nthis.E = { cvDetectarVariaveis, cvLacunas, cvLerPdf, cvDocxBlocos, cvDocxTexto, cvValoresDoc };', ctx);
const E = ctx.E;

// PDF mínimo sem compressão, com texto (Helvetica) ou só imagem
function pdf(conteudo, comImagem) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> ${comImagem ? '/XObject << /Im1 6 0 R >>' : ''} >> /Contents 4 0 R >>`];
  let out = '%PDF-1.4\n'; objs.forEach((o, i) => { out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  out += `4 0 obj\n<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream\nendobj\n`;
  out += '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  if (comImagem) out += '6 0 obj\n<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\nstream\n\xff\nendstream\nendobj\n';
  const b = Buffer.from(out + 'trailer\n<< /Root 1 0 R >>\n%%EOF', 'latin1');
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}

test('PDF com texto: extrai as linhas na ordem e mantém os colchetes', async () => {
  const t = await E.cvLerPdf(pdf('BT /F1 12 Tf 50 700 Td (CPF/MF sob o n\\272 [N\\372mero]) Tj ET\nBT /F1 12 Tf 50 680 Td (Matr\\355cula n\\272 [N\\372mero] do Registro de Im\\363veis) Tj ET'));
  assert.match(t, /^CPF\/MF sob o nº \[Número\]\nMatrícula nº \[Número\] do Registro de Imóveis$/);
});

test('PDF só com imagem: avisa que o texto precisa ser extraído', async () => {
  await assert.rejects(E.cvLerPdf(pdf('q 600 0 0 800 0 0 cm /Im1 Do Q', true)), (e) => e.soImagem === true && /texto precisa ser extraído/.test(e.message));
});

test('[Número] de CPF e [Número] de matrícula viram variáveis diferentes; quadro e assinatura se ligam', () => {
  const txt = ['1 Proprietário(s) [Nome Completo], inscrito(a) no CPF/MF sob o nº [Número].',
    '4 Imóvel Objeto [Descrição do Imóvel: Tipo], Matrícula nº [Número] do Registro de Imóveis de [Comarca].',
    'PROPRIETÁRIO (1)', 'Nome: [Nome Completo]', 'CPF: [Número] | E-mail: [E-mail]',
    'PROPRIETÁRIO (2)', 'Nome: [Nome Completo ou N/A]', 'CPF: [Número] | E-mail: [E-mail]'].join('\n');
  const r = E.cvDetectarVariaveis(txt, { importacao: true }); const nomes = r.variaveis.map((v) => v.nome);
  assert.ok(nomes.includes('CPF DO PROPRIETÁRIO 1') && nomes.includes('MATRÍCULA DO IMÓVEL') && nomes.includes('CPF DO PROPRIETÁRIO 2'));
  assert.equal(r.variaveis.find((v) => v.nome === 'CPF DO PROPRIETÁRIO 1').vezes, 2);
  assert.equal(r.variaveis.find((v) => v.nome === 'NOME COMPLETO DO PROPRIETÁRIO 1').vezes, 2);
  assert.ok(r.variaveis.find((v) => v.nome === 'MATRÍCULA DO IMÓVEL').contexto.includes('Matrícula nº'));
});

test('sem a opção de importação o detector da planilha não muda (6% fica como número do texto)', () => {
  const txt = '6 Comissão de Intermediação [6]% ([seis por cento]) sobre o valor.';
  const a = E.cvDetectarVariaveis(txt); const b = E.cvDetectarVariaveis(txt, { importacao: true });
  assert.ok(a.variaveis.some((v) => v.nome === '6'));                               // como era antes (carga da planilha)
  assert.ok(b.variaveis.some((v) => v.nome === 'COMISSÃO DE INTERMEDIAÇÃO (%)' && v.originais.includes('6')));
  assert.ok(b.variaveis.some((v) => v.nome === 'COMISSÃO DE INTERMEDIAÇÃO (%) (EXTENSO)'));
});

test('Word: tabela "Rótulo | vazio" vira lacuna e a célula preenchida fica fixa', () => {
  const cel = (t) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const xml = `<w:document><w:body><w:p><w:r><w:t>CONTRATADO 1 – PROGRAMADOR</w:t></w:r></w:p><w:tbl><w:tr>${cel('CPF')}${cel('')}</w:tr><w:tr>${cel('Razão social')}${cel('EMPRESA EXEMPLO LTDA')}</w:tr></w:tbl></w:body></w:document>`;
  assert.equal(E.cvDocxTexto(E.cvDocxBlocos(xml)), 'CONTRATADO 1 – PROGRAMADOR\nCPF: _______________\nRazão social: EMPRESA EXEMPLO LTDA');
});

test('Word: lacunas ganham nome pelo rótulo, pela tabela e pela parte; assinatura fica como está', () => {
  const txt = ['CONTRATADO 1 · PROGRAMADOR', 'Nome completo: _______________', 'Nacionalidade: _______________', 'CPF: _______________',
    '_____, _____, portador do CPF de número _____, residente a _____.', 'doravante denominado simplesmente CONTRATADO 1.',
    '10.1. O valor total devido ao CONTRATADO 1 é de R$ __________ (_______________).',
    'São Vicente, ____ de ______ de ______.', '_____________________________________', 'CONTRATADO 1', '_____'].join('\n');
  const r = E.cvLacunas(txt); const v = Object.fromEntries(r.variaveis.map((x) => [x.nome, x]));
  assert.equal(v['CPF DO CONTRATADO 1'].vezes, 2);
  assert.equal(v['NOME COMPLETO DO CONTRATADO 1'].vezes, 3);       // tabela, parágrafo (ordem da tabela) e assinatura
  assert.ok(v['NACIONALIDADE DO CONTRATADO 1'].conferir);           // sugerida pela ordem: fica a conferir
  assert.ok(v['VALOR TOTAL DO CONTRATADO 1'] && v['VALOR TOTAL DO CONTRATADO 1 POR EXTENSO']);
  assert.ok(v['DIA DA ASSINATURA'] && v['MÊS DA ASSINATURA'] && v['ANO DA ASSINATURA']);
  assert.match(r.texto, /^_{37}$/m);                                 // linha de assinatura preservada
  assert.ok(!/_{3,}/.test(r.texto.replace(/^_{37}$/m, '')));        // nenhuma outra lacuna sobrou
});

// PDF 1.5+: catálogo, páginas e fonte dentro de /Type /ObjStm (Flate) e xref em stream
function pdf15(conteudo) {
  const zlib = require('node:zlib');
  const dicts = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let cab = '', corpo = ''; [1, 2, 3, 5].forEach((n) => { cab += `${n} ${corpo.length} `; corpo += dicts[n - 1] + '\n'; });
  const stm = zlib.deflateSync(Buffer.from(cab + corpo, 'latin1'));
  const b = Buffer.concat([Buffer.from(`%PDF-1.5\n4 0 obj\n<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream\nendobj\n6 0 obj\n<< /Type /ObjStm /N 4 /First ${cab.length} /Filter /FlateDecode /Length ${stm.length} >>\nstream\n`, 'latin1'),
    stm, Buffer.from('\nendstream\nendobj\n7 0 obj\n<< /Type /XRef /Size 8 /Root 1 0 R /W [1 4 2] /Length 0 >>\nstream\n\nendstream\nendobj\nstartxref\n0\n%%EOF', 'latin1')]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}

test('PDF 1.5 com object streams (/ObjStm): lê o texto como no PDF 1.4', async () => {
  const c = 'BT /F1 12 Tf 50 700 Td (CPF/MF do propriet\341rio: [N\372mero]) Tj ET';
  assert.equal(await E.cvLerPdf(pdf15(c)), await E.cvLerPdf(pdf(c)));
  assert.equal(await E.cvLerPdf(pdf15(c)), 'CPF/MF do proprietário: [Número]');
});

test('PDF protegido por senha (xref em stream) continua com aviso próprio', async () => {
  const b = Buffer.from(Buffer.from(pdf15('BT /F1 12 Tf 50 700 Td (texto do contrato de exemplo) Tj ET')).toString('latin1').replace('/Type /XRef', '/Type /XRef /Encrypt 9 0 R'), 'latin1');
  await assert.rejects(E.cvLerPdf(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), /protegido por senha/);
});

test('PDF com tabela de bordas finas: linha vira "Rótulo: valor" e célula vazia vira lacuna', async () => {
  const borda = (x, y, w, h) => `${x} ${y} ${w} ${h} re f\n`;
  const grade = borda(50, 690, 400, 1) + borda(50, 665, 400, 1) + borda(50, 640, 400, 1) + borda(50, 640, 1, 51) + borda(200, 640, 1, 51) + borda(449, 640, 1, 51);
  const t = await E.cvLerPdf(pdf(grade + 'BT /F1 10 Tf 55 673 Td (CPF) Tj ET\nBT /F1 10 Tf 55 648 Td (Banco) Tj ET\nBT /F1 10 Tf 205 648 Td (Banco Exemplo) Tj ET'));
  assert.equal(t, 'CPF: _______________\nBanco: Banco Exemplo');
});

test('Word: título da parte em duas linhas mantém a parte nas linhas da tabela', () => {
  const r = E.cvLacunas(['CONTRATADO 2 · LÍDER DE', 'TECNOLOGIA · PROGRAMADOR SÊNIOR', 'E-mail: _______________'].join('\n'));
  assert.equal(r.variaveis.map((v) => v.nome).join(' | '), 'E-MAIL DO CONTRATADO 2');
});

// 23/12/2026 · revisão padronizada: nomes claros e "Precisa de confirmação" só com decisão real (funções de js/11, isoladas)
const js11 = js('11-site-v3.js'); const trecho = js11.slice(js11.indexOf('function cvDecisoes'), js11.indexOf('// marcador como veio no documento'));
const R = vm.createContext({ cvEhEmail: (n) => /E-?MAIL/.test(n) }); vm.runInContext(trecho + ';this.F = { cvDecisoes, cvRotuloClaro };', R);

test('nomes claros: sem "completo", siglas mantidas e número só quando há mais de uma pessoa', () => {
  const todos = ['NOME COMPLETO DO PROPRIETÁRIO 1', 'NOME COMPLETO DO PROPRIETÁRIO 2', 'CPF DO CORRETOR 1', 'E-MAIL DO CORRETOR', 'VALOR DE VENDA AUTORIZADO (EXTENSO)'];
  assert.equal(R.F.cvRotuloClaro(todos[0], todos), 'Nome do proprietário 1');
  assert.equal(R.F.cvRotuloClaro('CPF DO CORRETOR 1', todos), 'CPF do corretor');
  assert.equal(R.F.cvRotuloClaro('E-MAIL DO CORRETOR', todos), 'E-mail do corretor');
  assert.equal(R.F.cvRotuloClaro(todos[4], todos), 'Valor de venda autorizado por extenso');
});

test('e-mail misto da Love Sale vira campo único vazio, sem "a conferir"; lacuna pela ordem da tabela também não; data sem rótulo continua', () => {
  const det = { 'E-MAIL DO CORRETOR': { originais: ['armando@lovesale.com.br / e-mail profissional', 'E-mail'], vezes: 2, conferir: 'e-mail fixo da Love Sale ou do profissional: confirmar' },
    'E-MAIL DO PROPRIETÁRIO 1': { originais: ['E-mail de Contato', 'E-mail'], vezes: 2, conferir: '' },
    'NACIONALIDADE DO CONTRATADO 1': { originais: ['___'], vezes: 2, conferir: 'sem rótulo: sugerido pela ordem da tabela da parte' },
    DATA: { originais: ['___'], vezes: 1, conferir: 'data sem rótulo: confirmar qual data' } };
  R.F.cvDecisoes(det);
  assert.equal(det['E-MAIL DO CORRETOR'].campo, 'email');
  assert.equal(det['E-MAIL DO CORRETOR'].conferir, '');
  assert.equal(det['E-MAIL DO PROPRIETÁRIO 1'].campo, undefined);   // e-mail dos proprietários continua campo normal
  assert.equal(det['NACIONALIDADE DO CONTRATADO 1'].conferir, '');
  assert.ok(det.DATA.conferir);
});

// 23/12/2026 · documento já preenchido: valores voltam para os campos; dados fixos e marcadores do modelo ficam como estão
test('valores preenchidos: um campo por dado da pessoa, pessoas separadas, conflito apontado e dados fixos preservados', () => {
  const txt = ['CONTRATANTE (dados fixos)', 'Razão social: EMPRESA EXEMPLO LTDA', 'CPF: 123.456.789-09',
    'CONTRATADO 1', 'Nome completo: Beltrano Exemplo', 'Profissão: programador', 'CPF: 111.222.333-44', 'E-mail: _______________',
    'CONTRATADO 2', 'Nome completo: Ciclano Exemplo', 'CPF: 555.666.777-88',
    'Beltrano Exemplo, programador, portador do CPF de número 111.222.333-45, residente na cidade.', 'doravante denominado simplesmente CONTRATADO 1 (programador do módulo);',
    'Ciclano Exemplo, programador sênior, portador do CPF de número 555.666.777-88.', 'doravante denominado simplesmente CONTRATADO 2.',
    'Contato do corretor: [armando@lovesale.com.br / e-mail profissional]'].join('\n');
  const pre = E.cvValoresDoc(txt); const lac = E.cvLacunas(pre.texto);
  assert.equal(lac.marcas.length, pre.slots.length);
  const por = {}; pre.slots.forEach((v, i) => { if (v !== null) (por[lac.marcas[i]] = por[lac.marcas[i]] || []).push(v); });
  assert.equal([...new Set(por['CPF DO CONTRATADO 1'])].join(' / '), '111.222.333-44 / 111.222.333-45');   // dois valores: conflito
  assert.equal(por['CPF DO CONTRATADO 2'].join(' / '), '555.666.777-88 / 555.666.777-88');                // mesma pessoa: um campo
  assert.equal(por['NOME COMPLETO DO CONTRATADO 1'].length, 2);
  assert.equal(por['PROFISSÃO DO CONTRATADO 1'].length, 2);                                               // tabela + parágrafo de qualificação
  assert.ok(!por['E-MAIL DO CONTRATADO 1']);                                                              // campo vazio continua vazio
  assert.match(lac.texto, /CONTRATADO 1 \(programador do módulo\)/);                                     // texto fixo da cláusula
  assert.match(lac.texto, /\[NOME COMPLETO DO CONTRATADO 2\], programador sênior/);                       // "programador" é do 1, não do 2
  assert.match(lac.texto, /Razão social: EMPRESA EXEMPLO LTDA\nCPF: 123\.456\.789-09/);                  // seção (dados fixos)
  assert.match(lac.texto, /\[armando@lovesale\.com\.br \/ e-mail profissional\]/);                       // marcador do modelo intacto
});

test('valor que o modelo traz no marcador: números e extenso viram valor; rótulos como [Mês] não', () => {
  const tre = js11.slice(js11.indexOf('const CV_EXT_PAL'), js11.indexOf('// 23/12/2026 · "Precisa de confirmação" só quando'));
  const M = vm.createContext({}); vm.runInContext(tre + ';this.f = cvValorDoModelo;', M);
  assert.deepEqual(['6', '120', 'seis por cento', 'cento e vinte', 'Mês', 'Número', 'dias'].map((o) => M.f(o)), [true, true, true, true, false, false, false]);
});

test('e-mail concreto num marcador com alternativa genérica vira valor inicial; dois endereços diferentes pedem revisão', () => {
  const tre = js11.slice(js11.indexOf('const CV_EXT_PAL'), js11.indexOf('// 23/12/2026 · "Precisa de confirmação" só quando'));
  const M = vm.createContext({}); vm.runInContext(tre + ';this.f = cvEmailsDoMarcador;', M);
  const det = { 'E-MAIL DO CORRETOR': { originais: ['armando@lovesale.com.br / e-mail profissional', 'E-mail'], vezes: 2, conferir: '' },
    'E-MAIL DO PROPRIETÁRIO 1': { originais: ['E-mail de Contato', 'E-mail'], vezes: 2, conferir: '' },
    'E-MAIL DO PARCEIRO': { originais: ['parceiro@email.com'], vezes: 1, conferir: '' },
    'E-MAIL DO GERENTE': { originais: ['gerente@lovesale.com.br / e-mail do gerente', 'outro@lovesale.com.br / e-mail pessoal'], vezes: 2, conferir: '' } };
  const v = M.f(det, {});
  assert.equal(v['E-MAIL DO CORRETOR'], 'armando@lovesale.com.br');
  assert.equal(det['E-MAIL DO CORRETOR'].conferir, '');
  assert.equal(v['E-MAIL DO PROPRIETÁRIO 1'], undefined);   // sem endereço concreto: continua vazio
  assert.equal(v['E-MAIL DO PARCEIRO'], undefined);          // só o exemplo, sem alternativa: não vira valor
  assert.equal(v['E-MAIL DO GERENTE'], undefined);           // dois endereços concretos: revisão
  assert.equal(det['E-MAIL DO GERENTE'].opcoes.join(' | '), 'gerente@lovesale.com.br | outro@lovesale.com.br');
  assert.ok(det['E-MAIL DO GERENTE'].conferir);
});

test('dado escrito fora dos colchetes que o documento identifica: razão social pela indicação e cidade da mesma data de assinatura', () => {
  const tre = js11.slice(js11.indexOf('const CV_EXT_PAL'), js11.indexOf('// 23/12/2026 · "Precisa de confirmação" só quando'));
  const M = vm.createContext({}); vm.runInContext(tre + ';this.f = cvCamposEscritos;', M);
  const det = { 'CIDADE DA ASSINATURA': { originais: ['Cidade/UF'], vezes: 1, conferir: '' }, 'CNPJ DA IMOBILIÁRIA': { originais: ['Número'], vezes: 1, conferir: '' } }; const val = {};
  const txt = ['2 Imobiliária / Intermediadora', 'LOVESALE - REDE DE NEGÓCIOS IMOBILIÁRIOS (Razão Social da Imobiliária Parceira/Franquia), inscrita no CNPJ sob o nº [CNPJ DA IMOBILIÁRIA].',
    '9 Cidade e Data [CIDADE DA ASSINATURA], [DIA DA ASSINATURA] de [MÊS DA ASSINATURA] de [ANO DA ASSINATURA].',
    'Pelo presente, a LOVESALE - REDE DE NEGÓCIOS IMOBILIÁRIOS e seus corretores…',
    'São Vicente/SP, [DIA DA ASSINATURA] de [MÊS DA ASSINATURA] de [ANO DA ASSINATURA].'].join('\n');
  const out = M.f(txt, det, val);
  assert.match(out, /^\[RAZÃO SOCIAL DA IMOBILIÁRIA\], inscrita no CNPJ/m);
  assert.equal(val['RAZÃO SOCIAL DA IMOBILIÁRIA'], 'LOVESALE - REDE DE NEGÓCIOS IMOBILIÁRIOS');
  assert.match(out, /a LOVESALE - REDE DE NEGÓCIOS IMOBILIÁRIOS e seus corretores/);          // cláusula fica como está
  assert.match(out, /^\[CIDADE DA ASSINATURA\], \[DIA DA ASSINATURA\]/m);
  assert.equal(det['CIDADE DA ASSINATURA'].vezes, 2); assert.equal(val['CIDADE DA ASSINATURA'], 'São Vicente/SP');
});

test('revisão em três grupos com totais da própria importação: preenchidos, para confirmar e em branco', () => {
  const tre = js11.slice(js11.indexOf('function cvGruposRevisao'), js11.indexOf('function cvRevisaoHTML'));
  const M = vm.createContext({ cvBaseCalculada: (n, todas) => (/ POR EXTENSO$/.test(n) && todas.includes(n.replace(/ POR EXTENSO$/, '')) ? n.replace(/ POR EXTENSO$/, '') : '') });
  vm.runInContext(tre + ';this.f = cvGruposRevisao;', M);
  const det = { detectadas: { 'E-MAIL DO CORRETOR': { conferir: '' }, 'CPF DO PROPRIETÁRIO 1': { conferir: '' }, 'DATA': { conferir: 'data sem rótulo' },
    'VALOR': { conferir: '' }, 'VALOR POR EXTENSO': { conferir: '' }, 'CIDADE': { conferir: '' } },
    valores: { 'E-MAIL DO CORRETOR': 'outro@lovesale.com.br', 'VALOR': '100' }, valoresDoc: { 'E-MAIL DO CORRETOR': 'armando@lovesale.com.br', 'CIDADE': 'São Vicente/SP' } };
  const nomes = (xs) => xs.map(([n]) => n).join(' | ');
  let g = M.f(det);
  assert.equal(g.total, 6);
  assert.equal(nomes(g.preenchidos), 'E-MAIL DO CORRETOR | VALOR | VALOR POR EXTENSO | CIDADE');  // CIDADE apagada continua no grupo, marcada
  assert.equal(nomes(g.confirmar), 'DATA');
  assert.equal(nomes(g.brancos), 'CPF DO PROPRIETÁRIO 1');
  det.valores = {}; det.valoresDoc = {}; det.detectadas.DATA.conferir = '';
  g = M.f(det);
  assert.deepEqual([g.preenchidos.length, g.confirmar.length, g.brancos.length], [0, 0, 6]);   // outra importação, outros totais
});

test('data sem rótulo com o mesmo valor de uma só data nomeada vira esse campo; sem par continua para confirmar', () => {
  const tre = js11.slice(js11.indexOf('function cvDataSemRotulo'), js11.indexOf('// valor já escrito dentro do marcador do modelo'));
  const M = vm.createContext({}); vm.runInContext(tre + ';this.f = cvDataSemRotulo;', M);
  const mk = () => ({ 'DATA DA ASSINATURA': { originais: ['Data da assinatura: ___'], vezes: 1, conferir: '' }, 'DATA DE ENTREGA': { originais: ['___'], vezes: 1, conferir: '' },
    DATA: { originais: ['Data: ___'], vezes: 1, conferir: 'data sem rótulo: confirmar qual data', contexto: 'Data: ▢' } });
  let det = mk(); let val = { 'DATA DA ASSINATURA': '04/01/2027', 'DATA DE ENTREGA': '05/03/2027', DATA: '04/01/2027' };
  const out = M.f('Data da assinatura: [DATA DA ASSINATURA]\nData: [DATA]', det, val);
  assert.equal(out, 'Data da assinatura: [DATA DA ASSINATURA]\nData: [DATA DA ASSINATURA]');
  assert.equal(det.DATA, undefined); assert.equal(det['DATA DA ASSINATURA'].vezes, 2); assert.equal(val.DATA, undefined);
  det = mk(); val = { 'DATA DA ASSINATURA': '04/01/2027', 'DATA DE ENTREGA': '04/01/2027', DATA: '04/01/2027' };   // duas datas iguais: dúvida real
  M.f('Data: [DATA]', det, val); assert.ok(det.DATA.conferir);
  det = mk(); val = { 'DATA DA ASSINATURA': '04/01/2027', DATA: '09/09/2027' }; M.f('Data: [DATA]', det, val); assert.ok(det.DATA.conferir);
});

// 22/12/2026 · filtros do PDF na ordem declarada ([ /ASCII85Decode /FlateDecode ]) e mensagens distintas de erro
const zlib = require('node:zlib');
function a85(buf) { let s = ''; for (let i = 0; i < buf.length; i += 4) { const g = [0, 1, 2, 3].map((k) => buf[i + k] || 0); const n = Math.min(4, buf.length - i);
  let v = ((g[0] << 24) | (g[1] << 16) | (g[2] << 8) | g[3]) >>> 0; if (v === 0 && n === 4) { s += 'z'; continue; }
  const c = []; for (let k = 0; k < 5; k++) { c.unshift(String.fromCharCode(33 + (v % 85))); v = Math.floor(v / 85); } s += c.join('').slice(0, n + 1); } return s + '~>'; }
function pdfFiltro(conteudo, filtro, dados) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>'];
  let out = '%PDF-1.4\n'; objs.forEach((o, i) => { out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const st = dados || conteudo; out += `4 0 obj\n<< /Filter ${filtro} /Length ${st.length} >>\nstream\n${st}\nendstream\nendobj\n`;
  out += '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF';
  const b = Buffer.from(out, 'latin1'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const CONT = 'BT /F1 12 Tf 50 700 Td (Matr\355cula n\272 48291 do Registro de Im\363veis) Tj ET';

test('PDF com [ /ASCII85Decode /FlateDecode ]: lê na ordem declarada e dá o mesmo texto do Flate puro', async () => {
  const z = zlib.deflateSync(Buffer.from(CONT, 'latin1'));
  const t1 = await E.cvLerPdf(pdfFiltro(null, '[ /ASCII85Decode /FlateDecode ]', a85(z)));
  const t2 = await E.cvLerPdf(pdfFiltro(null, '/FlateDecode', z.toString('latin1')));
  assert.equal(t1, 'Matrícula nº 48291 do Registro de Imóveis'); assert.equal(t1, t2);
});

test('formato de leitura incompatível (LZW) e PDF sem texto extraível têm mensagens diferentes', async () => {
  await assert.rejects(E.cvLerPdf(pdfFiltro(null, '/LZWDecode', 'xxxx')), (e) => e.formatoIncompativel === true && /formato de leitura incompatível/.test(e.message) && /LZWDecode/.test(e.message));
  await assert.rejects(E.cvLerPdf(pdf('0 0 m 100 100 l S')), (e) => e.semTexto === true && !e.formatoIncompativel && /não tem texto extraível/.test(e.message));
});

test('quadro preenchido: valor em R$ e matrícula viram campos; CNPJ e CRECI da imobiliária ficam com a imobiliária', () => {
  const txt = ['1 Proprietário 1 / Vendedor Nome: Helena Exemplo', 'RG nº [Número] | CPF nº [Número]',
    '2 Proprietário 2 / Vendedor Nome: Rafael Exemplo', 'RG nº [Número] | CPF nº [Número]',
    '3 Imobiliária / Razão social: Imobiliária Exemplo Ltda.', 'Intermediadora CNPJ nº [Número] | CRECI J-[Número]',
    '5 Imóvel objeto Descrição do imóvel: apartamento.', 'Matrícula nº 48291 do Registro de Imóveis de [Comarca].',
    '6 Valor de venda autorizado R$ 485.000,00 (quatrocentos e oitenta e cinco mil reais).'].join('\n');
  const pre = E.cvValoresDoc(txt); const lac = E.cvLacunas(pre.texto);
  assert.equal(lac.marcas.length, pre.slots.length);
  const por = {}; pre.slots.forEach((v, i) => { if (v !== null) por[lac.marcas[i]] = v; });
  assert.equal(por['MATRÍCULA DO IMÓVEL'], '48291');
  assert.equal(por['VALOR DE VENDA AUTORIZADO'], '485.000,00');
  assert.equal(por['VALOR DE VENDA AUTORIZADO POR EXTENSO'], 'quatrocentos e oitenta e cinco mil reais');
  const nomes = E.cvDetectarVariaveis(lac.texto, { importacao: true }).variaveis.map((v) => v.nome);
  ['CNPJ DA IMOBILIÁRIA', 'CRECI DA IMOBILIÁRIA', 'CPF DO PROPRIETÁRIO 1', 'CPF DO PROPRIETÁRIO 2'].forEach((n) => assert.ok(nomes.includes(n), n));
  assert.ok(!nomes.some((n) => /(CNPJ|CRECI) DO PROPRIETÁRIO/.test(n)));
});

// 22/12/2026 · CRECI do quadro e da assinatura no mesmo campo, comissão com o título quebrado e razão social pelo rótulo
function finais(txt) { // mesma ligação do cvDetectarImportacao (js/11): valor → nome final do trecho, pela posição do marcador
  const pre = E.cvValoresDoc(txt); const lac = E.cvLacunas(pre.texto); const r = E.cvDetectarVariaveis(lac.texto, { importacao: true });
  const lin = r.conteudo.split('\n'); const por = {};
  pre.slots.forEach((v, i) => { const p = lac.posicoes[i]; const n = lin[p.l].match(/\[[^\[\]\n]{0,80}\]/g)[p.k].slice(1, -1); if (v !== null) (por[n] = por[n] || []).push(v); });
  return { por, r };
}
const QUADRO = ['3 Imobiliária / Razão social: Horizonte Exemplo Ltda.', 'Intermediadora CNPJ nº [Número] | CRECI J-[Número]', '4 Corretor responsável',
  'Nome: Daniel Exemplo', 'CRECI nº 98765 | E-mail: daniel@example.com', '7 Comissão de [5]% ([cinco por cento]) sobre o valor da venda.', 'intermediação',
  'CORRETOR CAPTADOR', 'Nome: Daniel Exemplo', 'CRECI: 98765', 'E-mail: daniel@example.com'];

test('CRECI do corretor: quadro e assinatura no mesmo campo; o da imobiliária fica separado; números diferentes pedem escolha', () => {
  let { por, r } = finais(QUADRO.join('\n'));
  assert.deepEqual(por['CRECI DO CORRETOR'], ['98765', '98765']);
  assert.equal(r.variaveis.find((v) => v.nome === 'CRECI DO CORRETOR').vezes, 2);
  assert.ok(r.variaveis.some((v) => v.nome === 'CRECI DA IMOBILIÁRIA') && !por['CRECI DA IMOBILIÁRIA']);
  ({ por } = finais(QUADRO.join('\n').replace('CRECI: 98765', 'CRECI: 12345')));
  assert.deepEqual([...new Set(por['CRECI DO CORRETOR'])], ['98765', '12345']);   // dois valores: o js/11 manda para "Precisa de confirmação"
});

test('comissão com o título quebrado em duas linhas e razão social da imobiliária pelo rótulo', () => {
  const { por, r } = finais(QUADRO.join('\n')); const nomes = r.variaveis.map((v) => v.nome);
  assert.ok(nomes.includes('COMISSÃO DE INTERMEDIAÇÃO (%)') && nomes.includes('COMISSÃO DE INTERMEDIAÇÃO (%) (EXTENSO)'));
  assert.deepEqual(por['RAZÃO SOCIAL DA IMOBILIÁRIA'], ['Horizonte Exemplo Ltda']);
  const fixo = finais(['IMOBILIÁRIA (dados fixos)', 'Razão social: EMPRESA FIXA LTDA'].join('\n'));   // seção de dados fixos continua fixa
  assert.ok(!fixo.por['RAZÃO SOCIAL DA IMOBILIÁRIA'] && /Razão social: EMPRESA FIXA LTDA/.test(fixo.r.conteudo));
});

test('caixa ignorada ([ ] e [X]) antes de dois campos preenchidos não desloca os valores', () => {
  const { por, r } = finais(['4 Corretor responsável', '[ ] Captação exclusiva [X] Sem exclusividade', 'Nome: Daniel Exemplo',
    '[ ] Plantão CRECI nº 98765 | E-mail: daniel@example.com', 'CORRETOR CAPTADOR', '[ ] Nome: Daniel Exemplo', 'CRECI: 98765', 'E-mail: daniel@example.com'].join('\n'));
  assert.deepEqual(por['CRECI DO CORRETOR'], ['98765', '98765']);
  assert.deepEqual(por['E-MAIL DO CORRETOR'], ['daniel@example.com', 'daniel@example.com']);
  assert.deepEqual(por['NOME COMPLETO DO CORRETOR'], ['Daniel Exemplo', 'Daniel Exemplo']);
  assert.match(r.conteudo, /^\[ \] Plantão CRECI nº \[CRECI DO CORRETOR\] \| E-mail: \[E-MAIL DO CORRETOR\]$/m);
  assert.equal(r.caixas, 4);
});

// 22/12/2026 · SALVAR CONTRATO: modelo salvo pela tela v3 fica CADASTRADO e editar não muda o status
test('status CADASTRADO se mantém ao editar; os demais status seguem a regra de antes', () => {
  const a = js('3-armazenamento.js'); const tre = a.slice(a.indexOf('const faltaLigar'), a.indexOf('// grava o contrato novo'));
  const M = vm.createContext({ dadosAtuais: (c) => c.d }); vm.runInContext(tre + ';this.f = statusDepois;', M);
  const pendente = { escolhidas: ['CPF DO VENDEDOR'], vars: {}, canais: [] };            // variável ainda não ligada
  assert.equal(M.f({ status: 'CADASTRADO', d: pendente }, pendente), 'CADASTRADO');
  assert.equal(M.f({ status: 'RASCUNHO', d: pendente }, pendente), 'RASCUNHO');
  assert.equal(M.f({ status: 'PAUSADO', d: pendente }, pendente), 'PAUSADO');
  assert.equal(M.f(null, pendente), 'RASCUNHO');
});

// 22/12/2026 · importação sem nenhum campo: aviso no lugar da revisão e confirmação ao salvar
test('importação sem campos mostra o aviso; com campo no texto ou contrato digitado, não', () => {
  const s = js('11-site-v3.js'); const a = js('3-armazenamento.js');
  const tre = s.slice(s.indexOf('const cvImpZero'), s.indexOf('function cvAtualizarAvisoZero')) + s.match(/const CV_IMP_COLADO = .*/)[0];
  const M = vm.createContext({ esc: (t) => String(t).replace(/</g, '&lt;') });
  vm.runInContext(a.match(/const RX_VAR = .*/)[0] + '\n' + a.slice(a.indexOf('const varsDoTexto'), a.indexOf('const varConhecida')) + tre + '\n;this.sem = cvImpSemCampos; this.html = cvSemCamposHTML;', M);
  const r = (nome, conteudo, detectadas = {}) => ({ det: { detectadas, arquivo: { nome } }, dados: { conteudo } });
  assert.equal(M.sem(r('termo.pdf', 'Texto sem campos.')), true);
  assert.equal(M.sem(r('termo.pdf', 'Nome: [NOME DO CLIENTE]')), false);              // campo escrito depois
  assert.equal(M.sem(r('a.pdf', 'Nome: [NOME]', { NOME: {} })), false);
  assert.equal(M.sem({ det: null, dados: { conteudo: 'Digitado.' } }), false);         // sem importação: salva direto
  assert.match(M.html(r('termo.pdf', '')), /Nenhum campo encontrado em “termo\.pdf”[\s\S]*Word \(\.docx\)[\s\S]*ENVIAR OUTRO ARQUIVO/);
  assert.match(M.html(r('termo.docx', '')), /mesmo contrato em PDF/);
  assert.match(M.html(r('texto colado no campo 5', '')), /no texto colado[\s\S]*tente enviar o arquivo do contrato/);
  assert.ok(!M.html(r('<b>.pdf', '')).includes('<b>.pdf'));
});
