/* Love Sale · Módulos ADM (Mensagens, Termos, Contratos) · botão voltar do navegador e do celular (18/12/2026).
   Antes, as telas internas trocavam sem entrar no histórico: voltar depois de abrir uma mensagem saía do módulo.
   Agora cada tela do módulo (S.view) vira uma entrada do histórico e o voltar refaz o caminho pela navegação do
   próprio módulo (ir()), com as mesmas regras: rascunho com mudanças pede "Sair sem salvar?" e, se a pessoa continuar
   no cadastro, o histórico volta a apontar para ele. Telas de rascunho já fechado (salvo ou descartado) são puladas.
   Uso: LS_VOLTAR_NAVEGADOR({ semDados: (view) => true se a tela depende de um rascunho que não existe mais }).
   Carregar depois de js/5-telas.js (render, ir) e antes de js/10-iniciar.js (primeiro render). */
window.LS_VOLTAR_NAVEGADOR = function instalar(opcoes) {
  'use strict';
  const semDados = (opcoes && opcoes.semDados) || (() => false);
  const copia = (v) => JSON.parse(JSON.stringify(v || { t: '' }));
  const igual = (a, b) => !!a && !!b && a.t === b.t && (a.cod || '') === (b.cod || '');
  const bloqueado = () => typeof entradaBloqueada === 'function' && entradaBloqueada();
  let idx = (history.state && typeof history.state.lsI === 'number') ? history.state.lsI : 0;
  let doHistorico = false; // a troca de tela veio do botão voltar/avançar: o histórico já está na entrada certa
  let trocarAtual = false; // "Sair sem salvar?" confirmado depois do voltar: a entrada do rascunho vira a tela nova

  const estado = (v, i) => Object.assign({}, history.state || {}, { lsTela: copia(v), lsI: i });
  // Página aberta de novo numa entrada do histórico (voltar/avançar entre páginas, ou recarregar): vale a tela daquela
  // entrada, não a última tela guardada. Exceção: rascunho aberto (formulário, importação, variáveis) continua na frente.
  const RASCUNHO = ['form', 's-cad', 'importar', 'vars'];
  const naEntrada = history.state && history.state.lsTela;
  if (naEntrada && !igual(naEntrada, S.view) && !semDados(naEntrada) && !(RASCUNHO.includes(S.view.t) && !semDados(S.view))) S.view = copia(naEntrada);
  // Voltando de outra página pelo histórico, o navegador pode reaproveitar a página da memória (sem rodar o início):
  // recarrega para ler o que mudou nesse meio-tempo (ex.: termo criado no Controle de Termos para a mensagem).
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });
  function marcar() {
    if (bloqueado()) return; // tela do PIN: a tela pedida entra no histórico depois da senha certa
    const atual = history.state && history.state.lsTela;
    if (igual(atual, S.view) && !doHistorico) return; // mesma tela redesenhada (ex.: continuou no cadastro)
    if (doHistorico || trocarAtual || !atual) { trocarAtual = false; history.replaceState(estado(S.view, idx), ''); return; }
    idx += 1; history.pushState(estado(S.view, idx), '');
  }
  const renderDoModulo = render;
  render = function () { const r = renderDoModulo.apply(this, arguments); marcar(); return r; };

  window.addEventListener('popstate', (ev) => {
    const alvo = ev.state && ev.state.lsTela; if (!alvo) return;
    const i = typeof ev.state.lsI === 'number' ? ev.state.lsI : 0;
    const voltando = i < idx; idx = i;
    if (bloqueado()) { S.view = copia(alvo); salvarTela(); return; } // o PIN continua na frente; depois dele, abre esta tela
    if (igual(alvo, S.view) || semDados(alvo)) { if (voltando) history.back(); else history.forward(); return; }
    const antes = S.view;
    doHistorico = true;
    try { ir(copia(alvo)); } finally { doHistorico = false; }
    if (S.view === antes) { // ir() pediu "Sair sem salvar?": a tela continua aberta; o histórico volta para ela
      // "Continuar no cadastro": nada muda. "Sair sem salvar": a tela seguinte substitui esta entrada (sem rascunho morto)
      idx += 1; history.pushState(estado(antes, idx), ''); trocarAtual = true;
    }
  });
};
