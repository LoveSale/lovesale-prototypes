/* Visitas · compatibilidade do caminho interno do módulo.
   As regras e a API ficam em lib/api/visitas.js (padrão do portal), carregado
   antes deste arquivo; aqui mantemos o nome window.ApiVisitas para o módulo. */
(() => {
  "use strict";
  if (!window.ApiVisitas) throw new Error("lib/api/visitas.js precisa carregar antes de infra/api.js");
})();
