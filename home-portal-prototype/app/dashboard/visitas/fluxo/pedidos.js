/* Grid P2 · Pedidos de visita. Todos veem status; só o corretor opera.
   Botões montados pelo renderizador único (infra/componentes-acoes.js). */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const ADM = LS.adm;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  const acoesDe = (r, perfil) => {
    const B = window.BotoesVisitas;
    const botao = window.ComponentesAcoesVisitas.botaoAcao;
    // "Abrir" fica isolado como primário azul no início, antes das demais ações.
    const abrir = botao(B.ACAO.pedido, { id: r.id, prim: true });
    return abrir + B.pedidos(perfil, r).map(a => botao(a, {
      id: r.id, feito: a.confirmado || a.feito, bloqueio: a.bloqueio
    })).join("") + botao(B.ACAO.imovel, { id: r.id });
  };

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
          r.motivo, r.credito, FD.status(r).nome, r.observacao
        ].filter(Boolean).join(" ").toLowerCase();
        return termos.every(t => texto.includes(t));
      });
    }
    const seloStatus = (r) => {
      const st = FD.status(r);
      return UI.selo(st.nome, st.cor.replace(/^s-/, ""));
    };
    const linhas = pedidos.map(r =>
      `<tr><td><b><span class="nm">${esc(window.PerfilVisitas.nomeLimpo(r.comprador, "Comprador"))}</span></b></td>
        <td>${esc(FD.nomeCaptador(r))}</td>
        ${UI.cel(r.dia)}${UI.cel(Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)}${UI.cel(r.motivo)}${UI.cel(r.credito)}
        <td>${seloStatus(r)}</td>
        <td class="acoes">${acoesDe(r, perfil)}</td></tr>`
    );
    return comum.topo("Pedidos de visitas") + comum.barra() + `<main class="conteudo">${ADM.grade({
      titulo: perfil === "comprador" ? "MINHAS VISITAÇÕES" : "Visitações",
      desc: perfil === "comprador"
        ? "Seus pedidos de visita. Abra para ver os detalhes e acompanhe o status."
        : `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. A visita fica confirmada quando todos os envolvidos aprovam.`,
      colunas: ["Nome comprador", "Captador", "Dia visita", "Hora visita", "Motivo", "Crédito", "Status", "Ações"],
      linhas,
      busca,
      buscaPh: "Buscar por nome, status, data ou motivo",
      buscaAbaixo: true,
      vazio: busca ? "Nenhum pedido encontrado para esta busca." : "Nenhum pedido de visita."
    })}</main>`;
  };
})();
