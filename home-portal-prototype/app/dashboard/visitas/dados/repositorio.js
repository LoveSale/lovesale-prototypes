/* Love Sale · Visita ao Imóvel — repositório de pedidos sobre localStorage.
   Restauração: RepoPedidos.resetar(), manual ou automática a cada 6 horas.
   Apaga tudo do módulo, recria os dados de teste (SEED) e recarrega a tela. */
(() => {
  "use strict";

  const LS = window.LS;
  const API = window.ApiVisitas;
  const FD = window.FluxoDados;
  const NS = "ls-visitas-v1:";
  const CHAVE = NS + "cadastros";
  // Fora do NS para não ser apagada pelo reset nem invalidar a checagem de chaves.
  const ULTIMO_RESET = "ls-visitas-reset-ts";
  const INTERVALO_RESET = 6 * 60 * 60 * 1000;

  const listar = () => API.lista();
  const achar = id => API.achar(id);
  const criar = dados => API.acoes.pedido(dados);
  const salvar = (id, fn) => API.atualizar(id, fn);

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
    localStorage.setItem(ULTIMO_RESET, String(Date.now()));
    if (typeof LS.render === "function") LS.render();
    else location.reload();
    return listar();
  }

  // Reset automático e silencioso a cada 6 horas por navegador/aba. O timestamp
  // em localStorage garante que, se a aba ficou fechada mais de 6h, o reset
  // aconteça ao reabrir (sem disparar logo no carregamento normal).
  try {
    const ultimo = Number(localStorage.getItem(ULTIMO_RESET) || Date.now());
    if (!ultimo) localStorage.setItem(ULTIMO_RESET, String(Date.now()));
    else if (Date.now() - ultimo >= INTERVALO_RESET) resetar();
    setInterval(() => {
      const salvo = Number(localStorage.getItem(ULTIMO_RESET) || 0);
      if (Date.now() - salvo >= INTERVALO_RESET) resetar();
    }, INTERVALO_RESET);
  } catch (_) { /* storage indisponível */ }

  window.RepoPedidos = { NS, CHAVE, listar, achar, criar, salvar, resetar };
})();
