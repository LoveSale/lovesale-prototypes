/* Love Sale · Visita ao Imóvel — repositório de pedidos sobre localStorage.
   Encapsula criar/salvar/listar/achar/restaurar e mantém abas sincronizadas.
   A limpeza do storage NÃO é automática: chame RepoPedidos.resetar() no console. */
(() => {
  "use strict";

  const LS = window.LS;
  const API = window.ApiVisitas;
  const FD = window.FluxoDados;
  const NS = "ls-visitas-v1:";
  const CHAVE = NS + "cadastros";
  const CHAVE_ACESSO = NS + "acesso-em";
  const VALIDADE_MS = 2 * 60 * 60 * 1000;

  const listar = () => API.lista();
  const achar = id => API.achar(id);
  const mensagens = () => API.mensagens();

  // Criação passa pela regra de negócio (data futura, status 01, V02).
  const criar = dados => API.acoes.pedido(dados);

  // Atualização genérica: quem muda é o chamador; o histórico é gravado por api.js.
  const salvar = (id, fn) => API.atualizar(id, fn);

  const salvarLista = lista => {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
    return lista;
  };

  // Apaga todas as chaves do módulo, inclusive a marca de acesso.
  function reiniciar() {
    Object.keys(localStorage)
      .filter(k => k.startsWith(NS))
      .forEach(k => localStorage.removeItem(k));
  }

  // Grava o SEED e a marca de acesso na MESMA rotina — nunca fica sem dados.
  function recarregarSeed() {
    localStorage.setItem(CHAVE, JSON.stringify(FD.SEED));
    localStorage.setItem(CHAVE_ACESSO, String(Date.now()));
    return listar();
  }

  // Limpeza manual: apaga tudo e recria os dados de teste na mesma rotina.
  // No console: RepoPedidos.resetar()
  const resetar = () => {
    reiniciar();
    return recarregarSeed();
  };

  // Compatibilidade: nome antigo, também manual (não é mais chamado sozinho).
  const expirarSeAntigo = () => {
    const marca = Number(localStorage.getItem(CHAVE_ACESSO));
    if (Number.isFinite(marca) && marca > 0 && Date.now() - marca < VALIDADE_MS) return false;
    return Boolean(resetar());
  };

  // Volta aos pedidos de exemplo (útil para testar o fluxo do começo).
  const restaurar = resetar;

  // Abas com perfis diferentes (site/ADM/proprietário) veem mudanças em tempo real.
  window.addEventListener("storage", ev => {
    if (!ev.key || !ev.key.startsWith(NS)) return;
    LS.render();
  });

  window.RepoPedidos = {
    NS, CHAVE, CHAVE_ACESSO, VALIDADE_MS,
    listar, achar, criar, salvar, salvarLista, mensagens,
    reiniciar, recarregarSeed, resetar, expirarSeAntigo, restaurar
  };

  // Sem expiração automática: use RepoPedidos.resetar() no console do navegador.
})();
