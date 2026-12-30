/* Visitas · dados e catálogo de mensagens padrão para a ADM.
   O módulo de visitas guarda seus dados em app/dashboard/visitas/dados/records/;
   aqui só carrega o catálogo de mensagens e expõe os dados à ADM. */
(() => {
  "use strict";
  window.VisitasDados = {
    MENSAGENS: () => window.MensagensVisitas,
    IMOVEL: () => window.FluxoDados?.IMOVEL,
    status: codigo => ({
      1: { nome: "Pedido pendente", cor: "amarelo" },
      2: { nome: "Visita confirmada", cor: "azul" },
      3: { nome: "Visita realizada", cor: "verde" },
      4: { nome: "Pedido cancelado", cor: "cinza" },
      5: { nome: "Visita cancelada", cor: "vermelho" }
    }[codigo] || { nome: String(codigo || ""), cor: "cinza" })
  };
})();
