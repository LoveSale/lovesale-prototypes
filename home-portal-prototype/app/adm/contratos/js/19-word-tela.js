/* Contratos Digitáveis · tela do Word que vira PDF (23/12/2026): guarda o PDF montado e mostra o resultado da conferência.
   A leitura está em js/17-word-ler.js e a montagem em js/18-word-pdf.js. */

async function cvWordImportar(f) {
  const buf = await f.arrayBuffer();
  let w;
  try {
    const x = await fetch('arquivos/padrao/logo-love-sale.png');
    if (!x.ok) throw new Error('não foi possível carregar o logo');
    w = await cvWordParaPdf(buf, new Uint8Array(await x.arrayBuffer()));
  } catch (e) { // o leitor simples continua valendo: o contrato entra em texto, com o motivo na tela
    w = { texto: await cvLerDocx(buf), motivo: e.message, avisos: {}, bordas: [], leitorSimples: true };
  }
  const word = { motivo: w.motivo || '', conta: w.conta || null, avisos: w.avisos, bordas: w.bordas.length, simples: !!w.leitorSimples };
  let pdf;
  if (w.bytes) {
    try {
      pdf = await cvGuardarPdf(new Blob([w.bytes], { type: 'application/pdf' }));
    } catch (e) {
      word.motivo = 'este navegador não deixou guardar o arquivo';
    }
  }
  return { texto: w.texto, arquivo: { ...(pdf ? { pdf } : {}), word } };
}

function cvWordHTML(r) {
  const w = r.det && r.det.arquivo && r.det.arquivo.word;
  if (!w) return '';
  const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  if (!r.det.arquivo.pdf) {
    return `<section class="cv-aviso-zero" role="alert"><span class="cv-aviso-zero-i" aria-hidden="true">⚠️</span><div>
      <h3>Este Word não virou PDF</h3>
      <p>Motivo: o arquivo ${esc(w.motivo)}.</p>
      <p>O contrato entrou só como texto${w.simples ? '. <b>Confira se a numeração das cláusulas e todos os trechos estão aqui</b>' : ''}. Para manter o visual, abra o arquivo no Word, use <b>Salvar como PDF</b> e envie o PDF.</p></div></section>`;
  }
  const a = w.avisos || {};
  const obs = [
    a.imagens ? `${qtd(a.imagens, 'imagem do Word não entrou', 'imagens do Word não entraram')} no PDF.` : '',
    a.logo ? 'A imagem do cabeçalho do Word deu lugar ao logo da Love Sale.' : '',
    a.revisao ? 'O Word tem alterações controladas: entrou o texto com as alterações aceitas.' : '',
    a.oculto ? 'O Word tem texto oculto, que não entrou no PDF.' : '',
    w.bordas ? 'O texto do cabeçalho e do rodapé do Word ficou no rodapé do PDF.' : ''
  ].filter(Boolean);
  const c = w.conta;
  return `<section class="cv-troca" role="status" aria-label="Word transformado em PDF">
    <h3>✔ O Word virou PDF no padrão Love Sale</h3>
    <p>O sistema comparou o PDF com o Word e <b>todo o texto está nele</b>: ${qtd(c.paragrafos, 'parágrafo', 'parágrafos')}, ${qtd(c.tabelas, 'tabela', 'tabelas')} e ${qtd(Object.keys(r.det.detectadas).length, 'campo', 'campos')}, em ${qtd(c.paginas, 'página', 'páginas')}.</p>
    ${obs.length ? `<p><b>Atenção:</b></p><ul class="cv-lista">${obs.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
    <p class="cv-mini">Mudou só o visual. Confira em PRÉ-VISUALIZAR antes de salvar.</p></section>`;
}
