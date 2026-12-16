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
            <div class="sec-t">QUANDO</div>
            <div class="campos">${campo("dia")}${campo("hora")}${campo("pessoas")}${campo("acompanhantes")}</div>
            <div class="sec-t">MOTIVO DA VISITAÇÃO</div>
            ${campo("motivo")}
          </div>
          <div class="card">
            <div class="sec-t">CRÉDITO</div>
            ${campo("credito")}
            ${campo("venderAntes")}
            <div class="sec-t">Localização</div>
            ${campo("maps")}
            <div class="sec-t">OBSERVAÇÃO</div>
            ${campo("observacao")}
          </div>
        </div>
        <div class="rodape tut-bts">
          <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  };
})();
