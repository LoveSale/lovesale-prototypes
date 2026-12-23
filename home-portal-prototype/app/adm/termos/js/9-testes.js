
// ===== TESTES DO ARMANDO · componente reaproveitado do protótipo de Advogados (BT-01 a BT-22) =====
// Botão flutuante [TESTES] abaixo de [Notas], em todas as páginas. Até 20 testes abertos por página.
// CONTROLE DE TERMOS: armazenamento, módulo e chaves de página próprios (separados de Mensagens ADM).
// Cada teste grava onde foi aberto (pagina_url, modulo, tela) e quem criou/concluiu (usuário do login, no servidor).
const CHAVE_TESTES = 'lovesale_testes_previa_termos';
// Aberto direto no computador (file://) ou em http local: salva só neste navegador.
// Publicado (https, na Vercel): liga sozinho e grava na API /api/testes-modulos (Vercel Blob), como no protótipo de Advogados.
// Prévia unificada: também no servidor local (servidor-local.mjs, API com armazenamento em memória e dados fictícios).
const USAR_SERVIDOR_TESTES = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const TESTES_API = RAIZ_PORTAL + 'api/testes-modulos?modulo=termos'; // cada módulo tem o seu arquivo de testes
const TESTES_MAX = 20;
const TESTE_LIMITE = 300; // BT-11: até 300 caracteres. A API aceita os mesmos 300 e recusa acima disso (nada é cortado).
const avisoLimite = (n) => `O teste tem ${n} caracteres. O limite é ${TESTE_LIMITE}: encurte o texto para salvar.`;
const contadorTxt = (n) => `${n}/${TESTE_LIMITE} caracteres`;
const MODULO = 'Controle de Termos';
let testesTimer = null, testesStatus = '';
function testesTodos() { try { return JSON.parse(localStorage.getItem(CHAVE_TESTES) || '{}'); } catch (e) { return S._testesMem || (S._testesMem = {}); } }
function testesSalvar(o) { try { localStorage.setItem(CHAVE_TESTES, JSON.stringify(o)); } catch (e) { S._testesMem = o; } }
const textoTeste = (t) => [(t.linha_1 || '').trim(), (t.linha_2 || '').trim()].filter(Boolean).join(' · ');
function testesDaPagina(k) {
  const T = Object.values(testesTodos()).filter((t) => t && !t.apagado && t.tela_id === k);
  const abertos = T.filter((t) => !t.concluido).sort((a, b) => (a.criado_ts || 0) - (b.criado_ts || 0));
  const feitos = T.filter((t) => t.concluido).sort((a, b) => (a.concluido_ts || 0) - (b.concluido_ts || 0));
  return { abertos, feitos };
}
function testeAlterar(id, mud) {
  const T = testesTodos(); const t = T[id]; if (!t) return null;
  Object.assign(t, mud, { ts: Date.now(), sync: 0 }); testesSalvar(T); testesAgendar(); return t;
}
function testeNovo(texto) {
  const [k, nome] = paginaAtual();
  if (testesDaPagina(k).abertos.length >= TESTES_MAX) { toast('Limite de ' + TESTES_MAX + ' testes abertos nesta página. Conclua ou apague um teste.'); return null; }
  const id = 't-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const agoraTs = Date.now();
  const t = { id, pagina_url: location.origin + location.pathname + '?tela=' + encodeURIComponent(k), modulo: MODULO, tela_id: k, tela: nome,
    linha_1: String(texto || '').trim(), linha_2: '', concluido: false, criado_ts: agoraTs, criado_em: agora(), criado_por: '', concluido_em: '', concluido_por: '', ts: agoraTs, sync: 0 };
  const T = testesTodos(); T[id] = t; testesSalvar(T); testesAgendar(); return t;
}
// BT-13: com um pop-up aberto (ex.: Prévia, Visualizar termo, Senha), o Botão Testes fica acessível por cima dele (css/7-testes.css),
// o teste fica ligado à chave do pop-up (paginaAtual) e os avisos do Testes abrem por cima: ao fechar, o pop-up volta como estava.
function modalSobrePop(abrir) {
  const m = document.getElementById('modal');
  const st = !m.hidden && m.classList.contains('pop') && S.pop ? { pop: S.pop, html: m.innerHTML, cls: m.className } : null;
  abrir();
  if (!st) return;
  const obs = new MutationObserver(() => {
    if (!m.hidden) return; obs.disconnect();
    if (S._semVolta) return; // "ir para a página do teste" troca de tela: não reabre o pop-up
    S.pop = st.pop;
    if (st.pop.t === 'padrao' && typeof mpRender === 'function') mpRender(); // Mensagens padrão volta na mesma aba e mensagem
    else { m.className = st.cls; m.innerHTML = st.html; m.hidden = false; }
  });
  obs.observe(m, { attributes: true, attributeFilter: ['hidden'] });
}
const modalT = (...a) => modalSobrePop(() => modal(...a));
// Pop-up para escrever o teste: não deixa salvar vazio
function popupNovoTeste() {
  const [k, nome] = paginaAtual();
  if (testesDaPagina(k).abertos.length >= TESTES_MAX) { toast('Limite de ' + TESTES_MAX + ' testes abertos nesta página. Conclua ou apague um teste.'); return; }
  modalT('Novo teste · ' + nome, `<p class="mp">Escreva aqui o que você testou ou o que precisa ser corrigido <b>nesta página</b>.</p>
    <label class="campo"><div class="rot teste-rot">✏️ Digite aqui o que precisa ser testado ou corrigido <span class="ast">*</span></div><textarea id="teste_txt" class="inp vazio teste-txt" rows="4" aria-describedby="teste_cont teste_err"></textarea></label>
    <div class="teste-cont" id="teste_cont">${contadorTxt(0)}</div>
    <div class="erro teste-erro" id="teste_err" role="alert" hidden>Escreva o teste antes de salvar. Clique no quadro branco acima e digite.</div>`,
    [{ n: 'Salvar teste', cls: 'azul', fn: () => {
      const txt = mval('teste_txt').trim();
      const recusa = txt.length < 3 ? 'Escreva o teste antes de salvar. Clique no quadro branco acima e digite.' : txt.length > TESTE_LIMITE ? avisoLimite(txt.length) : '';
      if (recusa) { const e = document.getElementById('teste_err'); e.textContent = recusa; e.hidden = false; const ta = document.getElementById('teste_txt'); ta.classList.add('treme'); setTimeout(() => ta.classList.remove('treme'), 500); ta.focus(); return false; }
      const t = testeNovo(txt); S._testes = true; S._testesAntes = true; setTimeout(() => { render(); testesInfo(); if (t) { toast('Teste salvo ✓'); testesMostrar(t.id); } }, 0);
    } }], 'Cancelar');
  ativarFocoTeste();
}
// Pop-up do novo teste: fica no centro, por cima de tudo, e o cursor sempre volta para o quadro de texto
function ativarFocoTeste() {
  const m = document.getElementById('modal'); m.classList.add('modal-teste');
  const ta = () => document.getElementById('teste_txt');
  const focar = () => { const t = ta(); if (t && document.activeElement !== t) { t.focus(); const n = t.value.length; t.setSelectionRange(n, n); } };
  setTimeout(focar, 30);
  const aoClicar = (ev) => { if (!ta()) return; if (!ev.target.closest('button')) setTimeout(focar, 0); };
  const aoTeclar = (ev) => {
    const t = ta(); if (!t) return;
    if (document.activeElement === t || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key && ev.key.length === 1) { ev.preventDefault(); t.focus(); t.value += ev.key; t.dispatchEvent(new Event('input', { bubbles: true })); }
    else if (ev.key === 'Backspace') { ev.preventDefault(); t.focus(); t.value = t.value.slice(0, -1); }
  };
  const aoVoltar = () => setTimeout(focar, 50);
  m.addEventListener('mousedown', aoClicar); window.addEventListener('keydown', aoTeclar, true); window.addEventListener('focus', aoVoltar);
  const obs = new MutationObserver(() => { if (!ta()) { m.classList.remove('modal-teste'); m.removeEventListener('mousedown', aoClicar); window.removeEventListener('keydown', aoTeclar, true); window.removeEventListener('focus', aoVoltar); obs.disconnect(); } });
  obs.observe(m, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
}

// ----- servidor -----
function testesAgendar() { if (!USAR_SERVIDOR_TESTES) return; clearTimeout(testesTimer); testesTimer = setTimeout(testesEnviar, 2500); }
async function testesEnviar() {
  if (!USAR_SERVIDOR_TESTES) return;
  const pend = Object.values(testesTodos()).filter((t) => t && !t.sync);
  for (const t of pend) {
    try {
      const { sync, ...dados } = t;
      const r = await fetch(TESTES_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(dados) });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json().catch(() => ({}));
      const T = testesTodos(); const atual = T[t.id];
      if (atual && atual.ts === t.ts) { atual.sync = Date.now(); if (j.teste) { ['criado_por', 'concluido_por'].forEach((c) => { if (j.teste[c]) atual[c] = j.teste[c]; }); } testesSalvar(T); }
      testesStatus = 'ok';
    } catch (e) { testesStatus = 'erro'; }
  }
  testesInfo();
}
async function testesBaixar() {
  if (!USAR_SERVIDOR_TESTES) return;
  try {
    const r = await fetch(TESTES_API, { credentials: 'same-origin', cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
    const j = await r.json(); const T = testesTodos(); let mudou = false;
    (j.testes || []).forEach((s) => { const l = T[s.id]; if (!l || (l.sync && (s.ts || 0) > (l.ts || 0))) { T[s.id] = { ...s, sync: Date.now() }; mudou = true; } });
    if (mudou) { testesSalvar(T); if (!S._testes) render(); }
    testesStatus = 'ok';
  } catch (e) { testesStatus = 'erro'; }
  testesInfo();
}
function testesInfo() {
  const el = document.querySelector('.ts-sync'); if (!el) return;
  const pend = Object.values(testesTodos()).some((t) => t && !t.sync);
  el.textContent = !USAR_SERVIDOR_TESTES ? 'Salvo só neste navegador.' : testesStatus === 'erro' ? 'Sem conexão com o servidor: fica guardado aqui e é enviado depois.' : pend ? 'Salvando…' : '✓ Salvo no servidor';
  el.className = 'ts-sync ' + (testesStatus === 'erro' ? 'erro' : pend ? 'pend' : 'ok');
}
window.addEventListener('pagehide', () => { testesLimparVazios(); });
if (USAR_SERVIDOR_TESTES) { setTimeout(() => { testesLimparVazios(); testesEnviar().then(testesBaixar); }, 900); setInterval(() => { if (Object.values(testesTodos()).some((t) => t && !t.sync)) testesEnviar(); }, 60000); }

// ----- botão, menu e painel -----
const TESTES_ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v3h8V3"/><path d="m8 12 2 2 4-4"/><path d="M8 17h8"/></svg>';
// Balões dos botões (padrão de Lojas Comerciais · components/modulos-adm/baloes-shim.js): "Editar balões" no menu Testes,
// enquanto a área do módulo não estiver travada em lib/baloes-textos.js. fecharMenuTestes() é a ação "ts-menu" do kit.
function baloesMenuHTML() {
  const B = window.LS && window.LS.edicaoBaloes;
  return B ? `<button role="menuitem" data-act="bl-modo">💬 ${B.ativo() ? 'Parar de editar balões' : 'Editar balões'} <span>textos que explicam os botões</span></button>` : '';
}
function fecharMenuTestes() { if (!S._testesMenu) return; S._testesMenu = false; S._testes = !!S._testesAntes; render(); }
function testesHTML() {
  const [k, nome] = paginaAtual(); const { abertos, feitos } = testesDaPagina(k);
  let h = `<button class="testes-fab" data-act="testes-menu" aria-haspopup="menu" aria-expanded="${!!S._testesMenu}" title="Testes do Armando">${TESTES_ICONE}<small>Testes</small>${abertos.length ? `<span class="tf-n">${abertos.length}</span>` : ''}</button>`;
  if (S._testesMenu) h += `<div class="testes-menu" role="menu">
      <button role="menuitem" data-act="testes-pagina">☑ Testes desta página <span>${abertos.length} aberto(s)</span></button>
      <button role="menuitem" data-act="testes-criar" ${abertos.length >= TESTES_MAX ? 'disabled' : ''}>＋ Criar teste <span>${abertos.length >= TESTES_MAX ? 'limite de 20 atingido' : 'nesta página'}</span></button>
      <button role="menuitem" data-act="testes-todos">☰ Ver página de testes <span>de todas as páginas</span></button>${baloesMenuHTML()}</div>`;
  if (!S._testes) return h;
  const linha = (t, i) => `<div class="ts-item ${t.concluido ? 'feito' : ''}" data-id="${t.id}">
      <label class="ts-ck"><input type="checkbox" data-teste-ck="${t.id}" ${t.concluido ? 'checked' : ''} aria-label="Marcar teste ${i + 1} como concluído"><span aria-hidden="true">✓</span></label>
      <div class="ts-txt"><textarea class="inp ts-l1 ${excesso(t.id) ? 'passou' : ''}" data-teste="${t.id}" data-campo="linha_1" rows="3" placeholder="Escreva o teste aqui" aria-describedby="cont-${t.id}" ${t.concluido ? 'readonly' : ''}>${esc(excesso(t.id) || textoTeste(t))}</textarea>
        ${t.concluido ? '' : `<small class="ts-cont ${excesso(t.id) ? 'passou' : ''}" id="cont-${t.id}" role="status">${excesso(t.id) ? esc(avisoLimite(excesso(t.id).length)) + ' Este texto ainda não foi salvo.' : contadorTxt(textoTeste(t).length)}</small>`}
        ${t.concluido ? `<small>Concluído em ${esc(t.concluido_em)}${t.concluido_por ? ' por ' + esc(t.concluido_por) : ''}</small>` : ''}</div>
      <button class="ts-del" data-act="teste-apagar" data-id="${t.id}" aria-label="Apagar teste" title="Apagar teste">🗑</button></div>`;
  h += `<aside class="testes-painel" role="dialog" aria-label="Testes do Armando">
    <div class="ts-top"><div class="ts-logo"><img src="${LOGO_H}" alt="Love Sale"></div><div class="ts-tit"><b>TESTES DO ARMANDO</b><small>Anotações de teste desta página · só ADM</small></div>
      <div class="ts-pin">📍 ${esc(MODULO)} · ${esc(nome)}</div><button class="ts-x" data-act="testes-fechar" aria-label="Fechar">✕</button></div>
    <div class="ts-corpo">
      <div class="ts-cont"><span>Abertos: <b>${abertos.length}</b></span><span>Concluídos: <b>${feitos.length}</b></span><span>Limite: <b>${TESTES_MAX}</b> check boxes por página</span><span class="ts-sync"></span></div>
      ${abertos.map(linha).join('') || '<div class="ts-vazio">Nenhum teste aberto nesta página.</div>'}
      <button class="btn azul" data-act="testes-criar" ${abertos.length >= TESTES_MAX ? 'disabled' : ''}>+ Novo teste</button>
      ${feitos.length ? `<div class="ts-feitos-t">✓ CONCLUÍDOS · vão para o final</div>${feitos.map(linha).join('')}` : ''}
      <div class="ts-pe">Rede Love Sale · tratando você com respeito e carinho · <button class="link" data-act="testes-todos">ver todos os testes</button></div>
    </div></aside>`;
  return h;
}
function testesLimparVazios() {
  const T = testesTodos(); let mudou = false;
  Object.values(T).forEach((t) => { if (t && !t.apagado && !t.concluido && !(t.linha_1 || '').trim() && !(t.linha_2 || '').trim()) { t.apagado = true; t.ts = Date.now(); t.sync = 0; mudou = true; } });
  if (mudou) { testesSalvar(T); testesAgendar(); }
}
function testesFocar(id) { setTimeout(() => { const i = document.querySelector('[data-teste="' + id + '"][data-campo="linha_1"]'); if (i) i.focus(); }, 0); }

// digitação: salva a cada campo (sem redesenhar, para não perder o cursor)
// acima de 300 caracteres não salva: guarda o texto na tela e mostra o aviso até a pessoa encurtar
const excesso = (id) => (S._testesExcesso || {})[id] || '';
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.id === 'teste_txt') { const n = el.value.trim().length; const c = document.getElementById('teste_cont'); if (c) { c.textContent = n > TESTE_LIMITE ? avisoLimite(n) : contadorTxt(n); c.classList.toggle('passou', n > TESTE_LIMITE); } const e = document.getElementById('teste_err'); if (e && n <= TESTE_LIMITE && n >= 3) e.hidden = true; return; }
  if (!el.dataset || !el.dataset.teste) return;
  const id = el.dataset.teste; const n = el.value.length; const c = document.getElementById('cont-' + id);
  S._testesExcesso = S._testesExcesso || {};
  if (n > TESTE_LIMITE) { S._testesExcesso[id] = el.value; el.classList.add('passou'); if (c) { c.textContent = avisoLimite(n) + ' Este texto ainda não foi salvo.'; c.classList.add('passou'); } return; }
  delete S._testesExcesso[id]; el.classList.remove('passou'); if (c) { c.textContent = contadorTxt(n); c.classList.remove('passou'); }
  testeAlterar(id, { linha_1: el.value, linha_2: '' }); testesInfo();
});
// check box: concluído vai para o final; desmarcar volta para os abertos
document.addEventListener('change', (ev) => {
  const el = ev.target; if (!el.dataset || !el.dataset.testeCk) return;
  const id = el.dataset.testeCk;
  if (!el.checked) { const [k] = paginaAtual(); if (testesDaPagina(k).abertos.length >= TESTES_MAX) { el.checked = true; toast('Já há 20 testes abertos nesta página.'); return; } }
  const ts = Date.now(); const d = new Date(ts);
  testeAlterar(id, el.checked ? { concluido: true, concluido_ts: ts, concluido_em: d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), concluido_por: '' } : { concluido: false, concluido_ts: 0, concluido_em: '', concluido_por: '' });
  render();
  const ck = document.querySelector('[data-teste-ck="' + id + '"]'); if (ck) ck.focus();
});
window.addEventListener('click', (ev) => {
  // clicar fora do pop-up do novo teste não fecha: só devolve o cursor para o quadro de texto
  if (ev.target.classList && ev.target.classList.contains('mfundo') && document.getElementById('modal').classList.contains('modal-teste')) { ev.stopImmediatePropagation(); ev.preventDefault(); const t = document.getElementById('teste_txt'); if (t) { t.focus(); t.classList.add('treme'); setTimeout(() => t.classList.remove('treme'), 500); } return; }
  const el = ev.target.closest('[data-act]');
  if (S._testesMenu && !ev.target.closest('.testes-menu') && !(el && el.dataset.act === 'testes-menu')) { S._testesMenu = false; S._testes = !!S._testesAntes; render(); }
  if (!el) return;
  const a = el.dataset.act; const pare = () => { ev.stopImmediatePropagation(); ev.preventDefault(); };
  switch (a) {
    case 'testes-menu': pare();
      if (S._testesMenu) { S._testesMenu = false; S._testes = !!S._testesAntes; } // fechar o menu sem escolher: volta como estava
      else { if (S._testes && avisarTesteVazio()) return; if (S._testes && temExcesso()) return; S._testesAntes = !!S._testes; S._testes = false; S._testesMenu = true; } // o menu nunca fica por cima do painel
      render(); { const b = document.querySelector('.testes-menu button'); if (b && S._testesMenu) b.focus(); } return;
    case 'testes-pagina': pare(); S._testesMenu = false; S._testes = true; S._testesAntes = true; S._notas = false; render(); testesInfo(); return;
    case 'testes-criar': pare(); S._testesMenu = false; S._testes = !!S._testesAntes; S._notas = false; render(); testesInfo(); popupNovoTeste(); return; // cancelar o formulário volta ao estado anterior
    case 'testes-fechar': pare(); if (avisarTesteVazio() || temExcesso()) return; S._testes = false; S._testesAntes = false; testesLimparVazios(); clearTimeout(testesTimer); testesEnviar(); render(); return;
    case 'teste-apagar': pare(); { const t = testesTodos()[el.dataset.id]; const vazio = t && !t.linha_1 && !t.linha_2;
      const apagar = () => { testeAlterar(el.dataset.id, { apagado: true }); render(); };
      if (vazio) apagar(); else modalT('Apagar teste?', `<p class="mp">Apagar o teste <b>${esc(t.linha_1 || 'sem assunto')}</b>? Ele some desta página e da página de testes.</p>`, [{ n: 'Apagar', cls: 'verm', fn: apagar }]); } return;
    case 'testes-todos': pare(); S._testesMenu = false; if (USAR_SERVIDOR_TESTES) { testesEnviar(); location.href = 'testes/index.html?de=' + encodeURIComponent(paginaAtual()[0]); } else testesTodosModal(); return; // BT-19, BT-20: mesma aba
    case 'teste-ir': pare(); S._semVolta = true; setTimeout(() => { S._semVolta = false; }, 0); fecharModal(); irParaPagina(el.dataset.v); S._testes = true; render(); return;
  }
}, true);
// Esc com o menu Testes aberto: fecha só o menu, antes de qualquer outro Esc (ex.: o pop-up "Mensagens padrão"
// continua aberto, na mesma aba e com a mesma mensagem). Com o menu já fechado, o próximo Esc segue o fluxo normal.
window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !S._testesMenu || document.getElementById('modal').classList.contains('modal-teste')) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  S._testesMenu = false; S._testes = !!S._testesAntes; render(); const f = document.querySelector('.testes-fab'); if (f) f.focus();
}, true);
window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !(S._testes || S._testesMenu) || !document.getElementById('modal').hidden) return;
  if (S._testesMenu) { S._testesMenu = false; S._testes = !!S._testesAntes; render(); const f = document.querySelector('.testes-fab'); if (f) f.focus(); return; }
  if (avisarTesteVazio() || temExcesso()) return; testesLimparVazios(); S._testes = false; S._testesAntes = false; render();
});
function temExcesso() {
  const id = Object.keys(S._testesExcesso || {})[0]; if (!id) return false;
  modalT('Um teste passou do limite', `<p class="mp">Um teste está com <b>${excesso(id).length} caracteres</b>. O limite é ${TESTE_LIMITE}. O texto novo não foi salvo: encurte-o para salvar, ou descarte a mudança.</p>`,
    [{ n: 'Encurtar o texto', cls: 'azul', fn: () => { setTimeout(() => { const i = document.querySelector('[data-teste="' + id + '"]'); if (i) { i.focus(); i.classList.add('treme'); setTimeout(() => i.classList.remove('treme'), 500); } }, 50); } },
     { n: 'Descartar a mudança', cls: 'verm', fn: () => { delete S._testesExcesso[id]; } }], 'Voltar');
  return true;
}
// depois de salvar um teste novo: painel aberto e o teste novo à vista
function testesMostrar(id) { setTimeout(() => { const i = document.querySelector('.ts-item[data-id="' + id + '"]'); if (i) { i.scrollIntoView({ block: 'nearest' }); i.classList.add('novo'); setTimeout(() => i.classList.remove('novo'), 1600); } }, 30); }

function avisarTesteVazio() {
  const [k] = paginaAtual(); const vazio = testesDaPagina(k).abertos.find((t) => !textoTeste(t));
  if (!vazio) return false;
  modalT('Um teste ficou sem texto', `<p class="mp">Há um teste <b>sem nada escrito</b> nesta página. Escreva o que precisa ser testado, ou apague esse teste.</p>`,
    [{ n: 'Escrever o teste', cls: 'azul', fn: () => { setTimeout(() => { const i = document.querySelector('[data-teste="' + vazio.id + '"]'); if (i) { i.focus(); i.classList.add('treme'); setTimeout(() => i.classList.remove('treme'), 500); } }, 50); } },
     { n: 'Apagar esse teste', cls: 'verm', fn: () => { testeAlterar(vazio.id, { apagado: true }); } }], 'Voltar');
  return true;
}

// ----- visão geral de todos os testes (no site real é a página /testes, protegida por login) -----
function testesTodosModal() {
  const T = Object.values(testesTodos()).filter((t) => t && !t.apagado && textoTeste(t));
  const grupos = {}; T.forEach((t) => { (grupos[t.tela_id] = grupos[t.tela_id] || { nome: t.tela, itens: [] }).itens.push(t); });
  const corpo = Object.entries(grupos).map(([k, g]) => `<div class="tt-grupo"><div class="tt-g-t"><b>${esc(g.nome)}</b><button class="btn contorno" data-act="teste-ir" data-v="${esc(k)}">Ir para esta página →</button></div>
    ${g.itens.sort((a, b) => (a.concluido - b.concluido) || (a.ordem - b.ordem)).map((t) => `<div class="tt-item ${t.concluido ? 'feito' : ''}">${t.concluido ? '✓' : '☐'} ${esc(textoTeste(t))}</div>`).join('')}</div>`).join('');
  modalT('Todos os testes · ' + MODULO, corpo || '<p class="mp">Ainda não há testes.</p>', [], 'Fechar');
}
