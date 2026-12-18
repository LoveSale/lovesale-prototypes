/* Love Sale · Visitas · maps de dados de teste.
   Fonte única de status, opções e data dos registros de exemplo.
   Carregado antes de dados.js e validacao.js (que leem com fallback). */
(() => {
  "use strict";

  window.MapsVisitas = {
    // Data usada nos pedidos de exemplo (viable date, próxima do protótipo).
    dataTeste: "20/12/2026",

    // Status do fluxo (6 estados).
    STATUS: [
      { n: 1, nome: "AGUARDANDO CORRETOR", cor: "s-amarelo" },
      { n: 2, nome: "AGUARDANDO PROPRIETÁRIO", cor: "s-amarelo" },
      { n: 3, nome: "VISITA CONFIRMADA", cor: "s-verde" },
      { n: 4, nome: "VISITA REALIZADA", cor: "s-azul" },
      { n: 5, nome: "VISITA CANCELADA PELO CORRETOR", cor: "s-vermelho" },
      { n: 6, nome: "VISITA CANCELADA PELO PROPRIETÁRIO", cor: "s-vermelho" }
    ],

    // Opções dos formulários (textos atuais, sem as versões antigas).
    opcoes: {
      horarios: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"],
      motivos: ["Para comprar", "Para alugar", "Conhecer imóveis no mercado"],
      credito: ["Tenho definitivamente crédito em banco", "Preciso de análise de crédito", "Estou comprando à vista"]
    }
  };
})();
