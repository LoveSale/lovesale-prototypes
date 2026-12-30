/* Contratos Digitáveis · varredura completa do editor de texto (uns seis minutos; não entra no npm test):
     npm run varredura:contratos            os seis contratos, todas as posições, texto curto e longo
     npm run varredura:contratos -- 0025    só um contrato
   Confere em cada posição: PDF guardado, PDF com valores, reaberto e os trechos vizinhos. SAIDA=<arquivo> grava o detalhe em JSON. */
const fs = require('node:fs');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { carregar, CONTRATOS, CURTO, LONGO } = require('./contratos-editor-apoio.cjs');

if (isMainThread) {
  const cods = process.argv.slice(2).length ? process.argv.slice(2) : CONTRATOS;
  const nucleos = Math.max(1, Math.min(10, require('node:os').availableParallelism() - 2));
  const tudo = {};
  (async () => {
    const w = carregar();
    const fila = [];
    for (const cod of cods) for (const qual of ['curto', 'longo']) {
      tudo[cod + ' ' + qual] = [];
      const { alvos } = await w.provaBase(cod);
      for (let k = 0; k < alvos.length; k += 6) fila.push({ cod, qual, posicoes: [...alvos.slice(k, k + 6)] });
    }
    await Promise.all(Array.from({ length: nucleos }, () => new Promise((ok, erro) => {
      const t = new Worker(__filename);
      const pedir = () => { const f = fila.shift(); if (f) t.postMessage(f); else t.terminate().then(ok); };
      t.on('message', ({ cod, qual, out }) => { tudo[cod + ' ' + qual].push(...out); pedir(); });
      t.once('error', erro);
      pedir();
    })));
    let ruins = 0;
    Object.keys(tudo).forEach((k) => {
      const l = tudo[k].sort((a, b) => a.i - b.i);
      const n = (e) => l.filter((x) => x.erros.includes(e)).length;
      ruins += l.filter((x) => x.erros.length).length;
      console.log(`${k}: ${l.length} posições · guardado ${n('guardado')} · PDF com valores ${n('pdf')} · reaberto ${n('reaberto')} · vizinhos ${n('vizinhos')} · falhou ${n('falhou')} · remontado ${l.filter((x) => x.refeito).length}`);
    });
    console.log(ruins ? `${ruins} casos com problema` : 'Nenhum problema');
    if (process.env.SAIDA) fs.writeFileSync(process.env.SAIDA, JSON.stringify(tudo, null, 1));
    process.exitCode = ruins ? 1 : 0;
  })();
} else {
  const w = carregar();
  parentPort.on('message', async ({ cod, qual, posicoes }) => {
    const out = [];
    for (const i of posicoes) {
      try { const { erros, refeito, motivo } = await w.provaIncluir(cod, i, qual === 'curto' ? CURTO : LONGO); out.push({ i, erros: [...erros], refeito, motivo }); } catch (e) { out.push({ i, erros: ['falhou'], falhou: e.message }); }
    }
    parentPort.postMessage({ cod, qual, out });
  });
}
