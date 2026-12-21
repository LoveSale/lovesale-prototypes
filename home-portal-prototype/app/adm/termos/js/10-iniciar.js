// ===== início =====
// BT-14: o endereço ?tela=<chave> abre direto a página certa (com o termo 0003 de exemplo) e depois sai da barra de endereço.
// Antes de tudo, a tela de senha master (js/8b-entrada.js). Com link direto, a tela pedida abre depois do PIN certo.
// 18/12/2026 · voltar do navegador/celular: cada tela do módulo entra no histórico (components/modulos-adm/voltar-navegador.js)
LS_VOLTAR_NAVEGADOR({ semDados: (v) => v.t === 'form' && !S.rasc });
(function iniciar() {
  gravarDB();
  // "Criar termo" vindo de Mensagens ADM (?criar=mensagens): abre direto o cadastro de um termo novo (depois do PIN, se pedido)
  if (new URLSearchParams(location.search).get('criar') === 'mensagens') {
    history.replaceState(null, '', location.pathname);
    const p = ponteLer();
    if (p && !p.volta && !(S.rasc && S.rasc.ponte)) { S.rasc = novoRasc('nova', { dados: dadosVazios(), ponte: { msg: p.msg || '', rotulo: p.rotulo || '' } }); S.view = { t: 'form' }; salvarTela(); }
  }
  const tela = new URLSearchParams(location.search).get('tela');
  if (entradaBloqueada()) {
    ENTRADA_DESTINO = tela && tela !== 'termos-entrada' ? tela : null;
    // sem link direto: depois do PIN, abre o grid de termos (só volta ao formulário se houver rascunho não salvo)
    if (!ENTRADA_DESTINO && !(S.view.t === 'form' && S.rasc)) { S.view = { t: 'grid' }; salvarTela(); }
    render(); entradaFocar(); return;
  }
  entradaAbrir(tela && tela !== 'termos-entrada' ? tela : null);
})();
