/* C01 · Pedido de visita. Só HTML dos campos; estado em FluxoApp.formState.
   Form de uma coluna, padrão de produção. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const V = window.ValidacaoVisitas;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  P.pedido = function pedido() {
    const a = window.FluxoApp;
    const campo = id => {
      const f = V.CAMPOS_PEDIDO.find(x => x.id === id);
      return f ? C.html(f, a.formState, a.erros) : "";
    };
    const horaSelecionada = Array.isArray(a.formState.hora) ? a.formState.hora : [];
    const outros = horaSelecionada.includes("Outros") ? campo("horaOutros") : "";
    return window.AppVisitas.comum.topo("Nova Visitação", window.AppVisitas.comum.RAIZ + "index.html") + window.AppVisitas.comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="pedido">
        <div class="form-top"><h2>🏠 PEDIDO DE VISITA</h2></div>
        <div class="campos">${campo("pessoas")}${campo("acompanhantes")}${campo("dia")}${campo("hora")}${outros}${campo("motivo")}${campo("credito")}${campo("maps")}${campo("observacao")}</div>
        <div class="rodape tut-bts">
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  };
})();
