// ===== início · Contratos de Assinatura Digital =====
// BT-14: o endereço ?tela=<chave> abre direto a página certa (com o contrato 0003 de exemplo) e depois sai da barra de endereço.
// Antes de tudo, a entrada (js/8b-entrada.js): só o PIN da área da ADM, a mesma sessão dos outros módulos.
(function iniciar() {
  gravarDB();
  const tela = new URLSearchParams(location.search).get('tela');
  const direto = tela && tela !== 'entrada-senha-master' && tela !== 'ctr-acesso' ? tela : null;
  if (entradaBloqueada()) {
    ENTRADA_DESTINO = direto;
    if (!ENTRADA_DESTINO && !((S.view.t === 'form' || S.view.t === 's-cad') && S.rasc)) { S.view = { t: 'inicio' }; salvarTela(); }
    render(); entradaFocar(); return;
  }
  entradaAbrir(direto);
})();
