// ===== ENTRADA DO MÓDULO · SENHA MASTER (PIN DE DEMONSTRAÇÃO) =====
// Primeira tela do módulo: sem o PIN certo, nenhuma tela do módulo é montada (o grid fica fechado).
// PRÉVIA: o PIN fica no navegador e é só demonstração. Quem protege o link publicado é a proteção da Vercel (link do Share).
// No sistema real: senha conferida no servidor, guardada só criptografada (RM-06), com log de cada tentativa.
// A senha master para EDITAR fica no js/8-senha.js (desde 14/12/2026, sem o código do autenticador no EDITAR do grid).
// Prévia unificada: a sessão do PIN é a mesma do Menu ADM e dos três módulos (digitado uma vez, vale para todos).
const CHAVE_ENTRADA = 'lovesale_previa_adm_entrada_v1';
const PIN_DEMO = '121212', ENTRADA_TENTATIVAS = 3, ENTRADA_BLOQUEIO_MIN = 15, ENTRADA_SESSAO_MIN = 15;
const entradaEstado = () => { try { return JSON.parse(localStorage.getItem(CHAVE_ENTRADA)) || {}; } catch (e) { return S._entradaMem || {}; } };
const entradaGravar = (o) => { try { localStorage.setItem(CHAVE_ENTRADA, JSON.stringify(o)); } catch (e) { S._entradaMem = o; } };
let ENTRADA_ERRO = '', ENTRADA_DESTINO = null, ENTRADA_ULTIMA = 0;

function entradaBloqueada() { const st = entradaEstado(); return !(st.ate && Date.now() < st.ate); }

function entradaHTML() {
  const st = entradaEstado(); const bloq = st.bloqueadoAte && Date.now() < st.bloqueadoAte;
  const rest = ENTRADA_TENTATIVAS - (st.erros || 0);
  return `<header class="ent-topo"><div class="ent-topo-in"><a class="volta-menu claro" href="${RAIZ_PORTAL}dashboard-adm/index.html#/setor/tecnologia" title="Volta ao Menu ADM (Tecnologia) · o rascunho em andamento fica guardado neste navegador"><span aria-hidden="true">←</span> <span class="vm-l">Voltar ao </span>Menu ADM</a>
      <div class="ent-logo"><img src="${LOGO_H}" alt="Love Sale – Rede de Negócios Imobiliários"></div>
      <div><h1>MÓDULO DE MENSAGENS ADM INTERNO</h1><p>Área de trabalho da ADM - acesso restrito</p></div>
    </div></header>
    <main class="ent-pag">
      <div class="card senha-card ent-card" role="region" aria-label="Senha master">
        <div class="senha-ico" aria-hidden="true">🔐</div><h3>SENHA MASTER</h3>
        <p>Para entrar no módulo de mensagens, digite a senha master da ADM.</p>
        ${bloq ? `<div class="erro-geral" role="alert">Acesso bloqueado depois de ${ENTRADA_TENTATIVAS} erros. Tente de novo em ${Math.ceil((st.bloqueadoAte - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</div>` : `
        <label class="rot senha-rot" for="ent-pin">Senha master <span class="ast">*</span></label>
        <div class="senha-campo"><input class="inp" id="ent-pin" type="password" value="${PIN_DEMO}" inputmode="numeric" autocomplete="off" maxlength="6" aria-describedby="ent-dica${ENTRADA_ERRO ? ' ent-erro' : ''}"><button class="senha-olho" data-act="ent-olho" aria-label="Mostrar senha">👁️</button></div>
        <small id="ent-dica" class="ent-dica">PIN de 6 dígitos · na prévia, o PIN de demonstração já vem preenchido: é só clicar no botão abaixo</small>
        ${ENTRADA_ERRO ? `<div class="erro-geral" id="ent-erro" role="alert">${esc(ENTRADA_ERRO)}</div>` : ''}
        <button class="btn grande azul senha-bt" data-act="ent-ok">Entrar no módulo</button>`}
        <p class="senha-pe">Tentativas restantes: <b>${bloq ? 0 : rest}</b> - após ${ENTRADA_TENTATIVAS} erros o acesso fica bloqueado por ${ENTRADA_BLOQUEIO_MIN} minutos e a ADM principal é avisada.<br>Sem uso por ${ENTRADA_SESSAO_MIN} minutos, o módulo pede a senha de novo.</p>
      </div>
    </main>`;
}
function entradaFocar() { setTimeout(() => { const i = document.getElementById('ent-pin'); if (i) i.focus(); }, 0); }

// Abre o módulo: tela pedida por link direto (?tela=...) ou, sem link, a lista de mensagens.
function entradaAbrir(destino) {
  if (destino) { history.replaceState(null, '', location.pathname); irParaPagina(destino); if (S.view.t === 'form') return; }
  if (S.view.t === 'form' && !S.rasc) S.view = { t: 'grid' };
  render();
  if (S.view.t === 'form' && S.rasc && S.rasc.salvoEm) toast('Seu rascunho foi recuperado (salvo às ' + S.rasc.salvoEm + ').');
}

function entradaConferir() {
  const st = entradaEstado(); if (st.bloqueadoAte && Date.now() < st.bloqueadoAte) { render(); return; }
  const pin = mval('ent-pin').trim();
  if (!/^\d{6}$/.test(pin)) { ENTRADA_ERRO = 'Digite os 6 dígitos da senha master.'; render(); entradaFocar(); return; }
  if (pin === PIN_DEMO) {
    entradaGravar({ ate: Date.now() + ENTRADA_SESSAO_MIN * 60000, erros: 0 }); ENTRADA_ERRO = '';
    const destino = ENTRADA_DESTINO; ENTRADA_DESTINO = null;
    if (destino === 'voltar') render(); else entradaAbrir(destino);
    window.scrollTo(0, 0); toast('Senha master confirmada (simulação).'); return;
  }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= ENTRADA_TENTATIVAS) { st.bloqueadoAte = Date.now() + ENTRADA_BLOQUEIO_MIN * 60000; st.erros = 0; ENTRADA_ERRO = ''; }
  else ENTRADA_ERRO = 'Senha master errada. O módulo continua fechado.';
  entradaGravar(st); render(); entradaFocar();
  const c = document.querySelector('.ent-card'); if (c) { c.classList.add('treme'); setTimeout(() => c.classList.remove('treme'), 500); }
}

// Sem uso por 15 minutos: fecha o módulo e pede a senha de novo (volta para a mesma tela depois).
function entradaUsou() {
  if (entradaBloqueada() || Date.now() - ENTRADA_ULTIMA < 20000) return;
  ENTRADA_ULTIMA = Date.now(); const st = entradaEstado(); st.ate = Date.now() + ENTRADA_SESSAO_MIN * 60000; entradaGravar(st);
}
['click', 'keydown', 'input'].forEach((t) => document.addEventListener(t, entradaUsou, true));
setInterval(() => {
  if (!entradaBloqueada() || document.querySelector('.ent-card')) return;
  if (S.view.t === 'form' && S.rasc && typeof autoSalvar === 'function') autoSalvar();
  fecharModal(); ENTRADA_DESTINO = 'voltar'; ENTRADA_ERRO = ''; render(); entradaFocar();
  toast('Sem uso por ' + ENTRADA_SESSAO_MIN + ' minutos: digite a senha master de novo.');
}, 20000);

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'ent-ok') entradaConferir();
  if (el.dataset.act === 'ent-olho') { const i = document.getElementById('ent-pin'); if (i) { const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; el.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha'); i.focus(); } }
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'ent-pin') { ev.preventDefault(); entradaConferir(); } });
document.addEventListener('input', (ev) => { if (ev.target.id === 'ent-pin') ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); });
