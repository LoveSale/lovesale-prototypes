/* Love Sale · Visitas · maps de dados de teste.
   Fonte única de status, opções e data dos registros de exemplo.
   Carregado antes de dados.js e validacao.js (que leem com fallback). */
(() => {
  "use strict";

  window.MapsVisitas = {
    // Data usada nos pedidos de exemplo (viable date, próxima do protótipo).
    dataTeste: "20/12/2026",

    // Situação derivada dos dados (não é estado escrito): pendente, confirmado,
    // realizado (tem avaliação) ou cancelado.
    STATUS: [
      { n: "pendente", codigo: "pendente", nome: "PEDIDO PENDENTE", cor: "s-amarelo" },
      { n: "confirmado", codigo: "confirmado", nome: "VISITA CONFIRMADA", cor: "s-verde" },
      { n: "realizado", codigo: "realizado", nome: "VISITA REALIZADA", cor: "s-azul" },
      { n: "cancelado", codigo: "cancelado", nome: "VISITA CANCELADA", cor: "s-vermelho" }
    ],

    // Opções dos formulários (textos atuais, sem as versões antigas).
    opcoes: {
      horarios: ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "Outros"],
      motivos: ["Para comprar", "Para alugar", "Conhecer imóveis no mercado"],
      credito: ["Tenho definitivamente crédito em banco", "Preciso de análise de crédito", "Estou comprando à vista"],
      cancelamento: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"],
      destinatarios: ["Comprador", "Líder", "Vendedor"]
    }
  };
})();
