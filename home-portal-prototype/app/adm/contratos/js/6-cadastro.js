// ===== CADASTRO 2 · NOVO CONTRATO (campos 3 a 12) e CADASTRO 4 · VARIÁVEIS DO CONTRATO (campos 16 a 20) · tarefa v3 págs. 22–24 e 27–28 =====
// Fluxo: 1 · Cadastro → (👁️ VISUALIZAR CONTRATO a qualquer momento · 💾 SALVAR COMO RASCUNHO) → 2 · Prévia e salvar → Cadastro 4 · Variáveis.
// O rascunho em andamento fica salvo neste navegador a cada campo (volta igual depois de recarregar ou ir ao Menu ADM).
const dadosVazios = () => ({ modulo: '', titulo: '', feito_por: ADM_NOME, destinatarios: [], anexo: null, escolhidas: [], fora: '', conteudo: '', canais: ['whatsapp'], link: { sim: false, id: '' }, vars: {}, obs: '' });
function novoRasc(modo, extra) { const r = { modo, passo: 'cadastro', erros: {}, erro: '', salvoEm: '', anexoTexto: '', ...extra }; r.inicial = JSON.stringify(r.dados); return r; }
function iniciarNova() { S.rasc = novoRasc('nova', { dados: dadosVazios() }); S.view = { t: 'form' }; salvarTela(); render(); window.scrollTo(0, 0); }
function iniciarEdicao(cod) {
  const c = ctrPorCod(cod); if (!c) return;
  S.rasc = novoRasc('editar', { cod, dados: copia(dadosAtuais(c)) }); S.view = { t: 'form' }; salvarTela(); render(); window.scrollTo(0, 0);
}
// ↩ VOLTAR À VERSÃO ANTERIOR (com senha master): cria uma versão nova igual à escolhida; nada é apagado
function iniciarRestaurar(cod, versao) {
  const c = ctrPorCod(cod); const v = c && c.versoes.find((x) => String(x.versao) === String(versao)); if (!v) return;
  // voltar a uma versão com outro arquivo é uma troca de arquivo: segue a mesma trava
  const travada = () => cvEnviadoAssinatura(cod) && !cvMesmoArquivo(v.dados, dadosAtuais(c));
  if (travada()) { cvTrocaBloqueada(cod); return; }
  modal(`Voltar o contrato ${cod} para a versão ${versao}?`, `<p class="mp">Será criada a <b>versão ${versaoAtual(c).versao + 1}</b>, igual à versão ${versao}. A versão atual (v${versaoAtual(c).versao}) continua no Histórico.</p>${previaContrato(v.dados, cod)}`,
    [{ n: 'Sim, voltar à versão ' + versao, cls: 'azul', fn: () => { if (travada()) { setTimeout(() => cvTrocaBloqueada(cod), 0); return; } gravarContrato({ cod, dados: copia(v.dados), motivo: 'Voltou para a versão ' + versao }); S.view = { t: 'hist', cod }; salvarTela(); setTimeout(() => toast(`Contrato ${cod}: versão nova igual à v${versao}.`), 0); } }]);
}
const formMudou = () => !!(S.rasc && JSON.stringify(S.rasc.dados) !== S.rasc.inicial);
const codDoRasc = () => (S.rasc.cod ? S.rasc.cod : proximoCodigo());
function autoSalvar() { if (!S.rasc) return; S.rasc.salvoEm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); salvarTela(); const el = document.getElementById('rasc-salvo'); if (el) el.textContent = '✓ Rascunho salvo neste navegador às ' + S.rasc.salvoEm; }
function erroDe(c) { const e = S.rasc.erros[c]; return e ? `<div class="erro">${esc(e)}</div>` : ''; }
function trocar(id, html) { const el = document.getElementById(id); if (el) el.outerHTML = html; }

// variáveis do texto, na sequência do contrato: conhecidas (campo 8, para clicar) e desconhecidas (campo 9)
const varsConteudo = (d) => varsDoTexto(d.conteudo);
function sincronizarEscolhidas(d) {
  const no = varsConteudo(d);
  d.escolhidas = (d.escolhidas || []).filter((n) => no.includes(n) && varConhecida(n));
  Object.keys(d.vars || {}).forEach((n) => { if (!d.escolhidas.includes(n)) delete d.vars[n]; });
  d.escolhidas.forEach((n) => { if (!d.vars[n]) d.vars[n] = varPadrao(n); });
}

// ---------- HTML ----------
function passosHTML() {
  const p = S.rasc.passo; const ordem = ['cadastro', 'previa'];
  const nomes = { cadastro: '1 · Cadastro do contrato', previa: '2 · Prévia e salvar', vars: '3 · Variáveis (cadastro 4)' };
  return `<ol class="passos-f">${[...ordem, 'vars'].map((k, i) => `<li class="${k === p ? 'on' : ordem.indexOf(p) > i ? 'ok' : ''}">${nomes[k]}</li>`).join('')}</ol>`;
}
function campoDestHTML() {
  const sel = S.rasc.dados.destinatarios; const extras = sel.filter((x) => !DESTINATARIOS.includes(x));
  const item = (x) => { const on = sel.includes(x); return `<button class="opc dest-opc ${on ? 'on' : ''}" data-act="dest" data-v="${esc(x)}" role="checkbox" aria-checked="${on}"><i></i><span>${esc(x)}</span></button>`; };
  return `<div class="f-campo ${S.rasc.erros.destinatarios ? 'tem-erro' : ''}" id="campo-dest"><div class="f-rot" id="rot-dest">6. Quem recebe o contrato? <span class="ast">*</span> <span class="f-rot-extra">(pode marcar mais de um)</span></div>
    <div class="dest-grade" role="group" aria-labelledby="rot-dest"><div class="opc-l dest-linha dest-principais">${DEST_PRINCIPAIS.map(item).join('')}</div><div class="opc-l dest-linha dest-demais">${[...DEST_DEMAIS, ...extras].map(item).join('')}</div></div>
    <div class="f-ajuda">${sel.length ? `${sel.length} marcado(s): ${esc(sel.join(', '))}` : 'Nenhum tipo marcado ainda.'} · [destinatarios]</div>${erroDe('destinatarios')}</div>`;
}
function campoAnexoHTML() {
  const d = S.rasc.dados; const a = d.anexo;
  return `<div class="f-campo ${S.rasc.erros.anexo ? 'tem-erro' : ''}" id="campo-anexo"><div class="f-rot">7. Anexar contrato aqui <span class="ast">*</span></div>
    <div class="ct-anexo">
      <label class="btn navy ct-file">📎 ANEXAR CONTRATO AQUI<input type="file" id="ct-anexo" accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>
      <button class="btn contorno" data-act="anexo-ficticio">📄 Usar o contrato fictício de exemplo</button>
      ${a ? `<span class="ct-anexo-ok">✓ <b>${esc(a.nome)}</b> · ${Math.max(1, Math.round((a.tamanho || 0) / 1024))} KB · lido pelo sistema</span>` : ''}
    </div>
    ${S.rasc.anexoTexto ? `<div class="aviso azulbox">O conteúdo (campo 10) já tinha texto, então foi mantido. <button class="lp-link" data-act="anexo-usar-texto">Usar o texto do anexo no conteúdo</button></div>` : ''}
    <div class="f-ajuda">Arquivo do contrato que será assinado: <b>.txt</b> ou <b>.docx</b> · <b>leitura real do arquivo</b>, feita aqui no navegador: o texto do anexo vai para o campo 10 e a prévia usa esse texto. Nada é enviado nem emitido. Para testar, baixe o contrato fictício: <a href="arquivos/contrato-ficticio-intermediacao.docx" download>.docx</a> · <a href="arquivos/contrato-ficticio-intermediacao.txt" download>.txt</a>. PDF com texto: a definir com o Armando (melhoria "aguardando sua resposta").</div>${erroDe('anexo')}</div>`;
}
function campoEscolhaHTML() {
  const d = S.rasc.dados; const todas = varsConteudo(d); const conhecidas = todas.filter(varConhecida); const fora = todas.filter((n) => !varConhecida(n));
  return `<div class="f-campo ${S.rasc.erros.escolhidas ? 'tem-erro' : ''}" id="campo-escolha"><div class="f-rot" id="rot-esc">8. Escolher as variáveis deste contrato <span class="ast">*</span> <span class="f-rot-extra">(na sequência do contrato · clique para marcar)</span></div>
    ${conhecidas.length ? `<div class="opc-l ct-vars" role="group" aria-labelledby="rot-esc">${conhecidas.map((n) => { const on = d.escolhidas.includes(n); const v = varPadrao(n); return `<button class="opc ct-var-opc ${on ? 'on' : ''}" data-act="esc-var" data-v="${esc(n)}" role="checkbox" aria-checked="${on}" title="${esc(v.origem + (v.detalhe ? ' · ' + v.detalhe : '') + ' · ex.: ' + v.exemplo)}"><i></i>[${esc(n)}]</button>`; }).join('')}</div>
      <div class="f-ajuda">${d.escolhidas.length} de ${conhecidas.length} escolhida(s). A escolhida é preenchida pelo sistema; a não escolhida fica em branco no contrato. <button class="lp-link" data-act="esc-todas">Marcar todas</button> · [variaveis_contrato]</div>${exemplosHTML(d)}`
      : '<div class="f-ajuda">Anexe o contrato (campo 7) ou escreva o conteúdo com variáveis entre colchetes: o sistema mostra aqui as variáveis para clicar.</div>'}
    ${fora.length ? `<div class="var-aviso" role="status">⚠ Não estão no sistema: ${fora.map((n) => { const p = varParecida(n); return `<b class="var-chip bad">[${esc(n)}]</b>${p ? ` <button class="lp-link" data-act="var-trocar" data-v="${esc(n)}" data-p="${esc(p)}">trocar por [${esc(p)}]</button>` : ''}`; }).join(' · ')}. Preencha no campo 9.</div>` : ''}
    ${erroDe('escolhidas')}</div>`;
}
// valores de exemplo das escolhidas: entram no lugar do marcador na prévia (no envio real viriam do cadastro da pessoa)
function exemplosHTML(d) {
  if (!d.escolhidas.length) return '';
  return `<div class="ct-exemplos" role="group" aria-label="Valores de exemplo para a prévia"><div class="ct-ex-tit">Valores de exemplo para a prévia <small>(no envio real, o sistema preenche com os dados de quem recebe)</small></div>
    ${d.escolhidas.map((n) => { const v = d.vars[n] || varPadrao(n); return `<label class="ct-ex"><span>[${esc(n)}]</span><input class="inp ${v.exemplo ? 'ok' : 'vazio'}" data-ex="${esc(n)}" value="${esc(v.exemplo || '')}" maxlength="120" placeholder="valor de exemplo"></label>`; }).join('')}</div>`;
}
function campoForaHTML() {
  const d = S.rasc.dados;
  return `<div class="f-campo" id="campo-fora"><div class="f-rot"><label for="ct-fora">9. Variáveis que não estão no sistema</label></div>
    <textarea id="ct-fora" class="inp ok ct-area" data-f="fora" rows="2" placeholder="Campo aberto para digitação do usuário · ex.: [prazo_exclusividade] = 90 dias">${esc(d.fora)}</textarea>
    <div class="f-ajuda">Uma por linha, no formato <b>[nome] = valor</b>. O valor digitado aparece em verde na prévia.</div></div>`;
}
function campoConteudoHTML() {
  const d = S.rasc.dados; const n = String(d.conteudo || '').length;
  return `<div class="f-campo ${S.rasc.erros.conteudo ? 'tem-erro' : ''}" id="campo-conteudo"><div class="f-rot"><label for="ct-conteudo">10. Qual o conteúdo?</label> <span class="ast">*</span></div>
    <textarea id="ct-conteudo" class="inp ${d.conteudo ? 'ok' : 'vazio'} ct-area ct-conteudo" data-f="conteudo" rows="12" placeholder="Caixa aberta para o texto, com as variáveis entre colchetes · ex.: Olá, [nome_cliente]!" spellcheck="true">${esc(d.conteudo)}</textarea>
    <div id="ct-vars-texto">${varsTextoHTML()}</div>
    ${S._lista ? listaVarsHTML() : ''}
    <div class="f-ajuda">A 1ª linha aparece em destaque ao lado do logo (ex.: Olá, [nome_cliente]!). Digite <b>[</b> ou use <b>+ INSERIR</b> para escolher a variável sem digitar o nome. <span id="ct-cont">${n} caracteres</span> · [conteudo_contrato]</div>${erroDe('conteudo')}</div>`;
}
function varsTextoHTML() {
  const usadas = varsConteudo(S.rasc.dados);
  return `<div class="vars-l"><b>Variáveis no texto:</b>${usadas.map((n) => `<span class="var-chip ${varConhecida(n) ? '' : 'bad'}">[${esc(n)}]</span>`).join('') || '<span class="ct-mini">nenhuma ainda</span>'}<button class="var-bt mais" data-act="var-lista" aria-expanded="${!!S._lista}">+ INSERIR</button></div>`;
}
function listaVarsHTML() {
  const f = (S._filtro || '').toLowerCase();
  const nomes = todasVariaveis().filter((n) => !f || n.includes(f) || varPadrao(n).exemplo.toLowerCase().includes(f));
  return `<div class="var-lista" id="var-lista"><div class="vl-top"><input class="inp ok" id="var-filtro" placeholder="Procurar variável…" value="${esc(S._filtro || '')}" autocomplete="off" aria-label="Procurar variável"><button class="x" data-act="var-lista" aria-label="Fechar lista">✕</button></div>
    <div class="vl-itens">${nomes.map((n) => { const v = varPadrao(n); return `<button data-act="var-inserir" data-v="${esc(n)}"><b>[${esc(n)}]</b><span>${esc(v.origem)}${v.detalhe ? ' · ' + esc(v.detalhe) : ''}${v.exemplo ? ' · ex.: ' + esc(v.exemplo) : ''}</span></button>`; }).join('') || '<p class="ct-mini">Nenhuma variável encontrada.</p>'}</div></div>`;
}
function campoCanaisHTML() {
  const d = S.rasc.dados;
  return `<div class="f-campo ${S.rasc.erros.canais ? 'tem-erro' : ''}" id="campo-canais"><div class="f-rot" id="rot-canais">11. Enviar por <span class="ast">*</span></div>
    <div class="opc-l" role="group" aria-labelledby="rot-canais">${Object.keys(CANAIS).map((k) => `<button class="opc ${d.canais.includes(k) ? 'on' : ''}" data-act="canal" data-v="${k}" role="checkbox" aria-checked="${d.canais.includes(k)}"><i></i>${esc(CANAIS[k])}</button>`).join('')}</div>
    <div class="f-ajuda">Fica marcado em WhatsApp e pode ser mudado · [canal_envio]. WhatsApp oficial: texto novo passa pela aprovação da Meta antes de ser usado. Nesta prévia nada é enviado. <b>D4Sign fica para uma etapa futura</b>: aqui não há emissão nem envio real.</div>${erroDe('canais')}</div>`;
}
function campoLinkHTML() {
  const o = S.rasc.dados.link;
  return `<div class="f-campo ${S.rasc.erros.link ? 'tem-erro' : ''}" id="campo-link"><div class="f-rot">12. Link para abrir contrato de assinatura digital? <span class="ast">*</span></div>
    <div class="opc-l"><button class="opc ${o.sim ? 'on' : ''}" data-act="link-sn" data-v="1" role="radio" aria-checked="${o.sim}"><i></i>Sim</button><button class="opc ${!o.sim ? 'on' : ''}" data-act="link-sn" data-v="0" role="radio" aria-checked="${!o.sim}"><i></i>Não</button>
    ${o.sim ? `<select class="inp ${o.id ? 'ok' : 'vazio'} f-sel" data-f="link_id" aria-label="Contrato da tabela de contratos"><option value="">Escolha na tabela de contratos…</option>${Object.entries(CONTRATOS_VINCULO).map(([id, n]) => `<option value="${id}" ${o.id === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>
    <div class="f-ajuda">Sim = o envio leva o link do contrato escolhido na tabela de contratos [contrato_id], para assinar no D4Sign. Nesta prévia nada é aberto nem assinado.</div>
    ${o.sim ? '<div class="aviso">⚠ Pendente: de onde vem a tabela de contratos. O PDF cita o <b>Controle de Termos</b> (regra 17.1) e o <b>próprio módulo de Contratos</b> (campo 12). Lista fictícia até a equipe decidir.</div>' : ''}${erroDe('link')}</div>`;
}
function cadastroHTML() {
  const r = S.rasc; const d = r.dados; const cod = codDoRasc();
  return `<div class="f-head"><h2>${r.modo === 'nova' ? 'Novo contrato' : 'Editar contrato ' + cod}</h2><p>Os dados já cadastrados aparecem preenchidos e nada se perde se você sair antes de terminar. Campos com <span class="ast">*</span> precisam ser preenchidos para salvar e abrir as variáveis; o rascunho pede só o título.</p></div>
  <div class="f-form">
    <div class="f-campo"><div class="f-rot">3. Código do contrato</div><input class="inp f-cod" value="🔒 ${cod} · ${r.modo === 'nova' ? 'automático e sequencial (0001, 0002, 0003…)' : 'não pode ser alterado'}" disabled aria-label="Código do contrato"></div>
    <div class="f-campo ${r.erros.modulo || r.erros.titulo ? 'tem-erro' : ''}"><div class="f-rot">4. Módulo do contrato <span class="ast">*</span></div>
      <div class="f-dupla"><label class="f-sub">Módulo<select class="inp ${d.modulo ? 'ok' : 'vazio'}" data-f="modulo"><option value="">Escolha na tabela de módulos…</option>${MODULOS.map((x) => `<option ${d.modulo === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <label class="f-sub">Título do contrato<input class="inp ${d.titulo ? 'ok' : 'vazio'}" data-f="titulo" maxlength="60" placeholder="ex.: Preço alterado" value="${esc(d.titulo)}" autocomplete="off"></label></div>
      <div class="f-ajuda">[modulo_contrato] · o título aparece no grid (coluna Contrato), no Histórico e no Botão 2 (a confirmar: o PDF mostra o nome no grid, mas não lista o campo).</div>${erroDe('modulo')}${erroDe('titulo')}</div>
    <div class="f-campo ${r.erros.feito_por ? 'tem-erro' : ''}"><div class="f-rot"><label for="ct-feito">5. Feito por quem?</label> <span class="ast">*</span></div><input id="ct-feito" class="inp ${d.feito_por ? 'ok' : 'vazio'}" data-f="feito_por" maxlength="60" placeholder="Nome de quem escreveu" value="${esc(d.feito_por)}" autocomplete="off">
      <div class="f-ajuda">[feito_por] · data automática [data_cadastro]: ${esc(r.modo === 'nova' ? hojeTxt() : ctrPorCod(r.cod).data_cadastro)}</div>${erroDe('feito_por')}</div>
    ${campoDestHTML()}${campoAnexoHTML()}${campoEscolhaHTML()}${campoForaHTML()}${campoConteudoHTML()}${campoCanaisHTML()}${campoLinkHTML()}
    ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
    <div class="f-pe"><span id="rasc-salvo" class="salvo">${r.salvoEm ? '✓ Rascunho salvo neste navegador às ' + esc(r.salvoEm) : 'O rascunho é salvo a cada campo, neste navegador.'}</span></div>
    <div class="ct-bts-form"><button class="btn contorno grande" id="bt-visualizar" data-act="f-visualizar">👁️ VISUALIZAR CONTRATO</button><button class="btn imp grande" data-act="f-rascunho">💾 SALVAR COMO RASCUNHO</button></div>
    <button class="btn-grande" data-act="f-continuar">SALVAR E ABRIR AS VARIÁVEIS →</button>
  </div>`;
}
function previaPassoHTML() {
  const r = S.rasc; const d = r.dados; const cod = codDoRasc();
  return `<div class="f-head"><h2>Prévia do contrato ${cod}</h2><p>SALVAR passa sempre pela prévia e grava ${r.modo === 'nova' ? 'a versão 1' : 'uma versão nova'} no Histórico. Depois abre o cadastro 4, para o programador ligar as variáveis.</p></div>
  ${previaInfo(d)}${previaContrato(d, cod)}${LEGENDA_PREVIA}
  ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
  <div class="ct-bts-form"><button class="btn contorno grande" data-act="f-voltar-cad">← Voltar ao cadastro</button><button class="btn imp grande" data-act="f-rascunho">💾 SALVAR COMO RASCUNHO</button></div>
  <button class="btn-grande verde" data-act="f-salvar">💾 SALVAR E ABRIR AS VARIÁVEIS</button>`;
}
function formHTML() {
  const r = S.rasc;
  return `${cabecalho(trilha(1, r.modo === 'nova' ? 'Novo contrato' : 'Editar ' + r.cod))}
  <main class="adm-pag estreita">
    <div class="pag-voltar">${voltarGrid()}</div>
    ${passosHTML()}
    ${r.passo === 'previa' ? previaPassoHTML() : cadastroHTML()}
  </main>`;
}
// 👁️ VISUALIZAR CONTRATO: o contrato montado, antes de salvar (não salva nem envia)
function abrirVisualizar() {
  const d = S.rasc.dados; S.pop = { t: 'visualizar' };
  popup(`<div class="pop-caixa larga" role="dialog" aria-modal="true" aria-label="Visualizar contrato">
    <div class="pop-top"><div><small>VISUALIZAR CONTRATO · ANTES DE SALVAR</small><b>${esc(codDoRasc())} · ${esc(d.titulo || 'sem título ainda')}</b></div><button class="ed-x" data-act="pop-fechar" aria-label="Fechar">✕</button></div>
    <div class="pop-corpo">${previaInfo(d)}${previaContrato(d, codDoRasc())}${LEGENDA_PREVIA}</div>
    <div class="pop-pe"><button class="btn contorno" data-act="pop-fechar">Fechar e continuar o cadastro</button></div></div>`);
}

// ---------- validação e gravação ----------
function validarCompleto() {
  const d = S.rasc.dados; const e = {};
  if (!d.modulo) e.modulo = 'Escolha o módulo do contrato.';
  if (!d.titulo.trim()) e.titulo = 'Escreva o título do contrato.';
  if (!d.feito_por.trim()) e.feito_por = 'Diga quem escreveu o contrato.';
  if (!d.destinatarios.length) e.destinatarios = 'Marque pelo menos um tipo de usuário que recebe o contrato.';
  if (!d.anexo) e.anexo = 'Anexe o contrato que será assinado (ou use o contrato fictício de exemplo).';
  if (!d.conteudo.trim()) e.conteudo = 'Escreva o conteúdo do contrato.';
  else if (varsConteudo(d).some(varConhecida) && !d.escolhidas.length) e.escolhidas = 'Escolha pelo menos uma variável do contrato.';
  if (!d.canais.length) e.canais = 'Marque pelo menos um canal de envio.';
  if (d.link.sim && !d.link.id) e.link = 'Escolha o contrato na tabela de contratos, ou marque Não.';
  S.rasc.erros = e; S.rasc.erro = Object.keys(e).length ? 'Faltam campos obrigatórios (em vermelho).' : '';
  return !Object.keys(e).length;
}
function focarErro() { setTimeout(() => { const el = document.querySelector('.tem-erro'); if (el) { el.scrollIntoView({ block: 'center' }); const i = el.querySelector('input:not([disabled]),select,textarea,button'); if (i) i.focus({ preventScroll: true }); } }, 0); }
function irPasso(p, semValidar) {
  if (p === 'previa' && !semValidar && !validarCompleto()) { render(); focarErro(); return; }
  S.rasc.passo = p; S.rasc.erro = ''; salvarTela(); render(); window.scrollTo(0, 0);
}
function salvarRascunho() {
  const r = S.rasc; const d = r.dados;
  if (!d.titulo.trim()) { r.erros = { titulo: 'Para salvar o rascunho, escreva pelo menos o título do contrato.' }; r.erro = ''; r.passo = 'cadastro'; render(); focarErro(); return; }
  if (r.modo === 'editar' && !formMudou()) { toast('Nada mudou: não há versão nova para salvar.'); return; }
  sincronizarEscolhidas(d);
  const c = gravarContrato({ cod: r.cod, dados: copia(d), motivo: r.modo === 'nova' ? 'Criação (rascunho)' : 'Edição (rascunho)' });
  S.rasc = null; S.destaque = c.cod; S.view = { t: 'grid' }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(`Contrato ${c.cod} salvo como RASCUNHO (v${versaoAtual(c).versao}).`);
}
function salvarFinal() {
  const r = S.rasc; if (!validarCompleto()) { r.passo = 'cadastro'; render(); focarErro(); return; }
  if (r.modo === 'editar' && !formMudou()) { r.erro = 'Nada mudou desde a versão atual: não há versão nova para salvar.'; render(); return; }
  sincronizarEscolhidas(r.dados);
  const c = gravarContrato({ cod: r.cod, dados: copia(r.dados), motivo: r.modo === 'nova' ? 'Criação' : 'Edição' });
  S.rasc = null; S.destaque = c.cod; toast(`Contrato ${c.cod} salvo (v${versaoAtual(c).versao}). Agora as variáveis.`);
  iniciarVars(c.cod);
}

// ---------- anexo: lê .txt / .docx no navegador e mostra as variáveis (campo 8) ----------
const limparIA = (t) => String(t || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^\s*[*•-]\s+/, '• ').replace(/[ \t]{2,}/g, ' ').replace(/\s+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
function aplicarAnexo(nome, tamanho, texto) {
  const r = S.rasc; const d = r.dados; const txt = limparIA(texto);
  d.anexo = { nome, tamanho };
  if (!d.conteudo.trim() || d.conteudo === r.anexoBase) {
    d.conteudo = txt; r.anexoTexto = '';
    // arquivo trocado: tira do campo 9 as variáveis do arquivo anterior que não estão no novo
    const noNovo = varsDoTexto(txt); d.fora = String(d.fora || '').split('\n').filter((l) => { const m = l.match(/^\s*\[?([^\[\]=]{1,40}?)\]?\s*=/); return !m || noNovo.includes(m[1].trim()); }).join('\n');
  } else if (d.conteudo !== txt) r.anexoTexto = txt;
  r.anexoBase = txt;
  const todas = varsDoTexto(txt);
  todas.filter(varConhecida).forEach((n) => { if (!d.escolhidas.includes(n)) d.escolhidas.push(n); });
  const fora = todas.filter((n) => !varConhecida(n)); const ja = valoresFora(d.fora);
  const novas = fora.filter((n) => !(n in ja)).map((n) => `[${n}] = `);
  if (novas.length) d.fora = [d.fora.trim(), ...novas].filter(Boolean).join('\n');
  sincronizarEscolhidas(d); delete r.erros.anexo; autoSalvar(); render();
  toast(`Contrato lido: ${todas.length} variável(is) encontrada(s)${fora.length ? `, ${fora.length} fora do sistema (campo 9)` : ''}.`);
  setTimeout(() => { const c = document.getElementById('campo-escolha'); if (c) c.scrollIntoView({ block: 'center' }); }, 0);
}
function lerAnexoFicticio() { aplicarAnexo(ANEXO_FICTICIO_NOME, 21504, ANEXO_FICTICIO); }
async function lerArquivo(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (ext === 'txt') return await f.text();
  if (ext === 'docx') return await lerDocx(await f.arrayBuffer());
  throw new Error(ext === 'pdf' ? 'PDF ainda não é lido nesta prévia: use .txt ou .docx' : 'use um arquivo .txt ou .docx');
}
// .docx = zip com word/document.xml (lido no navegador, sem biblioteca) · mesmo leitor de Mensagens ADM (js/7-importar.js)
async function lerDocx(buf) {
  const dv = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('não é um .docx válido');
  const total = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < total; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (nome === 'word/document.xml') {
      const ini = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
      const dados = new Uint8Array(buf, ini, tam); let xml;
      if (metodo === 0) xml = new TextDecoder().decode(dados);
      else if (metodo === 8) xml = await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      else throw new Error('compressão não suportada');
      const txt = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)].map((q) => [...q[0].replace(/<w:tab\/>/g, '<w:t>\t</w:t>').replace(/<w:br[^>]*\/>/g, '<w:t>\n</w:t>')
        .matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((x) => x[1]).join('')).join('\n');
      const t = document.createElement('textarea'); t.innerHTML = txt; return t.value;
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('texto do documento não encontrado');
}

// ---------- eventos do formulário ----------
function inserirVar(n) {
  const ta = document.getElementById('ct-conteudo'); const d = S.rasc.dados; const ins = '[' + n + ']';
  if (ta) { let i = ta.selectionStart ?? ta.value.length, f = ta.selectionEnd ?? i; if (S._colchete && ta.value[i - 1] === '[') i--; d.conteudo = ta.value.slice(0, i) + ins + ta.value.slice(f); S._cursor = i + ins.length; }
  else d.conteudo += ins;
  S._colchete = false; S._lista = false; S._filtro = '';
  if (varConhecida(n) && !d.escolhidas.includes(n)) d.escolhidas.push(n);
  sincronizarEscolhidas(d); autoSalvar(); render();
  const t2 = document.getElementById('ct-conteudo'); if (t2) { t2.focus(); t2.setSelectionRange(S._cursor || 0, S._cursor || 0); }
}
function atualizarDerivados() { trocar('campo-escolha', campoEscolhaHTML()); trocar('ct-vars-texto', `<div id="ct-vars-texto">${varsTextoHTML()}</div>`); const c = document.getElementById('ct-cont'); if (c) c.textContent = S.rasc.dados.conteudo.length + ' caracteres'; }
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!S.rasc || S.view.t !== 'form' || !el.dataset) return;
  if (el.id === 'var-filtro') { S._filtro = el.value; const l = document.getElementById('var-lista'); if (l) { l.outerHTML = listaVarsHTML(); const f = document.getElementById('var-filtro'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } } return; }
  if (el.dataset.ex) { const d = S.rasc.dados; const n = el.dataset.ex; d.vars[n] = { ...(d.vars[n] || varPadrao(n)), exemplo: el.value }; el.classList.toggle('ok', !!el.value); el.classList.toggle('vazio', !el.value); autoSalvar(); return; }
  const f = el.dataset.f; if (!f) return; const d = S.rasc.dados;
  if (f === 'link_id') d.link.id = el.value; else d[f] = el.value;
  el.classList.toggle('ok', !!el.value); el.classList.toggle('vazio', !el.value);
  if (S.rasc.erros[f]) { delete S.rasc.erros[f]; }
  if (f === 'conteudo') {
    sincronizarEscolhidas(d); atualizarDerivados();
    // autocompletar: digitou "[" → abre a lista das variáveis (melhoria aprovada no cadastro 2)
    if (ev.data === '[') { S._lista = true; S._colchete = true; S._filtro = ''; const pos = el.selectionStart; render(); const t = document.getElementById('ct-conteudo'); if (t) { t.focus(); t.setSelectionRange(pos, pos); } }
  }
  autoSalvar();
});
document.addEventListener('change', async (ev) => {
  const el = ev.target; if (!S.rasc || S.view.t !== 'form') return;
  if (el.tagName === 'SELECT' && el.dataset.f) { const d = S.rasc.dados; if (el.dataset.f === 'link_id') d.link.id = el.value; else d[el.dataset.f] = el.value; delete S.rasc.erros[el.dataset.f === 'link_id' ? 'link' : el.dataset.f]; autoSalvar(); render(); return; }
  if (el.id === 'ct-anexo') {
    const f = el.files && el.files[0]; if (!f) return;
    try { const t = await lerArquivo(f); if (!t.trim()) throw new Error('o arquivo está vazio'); aplicarAnexo(f.name, f.size, t); }
    catch (e) { S.rasc.erros.anexo = 'Não foi possível ler o arquivo: ' + e.message + '.'; render(); }
  }
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || !S.rasc || S.view.t !== 'form') return;
  const d = S.rasc.dados; const a = el.dataset.act; const v = el.dataset.v;
  const tg = (lista, x) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);
  switch (a) {
    case 'dest': d.destinatarios = DESTINATARIOS.filter((x) => tg(d.destinatarios, v).includes(x)).concat(tg(d.destinatarios, v).filter((x) => !DESTINATARIOS.includes(x))); delete S.rasc.erros.destinatarios; autoSalvar(); trocar('campo-dest', campoDestHTML()); break;
    case 'esc-var': d.escolhidas = varsConteudo(d).filter((n) => tg(d.escolhidas, v).includes(n)); sincronizarEscolhidas(d); delete S.rasc.erros.escolhidas; autoSalvar(); trocar('campo-escolha', campoEscolhaHTML()); break;
    case 'esc-todas': d.escolhidas = varsConteudo(d).filter(varConhecida); sincronizarEscolhidas(d); delete S.rasc.erros.escolhidas; autoSalvar(); trocar('campo-escolha', campoEscolhaHTML()); break;
    case 'var-trocar': d.conteudo = d.conteudo.split('[' + v + ']').join('[' + el.dataset.p + ']'); d.fora = d.fora.split('\n').filter((l) => !l.startsWith('[' + v + ']')).join('\n'); if (!d.escolhidas.includes(el.dataset.p)) d.escolhidas.push(el.dataset.p); sincronizarEscolhidas(d); autoSalvar(); render(); toast(`[${v}] trocada por [${el.dataset.p}] no texto.`); break;
    case 'canal': d.canais = Object.keys(CANAIS).filter((k) => tg(d.canais, v).includes(k)); delete S.rasc.erros.canais; autoSalvar(); trocar('campo-canais', campoCanaisHTML()); break;
    case 'link-sn': d.link = { sim: v === '1', id: v === '1' ? d.link.id : '' }; delete S.rasc.erros.link; autoSalvar(); trocar('campo-link', campoLinkHTML()); break;
    case 'anexo-ficticio': lerAnexoFicticio(); break;
    case 'anexo-usar-texto': d.conteudo = S.rasc.anexoTexto; S.rasc.anexoBase = d.conteudo; S.rasc.anexoTexto = ''; sincronizarEscolhidas(d); autoSalvar(); render(); toast('Conteúdo trocado pelo texto do anexo.'); break;
    case 'var-lista': S._lista = !S._lista; S._colchete = false; S._filtro = ''; render(); { const f = document.getElementById('var-filtro'); if (f) f.focus(); } break;
    case 'var-inserir': inserirVar(v); break;
    case 'f-visualizar': abrirVisualizar(); break;
    case 'f-rascunho': salvarRascunho(); break;
    case 'f-continuar': irPasso('previa'); break;
    case 'f-voltar-cad': irPasso('cadastro', true); break;
    case 'f-salvar': salvarFinal(); break;
  }
});

// ===== CADASTRO 4 · VARIÁVEIS DO CONTRATO (abre depois de salvar o conteúdo · para o programador ligar) =====
// Cada variável escolhida: de onde vem, exemplo, ligação A LIGAR (amarelo) → LIGADA (verde). Mudar a origem de uma LIGADA volta para A LIGAR.
// ENVIAR PARA O PROGRAMADOR LIGAR → AGUARDANDO LIGAÇÃO (COD 2). O programador marca cada uma (simulado aqui); todas LIGADAS → COD 3.
function iniciarVars(cod) {
  const c = ctrPorCod(cod); if (!c) return; const d = dadosAtuais(c);
  S.vrasc = { cod, vars: copia(d.vars || {}), obs: d.obs || '' }; S.vrasc.inicial = JSON.stringify([S.vrasc.vars, S.vrasc.obs]);
  S.view = { t: 'vars', cod }; salvarTela(); render(); window.scrollTo(0, 0);
}
const varsMudou = () => !!(S.vrasc && JSON.stringify([S.vrasc.vars, S.vrasc.obs]) !== S.vrasc.inicial);
function varsHTML(cod) {
  const c = ctrPorCod(cod); if (!c) { S.view = { t: 'grid' }; return gridHTML(); }
  if (!S.vrasc || S.vrasc.cod !== cod) { const d0 = dadosAtuais(c); S.vrasc = { cod, vars: copia(d0.vars || {}), obs: d0.obs || '' }; S.vrasc.inicial = JSON.stringify([S.vrasc.vars, S.vrasc.obs]); }
  const d = dadosAtuais(c); const nomes = d.escolhidas || []; const V = S.vrasc.vars;
  const linhas = nomes.map((n) => { const v = V[n] || (V[n] = varPadrao(n)); const ok = v.ligacao === 'LIGADA';
    return `<tr><td><b class="v-nome">[${esc(n)}]</b></td>
      <td><select class="inp ok ct-sel" data-v-n="${esc(n)}" data-v-c="origem" aria-label="De onde vem [${esc(n)}]">${ORIGENS.map((o) => `<option ${v.origem === o ? 'selected' : ''}>${o}</option>`).join('')}</select><input class="inp ok ct-det" data-v-n="${esc(n)}" data-v-c="detalhe" value="${esc(v.detalhe || '')}" placeholder="detalhe (ex.: cliente)" aria-label="Detalhe da origem de [${esc(n)}]" maxlength="40"></td>
      <td><input class="inp ok" data-v-n="${esc(n)}" data-v-c="exemplo" value="${esc(v.exemplo || '')}" placeholder="valor de exemplo" aria-label="Exemplo de [${esc(n)}]" maxlength="80"></td>
      <td><span class="lig ${ok ? 'ok' : ''}">${ok ? 'LIGADA' : 'A LIGAR'}</span></td>
      <td>${ok ? '<span class="ct-mini">—</span>' : `<button class="btn-sim2" data-act="var-ligar" data-v="${esc(n)}" title="Ação do programador no grid 4 · simulação">✔ Marcar ligada</button>`}</td></tr>`; }).join('');
  const faltam = nomes.filter((n) => (V[n] || {}).ligacao !== 'LIGADA').length;
  return `${cabecalho(trilha(1, 'Variáveis ' + cod))}
  <main class="adm-pag">
    <div class="pag-voltar">${voltarGrid()}</div>
    <ol class="passos-f"><li class="ok">1 · Cadastro do contrato</li><li class="ok">2 · Prévia e salvar</li><li class="on">3 · Variáveis (cadastro 4)</li></ol>
    <div class="pag-topo"><div><h2>Variáveis do contrato ${cod}</h2><p>Contrato ${cod} · ${esc(d.modulo || 'módulo a definir')} · ${esc(d.titulo || '')} ${STATUS_SELO(c.status)} <span class="sub-info">O sistema encontrou as variáveis abaixo. Diga de onde vem cada uma para o programador ligar.</span></p></div>
      <div class="pag-bts"><button class="btn contorno" data-act="grid-previa" data-cod="${cod}">👁️ Prévia</button><button class="btn contorno" data-act="nav-abrir" data-cod="${cod}">📂 Abrir</button></div></div>
    <section class="cad-box"><h3 class="g-tit">CADASTRO 4 · VARIÁVEIS DO CONTRATO</h3>
      ${nomes.length ? `<div class="tabwrap"><table class="v-tab ct-vtab"><thead><tr><th>VARIÁVEL</th><th>DE ONDE VEM *</th><th>EXEMPLO</th><th>LIGAÇÃO</th><th>PROGRAMADOR (SIMULAÇÃO)</th></tr></thead><tbody>${linhas}</tbody></table></div>`
        : '<p class="ct-mini">Este contrato não tem variáveis escolhidas (campo 8). Use EDITAR para escolher.</p>'}
      <label class="f-campo ct-obs"><span class="f-rot">19. Observação para o programador</span><textarea class="inp ok ct-area" id="ct-obs" rows="2" maxlength="300" placeholder="Enviar quando o preço do imóvel mudar, para quem favoritou o imóvel.">${esc(S.vrasc.obs)}</textarea><span class="f-ajuda">[obs_programador] · quando enviar e para quem</span></label>
      <div class="f-ajuda">${faltam ? `${faltam} variável(is) A LIGAR. ` : 'Todas as variáveis estão LIGADAS: o contrato pode ser ATIVADO em Abrir. '}Variável que já existe no sistema entra LIGADA automaticamente. Se a origem de uma LIGADA mudar, ela volta para A LIGAR.</div>
    </section>
    ${nomes.length ? `<button class="btn-grande" data-act="vars-enviar">ENVIAR PARA O PROGRAMADOR LIGAR</button>` : ''}
    <div class="pag-voltar">${voltarGrid()}</div>
  </main>`;
}
function varsEnviar() {
  const cod = S.vrasc.cod; const c = ctrPorCod(cod); const d = copia(dadosAtuais(c));
  d.vars = copia(S.vrasc.vars); d.obs = S.vrasc.obs.trim();
  const mudou = JSON.stringify([dadosAtuais(c).vars, dadosAtuais(c).obs || '']) !== JSON.stringify([d.vars, d.obs]);
  if (mudou) { c.versoes.push({ versao: versaoAtual(c).versao + 1, em: agoraTxt(), por: ADM_NOME, motivo: 'Variáveis do contrato (cadastro 4)', dados: d }); }
  const falta = faltaLigar(d);
  if (falta && c.status !== 'PAUSADO') { if (c.status !== 'AGUARDANDO LIGAÇÃO') c.eventos.push({ em: agoraTxt(), por: 'sistema', txt: `Variáveis enviadas ao programador (COD 2). Status: ${c.status} → AGUARDANDO LIGAÇÃO.` }); c.status = 'AGUARDANDO LIGAÇÃO'; }
  gravarDB(); S.vrasc = null; S.destaque = cod; S.view = { t: 'abrir', cod }; salvarTela(); render(); window.scrollTo(0, 0);
  toast(falta ? `Contrato ${cod}: AGUARDANDO LIGAÇÃO. O programador recebeu a COD 2 (simulação).` : `Contrato ${cod}: todas as variáveis LIGADAS. Pode ATIVAR.`);
}
function varLigar(n) {
  const cod = S.vrasc.cod; const c = ctrPorCod(cod); const d = dadosAtuais(c);
  S.vrasc.vars[n].ligacao = 'LIGADA'; if (d.vars[n]) d.vars[n].ligacao = 'LIGADA';
  const ini = JSON.parse(S.vrasc.inicial); if (ini[0][n]) ini[0][n].ligacao = 'LIGADA'; S.vrasc.inicial = JSON.stringify(ini);
  c.eventos.push({ em: agoraTxt(), por: 'programador (simulação)', txt: `[${n}] LIGADA.` });
  if (!faltaLigar(d) && c.status === 'AGUARDANDO LIGAÇÃO') { c.status = 'RASCUNHO'; c.eventos.push({ em: agoraTxt(), por: 'sistema', txt: 'Todas as variáveis LIGADAS: a ADM recebeu a COD 3. Status: AGUARDANDO LIGAÇÃO → RASCUNHO (pronto para ATIVAR).' }); toast('Todas LIGADAS: a ADM recebeu a COD 3 (simulação).'); }
  else toast(`[${n}] LIGADA (simulação do programador).`);
  gravarDB(); salvarTela(); render();
}
document.addEventListener('input', (ev) => {
  const el = ev.target; if (S.view.t !== 'vars' || !S.vrasc) return;
  if (el.id === 'ct-obs') { S.vrasc.obs = el.value; salvarTela(); return; }
  const n = el.dataset && el.dataset.vN; if (!n || el.tagName === 'SELECT') return;
  S.vrasc.vars[n][el.dataset.vC] = el.value; salvarTela();
});
document.addEventListener('change', (ev) => {
  const el = ev.target; if (S.view.t !== 'vars' || !S.vrasc || el.tagName !== 'SELECT' || !el.dataset.vN) return;
  const v = S.vrasc.vars[el.dataset.vN]; const antes = v.origem; v.origem = el.value;
  if (antes !== v.origem && v.ligacao === 'LIGADA') { v.ligacao = 'A LIGAR'; toast(`[${el.dataset.vN}] mudou de origem: voltou para A LIGAR.`); }
  salvarTela(); render();
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || S.view.t !== 'vars') return;
  if (el.dataset.act === 'vars-enviar') varsEnviar();
  if (el.dataset.act === 'var-ligar') varLigar(el.dataset.v);
});
