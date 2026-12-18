/* Grid P2 · Pedidos de visita. Todos veem status; só o corretor opera. */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const ADM = LS.adm;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  // Os botões vêm do catálogo único (botoes.js), usado também pela C02.
  // HTML direto: só "Abrir" é azul (prim); os demais ficam brancos, sem o
  // marcador azul-claro de clique que o ADM aplica via gradeCliques.
  const acoesDe = (r, perfil) =>
    window.BotoesVisitas.pedidos(perfil, r).map((a, i) =>
      `<button type="button" class="gb${i === 0 ? " prim" : ""}" data-act="${esc(a.act)}" data-id="${esc(r.id)}" data-balao="${esc(a.balao)}">` +
      `<span aria-hidden="true">${a.ico}</span>${esc(a.nome)}</button>`
    ).join("");

  P.pedidos = function pedidos() {
    const comum = window.AppVisitas.comum;
    const perfil = window.FluxoApp.perfil;
    // Comprador vê os pedidos que fez; sem login, vê os de exemplo (visitante).
    const comprador = window.LS.auth?.atual?.()?.nome || "Visitante Love Sale";
    const pedidos = perfil === "comprador"
      ? window.RepoPedidos.listar().filter(r => r.comprador === comprador || comprador === "Visitante Love Sale")
      : window.RepoPedidos.listar();
    const linhas = pedidos.map(r => {
      const st = FD.status(r.status);
      return `<tr><td><b><span class="nm">${esc(r.comprador)}</span></b></td>
        ${UI.cel(r.dia)}${UI.cel(Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        <td>${UI.selo(st.nome, st.cor.replace(/^s-/, ""))}</td>
        <td class="acoes">${acoesDe(r, perfil)}</td></tr>`;
    });
    return comum.topo("Grid P2 · Pedidos de visita") + comum.barra() + `<main class="conteudo visitas-grid${perfil === "comprador" ? " visitas-grid-comprador" : ""}">${ADM.grade({
      titulo: perfil === "comprador" ? "MEUS PEDIDOS DE VISITA" : "GRID P2 · Pedidos de visita",
      desc: perfil === "comprador"
        ? "Seus pedidos de visita. Abra para ver os detalhes e acompanhe o status."
        : `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. O proprietário só recebe o pedido após a confirmação do captador.`,
      gpadT: perfil === "comprador" ? "MEUS PEDIDOS · " + comprador : "PEDIDOS DE VISITA · " + FD.GRIDS.P2.para,
      colunas: ["Nome comprador", "Dia visita", "Hora visita", "Motivo", "Crédito", "Status", "Ações"],
      linhas
    })}${perfil === "comprador" ? `<div class="card"><div class="sec-t">PRECISANDO CONVERSAR?</div>
      <p class="mp">Fale com o corretor captador ou com o proprietário sobre sua visita.</p>
      <div class="rodape tut-bts"><button type="button" class="btn contorno" data-act="fluxo-modal-falar" data-id="${esc(pedidos[0]?.id || "")}">💬 QUERO FALAR</button></div>
    </div>` : ""}</main>`;
  };
})();
