// ===== MÓDULO SUPORTE v5 · ROTAS, EVENTOS E INÍCIO =====
// Rotas (hash, uma por tela: link direto, recarregar e o botão voltar do navegador funcionam):
//   SITE (corretor): #/t1 novo pedido (abre no líder de vendas; ENVIAR PARA à esquerda)
//                    #/t2 … #/t5 = novo pedido com o destino escolhido (líder, técnico, sugestões, denúncia)
//                    #/meus (grid 5, Meus pedidos) · #/pedido/<id> · #/tutorial
//   ADM (PIN):       #/adm · #/adm/lider (grid 1) · #/adm/t6/<id> · #/adm/t7/<id> · #/adm/ti (grid 2) · #/adm/t8/<id>
//                    #/adm/sugestoes (grid 3) · #/adm/ouvidoria (grid 4) · #/adm/resp/<id> · #/adm/resolver/<id> · #/adm/atrasados (grid 6) · #/adm/avisos
//   Testes:          #/testes (página com todos os testes do Suporte)
'use strict';

function rota() {
  const [caminho, busca] = location.hash.replace(/^#\/?/, '').split('?');
  const p = caminho.split('/').filter(Boolean);
  return { p, q: new URLSearchParams(busca || ''), area: p[0] === 'adm' ? 'ADM' : p[0] === 'testes' ? 'TESTES' : 'SITE' };
}
function telaSite(r) {
  switch (r.p[0] || 't1') {
    case 't1': case 't2': case 't3': case 't4': case 't5': return tela1(DESTINO_DA_ROTA[r.p[0] || 't1']);
    case 'meus': return grid5(r.q.get('p'));
    case 'pedido': return telaPedido(r.p[1]);
    case 'tutorial': return telaTutorial();
    // PRÉVIA UNIFICADA (12/12/2026): o "‹ VOLTAR" da tela 1 aponta para #/cancelar, que não tinha rota e ficava na tela 1.
    // Agora volta à área do site de onde o corretor veio (a Home, pelo botão SUPORTE).
    case 'cancelar': setTimeout(sair, 0); return tela1('lider');
    default: return tela1('lider');
  }
}
function telaAdm(r) {
  const ver = r.q.get('ver') === '1';
  switch (r.p[1] || '') {
    case '': return telaHub();
    case 'lider': return grid1();
    case 't6': return tela6(r.p[2]);
    case 't7': return tela7(r.p[2]);
    case 'ti': return grid2();
    case 't8': return tela8(r.p[2], ver);
    case 'sugestoes': return grid34('sugestao');
    case 'ouvidoria': return grid34('ouvidoria');
    case 'resp': if (ver) marcarEmAnalise(pedido(r.p[2])); return telaRespGestor(r.p[2], ver);
    case 'resolver': return telaResolver(r.p[2]);
    case 'atrasados': return grid6();
    case 'avisos': return telaAvisos();
    default: return telaHub();
  }
}
function render() {
  conferirPrazos();
  const r = rota();
  let html;
  if (r.area === 'ADM') html = pinValido() ? (pinRenovar(), telaAdm(r)) : telaPin();
  else if (r.area === 'TESTES') html = `<div class="principal cheia">${siteTopo()}${btTodosHTML()}</div>`;
  else html = telaSite(r);
  document.getElementById('app').innerHTML = html + modalHTML() + btHTML();
  document.title = (document.querySelector('.cab h1')?.textContent || document.querySelector('[data-tela]')?.dataset.tela || 'Suporte') + ' · Suporte · Love Sale';
  if (r.area === 'ADM' && !pinValido()) setTimeout(() => document.getElementById('pin')?.focus(), 0);
}
function toast(t) {
  const e = document.getElementById('toast'); e.textContent = t; e.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { e.hidden = true; }, 3800);
}
const sair = () => { location.href = origemSite(); }; // volta à área do site de onde o corretor veio
// Limpar (e Cancelar, que limpa e sai) pergunta antes, se houver algo escrito
function limpar(depois) {
  if (temAlgoEscrito()) { MODAL = { tipo: 'limpar', depois }; render(); return; }
  limparOk(depois);
}
function limparOk(depois) {
  apagarForm();
  ERROS = {};
  MODAL = null;
  if (depois) depois(); else render();
}

// ---- cliques ----
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (BT.menu && !ev.target.closest('.bt-area')) { BT.menu = false; if (!el) { render(); return; } }
  if (!el) return;
  const act = el.dataset.act;
  if (act.startsWith('bt-')) { if (act === 'bt-ir') { BT.painel = false; return; } if (btAcao(act, el, ev.target)) ev.preventDefault(); return; }
  switch (act) {
    case 'cancelar': ev.preventDefault(); limpar(sair); return;
    case 'limpar': limpar(); return;
    case 'limpar-ok': if (MODAL && MODAL.tipo === 'limpar') limparOk(MODAL.depois); return;
    case 'sobre': MODAL = { tipo: 'sobre' }; render(); return;
    case 'notas': { const pg = btPagina(); MODAL = { tipo: 'notas', chave: pg.chave, rotulo: `${pg.area} · ${pg.rotulo}` }; render(); setTimeout(() => document.getElementById('nota-nova')?.focus(), 0); return; }
    case 'tutorial': location.hash = '#/tutorial'; return;
    case 'fechar-modal': MODAL = null; render(); return;
    // a mensagem SU-04/SU-08/SU-12 só fecha pelo próprio botão (um clique duplo no ENVIAR não a fecha antes de ser lida)
    case 'fundo-modal': if (ev.target === el && MODAL && MODAL.tipo !== 'msg') { MODAL = null; render(); } return;
    case 'msg-ok': { const ir = MODAL && MODAL.ir; MODAL = null; if (ir && ir !== location.hash) location.hash = ir; else render(); return; }
    case 'nota-add': { const i = document.getElementById('nota-nova'); const t = (i?.value || '').trim(); if (!t) { i?.focus(); toast('Escreva a nota antes de adicionar.'); return; }
      (S.notas[MODAL.chave] = S.notas[MODAL.chave] || []).push({ texto: t, feito: false, ts: Date.now() }); salvar(); render(); setTimeout(() => document.getElementById('nota-nova')?.focus(), 0); return; }
    case 'destino': location.hash = DESTINOS[el.dataset.d].rota; return; // cada destino tem o seu rascunho
    case 'opcao': { rasc(el.dataset.k)[el.dataset.nome] = el.dataset.v; delete ERROS[el.dataset.nome]; guardarRasc(el.dataset.k); render();
      [...document.querySelectorAll('.chip')].find((b) => b.dataset.f === el.dataset.f && b.dataset.v === el.dataset.v)?.focus({ preventScroll: true });
      document.getElementById(`f-${el.dataset.f}_outro`)?.focus({ preventScroll: true }); return; } // "Outro" e "Outra": já pode escrever
    case 'enviar-destino': return enviarDestino(el.dataset.d);
    case 'enviar-t6': case 'enviar-t7': case 'enviar-t8': case 'enviar-rg': case 'enviar-rs': return enviarADM(act, el.dataset.id);
    case 'ver-anexo': ApiSuporteArea.abrirAnexo(el.dataset.ref, el.dataset.tipo).then((ok) => { if (!ok) toast('Este arquivo não está guardado neste navegador.'); }); return;
    case 'tirar-anexo': { const r = rasc(el.dataset.k); const [fora] = (r.anexos || []).splice(Number(el.dataset.i), 1); ApiSuporteArea.apagarAnexo(fora && fora.ref); formSite().tinhaAnexo = false; guardarRasc(el.dataset.k); render(); toast('Anexo retirado do pedido (ainda não enviado).'); return; }
    case 'resolveu': { const p = pedido(el.dataset.id); if (!p || !podeResolver(p) || p.corretor_id !== S.corretor_id) return; const sim = el.dataset.sim === '1';
      resolveu(p, sim); ApiSuporteArea.ignorarSegundoClique(); toast(sim ? 'Obrigado! Pedido fechado.' : 'Pedido reaberto. Quem respondeu vai ver de novo.'); render(); return; }
    case 'pin-ok': return pinConferir();
    case 'pin-olho': { const i = document.getElementById('pin'); if (i) { const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; el.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha'); i.focus(); } return; }
    case 'mais24': S.horas_extra = (S.horas_extra || 0) + 24; salvar(); render(); toast('Relógio da prévia adiantado 24 h (só nesta simulação).'); return;
    case 'zerar-relogio': S.horas_extra = 0; salvar(); render(); return;
    case 'cobrar': return cobrar(el.dataset.id);
    case 'restaurar': MODAL = { tipo: 'restaurar' }; render(); return;
    case 'restaurar-ok': MODAL = null; restaurarExemplos(); render(); toast('Exemplos restaurados.'); return;
  }
});
// ---- campos ----
let salvarTimer = null;
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.r && el.type !== 'radio' && el.type !== 'checkbox') {
    rasc(el.dataset.r)[el.name] = el.value;
    if (ERROS[el.name]) { delete ERROS[el.name]; const c = el.closest('.campo'); c?.classList.remove('tem-erro'); c?.querySelector('.erro')?.remove(); el.removeAttribute('aria-invalid'); }
    if (doSite(el.dataset.r)) guardarForm();
    else { clearTimeout(salvarTimer); salvarTimer = setTimeout(salvar, 250); } // rascunho: nada se perde ao sair
  }
  if (el.dataset.btTexto) btMudar(el.dataset.btTexto, (t) => { t.linha_1 = el.value; });
  const conta = el.id && document.querySelector(`[data-conta="${el.id}"]`);
  if (conta) conta.textContent = `${el.value.length}/${el.maxLength}`;
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.r && (el.type === 'radio' || el.type === 'checkbox')) { rasc(el.dataset.r)[el.name] = el.type === 'checkbox' ? el.checked : el.value; guardarRasc(el.dataset.r); if (ERROS[el.name]) { delete ERROS[el.name]; render(); } return; }
  if (el.dataset.anexo) { const fs = [...el.files]; el.value = ''; if (fs.length) adicionarAnexos(el.dataset.anexo, el.dataset.tipo, fs); return; }
  const act = el.dataset.act;
  if (act === 'trocar-corretor') { S.corretor_id = el.value; ERROS = {}; salvar(); render(); toast('Agora você vê o site como ' + corretor(el.value).nome + ' (simulação).'); }
  if (act === 'trocar-perfil') { S.perfil_adm = el.value; salvar(); render(); toast('Perfil da ADM: ' + perfil().nome + ' (simulação).'); }
  if (act === 'nota-feita') { const n = S.notas[MODAL.chave][Number(el.dataset.i)]; n.feito = el.checked; salvar(); render(); }
  if (act === 'bt-filtro-area') { BT.filtroArea = el.value; render(); }
  if (act === 'bt-filtro-sit') { BT.filtroSit = el.value; render(); }
});
document.addEventListener('keydown', (ev) => {
  const alvo = ev.target.closest && ev.target.closest('[data-alvo]');
  if (alvo && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); document.getElementById(alvo.dataset.alvo)?.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'pin') pinConferir();
  if (ev.key === 'Escape') { if (MODAL && MODAL.tipo !== 'msg') { MODAL = null; render(); } else if (BT.painel) btAcao('bt-fechar', ev.target); else if (BT.menu) { BT.menu = false; render(); } }
});
window.addEventListener('hashchange', () => { ERROS = {}; if (MODAL && MODAL.tipo !== 'msg') MODAL = null; BT.menu = false; BT.painel = false; BT.popup = false; render(); window.scrollTo(0, 0);
});
// outra aba (portal, ADM) mudou os dados: recarrega para não gravar por cima com uma cópia velha
window.addEventListener('storage', (ev) => { if (ev.key === CHAVE) { carregar(); render(); } });
window.addEventListener('pageshow', (ev) => { if (ev.persisted) { carregar(); render(); } });
setInterval(() => { if (!document.hidden && !document.querySelector('textarea:focus, input:focus')) render(); }, 60000); // prazo de 48 h e relógio

// ---- início ----
(function iniciar() {
  const de = new URLSearchParams(location.search).get('de');
  if (de && /^#\/[\w/-]*$/.test(de)) { try { sessionStorage.setItem('suporte_de', de); } catch (e) {} }
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  if (!location.hash) history.replaceState(null, '', location.pathname + '#/t1');
  carregar();
  try { BT.cache = JSON.parse(localStorage.getItem(BT_LOCAL) || '[]'); } catch (e) {}
  render();
  btCarregar().then(render);
})();
