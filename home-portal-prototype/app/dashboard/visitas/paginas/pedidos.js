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

  const acoesDe = (r, pode) => {
    const botoes = [ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true })];
    if (pode) botoes.push(
      ADM.gbGrade({ ico: "✅", txt: "Confirmar", act: "fluxo-confirmar", id: r.id, feito: r.status >= 2 }),
      ADM.gbGrade({ ico: "🏠", txt: "Autorizar", act: "fluxo-autorizar", id: r.id, feito: r.status >= 4 }),
      ADM.gbGrade({ ico: "💳", txt: "Análise", act: "fluxo-credito", id: r.id, feito: !!r.analiseCredito }),
      ADM.gbGrade({ ico: "📍", txt: "Maps", act: "fluxo-modal-maps", id: r.id, feito: !!r.maps }),
      ADM.gbGrade({ ico: "💬", txt: "Quero falar", act: "fluxo-modal-falar", id: r.id })
    );
    return botoes.join("");
  };

  P.pedidos = function pedidos() {
    const comum = window.AppVisitas.comum;
    const pode = window.FluxoApp.perfil === "corretor";
    const linhas = window.RepoPedidos.listar().map(r => {
      const st = FD.status(r.status);
      return `<tr>${ADM.codNome({ cod: r.id, nome: r.comprador, detalhe: r.imovel })}
        ${UI.cel(r.dia)}${UI.cel(r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        <td>${UI.selo(st.nome, st.cor.replace(/^s-/, ""))}</td>
        <td class="acoes">${acoesDe(r, pode)}</td></tr>`;
    });
    return comum.topo("Grid P2 · Pedidos de visita") + comum.barra() + `<main class="conteudo">${ADM.grade({
      titulo: "GRID P2 · Pedidos de visita",
      desc: `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. O proprietário só recebe o pedido após a confirmação do captador.`,
      gpadT: "PEDIDOS DE VISITA · " + FD.GRIDS.P2.para,
      colunas: ["Nome comprador", "Dia visita", "Hora visita", "Motivo", "Crédito", "Status", "Ações"],
      linhas
    })}</main>`;
  };
})();
