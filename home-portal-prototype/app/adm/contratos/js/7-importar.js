// ===== CADASTRO 3 · IMPORTAR CONTRATO FEITO FORA DO SISTEMA (tarefa v3 págs. 25–26 · opcional) =====
// 1 Escrever numa IA fora (ChatGPT, Claude, Gemini…) com as variáveis entre colchetes → 2 colar o texto ou enviar .txt / .docx
// → 3 variáveis encontradas: azul = conhecida e travada · vermelho = desconhecida, corrigir (com sugestão da mais parecida)
// → 4 PRÉVIA → 5 SALVAR COMO RASCUNHO, com código novo e origem IMPORTADA no histórico.
// Melhoria aprovada: limpar sozinho a formatação estranha da IA (asteriscos, títulos com #, espaços duplos) antes da prévia.
let IMP = null;
const importarMudou = () => !!(IMP && IMP.texto.trim());
function iniciarImportar() { IMP = { texto: '', arquivo: '', erro: '', lido: false }; S.view = { t: 'importar' }; salvarTela(); render(); window.scrollTo(0, 0); }
function impVarsHTML() {
  const nomes = varsDoTexto(IMP.texto);
  if (!IMP.lido) return '<div class="ct-lock">🔒 Lista automática · azul = conhecida e travada · vermelho = desconhecida, corrigir</div>';
  if (!nomes.length) return '<div class="ct-lock">Nenhuma variável entre colchetes no texto.</div>';
  return `<div class="ct-lock ct-imp-vars">${nomes.map((n) => { const ok = varConhecida(n); const p = ok ? '' : varParecida(n);
    return `<span class="ct-imp-v"><span class="var-chip ${ok ? '' : 'bad'}">[${esc(n)}]</span>${ok ? '' : p ? `<button class="lp-link" data-act="imp-trocar" data-v="${esc(n)}" data-p="${esc(p)}">trocar por [${esc(p)}]</button>` : '<small>não está no sistema · vai para o campo 9</small>'}</span>`; }).join('')}</div>`;
}
function importarHTML() {
  if (!IMP) IMP = { texto: '', arquivo: '', erro: '', lido: false };
  return `${cabecalho(trilha(1, 'Importar contrato'))}
  <main class="adm-pag estreita">
    <div class="pag-voltar">${voltarGrid()}</div>
    <div class="f-head"><h2>Importar contrato feito fora do sistema</h2><p>Cadastro 3 de 4 · contrato escrito numa IA fora do sistema · <b>opcional</b>.</p>
      <div class="aviso azulbox">Escreva o contrato na IA com as variáveis entre colchetes: <b>[nome]</b>, <b>[imovel]</b>, <b>[valor]</b>… Depois cole aqui ou envie o arquivo.</div></div>
    <div class="f-form">
      <div class="f-campo"><div class="f-rot"><label for="imp-texto">13. Colar o texto do contrato</label></div>
        <textarea id="imp-texto" class="inp ${IMP.texto ? 'ok' : 'vazio'} ct-area" rows="8" placeholder="Escreva aqui o texto do contrato...">${esc(IMP.texto)}</textarea>
        <div class="f-ajuda">${IMP.arquivo ? `📁 Arquivo lido: <b>${esc(IMP.arquivo)}</b> · ` : ''}Asteriscos, títulos com # e espaços duplos da IA são limpos sozinhos ao importar. <button class="lp-link" data-act="imp-exemplo">Colar um texto de exemplo feito numa IA</button></div></div>
      <div class="f-campo"><div class="f-rot">Botões de arquivo</div>
        <div class="ct-anexo"><button class="btn contorno" data-act="imp-ler">📥 IMPORTAR CONTRATO</button>
          <label class="btn contorno ct-file">📁 ENVIAR ARQUIVO .TXT<input type="file" id="imp-txt" accept=".txt,text/plain"></label>
          <label class="btn contorno ct-file">📁 ENVIAR ARQUIVO .DOCX<input type="file" id="imp-docx" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label></div>
        ${IMP.erro ? `<div class="erro" role="alert">${esc(IMP.erro)}</div>` : ''}</div>
      <div class="f-campo"><div class="f-rot">14. Variáveis encontradas</div>${impVarsHTML()}</div>
      <div class="f-campo"><div class="f-rot">15. Origem</div><div class="ct-lock">🔒 IMPORTADA (gravada no histórico)</div></div>
      <button class="btn-grande" data-act="imp-previa">👁️ PRÉVIA · 💾 SALVAR COMO RASCUNHO</button>
    </div>
  </main>`;
}
function impLer(texto, arquivo) {
  IMP.texto = limparIA(texto); IMP.arquivo = arquivo || IMP.arquivo; IMP.erro = IMP.texto ? '' : 'Cole o texto do contrato ou envie um arquivo .txt / .docx.'; IMP.lido = !!IMP.texto; render();
}
// dados do rascunho importado: o resto (módulo, quem recebe, anexo, canais) a ADM completa depois pelo EDITAR
function dadosImportados() {
  const linhas = IMP.texto.split('\n').map((l) => l.trim()).filter(Boolean);
  const titulo = (linhas.find((l) => !/^ol[áa]\b/i.test(l)) || linhas[0] || 'Contrato importado').replace(/[\[\]•]/g, '').slice(0, 60);
  const d = dadosVazios(); d.titulo = titulo; d.conteudo = IMP.texto;
  const todas = varsDoTexto(IMP.texto); d.escolhidas = todas.filter(varConhecida);
  d.fora = todas.filter((n) => !varConhecida(n)).map((n) => `[${n}] = `).join('\n');
  d.escolhidas.forEach((n) => { d.vars[n] = varPadrao(n); });
  return d;
}
function impPrevia() {
  if (!IMP.texto.trim()) { IMP.erro = 'Cole o texto do contrato ou envie um arquivo .txt / .docx.'; render(); return; }
  IMP.lido = true; const d = dadosImportados(); S.pop = { t: 'previa', imp: true };
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Prévia do contrato importado">
    <div class="pop-top"><div><small>PRÉVIA · CONTRATO IMPORTADO</small><b>${esc(proximoCodigo())} · ${esc(d.titulo)}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo"><div class="aviso azulbox">Ao salvar, fica como <b>RASCUNHO</b>, com o código ${esc(proximoCodigo())} e a origem <b>IMPORTADA</b>. Módulo, quem recebe, anexo e canais você completa depois pelo <b>EDITAR</b>.</div>${previaContrato(d, proximoCodigo())}${LEGENDA_PREVIA}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Voltar e corrigir</button><button class="btn azul" data-act="imp-salvar">💾 SALVAR COMO RASCUNHO</button></div></div>`);
}
function impSalvar() {
  const c = gravarContrato({ dados: dadosImportados(), origem: 'IMPORTADO' });
  IMP = null; fecharModal(); S.destaque = c.cod; S.view = { t: 'grid' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`Contrato ${c.cod} salvo como RASCUNHO · origem IMPORTADA.`);
}
document.addEventListener('input', (ev) => { if (ev.target.id === 'imp-texto' && IMP) { IMP.texto = ev.target.value; IMP.lido = false; ev.target.classList.toggle('ok', !!IMP.texto); } });
document.addEventListener('change', async (ev) => {
  const el = ev.target; if ((el.id !== 'imp-txt' && el.id !== 'imp-docx') || !IMP) return;
  const f = el.files && el.files[0]; if (!f) return;
  try { const t = await lerArquivo(f); if (!t.trim()) throw new Error('o arquivo está vazio'); impLer(t, f.name); toast('Arquivo lido: confira as variáveis encontradas.'); }
  catch (e) { IMP.erro = 'Não foi possível ler o arquivo: ' + e.message + '.'; render(); }
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'imp-exemplo') { IMP.texto = EXEMPLO_IA; IMP.lido = false; IMP.arquivo = ''; render(); toast('Texto de exemplo colado (com a formatação da IA). Clique em IMPORTAR CONTRATO.'); }
  if (a === 'imp-ler') { impLer(IMP.texto); if (IMP.lido) toast('Texto importado e limpo: confira as variáveis.'); }
  if (a === 'imp-trocar') { IMP.texto = IMP.texto.split('[' + el.dataset.v + ']').join('[' + el.dataset.p + ']'); render(); toast(`[${el.dataset.v}] trocada por [${el.dataset.p}].`); }
  if (a === 'imp-previa') impPrevia();
  if (a === 'imp-salvar') impSalvar();
});
