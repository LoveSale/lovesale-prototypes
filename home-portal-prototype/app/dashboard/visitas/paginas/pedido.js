/* C01 · Pedido de visita. Só HTML dos campos; estado em FluxoApp.formState. */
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
    return window.AppVisitas.comum.topo("C01 · Pedido de visita", window.AppVisitas.comum.RAIZ + "index.html") + window.AppVisitas.comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="pedido">
        <div class="form-top"><h2>🏠 PEDIDO DE VISITA</h2></div>
        <p class="mp">Cadastro padrão de pedido de visita</p>
        <div class="ficha">
          <div class="card">
            <div class="campos">${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}${campo("motivo")}</div>
          </div>
          <div class="card">
            <div class="campos">${campo("credito")}${campo("maps")}${campo("observacao")}</div>
          </div>
        </div>
        <div class="rodape tut-bts">
          <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  };
})();
