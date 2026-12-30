// ===== BASE DA PRÉVIA · CONTRATOS DE ASSINATURA DIGITAL (cópia da base de Mensagens ADM: esc, modal, toast, estado da tela) =====
// Raiz do portal (mesmo valor de LS.raiz): este arquivo fica em app/adm/<modulo>/js/. Funciona na raiz do domínio e em /home-portal-prototype/.
const RAIZ_PORTAL = new URL('../../../../', document.currentScript.src).href;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOGO_H = 'assets/logo-horizontal.png';
const LOGO_V = 'assets/logo-vertical.png';
const CORACAO_SVG = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 5.8 3.8 4.4 7.2C19.5 16.4 12 21 12 21z" fill="#E02424"/></svg>';
const ADM_NOME = 'Armando'; // no sistema real: ADM logada, lida no servidor
const agoraTxt = () => { const d = new Date(); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const hojeTxt = () => new Date().toLocaleDateString('pt-BR');
const agora = () => { const d = new Date(); return d.toLocaleDateString('pt-BR').slice(0, 5) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const mval = (id) => (document.getElementById(id) || {}).value || '';
const copia = (o) => JSON.parse(JSON.stringify(o));

// estado da tela (fica no navegador para a página voltar ao mesmo ponto depois de recarregar)
const CHAVE_TELA = 'lovesale_previa_contratos_tela_v1';
let S = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_TELA)) || null; } catch (e) { return null; } })() || { view: { t: 'inicio' }, rasc: null };
S.pop = null;
function salvarTela() { try { localStorage.setItem(CHAVE_TELA, JSON.stringify({ view: S.view, rasc: S.rasc, destaque: S.destaque || '', numeros: !!S.numeros, exemplos: !!S.exemplos })); } catch (e) {} }

// lib/kit/ls-base.js está na página só pelo cadastro das mensagens (js/mensagens.js). Pop-up, aviso, Esc e menu continuam os deste módulo:
// sem isto, o clique num botão do pop-up seria tratado duas vezes.
if (window.LS && window.LS.acoes) {
  delete window.LS.acoes.mfechar; delete window.LS.acoes.mbotao; delete window.LS.toast;
  Object.assign(window.LS, { fecharModal() {}, ir() {}, rota: () => '' });
}

// modal genérico (mesmo do protótipo)
function modal(titulo, corpo, botoes, fecharTxt, classe) {
  S._modal = { botoes };
  const el = document.getElementById('modal'); el.className = classe || '';
  el.innerHTML = `<div class="mfundo" data-act="mfechar"></div><div class="mcaixa" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="mhead"><h3>${esc(titulo)}</h3><button class="x" data-act="mfechar" aria-label="Fechar">✕</button></div><div class="mcorpo">${corpo}</div><div class="mpe">${botoes.map((b, i) => `<button class="btn ${b.cls || 'azul'}" data-act="mbotao" data-i="${i}">${esc(b.n)}</button>`).join('')}<button class="btn contorno" data-act="mfechar">${fecharTxt || (botoes.length ? 'Cancelar' : 'Fechar')}</button></div></div>`;
  el.hidden = false; const p = el.querySelector('input,textarea'); if (p) p.focus();
}
// pop-up próprio (prévia, senha, importar): conteúdo livre, por cima da página
let POP_ABRIU_EM = 0; // o segundo clique de um clique duplo cai no fundo: não pode fechar a janela que acabou de abrir
function popup(html, classe) {
  POP_ABRIU_EM = Date.now();
  const el = document.getElementById('modal'); el.className = 'pop ' + (classe || '');
  el.innerHTML = `<div class="mfundo" data-act="pop-fechar"></div>${html}`; el.hidden = false;
}
function fecharModal() { const el = document.getElementById('modal'); el.hidden = true; el.innerHTML = ''; el.className = ''; S._modal = null; S.pop = null; }
function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => (el.hidden = true), 3600); }

// cabeçalho no padrão das telas do PDF v8: logo à esquerda, título, faixa amarela embaixo
function cabecalho(trilha) {
  return `<header class="adm-topo"><div class="adm-topo-in">
    <img src="${LOGO_V}" alt="Love Sale – Rede de Negócios Imobiliários" class="adm-logo">
    <div class="adm-tit"><h1>ADM · CONTRATOS DIGITÁVEIS</h1><nav class="adm-trilha" aria-label="Você está em">${trilha}</nav></div>
    <a class="volta-menu" href="${RAIZ_PORTAL}dashboard-adm/index.html#/setor/tecnologia" title="Volta ao Menu ADM (Tecnologia) · o rascunho em andamento fica guardado neste navegador"><span aria-hidden="true">←</span> <span class="vm-l">Voltar ao </span>Menu ADM</a>
    <div class="adm-usu"><span class="av">AR</span><div><b>${esc(ADM_NOME)}</b><small>ADM · sessão com senha master</small></div></div>
  </div></header>`;
}
const STATUS_SELO = (s) => `<span class="selo ${(STATUS[s] || ['s-cinza'])[0]}" title="${esc((STATUS[s] || ['', ''])[1])}">${esc(s)}</span>`;

// cliques do modal genérico
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'mfechar') { fecharModal(); }
  else if (a === 'mbotao') { const b = S._modal && S._modal.botoes[+el.dataset.i]; const r = b && b.fn ? b.fn() : undefined; if (r === false) return; fecharModal(); render(); }
});
