/* Grid P2 · Pedidos de visita. Todos veem status; só o corretor opera. */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const ADM = LS.adm;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  // Os botões vêm do catálogo único (botoes.js), usado também pela C02.
  // HTML direto: só "Abrir" é azul (prim); os demais ficam brancos, sem o
  // marcador azul-claro de clique que o ADM aplica via gradeCliques.
  const acoesDe = (r, perfil) =>
    window.BotoesVisitas.pedidos(perfil, r).map((a, i) =>
      `<button type="button" class="gb${i === 0 ? " prim" : ""}${a.feito ? " feito" : ""}" data-act="${esc(a.act)}" data-id="${esc(r.id)}" data-balao="${esc(a.balao)}">` +
      `<span aria-hidden="true">${a.ico}</span>${esc(a.nome)}</button>`
    ).join("");

  P.pedidos = function pedidos(somenteMeus = false) {
    const comum = window.AppVisitas.comum;
    const perfil = window.FluxoApp.perfil;
    // Comprador (ou rota #/meus-pedidos) vê só os próprios pedidos.
    const comprador = window.PerfilVisitas.nome();
    const meus = somenteMeus || perfil === "comprador";
    let pedidos = meus
      ? window.RepoPedidos.listar().filter(r => r.comprador === comprador || comprador === "Visitante Love Sale")
      : window.RepoPedidos.listar();
    // Busca em tempo real: filtra enquanto a pessoa digita.
    const busca = String(window.FluxoApp.buscaPedidos || "").trim().toLowerCase();
    if (busca) {
      const termos = busca.split(/\s+/);
      pedidos = pedidos.filter(r => {
        const texto = [
          r.id, r.comprador, r.dia, Array.isArray(r.hora) ? r.hora.join(" ") : r.hora,
          r.motivo, r.credito, FD.status(r.status).nome, r.observacao
        ].filter(Boolean).join(" ").toLowerCase();
        return termos.every(t => texto.includes(t));
      });
    }
    // No pedido pendente, quem já confirmou sabe quem falta: o comprador vê
    // "PEDIDO PENDENTE"; os demais veem "AGUARDANDO CORRETOR/PROPRIETÁRIO".
    const seloStatus = (r, perfil) => {
      const st = FD.status(r.status);
      let nome = st.nome;
      if (r.status === 1 && perfil !== "comprador") {
        if (r.confirmadoCorretor && !r.confirmadoProprietario) nome = "AGUARDANDO PROPRIETÁRIO";
        else if (r.confirmadoProprietario && !r.confirmadoCorretor) nome = "AGUARDANDO CORRETOR";
      }
      return UI.selo(nome, st.cor.replace(/^s-/, ""));
    };
    const linhas = pedidos.map(r =>
      `<tr><td><b><span class="nm">${esc(window.PerfilVisitas.nomeLimpo(r.comprador, "Comprador"))}</span></b></td>
        ${UI.cel(r.dia)}${UI.cel(Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        <td>${seloStatus(r, perfil)}</td>
        <td class="acoes">${acoesDe(r, perfil)}</td></tr>`
    );
    return comum.topo("Pedidos de visitas") + comum.barra() + `<main class="conteudo">${ADM.grade({
      titulo: perfil === "comprador" ? "MEUS PEDIDOS DE VISITA" : "Pedidos de visitas",
      desc: perfil === "comprador"
        ? "Seus pedidos de visita. Abra para ver os detalhes e acompanhe o status."
        : `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. O pedido chega ao corretor e ao proprietário ao mesmo tempo; a visita fica confirmada quando os dois aprovam.`,
      colunas: ["Nome comprador", "Dia visita", "Hora visita", "Motivo", "Crédito", "Status", "Ações"],
      linhas,
      busca,
      buscaPh: "Buscar por nome, status, data ou motivo",
      buscaAbaixo: true,
      vazio: busca ? "Nenhum pedido encontrado para esta busca." : "Nenhum pedido de visita."
    })}</main>`;
  };
})();
