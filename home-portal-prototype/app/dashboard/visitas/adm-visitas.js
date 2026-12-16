/* Compatibilidade: aliases usados pelo dashboard ADM (modulos-adm.js).
   As telas vivem em paginas/*.js, dentro desta pasta autocontida. */
(() => {
  "use strict";
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  window.AdminVisitas = {
    grid: (...args) => P.pedidos(...args),
    telaCorretor: (...args) => P.visita(...args)
  };
})();
