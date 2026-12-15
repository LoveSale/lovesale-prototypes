/* Compatibilidade: a visão de administrador do módulo (grid P2 e C02).
   As telas vivem em paginas/*.js, dentro desta mesma pasta autocontida. */
(() => {
  "use strict";
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  window.AdminVisitas = {
    grid: (...args) => P.grid(...args),
    telaCorretor: (...args) => P.telaCorretor(...args),
  };
})();
