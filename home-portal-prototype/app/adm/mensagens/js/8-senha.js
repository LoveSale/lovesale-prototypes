// ===== SENHA MASTER (SIMULADA) PARA EDITAR E VOLTAR VERSÃO (PDF v8 p. 2 e 9 · RM-01, RM-02, RM-03, RM-12) =====
// PRÉVIA: a senha e o código de demonstração aparecem na tela. Nada é conferido em servidor.
// No sistema real: senha guardada só criptografada (RM-06), código do aplicativo autenticador e log de cada tentativa.
const CHAVE_SENHA = 'lovesale_previa_msgadm_senha_v1';
const SENHA_DEMO = '121212', CODIGO_DEMO = '123456', TENTATIVAS = 3, BLOQUEIO_MIN = 15, SESSAO_MIN = 15;
const senhaEstado = () => { try { return JSON.parse(localStorage.getItem(CHAVE_SENHA)) || {}; } catch (e) { return {}; } };
const senhaGravar = (o) => { try { localStorage.setItem(CHAVE_SENHA, JSON.stringify(o)); } catch (e) {} };
let SENHA_ACAO = null, SENHA_ERRO = '';
// 21/12/2026: no EDITAR, a prévia já traz o PIN de demonstração (121212) preenchido e mascarado; o clique em
// CONFIRMAR E EDITAR passa pela mesma conferência (PIN errado conta tentativa e o bloqueio continua valendo).
const ehEditar = (a) => !!a && (a.acao === 'editar' || a.acao === 'editar-v3');
// 14/12/2026 (reunião): o EDITAR aberto pelo grid pede só a senha master. O código de 6 dígitos do aplicativo autenticador
// continua só no "Voltar a esta versão" do Histórico (fluxo não tratado na reunião).
const pedeCodigo = (a) => !!a && a.acao !== 'editar';
function executarAcao(a) {
  if (a.acao === 'editar') iniciarEdicao(a.cod);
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
  const oque = SENHA_ACAO.acao === 'restaurar' ? `voltar a mensagem ${SENHA_ACAO.cod} para a versão ${SENHA_ACAO.versao}` : `editar a mensagem ${SENHA_ACAO.cod}`;
  const comCodigo = pedeCodigo(SENHA_ACAO);
  S.pop = { t: 'senha' };
  popup(`<div class="card senha-card" role="dialog" aria-modal="true" aria-label="Senha master">
    <button class="x senha-x" data-act="pop-fechar" aria-label="Fechar">✕</button>
    <div class="senha-ico" aria-hidden="true">🔐</div><h3>SENHA MASTER</h3>
    <p>Para ${esc(oque)}, digite a senha master da ADM${comCodigo ? ' e o código do aplicativo autenticador' : ''}.</p>
    ${bloq ? `<div class="erro-geral">Acesso bloqueado depois de ${TENTATIVAS} erros. Tente de novo em ${Math.ceil((st.bloqueadoAte - Date.now()) / 60000)} minuto(s). A ADM principal foi avisada (simulação).</div>` : `
    <label class="rot senha-rot" for="senha-in">Senha master <span class="ast">*</span></label>
    <div class="senha-campo"><input class="inp" id="senha-in" type="password" autocomplete="off" maxlength="60"${ehEditar(SENHA_ACAO) ? ` value="${SENHA_DEMO}"` : ''}><button class="senha-olho" data-act="senha-olho" aria-label="Mostrar senha">👁️</button></div>
    ${comCodigo ? `<div class="rot senha-rot">Código de 6 dígitos do aplicativo autenticador <span class="ast">*</span></div>
    <div class="senha-dig">${[0, 1, 2, 3, 4, 5].map((i) => `<input class="inp" data-dig="${i}" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Dígito ${i + 1}"${ehEditar(SENHA_ACAO) ? ` value="${CODIGO_DEMO[i]}"` : ''}>`).join('')}</div>` : ''}
    ${SENHA_ERRO ? `<div class="erro">${esc(SENHA_ERRO)}</div>` : ''}
    <button class="btn grande azul senha-bt" data-act="senha-ok">${SENHA_ACAO.acao === 'restaurar' ? 'Confirmar e ver antes/depois' : 'Confirmar e editar'}</button>`}
    <p class="senha-pe">Tentativas restantes: <b>${bloq ? 0 : rest}</b> · após ${TENTATIVAS} erros o acesso fica bloqueado por ${BLOQUEIO_MIN} minutos e a ADM principal é avisada.<br>Sem uso por ${SESSAO_MIN} minutos, o módulo pede a senha de novo.</p>
    <div class="aviso senha-demo"><b>DEMONSTRAÇÃO</b> · senha <code>${SENHA_DEMO}</code>${comCodigo ? ` · código <code>${CODIGO_DEMO}</code>` : ''}</div>
  </div>`, 'pop-senha');
  // Editar: o foco vai para CONFIRMAR E EDITAR (Enter confirma). No celular (≤ 620 px) não foca nada: o balão do botão
  // cobriria o campo e o teclado não precisa abrir.
  const celular = window.matchMedia && window.matchMedia('(max-width: 620px)').matches;
  const b = ehEditar(SENHA_ACAO) && document.querySelector('.senha-bt'); const i = document.getElementById('senha-in');
  if (b) { if (!celular) b.focus(); } else if (i) i.focus();
}
function senhaConferir() {
  const st = senhaEstado();
  const senha = mval('senha-in'); const cod = [...document.querySelectorAll('[data-dig]')].map((x) => x.value).join('');
  const comCodigo = pedeCodigo(SENHA_ACAO);
  if (!comCodigo && !senha) { SENHA_ERRO = 'Digite a senha master.'; senhaRender(); return; }
  if (comCodigo && (!senha || cod.length < 6)) { SENHA_ERRO = 'Digite a senha master e os 6 dígitos do código.'; senhaRender(); return; }
  if (senha === SENHA_DEMO && (!comCodigo || cod === CODIGO_DEMO)) {
    senhaGravar({ ate: Date.now() + SESSAO_MIN * 60000, erros: 0 }); const a = SENHA_ACAO; SENHA_ACAO = null; fecharModal(); executarAcao(a); toast('Senha master confirmada (simulação).'); return;
  }
  st.erros = (st.erros || 0) + 1;
  if (st.erros >= TENTATIVAS) { st.bloqueadoAte = Date.now() + BLOQUEIO_MIN * 60000; st.erros = 0; SENHA_ERRO = ''; }
  else SENHA_ERRO = comCodigo ? 'Senha ou código errado.' : 'Senha master errada.';
  senhaGravar(st); senhaRender();
  const c = document.querySelector('.senha-card'); if (c) { c.classList.add('treme'); setTimeout(() => c.classList.remove('treme'), 500); }
}
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!el.dataset || el.dataset.dig === undefined) return;
  el.value = el.value.replace(/\D/g, '').slice(-1);
  if (el.value) { const prox = document.querySelector(`[data-dig="${+el.dataset.dig + 1}"]`); if (prox) prox.focus(); }
});
document.addEventListener('paste', (ev) => {
  const el = ev.target; if (!el.dataset || el.dataset.dig === undefined) return;
  const t = (ev.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return; ev.preventDefault();
  document.querySelectorAll('[data-dig]').forEach((x, i) => { x.value = t[i] || ''; });
});
document.addEventListener('keydown', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.dig !== undefined && ev.key === 'Backspace' && !el.value) { const ant = document.querySelector(`[data-dig="${+el.dataset.dig - 1}"]`); if (ant) { ant.focus(); ant.value = ''; } }
  if (ev.key === 'Enter' && S.pop && S.pop.t === 'senha' && (el.id === 'senha-in' || (el.dataset && el.dataset.dig !== undefined))) { ev.preventDefault(); senhaConferir(); }
  if (ev.key === 'Escape' && S.pop && document.getElementById('modal').className.startsWith('pop')) { if (S.pop.t === 'importar' && importarMudou()) confirmarSairImport(); else fecharModal(); }
});
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.dataset.act === 'senha-ok') senhaConferir();
  if (el.dataset.act === 'senha-olho') { const i = document.getElementById('senha-in'); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); } }
});
