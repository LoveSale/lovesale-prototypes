// ===== CADASTRO DO TERMO: novo, editar e voltar versão (espelho do cadastro de Mensagens ADM) =====
// Passos: 1 Cadastro → 2 Prévia e salvar. O rascunho é salvo a cada campo (neste navegador).
// Campos na ordem da tela Nova mensagem: 1 código · 2 módulo e título · 3 feito por quem · 4 quem recebe · 5 conteúdo.
// Fora daqui: Enviar por (retirado em 07/12/2026, anotação do Armando: "o app não tem isso"), Link do termo de aceitação e
// contrato (são do cadastro de Mensagens), envio em massa, variáveis, disparo e aceite.
// Quem recebe só guarda a seleção. O título continua gravado em "titulo" (mesma chave dos termos já salvos).
// Termo antigo com "canais" gravado: Editar mantém o valor como está (sem mostrar), então ele não conta como mudança.
const LIM = { titulo: 120, feito_por: 60, conteudo: 20000 };
const dadosVazios = () => ({ modulo: '', titulo: '', feito_por: ADM_NOME, destinatarios: [], conteudo: '' });
function novoRasc(modo, extra) { const r = { modo, passo: 'cadastro', erros: {}, erro: '', salvoEm: '', ...extra }; r.inicial = JSON.stringify(r.dados); return r; }
function iniciarNova() {
  S.rasc = novoRasc('nova', { dados: dadosVazios() });
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
function iniciarEdicao(cod) {
  const m = termoPorCod(cod); if (!m) return;
  // termo do formulário anterior: ganha os campos novos vazios ("Feito por quem" vem de quem criou a versão 1);
  // a finalidade gravada continua junto, sem mudar
  const dados = { ...dadosVazios(), feito_por: m.versoes[0].por || ADM_NOME, ...copia(dadosAtuais(m)) };
  S.rasc = novoRasc('editar', { cod, dados, antes: copia(dadosAtuais(m)), versaoAntes: versaoAtual(m).versao });
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
function iniciarRestaurar(cod, versao) {
  const m = termoPorCod(cod); if (!m) return; const v = m.versoes.find((x) => String(x.versao) === String(versao)); if (!v) return;
  S.rasc = novoRasc('restaurar', { cod, dados: copia(v.dados), antes: copia(dadosAtuais(m)), versaoAntes: versaoAtual(m).versao, versaoRest: v.versao });
  S.rasc.passo = 'previa';
  S.view = { t: 'form' }; salvarTela(); fecharModal(); render(); window.scrollTo(0, 0);
}
const formMudou = () => !!(S.rasc && S.rasc.modo !== 'restaurar' && JSON.stringify(S.rasc.dados) !== S.rasc.inicial);
const codDoRasc = () => (S.rasc.cod ? S.rasc.cod : proximoCodigo());
function autoSalvar() {
  // todos os campos corrigidos: some também o aviso geral "Corrija os campos marcados em vermelho."
  if (S.rasc.erro && S.rasc.passo === 'cadastro' && !Object.keys(S.rasc.erros).length) { S.rasc.erro = ''; const g = document.querySelector('.f-form .erro-geral'); if (g) g.remove(); }
  S.rasc.salvoEm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); salvarTela(); const el = document.getElementById('rasc-salvo'); if (el) el.textContent = '✓ Rascunho salvo neste navegador às ' + S.rasc.salvoEm; }

// ---------- HTML ----------
function passosHTML() {
  if (S.rasc.modo === 'restaurar') return '';
  const p = S.rasc.passo; const ordem = ['cadastro', 'previa']; const nomes = { cadastro: '1 · Cadastro', previa: '2 · Prévia e salvar' };
  return `<ol class="passos-f">${ordem.map((k, i) => `<li class="${k === p ? 'on' : ordem.indexOf(p) > i ? 'ok' : ''}">${nomes[k]}</li>`).join('')}</ol>`;
}
function erroDe(c) { const e = S.rasc.erros[c]; return e ? `<div class="erro" data-erro="${c}">${esc(e)}</div>` : ''; }
// Campo 4 (igual ao de Mensagens): todos os tipos visíveis, seleção múltipla. 1ª linha: os 4 principais; abaixo, os demais.
function campoDestHTML() {
  const sel = S.rasc.dados.destinatarios;
  const extras = sel.filter((x) => !DESTINATARIOS.includes(x));
  // Tipo fora do seletor só aparece se o termo aberto já o tinha: fica no lugar dele e pode ser desmarcado e marcado de novo.
  if (!S.rasc._destAntigos) S.rasc._destAntigos = sel.filter((x) => DEST_FORA_DO_SELETOR.includes(x));
  const visivel = (x) => !DEST_FORA_DO_SELETOR.includes(x) || sel.includes(x) || S.rasc._destAntigos.includes(x);
  const item = (x) => { const on = sel.includes(x); return `<button class="chip opc dest-opc ${on ? 'on' : ''}" data-act="dest" data-v="${esc(x)}" role="checkbox" aria-checked="${on}"><span>${esc(x)}</span></button>`; };
  return `<div class="campo f-campo ${S.rasc.erros.destinatarios ? 'tem-erro' : ''}" id="campo-dest"><div class="rot f-rot" id="rot-dest">4. Quem recebe o termo? <span class="ast">*</span> <span class="f-rot-extra">(marque um ou mais)</span></div>
    <div class="dest-grade" role="group" aria-labelledby="rot-dest">
      <div class="chips opc-l dest-linha dest-principais">${DEST_PRINCIPAIS.filter(visivel).map(item).join('')}</div>
      <div class="chips opc-l dest-linha dest-demais">${[...DEST_DEMAIS.filter(visivel), ...extras].map(item).join('')}</div></div>
    <div class="det f-ajuda" id="dest-resumo">${sel.length ? `${sel.length} marcado(s): ${esc(sel.join(', '))}` : 'Nenhum tipo marcado ainda.'} Nesta prévia a seleção só fica guardada para avaliação: nada é enviado e nenhum aceite é coletado.</div>
    ${erroDe('destinatarios')}</div>`;
}
function cadastroHTML() {
  const r = S.rasc; const d = r.dados; const cod = codDoRasc(); const nova = r.modo === 'nova';
  const temTexto = !!String(d.conteudo || '').trim();
  return `<div class="f-head"><h2>${nova ? 'Novo termo' : `Editar termo ${cod}`}</h2><p>Escreva ou cole o texto do termo: ele sai inteiro em negrito e azul-escuro, no padrão Love Sale, com os parágrafos e as quebras de linha. O código é gerado pelo sistema.</p>
    ${d.finalidade ? `<div class="aviso azulbox">Termo cadastrado no formulário anterior, com <b>Finalidade / onde será usado: ${esc(d.finalidade)}</b>. Esse campo não existe no formulário novo: o valor fica guardado como está e continua aparecendo no Abrir e no Histórico.</div>` : ''}</div>
  <div class="f-form">
    <div class="campo f-campo"><div class="rot f-rot">1. Código do termo</div><input class="inp inp-trava f-cod" value="${cod} · ${nova ? 'gerado automaticamente' : 'não pode ser alterado'}" disabled aria-label="Código do termo">
      <div class="det f-ajuda">Código sequencial próprio de Termos (0001, 0002, 0003…), separado do código das mensagens. Não muda na edição.</div></div>
    <div class="campo f-campo ${r.erros.modulo || r.erros.titulo ? 'tem-erro' : ''}"><div class="rot f-rot">2. Módulo e título do termo <span class="ast">*</span></div>
      <div class="f-dupla"><label class="f-sub">Módulo<select class="inp ${d.modulo ? 'ok' : 'vazio'}" data-f="modulo"><option value="">Escolha o módulo…</option>${MODULOS.map((x) => `<option ${d.modulo === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <label class="f-sub">Título do termo<input class="inp ${d.titulo ? 'ok' : 'vazio'}" data-f="titulo" maxlength="${LIM.titulo}" placeholder="ex.: Termo de visita ao imóvel" value="${esc(d.titulo)}" autocomplete="off"></label></div>
      <div class="det f-ajuda">O título aparece no grid, em destaque na prévia e no Histórico. O código do termo é outro: gerado pelo sistema, não muda.</div>${erroDe('modulo')}${erroDe('titulo')}</div>
    <div class="campo f-campo ${r.erros.feito_por ? 'tem-erro' : ''}"><div class="rot f-rot">3. Feito por quem? <span class="ast">*</span></div><input class="inp ${d.feito_por ? 'ok' : 'vazio'}" data-f="feito_por" maxlength="${LIM.feito_por}" placeholder="Nome de quem escreveu o termo" value="${esc(d.feito_por)}" autocomplete="off" aria-label="Feito por quem">
      <div class="det f-ajuda">Data de cadastro automática: ${esc(nova ? hojeTxt() : termoPorCod(r.cod).data_cadastro)}</div>${erroDe('feito_por')}</div>
    ${campoDestHTML()}
    <div class="campo f-campo ${r.erros.conteudo ? 'tem-erro' : ''}"><div class="rot f-rot">5. Qual o conteúdo? <span class="ast">*</span></div>
      <div class="ed-barra"><button type="button" id="bt-visualizar" class="btn contorno ed-vis" data-act="f-visualizar" ${temTexto ? '' : 'disabled'} aria-describedby="vis-ajuda">👁️ Visualizar termo</button><span id="vis-ajuda">${temTexto ? 'Abre o termo pronto, no padrão Love Sale. Não salva.' : 'Escreva ou cole o conteúdo para visualizar o termo pronto.'}</span></div>
      <div id="ed-conteudo" class="ed-txt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Conteúdo do termo" spellcheck="true"></div>
      <div class="det f-ajuda">Escreva aqui ou cole um texto pronto, mesmo longo (do Word, de um PDF ou de outro editor). Parágrafos e quebras de linha são mantidos; fonte, cores e estilos de origem viram o padrão Love Sale. <span id="ed-cont">${d.conteudo.length.toLocaleString('pt-BR')} / ${LIM.conteudo.toLocaleString('pt-BR')} caracteres</span></div>${erroDe('conteudo')}</div>
    ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
    <div class="f-pe"><span id="rasc-salvo" class="salvo">${r.salvoEm ? '✓ Rascunho salvo neste navegador às ' + esc(r.salvoEm) : 'O rascunho é salvo a cada campo, neste navegador.'}</span></div>
    <button class="btn grande azul f-continuar" data-act="f-ir-previa">Continuar para a prévia</button>
  </div>`;
}
function previaPassoHTML() {
  const r = S.rasc; const d = r.dados; const cod = codDoRasc();
  if (r.modo === 'nova') {
    return `<div class="f-head"><h2>Prévia antes de salvar · termo novo</h2><p>Confira o termo exatamente como ele vai aparecer.</p></div>
    ${previaTermo(d, cod)}
    ${whatsappFormatoHTML(d, cod)}
    <div class="aviso azulbox">Ao salvar, o sistema dá ao termo o código <b>${cod}</b> (sequencial, gerado automaticamente) e a data de cadastro <b>${hojeTxt()}</b>. Os dois não mudam depois.</div>
    ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
    <div class="f-bts"><button class="btn contorno" data-act="f-passo" data-v="cadastro">← Voltar ao cadastro</button><button class="btn grande azul" data-act="f-salvar">✔ Salvar termo</button></div>`;
  }
  const mud = oQueMudou(r.antes, d); const nova = r.versaoAntes + 1;
  const titulo = r.modo === 'restaurar' ? `Voltar o termo ${cod} para a versão ${r.versaoRest}` : `Prévia antes de salvar · termo ${cod}`;
  return `<div class="f-head"><h2>${titulo}</h2><p>${r.modo === 'restaurar' ? `O texto da versão ${r.versaoRest} vira a versão nova v${nova}. Nenhuma versão é apagada.` : 'Confira o antes e o depois. Ao confirmar, o sistema grava uma versão nova no Histórico.'}</p></div>
  <div class="ad-grade"><div><div class="ad-t antes">ANTES · como está hoje (v${r.versaoAntes})</div>${previaTermo(r.antes, cod, r.versaoAntes)}</div>
    <div><div class="ad-t depois">DEPOIS · como vai ficar (v${nova})</div>${previaTermo(d, cod, nova)}</div></div>
  <div class="aviso azulbox"><b>O que muda:</b> ${mud.length ? mud.map((x) => `<em class="mud">${esc(x)}</em>`).join(' ') : 'nada'} · o código ${cod} e a data de cadastro continuam os mesmos.</div>
  ${r.erro ? `<div class="erro-geral" role="alert">${esc(r.erro)}</div>` : ''}
  <div class="f-bts">${r.modo === 'restaurar' ? `<button class="btn contorno" data-act="nav-hist" data-cod="${cod}">Cancelar</button>` : '<button class="btn contorno" data-act="f-passo" data-v="cadastro">← Voltar e continuar editando</button>'}<button class="btn grande verde" data-act="f-salvar">✔ Confirmar e salvar v${nova}</button></div>`;
}
// ---------- Visualizar termo: abre o que a ADM está escrevendo, no padrão Love Sale; fechar volta ao formulário ----------
function abrirVisualizar() {
  const r = S.rasc; if (!r) return;
  const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
  const d = r.dados; if (!d.conteudo.trim()) { estadoVisualizar(); toast('Escreva ou cole o conteúdo para visualizar o termo.'); return; }
  S.pop = { t: 'visualizar' }; S._visVolta = true;
  popup(`<div class="mcaixa pop-caixa larga" role="dialog" aria-modal="true" aria-label="Visualizar termo">
    <div class="mhead pop-top"><div><small>VISUALIZAR TERMO · COMO ESTÁ AGORA NO FORMULÁRIO</small><b>${r.modo === 'nova' ? 'Termo novo' : esc(r.cod)} · ${esc(d.titulo.trim() || 'sem título ainda')}</b></div><button class="x" data-act="pop-fechar" aria-label="Fechar e continuar editando">✕</button></div>
    <div class="mcorpo pop-corpo">${previaNada('Só visualização · nada é salvo')}${previaTermo(d, r.modo === 'nova' ? 'ao salvar' : r.cod)}</div>
    <div class="mpe pop-pe"><button class="btn azul" data-act="pop-fechar">← Fechar e continuar editando</button></div></div>`);
  const f = document.querySelector('#modal .pop-pe .btn'); if (f) f.focus();
}
function visVoltarFoco() { setTimeout(() => { if (!S._visVolta || S.pop) return; S._visVolta = false; const b = document.getElementById('bt-visualizar'); if (b) b.focus({ preventScroll: true }); }, 0); }
document.addEventListener('click', (ev) => { if (ev.target.closest('[data-act="pop-fechar"]')) visVoltarFoco(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') visVoltarFoco(); });

// ---------- "Criar termo" vindo de Mensagens ADM (14/12/2026) ----------
// Mensagens grava a ponte (lovesale_previa_ponte_termo_v1) e abre esta página com ?criar=mensagens. O cadastro é o mesmo de
// "Novo termo". Ao salvar, o termo entra no Controle de Termos e a página volta para a seleção de termos da mensagem, com o
// termo novo marcado; ao cancelar, volta para a mesma seleção sem mudar nada. O rascunho da mensagem fica em Mensagens.
const PONTE_TERMO = 'lovesale_previa_ponte_termo_v1';
function ponteLer() { try { return JSON.parse(localStorage.getItem(PONTE_TERMO)) || null; } catch (e) { return null; } }
function ponteVoltar(volta, novo) {
  const p = ponteLer() || { de: 'mensagens' };
  try { localStorage.setItem(PONTE_TERMO, JSON.stringify({ ...p, volta, novo: novo || '' })); } catch (e) { /* sem armazenamento */ }
  S.rasc = null; S.view = { t: 'grid' }; if (novo) S.destaque = novo; salvarTela();
  const destino = RAIZ_PORTAL + 'app/adm/mensagens/index.html';
  // 18/12/2026: volta pela própria entrada do histórico da mensagem (o botão voltar do navegador não cai de novo aqui).
  // As telas desta página no histórico são lsI + 1 (components/modulos-adm/voltar-navegador.js).
  let veioDeMensagens = false; try { veioDeMensagens = new URL(document.referrer).pathname === new URL(destino).pathname; } catch (e) { /* sem referência */ }
  if (veioDeMensagens && history.length > 1) history.go(-(((history.state && history.state.lsI) || 0) + 1));
  else location.replace(destino);
}
const voltarPonte = () => '<button class="btn contorno" data-act="ponte-cancelar">← Cancelar e voltar à mensagem</button>';
function ponteAvisoHTML() {
  const p = S.rasc.ponte;
  return `<div class="aviso azulbox tm-ponte" role="note"><b>Termo novo para a mensagem ${esc(p.msg || '')}${p.rotulo ? ' · ' + esc(p.rotulo) : ''}</b> (Mensagens ADM).
    Ao salvar, você volta à escolha do termo com este termo já disponível. Ao cancelar, volta à mesma escolha. O que já foi preenchido na mensagem fica guardado.</div>`;
}
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act="ponte-cancelar"]'); if (!el || !S.rasc || !S.rasc.ponte) return;
  if (!formMudou()) { ponteVoltar('cancelado'); return; }
  modal('Cancelar o termo novo?', '<p class="mp">O termo ainda não foi salvo. Se voltar agora, ele não é criado. A mensagem continua como você deixou.</p>',
    [{ n: 'Cancelar e voltar à mensagem', cls: 'verm', fn: () => { setTimeout(() => ponteVoltar('cancelado'), 0); } }], 'Continuar no termo');
});

function formHTML() {
  const r = S.rasc; const cod = codDoRasc();
  const rot = r.modo === 'nova' ? 'Novo termo' : r.modo === 'restaurar' ? 'Voltar versão ' + cod : 'Editar ' + cod;
  const corpo = r.passo === 'previa' ? previaPassoHTML() : cadastroHTML();
  const voltar = r.ponte ? voltarPonte() : voltarGrid();
  return `${cabecalho(trilha(rot))}
  <main class="adm-pag estreita">
    <div class="pag-voltar">${voltar}</div>
    ${r.ponte ? ponteAvisoHTML() : ''}
    ${passosHTML()}
    <section class="f-box">${corpo}</section>
    <div class="pag-voltar">${voltar}</div>
  </main>`;
}

// ---------- editor do conteúdo (mesmo de Mensagens: texto simples, parágrafos e quebras de linha) ----------
function conteudoParaHTML(t) { const h = linhasHTML(t, esc).join('<br>'); return h + (h.endsWith('<br>') ? '<br>' : ''); }
function lerEditor(el) { return semNegrito(tokensParaConteudo(lerPedacos(el, false))); }
// texto colado (Word, PDF, outro editor): fica só o texto, os parágrafos e as quebras de linha; nada do HTML colado vai para a tela
function coladoParaConteudo(cd) {
  const html = cd.getData('text/html'); let t = '';
  if (html) { const doc = new DOMParser().parseFromString(html, 'text/html'); t = semNegrito(tokensParaConteudo(lerPedacos(doc.body, true))); }
  if (!t.trim()) t = (cd.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
  return t;
}
const avisoPadrao = () => toast('O termo inteiro já sai em negrito e azul-escuro, no padrão Love Sale. Não há outra formatação.');
function estadoVisualizar() {
  const b = document.getElementById('bt-visualizar'); if (!b || !S.rasc) return;
  const tem = !!S.rasc.dados.conteudo.trim(); b.disabled = !tem;
  const a = document.getElementById('vis-ajuda'); if (a) a.textContent = tem ? 'Abre o termo pronto, no padrão Love Sale. Não salva.' : 'Escreva ou cole o conteúdo para visualizar o termo pronto.';
  const c = document.getElementById('ed-cont'); if (c) { const n = S.rasc.dados.conteudo.length; c.textContent = `${n.toLocaleString('pt-BR')} / ${LIM.conteudo.toLocaleString('pt-BR')} caracteres`; c.classList.toggle('passou', n > LIM.conteudo); }
}
const editor = () => document.getElementById('ed-conteudo');
function sincronizar() {
  const ed = editor(); if (!ed || !S.rasc) return;
  S.rasc.dados.conteudo = lerEditor(ed);
  if (S.rasc.erros.conteudo) { delete S.rasc.erros.conteudo; const c = ed.closest('.f-campo'); if (c) { c.classList.remove('tem-erro'); const e = c.querySelector(':scope > .erro'); if (e) e.remove(); } }
  estadoVisualizar(); autoSalvar();
}
function formMontar() {
  const ed = editor(); if (!ed) return;
  ed.innerHTML = conteudoParaHTML(S.rasc.dados.conteudo);
  ed.addEventListener('beforeinput', (e) => {
    const t = e.inputType || '';
    if (t === 'insertFromDrop' || t === 'deleteByDrag') { e.preventDefault(); return; }
    if (t.startsWith('format')) { e.preventDefault(); avisoPadrao(); }
  });
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[biu]$/i.test(e.key)) { e.preventDefault(); avisoPadrao(); }
  });
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    const txt = coladoParaConteudo(e.clipboardData || window.clipboardData); if (!txt) return;
    const sel = getSelection(); if (!sel.rangeCount) return; const r = sel.getRangeAt(0); r.deleteContents();
    const tmp = document.createElement('div'); tmp.innerHTML = conteudoParaHTML(txt);
    const frag = document.createDocumentFragment(); let ultimo = null; while (tmp.firstChild) { ultimo = tmp.firstChild; frag.appendChild(ultimo); }
    r.insertNode(frag); if (ultimo) { const nr = document.createRange(); nr.setStartAfter(ultimo); nr.collapse(true); sel.removeAllRanges(); sel.addRange(nr); }
    sincronizar();
  });
  ed.addEventListener('drop', (e) => e.preventDefault());
  ed.addEventListener('input', sincronizar);
}

// ---------- validação e passos ----------
function validarCadastro() {
  const d = S.rasc.dados; const e = {};
  if (!d.modulo) e.modulo = 'Escolha o módulo na tabela.';
  if (!d.titulo.trim()) e.titulo = 'Escreva o título do termo.';
  if (!d.feito_por.trim()) e.feito_por = 'Diga quem escreveu o termo.';
  if (!d.destinatarios.length) e.destinatarios = 'Escolha pelo menos um destinatário.';
  if (!d.conteudo.trim()) e.conteudo = 'Escreva ou cole o conteúdo do termo.';
  else if (d.conteudo.length > LIM.conteudo) e.conteudo = `O termo tem ${d.conteudo.length.toLocaleString('pt-BR')} caracteres. O limite desta prévia é ${LIM.conteudo.toLocaleString('pt-BR')}.`;
  return e;
}
function irPasso(p) {
  const r = S.rasc; r.erro = '';
  if (p === 'previa' && r.passo === 'cadastro') {
    const ed = editor(); if (ed) r.dados.conteudo = lerEditor(ed);
    r.dados.titulo = r.dados.titulo.trim(); r.dados.feito_por = r.dados.feito_por.trim();
    r.erros = validarCadastro();
    if (Object.keys(r.erros).length) { r.erro = 'Corrija os campos marcados em vermelho.'; render(); const c = document.querySelector('.tem-erro'); if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  }
  r.passo = p; salvarTela(); render(); window.scrollTo(0, 0);
}
function salvarFinal() {
  const r = S.rasc; const d = copia(r.dados);
  if (r.modo !== 'nova' && !oQueMudou(r.antes, d).length) { r.erro = 'Nada foi alterado. Volte e mude o termo, ou clique em Voltar ao grid.'; render(); return; }
  const m = r.modo === 'nova' ? gravarTermo({ dados: d }) : gravarTermo({ cod: r.cod, dados: d, motivo: r.modo === 'restaurar' ? `Volta para a versão ${r.versaoRest}` : 'Edição' });
  if (!m) return;
  if (r.ponte && r.modo === 'nova') { toast(`Termo ${m.cod} salvo ✓. Voltando à mensagem…`); ponteVoltar('salvo', m.cod); return; }
  const v = versaoAtual(m).versao; S.rasc = null; S.destaque = m.cod;
  if (r.modo === 'nova') { S.view = { t: 'grid' }; toast(`Termo ${m.cod} salvo ✓. Ele já aparece no grid.`); }
  else { S.view = { t: 'grid' }; toast(`Termo ${m.cod} atualizado ✓ · versão ${v} gravada no Histórico.`); }
  salvarTela(); render(); window.scrollTo(0, 0);
}

// troca só o campo (sem redesenhar a página) e devolve o foco para a opção clicada
function trocar(id, html, v) {
  const el = document.getElementById(id); if (!el) return; el.outerHTML = html;
  const b = v && [...document.querySelectorAll(`#${id} [data-v]`)].find((x) => x.dataset.v === v); if (b) b.focus({ preventScroll: true });
}
// ---------- eventos do formulário ----------
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!S.rasc || S.view.t !== 'form' || !el.dataset || !el.dataset.f) return;
  S.rasc.dados[el.dataset.f] = el.value; el.classList.toggle('vazio', !el.value); el.classList.toggle('ok', !!el.value);
  if (el.value && S.rasc.erros[el.dataset.f]) { // campo preenchido: o aviso dele some na hora (o campo 2 tem dois avisos)
    delete S.rasc.erros[el.dataset.f];
    const c = el.closest('.f-campo'); const e = c && c.querySelector(`.erro[data-erro="${el.dataset.f}"]`); if (e) e.remove();
    if (c && !c.querySelector('.erro')) c.classList.remove('tem-erro');
  }
  autoSalvar();
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el || !S.rasc || S.view.t !== 'form') return;
  switch (el.dataset.act) {
    case 'f-ir-previa': irPasso('previa'); break;
    case 'f-visualizar': abrirVisualizar(); break;
    case 'f-passo': irPasso(el.dataset.v); break;
    case 'f-salvar': salvarFinal(); break;
    // Quem recebe: só guarda a seleção (mesma ordem da tabela, como em Mensagens)
    case 'dest': { const d = S.rasc.dados; const k = el.dataset.v;
      if (d.destinatarios.includes(k)) d.destinatarios = d.destinatarios.filter((x) => x !== k);
      else { const todos = [...DESTINATARIOS, ...d.destinatarios.filter((x) => !DESTINATARIOS.includes(x))]; d.destinatarios = todos.filter((x) => x === k || d.destinatarios.includes(x)); }
      if (d.destinatarios.length) delete S.rasc.erros.destinatarios; autoSalvar(); trocar('campo-dest', campoDestHTML(), k); break; }
  }
});
