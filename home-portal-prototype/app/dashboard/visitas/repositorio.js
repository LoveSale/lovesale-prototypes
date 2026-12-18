/* Love Sale · Visita ao Imóvel — repositório de pedidos sobre localStorage.
   Uma única operação de restauração, manual: RepoPedidos.resetar().
   Apaga tudo do módulo, recria os dados de teste (SEED) e recarrega a tela. */
(() => {
  "use strict";

  const LS = window.LS;
  const API = window.ApiVisitas;
  const FD = window.FluxoDados;
  const NS = "ls-visitas-v1:";
  const CHAVE = NS + "cadastros";

  const listar = () => API.lista();
  const achar = id => API.achar(id);
  const mensagens = () => API.mensagens();
  const criar = dados => API.acoes.pedido(dados);
  const salvar = (id, fn) => API.atualizar(id, fn);
  const salvarLista = lista => {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
    return lista;
  };

  // Abas com perfis diferentes (site/ADM/proprietário) veem mudanças em tempo real.
  window.addEventListener("storage", ev => {
    if (!ev.key || !ev.key.startsWith(NS)) return;
    LS.render();
  });

  // Restauração única: apaga todas as chaves do módulo, grava o SEED e recarrega.
  // No console do navegador: RepoPedidos.resetar()
  function resetar() {
    Object.keys(localStorage)
      .filter(k => k.startsWith(NS))
      .forEach(k => localStorage.removeItem(k));
    localStorage.setItem(CHAVE, JSON.stringify(FD.SEED));
    if (typeof LS.render === "function") LS.render();
    else location.reload();
    return listar();
  }

  window.RepoPedidos = {
    NS, CHAVE,
    listar, achar, criar, salvar, salvarLista, mensagens,
    resetar
  };
})();
