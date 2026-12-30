/* Visitas · validações do módulo (padrão lib/validation/<codigo>.js).
   O módulo de visitas carrega as regras próprias em infra/validacao.js;
   aqui expõe a mesma validação para a ADM. */
(() => {
  "use strict";
  window.ValidacaoVisitas = window.ValidacaoVisitas || {
    erroData: v => (window.RegrasVisitas ? window.RegrasVisitas.erroData(v) : ""),
    erroHoras: (dia, horas, d) => (window.RegrasVisitas ? window.RegrasVisitas.erroHoras(dia, horas, d) : ""),
    visitaAindaNaoAconteceu: () => ""
  };
})();
