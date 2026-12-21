// ===== ENTRADA DE CONTRATOS · só o PIN da prévia (igual a Mensagens e Termos) =====
// O PIN é a mesma sessão dos outros módulos: digitado uma vez, vale para todos. Vale também para links diretos (?tela=...).
// Regras: 3 erros bloqueiam por 15 minutos (a ADM principal é avisada · simulação); 15 minutos sem uso pedem de novo.
// 07/12/2026, pedido do usuário: a etapa "senha master + código do aplicativo autenticador" (tarefa v3, cadastro 1) saiu da
// entrada da prévia e fica para a VERSÃO OFICIAL. O EDITAR continua pedindo senha master + código (js/8-senha.js).
// No sistema real: senha só criptografada, código do autenticador e log de cada entrada, erro e bloqueio (quem, quando, IP e aparelho).
const CHAVE_ENTRADA = 'lovesale_previa_adm_entrada_v1';
const PIN_DEMO = '121212', ENTRADA_TENTATIVAS = 3, ENTRADA_BLOQUEIO_MIN = 15, ENTRADA_SESSAO_MIN = 15;
const lerChave = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const gravarChave = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
const entradaEstado = () => lerChave(CHAVE_ENTRADA);
let ENTRADA_ERRO = '', ENTRADA_DESTINO = null, ENTRADA_ULTIMA = 0;

const pinAberto = () => { const st = entradaEstado(); return !!(st.ate && Date.now() < st.ate); };
// true = o módulo continua fechado (falta o PIN)
function entradaBloqueada() { return !pinAberto(); }

function entradaHTML() {
  const st = entradaEstado(); const bloq = st.bloqueadoAte && Date.now() < st.bloqueadoAte;
  const rest = ENTRADA_TENTATIVAS - (st.erros || 0);
  const erro = ENTRADA_ERRO ? `<div class="erro-geral" id="ent-erro" role="alert">${esc(ENTRADA_ERRO)}</div>` : '';
  return `<header class="ent-topo"><div class="ent-topo-in">
      <div class="ent-logo"><img src="${LOGO_H}" alt="Love Sale – Rede de Negócios Imobiliários"></div>
      <div><h1>MÓDULO DE CONTRATOS DE ASSINATURA DIGITAL ADM INTERNO</h1><p>Área de trabalho da ADM - acesso restrito</p></div>
      <a class="volta-menu claro" href="${RAIZ_PORTAL}dashboard-adm/index.html#/setor/tecnologia" title="Volta ao Menu ADM (Tecnologia)"><span aria-hidden="true">←</span> <span class="vm-l">Voltar ao </span>Menu ADM</a>
    </div></header>
    <main class="ent-pag">
      <div class="senha-card ent-card" role="region" aria-label="Senha master · PIN">
        <div class="senha-ico" aria-hidden="true">🔐</div><h3>SENHA MASTER</h3>
        <p>Para entrar na área de trabalho da ADM, digite a senha master (PIN da prévia). Ela vale também para os outros módulos.</p>
        ${bloq ? `<div class="erro-geral" role="alert">Acesso bloqueado depois de ${ENTRADA_TENTATIVAS} erros. Tente de novo em ${Math.ceil(((st.bloqueadoAte || 0) - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</div>` : `
        <label class="senha-rot" for="ent-pin">Senha master <span class="ast">*</span></label>
        <div class="senha-campo"><input id="ent-pin" type="password" value="${PIN_DEMO}" inputmode="numeric" autocomplete="off" maxlength="6" aria-describedby="ent-dica${ENTRADA_ERRO ? ' ent-erro' : ''}"><button class="senha-olho" data-act="ent-olho" aria-label="Mostrar senha">👁️</button></div>
        <small id="ent-dica" class="ent-dica">PIN de 6 dígitos · na prévia, o PIN de demonstração já vem preenchido: é só clicar no botão abaixo</small>
        ${erro}<button class="senha-bt" data-act="ent-ok">CONTINUAR</button>`}
        <p class="senha-pe">Tentativas restantes: <b>${bloq ? 0 : rest}</b> - após ${ENTRADA_TENTATIVAS} erros o acesso fica bloqueado por ${ENTRADA_BLOQUEIO_MIN} minutos e a ADM principal é avisada.<br>Sem uso por ${ENTRADA_SESSAO_MIN} minutos, o módulo pede a senha de novo.</p>
      </div>
    </main>`;
}
function entradaFocar() { setTimeout(() => { const i = document.getElementById('ent-pin'); if (i) i.focus(); }, 0); }

// Abre o módulo: tela pedida por link direto (?tela=...) ou, sem link, a tela do site v3 (6 botões · Todos os contratos).
function entradaAbrir(destino) {
  if (destino) { history.replaceState(null, '', location.pathname); irParaPagina(destino); if (S.view.t === 'form') return; }
  if ((S.view.t === 'form' || S.view.t === 's-cad') && !S.rasc) S.view = { t: 's-todos' };
  render();
  if (S.view.t === 'form' && S.rasc && S.rasc.salvoEm) toast('Seu rascunho foi recuperado (salvo às ' + S.rasc.salvoEm + ').');
}
function errou(chave, st, msg) {
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= ENTRADA_TENTATIVAS) { st.bloqueadoAte = Date.now() + ENTRADA_BLOQUEIO_MIN * 60000; st.erros = 0; ENTRADA_ERRO = ''; }
  else ENTRADA_ERRO = msg;
  gravarChave(chave, st); render(); entradaFocar();
  const c = document.querySelector('.ent-card'); if (c) { c.classList.add('treme'); setTimeout(() => c.classList.remove('treme'), 500); }
}
function abriuTudo() {
  if (entradaBloqueada()) { ENTRADA_ERRO = ''; render(); entradaFocar(); return; }
  const destino = ENTRADA_DESTINO; ENTRADA_DESTINO = null;
  if (destino === 'voltar') render(); else entradaAbrir(destino);
  window.scrollTo(0, 0);
}
function entradaConferir() {
  const st = entradaEstado(); if (st.bloqueadoAte && Date.now() < st.bloqueadoAte) { render(); return; }
  const pin = mval('ent-pin').trim();
  if (!/^\d{6}$/.test(pin)) { ENTRADA_ERRO = 'Digite os 6 dígitos da senha master.'; render(); entradaFocar(); return; }
  if (pin !== PIN_DEMO) return errou(CHAVE_ENTRADA, st, 'Senha master errada. O módulo continua fechado.');
  gravarChave(CHAVE_ENTRADA, { ate: Date.now() + ENTRADA_SESSAO_MIN * 60000, erros: 0 }); ENTRADA_ERRO = '';
  toast('PIN confirmado (simulação).'); abriuTudo();
}

// Uso renova a sessão do PIN; sem uso por 15 minutos, o módulo fecha e pede de novo (volta para a mesma tela depois).
function entradaUsou() {
  if (entradaBloqueada() || Date.now() - ENTRADA_ULTIMA < 20000) return;
  ENTRADA_ULTIMA = Date.now();
  const st = lerChave(CHAVE_ENTRADA); st.ate = Date.now() + ENTRADA_SESSAO_MIN * 60000; gravarChave(CHAVE_ENTRADA, st);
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
  const a = el.dataset.act;
  if (a === 'ent-ok') entradaConferir();
  if (a === 'ent-olho') { const i = document.getElementById('ent-pin'); if (i) { const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; el.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha'); i.focus(); } }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'ent-pin') { ev.preventDefault(); entradaConferir(); }
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'ent-pin') ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); });
