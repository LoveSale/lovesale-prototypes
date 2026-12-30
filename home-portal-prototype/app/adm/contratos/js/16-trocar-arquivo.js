/* Contratos Digitáveis · EDITAR CONTEÚDO: trocar o arquivo do contrato (23/12/2026).
   O número, o histórico e os valores dos campos com o mesmo nome continuam. A versão anterior fica no Histórico, com o arquivo dela.
   Com assinatura pendente, o arquivo não troca: as partes estão assinando o texto atual. Depois que todos assinam, a troca é
   liberada (24/12/2026) e cria uma versão nova, Não enviada; a assinada fica no Histórico com o PDF, os valores e a assinatura. */

// nome do arquivo em uso; contrato sem arquivo (exemplos escritos no sistema) devolve vazio
function cvArquivoAtual(d) {
  const pdf = cvPdfDe(d);
  const nome = pdf ? pdf.arquivo : (d.anexo && d.anexo.nome) || '';
  return nome.replace(/^\d+-/, '');
}

// envio com assinatura pendente: enquanto existir, o arquivo não troca
function cvEnviadoAssinatura(cod) {
  const reg = DB.cv && DB.cv.assin && DB.cv.assin[cod];
  return reg && !reg.cancelado && !cvRegAssinado(reg) ? reg : null;
}
const cvMesmoArquivo = (a, b) => a.conteudo === b.conteudo && JSON.stringify(cvPdfDe(a)) === JSON.stringify(cvPdfDe(b));

// valores já salvos entram nos campos de mesmo nome do arquivo novo; quando os dois têm valor, fica o salvo
function cvManterValores(det, salvos) {
  const valores = { ...det.valores };
  const diferentes = [];
  Object.keys(det.detectadas).forEach((n) => {
    const salvo = String(salvos[n] || '').trim();
    if (!salvo) return;
    if (valores[n] && String(valores[n]).trim() !== salvo) diferentes.push(n);
    valores[n] = salvos[n];
  });
  return { valores, diferentes };
}

// dados da versão nova: o que é do contrato continua; o que é do arquivo vem do arquivo novo
function cvDadosTrocados(atual, r) {
  const dados = {
    ...atual,
    conteudo: r.dados.conteudo,
    detectadas: r.det.detectadas,
    ignoradas: r.det.ignoradas,
    original: r.det.original,
    anexo: r.det.arquivo
  };
  delete dados.planilha; // o vínculo com o PDF da planilha é do arquivo anterior e continua na versão dele
  return dados;
}

// comparação entre os campos do contrato salvo e os do arquivo novo
function cvComparaCampos(antes, depois, salvos) {
  const a = cvVarsDe(antes);
  const b = cvVarsDe(depois);
  const saem = a.filter((n) => !b.includes(n));
  return {
    ficam: a.filter((n) => b.includes(n)),
    entram: b.filter((n) => !a.includes(n)),
    saem,
    saemComValor: saem.filter((n) => String(salvos[n] || '').trim()),
    textoIgual: antes.conteudo === depois.conteudo
  };
}

function cvTrocaResumoHTML(r) {
  const atual = dadosAtuais(ctrPorCod(r.cod));
  const salvos = cvValores(r.cod);
  const c = cvComparaCampos(atual, cvDadosTrocados(atual, r), salvos);
  const nomes = (lista) => lista.map((n) => `<li>${esc(cvRotuloClaro(n, lista))}${c.saemComValor.includes(n) ? ' <b>· estava preenchido</b>' : ''}</li>`).join('');
  const grupo = (titulo, lista, texto) => (lista.length ? `<details class="cv-troca-g"${titulo === 'Saem' ? ' open' : ''}>
      <summary><b>${titulo} · ${lista.length}</b> ${texto}</summary><ul class="cv-lista">${nomes(lista)}</ul></details>` : '');
  const outros = r.det.diferentes || [];
  return `<section class="cv-troca" aria-label="O que muda com o arquivo novo">
    <h3>O que muda com o arquivo novo</h3>
    ${c.textoIgual ? '<p><b>O texto é igual ao do contrato atual.</b> Confira se este é o arquivo certo.</p>' : ''}
    ${grupo('Continuam', c.ficam, 'campos com o mesmo nome; o que já estava preenchido foi mantido')}
    ${grupo('Entram', c.entram, 'campos novos, para preencher em Variáveis')}
    ${grupo('Saem', c.saem, 'campos que não existem no arquivo novo')}
    ${outros.length ? `<p>O arquivo novo traz outro valor em: <b>${outros.map((n) => esc(cvRotuloClaro(n, outros))).join(', ')}</b>. Ficou o valor que já estava salvo.</p>` : ''}
    <p class="cv-mini">Nada muda antes de salvar. O contrato continua com o nº ${esc(r.cod)}, e a versão atual fica no Histórico.</p></section>`;
}

function cvTrocaHTML(r) {
  const atual = cvArquivoAtual(dadosAtuais(ctrPorCod(r.cod)));
  const enviado = cvEnviadoAssinatura(r.cod);
  const rotulo = `<span aria-hidden="true">📁</span> TROCAR ARQUIVO${cvEnvioEncerrado(r.cod) ? ' E CRIAR NOVA VERSÃO' : ''}`;
  const botao = enviado
    ? `<button type="button" class="btn navy" data-act="cv-troca-bloq" data-cod="${esc(r.cod)}">${rotulo}</button>`
    : `<label class="btn navy ct-file">${rotulo}<input type="file" id="cv-imp-arq" data-cvimp="arquivo" accept="${CV_IMP_ACEITA}" aria-describedby="cv-imp-aceita"></label>`;
  const desfazer = r.det
    ? '<button type="button" class="btn contorno cv-imp-limpar" data-act="cv-imp-limpar"><span aria-hidden="true">↺</span> MANTER O ARQUIVO ATUAL</button>'
    : '';
  const erro = r.erros.imp ? `<div class="erro cv-imp-erro" role="alert">${esc(r.erros.imp)}</div>` : '';
  return `<div class="f-campo cv-imp"><span class="f-rot">5. Arquivo do contrato</span>
    <span class="cv-mini cv-imp-res-arq">Atual: <b>${esc(atual || 'texto escrito no sistema, sem arquivo')}</b></span>
    <div class="cv-imp-bts"><span class="cv-imp-arq">${botao}
      <small class="cv-imp-aceita" id="cv-imp-aceita">Aceita PDF, Word (.docx) e TXT</small></span><button type="button" class="btn azul" data-act="cv-editar-trechos">Editar texto do contrato</button>${desfazer}</div>
    ${cveAvisoRascunho(r)}
    ${r.det ? `<span class="cv-mini cv-imp-res-arq" id="cv-imp-res">Novo: ${cvImpResumo(r)}</span>` : ''}
    ${erro}
    ${cvWordHTML(r)}
    ${r.det ? cvTrocaResumoHTML(r) : ''}
    <div id="cv-imp-rev">${cvRevisaoHTML(r)}</div></div>`;
}

function cvTrocaBloqueada(cod, editando) {
  const reg = cvEnviadoAssinatura(cod);
  if (!reg) return;
  modal('Este contrato já foi para assinatura', `<p class="mp">O contrato <b>${esc(cod)}</b> foi enviado para assinatura em ${esc(reg.em)}.</p>
    <p class="mp">${editando ? 'Editar o texto agora mudaria o que as partes estão assinando. Por isso, o texto só pode ser editado' : 'Trocar o arquivo agora mudaria o texto que as partes estão assinando. Por isso, o arquivo só pode ser trocado'} depois que todos assinarem ou o envio for cancelado.</p>`,
  [{ n: 'Ver assinatura', cls: 'contorno', fn: () => { setTimeout(() => cvIr('s-ass', cod), 0); } }], 'Entendi');
}
