// ===== início · Contratos de Assinatura Digital =====
// BT-14: o endereço ?tela=<chave> abre direto a página certa (com o contrato 0003 de exemplo) e depois sai da barra de endereço.
// Antes de tudo, a entrada (js/8b-entrada.js): só o PIN da área da ADM, a mesma sessão dos outros módulos.
// 18/12/2026 · voltar do navegador/celular: cada tela do módulo entra no histórico (components/modulos-adm/voltar-navegador.js)
LS_VOLTAR_NAVEGADOR({ semDados: (v) => ((v.t === 'form' || v.t === 's-cad') && !S.rasc) || (v.t === 'importar' && !IMP) || (v.t === 'vars' && !S.vrasc) });
(function iniciar() {
  gravarDB();
  const tela = new URLSearchParams(location.search).get('tela');
  const direto = tela && tela !== 'entrada-senha-master' && tela !== 'ctr-acesso' ? tela : null;
  // 21/12/2026 · abrir o módulo (com ou sem o PIN) leva a TODOS OS CONTRATOS; cadastro em andamento (rascunho) continua aberto
  if (!direto && !((S.view.t === 'form' || S.view.t === 's-cad') && S.rasc)) { S.view = { t: 's-todos' }; salvarTela(); }
  if (entradaBloqueada()) {
    ENTRADA_DESTINO = direto;
    render(); entradaFocar(); return;
  }
  entradaAbrir(direto);
})();
