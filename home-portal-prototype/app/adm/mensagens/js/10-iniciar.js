// ===== início =====
// BT-14: o endereço ?tela=<chave> abre direto a página certa (com a mensagem 0003 de exemplo) e depois sai da barra de endereço.
// Antes de tudo, a tela de senha master (js/8b-entrada.js). Com link direto, a tela pedida abre depois do PIN certo.
(function iniciar() {
  gravarDB();
  const tela = new URLSearchParams(location.search).get('tela');
  if (entradaBloqueada()) {
    ENTRADA_DESTINO = tela && tela !== 'entrada-senha-master' ? tela : null;
    // sem link direto: depois do PIN, abre a lista de mensagens (só volta ao formulário se houver rascunho não salvo)
    if (!ENTRADA_DESTINO && !(S.view.t === 'form' && S.rasc)) { S.view = { t: 'grid' }; salvarTela(); }
    render(); entradaFocar(); return;
  }
  entradaAbrir(tela && tela !== 'entrada-senha-master' ? tela : null);
})();
