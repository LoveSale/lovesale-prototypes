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
    // Horários e o campo livre "Outro horário" na mesma linha, lado a lado,
    // usando só classes do kit (.campo, .rot, .chips, .linha, .inp).
    const fHora = V.CAMPOS_PEDIDO.find(x => x.id === "hora");
    const htmlHora = campo("hora");
    const rot = htmlHora.match(/<div class="rot">[\s\S]*?<\/div>/)?.[0] || "";
    const chips = htmlHora.match(/<div class="chips">[\s\S]*?<\/div>(?=\s*<\/div>)/)?.[0]
      || htmlHora.match(/<div class="chips"[\s\S]*$/)?.[0] || "";
    const outros = V.CAMPOS_PEDIDO.find(x => x.id === "horaOutro");
    // Rótulo e input na mesma linha das chips, alinhados ao centro por .linha do kit.
    const campoOutros = `<span class="rot">${LS.esc(outros.l)}</span>` +
      `<input class="inp${a.erros?.horaOutro ? " err" : ""}" data-f="horaOutro" type="text" ` +
      `value="${LS.esc(a.formState.horaOutro || "")}" placeholder="${LS.esc(outros.ph)}" autocomplete="off">`;
    const linhaHorarios = `<div class="campo">${rot}
      <div class="linha">${chips}${campoOutros}</div>
      ${a.erros?.horaOutro ? `<div class="erro">${LS.esc(a.erros.horaOutro)}</div>` : ""}</div>`;
    return window.AppVisitas.comum.topo("Pedido de visita", window.AppVisitas.comum.RAIZ + "index.html") + window.AppVisitas.comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="pedido">
        <div class="form-top"><h2>🏠 PEDIDO DE VISITA</h2></div>
        <div class="campos">${campo("pessoas")}${campo("acompanhantes")}${campo("dia")}${linhaHorarios}${campo("motivo")}${campo("credito")}${campo("maps")}${campo("observacao")}</div>
        <div class="rodape tut-bts">
          <button type="button" class="btn azul" data-act="fluxo-enviar-pedido">📨 ENVIAR PEDIDO</button>
        </div>
      </form></main>`;
  };
})();
