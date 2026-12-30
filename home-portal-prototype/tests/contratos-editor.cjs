// Executar com o servidor local do protótipo e Chrome instalado.
const { chromium } = require('playwright');
const fs = require('node:fs');
const pasta = '../../prints-editar-texto/';
fs.mkdirSync(pasta, { recursive: true });
(async () => {
  const navegador = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await navegador.newPage();
    await p.goto((process.env.PORTAL || 'http://127.0.0.1:8287') + '/app/adm/contratos/');
    const resultados = [];
    for (let n = 25; n; n--) {
      const cod = String(n).padStart(4, '0');
      try {
        const linha = await p.evaluate(async cod => {
          const d = dadosAtuais(ctrPorCod(cod));
          const valores = { ...cvValoresAtuais(cod) };
          for (const n of cvVarsDe(d)) {
            if (valores[n]) continue;
            const tipo = cvTipoValor(n, d.conteudo);
            valores[n] = cvEhEmail(n) ? 'teste@example.invalid' : tipo === 'dinheiro' ? '320.000,00' : tipo ? 'N/A' : 'Demo';
          }
          const base = await cveLer(d);
          const i = base.blocos.findIndex(b => b.tipo === 'texto' && b.txt.length > 45 && /^[^\[]*[a-z]{4}/.test(b.txt));
          if (i < 0) throw new Error('Sem parágrafo para o teste');
          const casos = [];
          for (const tipo of ['palavra', 'longo', 'incluir', 'apagar']) {
            const lista = copia(base.blocos);
            const b = lista[i];
            if (tipo === 'palavra') b.txt = b.txt.replace(/[a-z]{4,}/, 'modeloTeste');
            if (tipo === 'longo') b.txt += ' Condição fictícia de teste para o imóvel.'.repeat(35) + ' FimTeste.';
            if (tipo === 'incluir') lista.splice(i + 1, 0, { novo: true, tipo: 'texto', txt: 'InclusaoTeste com [CAMPO NOVO].' });
            if (tipo === 'apagar') b.apagado = true;
            try {
              const r = await cveGerar(base, lista, valores);
              const ausentes = varsDoTexto(d.conteudo).filter(n => !varsDoTexto(r.conteudo).includes(n) && !(tipo === 'apagar' && b.txt.includes('[' + n + ']')));
              if (ausentes.length) throw new Error('Variáveis ausentes ' + ausentes.join(', '));
              if (tipo === 'incluir' && !r.detectadas['CAMPO NOVO']) throw new Error('Campo novo ausente');
              const pdf = await cvpAbrir(new Uint8Array(r.pronto).slice().buffer);
              let texto = '';
              for (const ref of pdf.paginas) texto += (await cvpLerPagina(pdf, ref)).glifos.map(g => g.ch).join('');
              if (tipo === 'longo') {
                const antes = base.doc ? (await cvePreencher(await cvPdfBytes(cvPdfDe(d)), d, cvComExtenso(d.conteudo, valores))).bytes :
                  (await cvPdfDoTexto(d.conteudo, cvComExtenso(d.conteudo, valores))).b;
                window.amostras = [antes, r.pronto];
              }
              const busca = { palavra: 'modeloTeste', longo: 'FimTeste', incluir: 'InclusaoTeste' }[tipo];
              if (!texto || (busca && !cveJunta(texto).includes(busca))) throw new Error('Faltou ' + busca);
              if (tipo === 'apagar' && r.conteudo.includes(b.txt)) throw new Error('O trecho apagado continua.');
              casos.push([tipo, pdf.paginas.length, r.montado || r.remontado || r.visual.join('+'), r.mudou?.length, !!(r.montado || r.remontado)]);
            } catch (e) {
              casos.push([tipo, 'erro', e.message]);
            }
          }
          return { cod, paginas: base.doc?.pags.length, valores: Object.keys(cvCheios(valores)).length, casos };
        }, cod);
        if (process.env.PAGINAS && linha.casos[1][1] !== 'erro') {
          const imagens = await p.evaluate(async () => {
            const { lib, pasta } = await cvLeitorPdf();
            const imagens = [];
            for (const [k, dados] of window.amostras.entries()) {
              const tarefa = lib.getDocument({ data: new Uint8Array(dados).slice(), standardFontDataUrl: pasta + 'standard_fonts/' });
              const doc = await tarefa.promise;
              for (let i = 1; i <= doc.numPages; i++) {
                const pg = await doc.getPage(i);
                const canvas = document.createElement('canvas');
                const viewport = pg.getViewport({ scale: 1.3 });
                Object.assign(canvas, { width: viewport.width, height: viewport.height });
                await pg.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
                imagens.push([k ? 'depois' : 'antes', i, canvas.toDataURL().split(',')[1]]);
              }
              await tarefa.destroy();
            }
            return imagens;
          });
          fs.mkdirSync(pasta + 'paragrafo-longo', { recursive: true });
          for (const [k, i, imagem] of imagens) {
            fs.writeFileSync(pasta + 'paragrafo-longo/' + cod + '-' + k + '-' + i + '.png', Buffer.from(imagem, 'base64'));
          }
        }
        resultados.push(linha);
        console.log(JSON.stringify(linha));
      } catch (e) {
        resultados.push({ cod, erro: e.message });
        console.log(cod, e.message);
      }
      fs.writeFileSync(pasta + 'resultados.json', JSON.stringify(resultados, null, 2));
    }
    if (resultados.some(r => r.erro || r.casos.some(c => c[1] === 'erro'))) process.exitCode = 1;
  } finally {
    await navegador.close();
  }
})();