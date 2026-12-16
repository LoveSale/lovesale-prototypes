/* Love Sale · Visita ao Imóvel — repositório de pedidos sobre localStorage.
   Encapsula criar/salvar/listar/achar/restaurar e mantém abas diferentes
   sincronizadas (quando uma aba grava, as outras redesenham a tela).
   Usa o mesmo armazenamento de ApiVisitas (LS.criarApi), não cria outro. */
(() => {
  "use strict";

  const LS = window.LS;
  const API = window.ApiVisitas;
  const NS = "ls-visitas-v1:";
  const CHAVE = NS + "cadastros";

  const listar = () => API.lista();
  const achar = id => API.achar(id);
  const mensagens = () => API.mensagens();

  // Criação passa pela regra de negócio (validação, duplicado, status 01, V02).
  const criar = dados => API.acoes.pedido(dados);

  // Atualização genérica: quem muda é o chamador; o histórico é gravado por api.js.
  const salvar = (id, fn) => API.atualizar(id, fn);

  const salvarLista = lista => {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
    return lista;
  };

  // Volta aos pedidos de exemplo (útil para testar o fluxo do começo).
  const restaurar = () => {
    Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => localStorage.removeItem(k));
    LS.render();
    return listar();
  };

  // Abas com perfis diferentes (site/ADM/proprietário) veem as mudanças em tempo real.
  window.addEventListener("storage", ev => {
    if (!ev.key || !ev.key.startsWith(NS)) return;
    LS.render();
  });

  window.RepoPedidos = {
    NS, CHAVE, listar, achar, criar, salvar, salvarLista, mensagens, restaurar
  };
})();
