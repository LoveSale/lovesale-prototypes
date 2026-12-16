/* Página C01 (pedido de visita) — só HTML.
   Registrada como window.PaginasVisitas.<nome>; o router fica em app.js.
   A ficha do imóvel não é deste módulo: fica com o dev responsável pelo imóvel. */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const V = window.ValidacaoVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  P.pedido = function pedido() {
    const a = window.FluxoApp;
    // Cada campo sai da definição única em validacao.js (mesmo HTML do kit).
    const campo = id => {
      const f = V.CAMPOS_PEDIDO.find(x => x.id === id);
      return f ? C.html(f, a.formState, a.erros) : "";
    };
    return comum().topo("Pedido de visita", undefined, true) + comum().barra() + `<main class="conteudo">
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
