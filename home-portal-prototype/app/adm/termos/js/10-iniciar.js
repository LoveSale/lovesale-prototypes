// ===== início =====
// BT-14: o endereço ?tela=<chave> abre direto a página certa (com o termo 0003 de exemplo) e depois sai da barra de endereço.
// Antes de tudo, a tela de senha master (js/8b-entrada.js). Com link direto, a tela pedida abre depois do PIN certo.
(function iniciar() {
  gravarDB();
  const tela = new URLSearchParams(location.search).get('tela');
  if (entradaBloqueada()) {
    ENTRADA_DESTINO = tela && tela !== 'termos-entrada' ? tela : null;
    // sem link direto: depois do PIN, abre o grid de termos (só volta ao formulário se houver rascunho não salvo)
    if (!ENTRADA_DESTINO && !(S.view.t === 'form' && S.rasc)) { S.view = { t: 'grid' }; salvarTela(); }
    render(); entradaFocar(); return;
  }
  entradaAbrir(tela && tela !== 'termos-entrada' ? tela : null);
})();
