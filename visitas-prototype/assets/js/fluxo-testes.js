/* Registra a área "visitas" no catálogo de telas do Botão de Testes do home-portal.
   Carregado depois de prototipo/dados-testes.js e antes da cadeia de sincronia/edição/botão. */
(() => {
  "use strict";
  const LS = window.LS;
  if (!LS.testes || !LS.testes.telas) return;
  LS.testes.telas.visitas = { nome: "Visitas", caminho: "index.html", rotas: true };
})();
