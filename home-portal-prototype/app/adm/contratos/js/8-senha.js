// ===== SENHA MASTER (SIMULADA) PARA EDITAR · CONTRATOS (tarefa v3 · passo 8: EDITAR só com a senha master) =====
// Cópia do js/8-senha.js de Mensagens ADM; muda a chave, o texto do pop-up e as ações (editar / voltar versão de um contrato).
// PRÉVIA: a senha de demonstração aparece na tela. Nada é conferido em servidor.
// 23/12/2026, pedido do usuário: o código de 6 dígitos do aplicativo autenticador saiu; ficam a senha, as 3 tentativas e o bloqueio.
// No sistema real: senha guardada só criptografada (RM-06) e log de cada tentativa.
const CHAVE_SENHA = 'lovesale_previa_contratos_senha_v1';
const SENHA_DEMO = '121212', TENTATIVAS = 3, BLOQUEIO_MIN = 15, SESSAO_MIN = 15;
const senhaEstado = () => { try { return JSON.parse(localStorage.getItem(CHAVE_SENHA)) || {}; } catch (e) { return {}; } };
const senhaGravar = (o) => { try { localStorage.setItem(CHAVE_SENHA, JSON.stringify(o)); } catch (e) {} };
let SENHA_ACAO = null, SENHA_ERRO = '';
// 21/12/2026: no EDITAR, a prévia já traz o PIN de demonstração (121212) preenchido e mascarado; o clique em
// CONFIRMAR E EDITAR passa pela mesma conferência (PIN errado conta tentativa e o bloqueio continua valendo).
const ehEditar = (a) => !!a && (a.acao === 'editar' || a.acao === 'editar-v3');
function executarAcao(a) {
  if (a.acao === 'editar-v3') cvIniciarEdicao(a.cod); // PDF v3 · tela do site
  else if (a.acao === 'editar') iniciarEdicao(a.cod);
  else if (a.acao === 'restaurar') iniciarRestaurar(a.cod, a.versao);
}
function pedirSenha(acao) {
  const st = senhaEstado();
  if (st.ate && Date.now() < st.ate) { st.ate = Date.now() + SESSAO_MIN * 60000; senhaGravar(st); executarAcao(acao); toast('Senha master já confirmada nesta sessão (vale 15 minutos sem uso).'); return; }
  SENHA_ACAO = acao; SENHA_ERRO = ''; senhaRender();
}
function senhaRender() {
  const st = senhaEstado(); const bloq = st.bloqueadoAte && Date.now() < st.bloqueadoAte;
  const rest = TENTATIVAS - (st.erros || 0);
  const oque = SENHA_ACAO.acao === 'restaurar' ? `voltar o contrato ${SENHA_ACAO.cod} para a versão ${SENHA_ACAO.versao}` : `editar o contrato ${SENHA_ACAO.cod}`;
  S.pop = { t: 'senha' };
  popup(`<div class="senha-card" role="dialog" aria-modal="true" aria-label="Senha master">
    <button class="ed-x senha-x" data-act="pop-fechar" aria-label="Fechar">✕</button>
    <div class="senha-ico" aria-hidden="true">🔐</div><h3>SENHA MASTER</h3>
    <p>Para ${esc(oque)}, digite a senha master da ADM.</p>
    ${bloq ? `<div class="erro-geral">Acesso bloqueado depois de ${TENTATIVAS} erros. Tente de novo em ${Math.ceil((st.bloqueadoAte - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</div>` : `
    <label class="senha-rot" for="senha-in">Senha master <span class="ast">*</span></label>
    <div class="senha-campo"><input id="senha-in" type="password" autocomplete="off" maxlength="60"${ehEditar(SENHA_ACAO) ? ` value="${SENHA_DEMO}"` : ''}><button class="senha-olho" data-act="senha-olho" aria-label="Mostrar senha">👁️</button></div>
    ${SENHA_ERRO ? `<div class="erro">${esc(SENHA_ERRO)}</div>` : ''}
    <button class="senha-bt" data-act="senha-ok">${SENHA_ACAO.acao === 'restaurar' ? 'Confirmar e voltar a versão' : 'Confirmar e editar'}</button>`}
    <p class="senha-pe">Tentativas restantes: <b>${bloq ? 0 : rest}</b> · após ${TENTATIVAS} erros o acesso fica bloqueado por ${BLOQUEIO_MIN} minutos e a ADM principal é avisada.<br>Sem uso por ${SESSAO_MIN} minutos, o módulo pede a senha de novo.</p>
    <div class="senha-demo"><b>DEMONSTRAÇÃO</b> · senha <code>${SENHA_DEMO}</code></div>
  </div>`, 'pop-senha');
  // Editar: o foco vai para CONFIRMAR E EDITAR (Enter confirma). No celular (≤ 620 px) não foca nada: o balão do botão
  // cobriria o campo e o teclado não precisa abrir.
  const celular = window.matchMedia && window.matchMedia('(max-width: 620px)').matches;
  const b = ehEditar(SENHA_ACAO) && document.querySelector('.senha-bt'); const i = document.getElementById('senha-in');
  if (b) { if (!celular) b.focus(); } else if (i) i.focus();
}
function senhaConferir() {
  const st = senhaEstado();
  const senha = mval('senha-in');
  if (!senha) { SENHA_ERRO = 'Digite a senha master.'; senhaRender(); return; }
  if (senha === SENHA_DEMO) {
    senhaGravar({ ate: Date.now() + SESSAO_MIN * 60000, erros: 0 }); const a = SENHA_ACAO; SENHA_ACAO = null; fecharModal(); executarAcao(a); toast('Senha master confirmada (simulação).'); return;
  }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= TENTATIVAS) { st.bloqueadoAte = Date.now() + BLOQUEIO_MIN * 60000; st.erros = 0; SENHA_ERRO = ''; }
  else SENHA_ERRO = 'Senha errada.';
  senhaGravar(st); senhaRender();
  const c = document.querySelector('.senha-card'); if (c) { c.classList.add('treme'); setTimeout(() => c.classList.remove('treme'), 500); }
}
document.addEventListener('keydown', (ev) => {
  const el = ev.target;
  if (ev.key === 'Enter' && S.pop && S.pop.t === 'senha' && el.id === 'senha-in') { ev.preventDefault(); senhaConferir(); }
  if (ev.key === 'Escape' && S.pop && document.getElementById('modal').className.startsWith('pop')) { fecharModal(); }
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'senha-ok') senhaConferir();
  if (el.dataset.act === 'senha-olho') { const i = document.getElementById('senha-in'); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); } }
});
