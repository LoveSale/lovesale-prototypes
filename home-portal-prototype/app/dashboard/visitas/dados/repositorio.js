/* Love Sale · Visita ao Imóvel — repositório de pedidos sobre localStorage.
   Restauração: RepoPedidos.resetar(), manual ou automática a cada 2 horas.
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
  const INTERVALO_RESET = 2 * 60 * 60 * 1000;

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
    // Limpa mensagens de visitas antigas já importadas na caixa de mensagens,
    // para não sobrar link de avaliação apontando para visita que não existe.
    try {
      const chaveCaixa = "ls-todas-mensagens-v1";
      const caixa = JSON.parse(localStorage.getItem(chaveCaixa) || "null");
      if (caixa && Array.isArray(caixa.mensagens)) {
        const visitas = new Set(FD.SEED.map(r => r.id));
        caixa.mensagens = caixa.mensagens.filter(m => {
          const ref = String(m.acao?.url || m.texto || "").match(/avaliar\/([A-Z]-\d+)/);
          return !ref || visitas.has(ref[1]);
        });
        localStorage.setItem(chaveCaixa, JSON.stringify(caixa));
      }
    } catch (_) { /* caixa indisponível */ }
    if (typeof LS.render === "function") LS.render();
    else location.reload();
    return listar();
  }

  // Ao abrir: se passaram 2 horas desde o último reset (inclusive com a aba
  // fechada), restaura o SEED. Não regrava o timestamp ao abrir, senão o
  // relógio nunca vence. Além disso, reset silencioso a cada 6 horas na aba.
  try {
    const vencido = () => {
      const salvo = Number(localStorage.getItem(ULTIMO_RESET) || 0);
      return !salvo || Date.now() - salvo >= INTERVALO_RESET;
    };
    if (vencido()) resetar();
    setInterval(() => { if (vencido()) resetar(); }, 60 * 1000);
  } catch (_) { /* storage indisponível */ }

  window.RepoPedidos = { NS, CHAVE, listar, achar, criar, salvar, resetar };
})();
