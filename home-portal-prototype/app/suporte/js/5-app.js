// ===== MÓDULO SUPORTE v5 · ROTAS, EVENTOS E INÍCIO =====
// Rotas (hash, uma por tela: link direto, recarregar e o botão voltar do navegador funcionam):
//   SITE (corretor): #/t1 novo pedido (abre no líder de vendas; ENVIAR PARA à esquerda)
//                    #/t2 … #/t5 = novo pedido com o destino escolhido (líder, técnico, sugestões, denúncia)
//                    #/meus (grid 5, Meus pedidos) · #/pedido/<id> · #/tutorial
//   ADM (PIN):       #/adm · #/adm/lider (grid 1) · #/adm/t6/<id> · #/adm/t7/<id> · #/adm/ti (grid 2) · #/adm/t8/<id>
//                    #/adm/sugestoes (grid 3) · #/adm/ouvidoria (grid 4) · #/adm/resp/<id> · #/adm/resolver/<id> · #/adm/atrasados (grid 6) · #/adm/avisos
//                    t6, t8 e resp = o chamado aberto. ?responder=1 abre no campo; no resp, ?ver=1 e ?responder=1 marcam EM ANÁLISE (o t6 e o t8 marcam EM ATENDIMENTO sempre); ?de=atrasados define o Voltar
//   Testes:          #/testes (página com todos os testes do Suporte)
'use strict';

// A seta da categoria do menu (dashboard-adm/moldura.js) usa LS.rota e LS.ir para trocar de setor. Aqui as rotas são do módulo:
// a seta só abre e fecha a lista, como antes de o núcleo do kit entrar na página.
LS.rota = () => '';
LS.ir = () => {};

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
  const abriu = r.q.get('ver') === '1' || r.q.get('responder') === '1'; // botões Abrir e Responder das listas
  switch (r.p[1] || '') {
    case '': return telaHub();
    case 'lider': return grid1();
    case 't6': marcarEmAtendimento(pedido(r.p[2])); return tela6(r.p[2]);
    case 't7': return tela7(r.p[2]);
    case 'ti': return grid2();
    case 't8': marcarEmAtendimento(pedido(r.p[2])); return tela8(r.p[2]);
    case 'sugestoes': return grid34('sugestao');
    case 'ouvidoria': return grid34('ouvidoria');
    case 'resp': if (abriu) marcarEmAnalise(pedido(r.p[2])); return telaRespGestor(r.p[2]);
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
  document.getElementById('app').innerHTML = html + btHTML();
  desenharModal(MODAL ? mensagemHTML(MODAL) : r.p[0] === 'testes' ? '' : btPainelHTML(btPagina()));
  document.title = (document.querySelector('.cab h1')?.dataset.trilha || document.querySelector('.cab h1')?.textContent || document.querySelector('[data-tela]')?.dataset.tela || 'Suporte') + ' · Suporte · Love Sale';
  if (r.area === 'ADM' && !pinValido()) setTimeout(() => document.getElementById('pin')?.focus(), 0);
}
function toast(t) {
  const e = document.getElementById('toast'); e.textContent = t; e.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { e.hidden = true; }, 3800);
}
const sair = () => { location.href = origemSite(); }; // volta à área do site de onde o corretor veio
// Limpar pergunta antes, se houver algo escrito
function limparOk() {
  apagarForm();
  ERROS = {};
  render();
}

// ---- cliques ----
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (BT.menu && !ev.target.closest('.bt-area')) { BT.menu = false; if (!el) { render(); return; } }
  const atual = ev.target.closest('.sa-layout a[href^="#"], .tm-pills a[href^="#"]');
  if (atual && atual.getAttribute('href') === location.hash) ApiSuporteArea.mostrarConteudo(); // já está nela: o endereço não muda
  if (!el) return;
  const act = el.dataset.act;
  if (act.startsWith('bt-')) { if (act === 'bt-ir') { BT.painel = false; return; } if (btAcao(act, el, ev.target)) ev.preventDefault(); return; }
  switch (act) {
    case 'limpar': if (temAlgoEscrito()) janelaLimpar(); else limparOk(); return;
    case 'sobre': janelaSobre(); return;
    case 'notas': janelaNotas(); return;
    case 'tutorial': location.hash = '#/tutorial'; return;
    // a mensagem SU-04/SU-08/SU-12 só fecha pelo próprio botão (um clique duplo no ENVIAR não a fecha antes de ser lida)
    case 'msg-ok': { const ir = MODAL && MODAL.ir; MODAL = null; if (ir && ir !== location.hash) location.hash = ir; else render(); return; }
    case 'destino': if (location.hash === DESTINOS[el.dataset.d].rota) ApiSuporteArea.mostrarConteudo(); else location.hash = DESTINOS[el.dataset.d].rota; return; // cada destino tem o seu rascunho
    case 'opcao': { rasc(el.dataset.k)[el.dataset.nome] = el.dataset.v; delete ERROS[el.dataset.nome]; guardarRasc(el.dataset.k); render();
      [...document.querySelectorAll('.chip')].find((b) => b.dataset.f === el.dataset.f && b.dataset.v === el.dataset.v)?.focus({ preventScroll: true });
      document.getElementById(`f-${el.dataset.f}_outro`)?.focus({ preventScroll: true }); return; } // "Outro" e "Outra": já pode escrever
    case 'enviar-destino': return enviarDestino(el.dataset.d);
    case 'enviar-t6': case 'enviar-t7': case 'enviar-t8': case 'enviar-rg': case 'enviar-rs': case 'enviar-lider': return enviarADM(act, el.dataset.id);
    case 'ver-anexo': ApiSuporteArea.abrirAnexo(el.dataset.ref, el.dataset.tipo).then((ok) => { if (!ok) toast('Este arquivo não está guardado neste navegador.'); }); return;
    case 'tirar-anexo': { const r = rasc(el.dataset.k); const [fora] = (r.anexos || []).splice(Number(el.dataset.i), 1); ApiSuporteArea.apagarAnexo(fora && fora.ref); formSite().tinhaAnexo = false; guardarRasc(el.dataset.k); render(); toast('Anexo retirado do pedido (ainda não enviado).'); return; }
    case 'responder-site': return responderSite(el.dataset.id);
    case 'concluir': return janelaConcluir(el.dataset.id);
    case 'falar-lider': return abrirFalaLider(el.dataset.id);
    case 'cancelar-lider': FALA_LIDER = ''; ERROS = {}; render(); return;
    case 'pin-ok': return pinConferir();
    case 'pin-olho': { const i = document.getElementById('pin'); if (i) { const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; el.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha'); i.focus(); } return; }
    case 'mais24': if (gravarOuAvisar('O relógio não mudou.', () => { S.horas_extra = (S.horas_extra || 0) + 24; })) toast('Relógio da prévia adiantado 24 h (só nesta simulação).'); render(); return;
    case 'zerar-relogio': gravarOuAvisar('O relógio não mudou.', () => { S.horas_extra = 0; }); render(); return;
    case 'cobrar': return cobrar(el.dataset.id);
    case 'restaurar': janelaRestaurar(); return;
  }
});
// ---- campos ----
let salvarTimer = null;
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.r && el.type !== 'radio' && el.type !== 'checkbox') {
    rasc(el.dataset.r)[el.name] = el.value;
    if (ERROS[el.name]) { delete ERROS[el.name]; const c = el.closest('.campo'); c?.classList.remove('tem-erro'); c?.querySelector('.erro')?.remove(); el.removeAttribute('aria-invalid'); }
    if (doSite(el.dataset.r)) guardarRasc(el.dataset.r);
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
  if (act === 'trocar-corretor') {
    if (gravarOuAvisar('O corretor não foi trocado.', () => { S.corretor_id = el.value; })) { ERROS = {}; toast('Agora você vê o site como ' + corretor(S.corretor_id).nome + ' (simulação).'); }
    render();
  }
  if (act === 'trocar-perfil') {
    if (gravarOuAvisar('O perfil não foi trocado.', () => { S.perfil_adm = el.value; })) { clearTimeout(salvarTimer); ERROS = {}; FALA_LIDER = ''; toast('Perfil da ADM: ' + perfil().nome + ' (simulação).'); }
    render();
  }
  if (act === 'nota-feita') {
    if (!gravarOuAvisar('A nota não mudou.', () => { S.notas[el.dataset.chave][Number(el.dataset.i)].feito = el.checked; })) el.checked = !el.checked;
    el.closest('.sup-nota').classList.toggle('feito', el.checked);
  }
  if (act === 'bt-filtro-area') { BT.filtroArea = el.value; render(); }
  if (act === 'bt-filtro-sit') { BT.filtroSit = el.value; render(); }
});
document.addEventListener('keydown', (ev) => {
  const alvo = ev.target.closest && ev.target.closest('[data-alvo]');
  if (alvo && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); document.getElementById(alvo.dataset.alvo)?.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'pin') pinConferir();
  if (ev.key === 'Escape') { if (MODAL) render(); else if (BT.painel) btAcao('bt-fechar', ev.target); else if (BT.menu) { BT.menu = false; render(); } }
});
window.addEventListener('hashchange', () => { ERROS = {}; FALA_LIDER = ''; ANALISE_AVISADA = ''; ABERTURA = ''; BT.menu = false; BT.painel = false; BT.popup = false; render(); window.scrollTo(0, 0); if (rota().area === 'SITE') ApiSuporteArea.mostrarConteudo(); irAoCampoDaResposta(); });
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
  irAoCampoDaResposta();
  btCarregar().then(render);
})();
