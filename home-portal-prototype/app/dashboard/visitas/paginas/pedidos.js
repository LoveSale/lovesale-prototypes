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

  const acoesDe = (r, pode, comprador) => {
    // O comprador tem dois botões próprios; HTML direto evita o agrupamento
    // automático do kit, que esconderia QUERO FALAR dentro do "+".
    if (comprador) return `<button type="button" class="gb prim" data-act="fluxo-abrir-visita" data-id="${esc(r.id)}">📂 Abrir</button>
      <button type="button" class="gb" data-act="fluxo-modal-falar" data-id="${esc(r.id)}">💬 Falar</button>`;
    const botoes = [ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true })];
    if (pode) {
      // A cor vem do status, não do clique: Confirmar fica "feito" só no 02.
      // Depois disso a ação não se aplica mais: botão bloqueado, com motivo.
      const bloqueio = r.status !== 1 ? "Dia e hora já confirmados (status 02)." : "";
      botoes.push(
        ADM.gbGrade({ ico: "✅", txt: "Confirmar", act: "fluxo-confirmar", id: r.id, feito: r.status === 2, motivo: bloqueio }),
        ADM.gbGrade({ ico: "💳", txt: "Análise", act: "fluxo-credito", id: r.id, feito: !!r.analiseCredito }),
        ADM.gbGrade({ ico: "📍", txt: "Maps", act: "fluxo-modal-maps", id: r.id, feito: !!r.maps })
      );
    }
    return botoes.join("");
  };

  P.pedidos = function pedidos() {
    const comum = window.AppVisitas.comum;
    const perfil = window.FluxoApp.perfil;
    const pode = perfil === "corretor";
    // Comprador vê só os pedidos que ele fez; os demais acompanham todos.
    const comprador = window.LS.auth?.atual?.()?.nome || "Visitante Love Sale";
    const pedidos = perfil === "comprador"
      ? window.RepoPedidos.listar().filter(r => r.comprador === comprador)
      : window.RepoPedidos.listar();
    const linhas = pedidos.map(r => {
      const st = FD.status(r.status);
      return `<tr>${ADM.codNome({ cod: r.id, nome: r.comprador, detalhe: r.imovel })}
        ${UI.cel(r.dia)}${UI.cel(r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        <td>${UI.selo(st.nome, st.cor.replace(/^s-/, ""))}</td>
        <td class="acoes">${acoesDe(r, pode, perfil === "comprador")}</td></tr>`;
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
      <p class="mp">Fale com o corretor captador ou com o vendedor sobre sua visita.</p>
      <div class="rodape tut-bts"><button type="button" class="btn contorno" data-act="fluxo-modal-falar" data-id="${esc(pedidos[0]?.id || "")}">💬 QUERO FALAR</button></div>
    </div>` : ""}</main>`;
  };
})();
