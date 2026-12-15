/* Compatibilidade: o catálogo da ADM espera dashboard-adm/modulos/<modulo>.js.
   As telas agora vivem em components/dashboard/visitas/paginas/*.js. */
(() => {
  "use strict";
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  window.AdminVisitas = {
    grid: (...args) => P.grid(...args),
    telaCorretor: (...args) => P.telaCorretor(...args),
  };
})();
