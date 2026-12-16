/* C04 · Detalhes do pedido (leitura LGPD). O dono responde SIM/NÃO aqui. */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  // O dono só responde depois que o corretor operou: V06 automático no CONFIRMAR.
  const podeResponder = r =>
    window.FluxoApp.perfil === "proprietario" && [2, 3, 4].includes(r.status);

  const botoesResposta = id =>
    `<button type="button" class="btn verde" data-act="fluxo-resposta" data-id="${esc(id)}" data-v="sim">SIM</button>
     <button type="button" class="btn verm-cont" data-act="fluxo-ir" data-v="recusa/${esc(id)}">NÃO</button>`;

  const resultado = (r, perfil) => {
    if (r.status === 6)
      return `<div class="card"><div class="sec-t">RECUSA REGISTRADA · GRID 2-N</div><p class="mp">${esc(r.recusaMotivo || "Recusa do proprietário.")}</p></div>`;

    // O comprador só vê a visita como confirmada após o corretor apertar
    // CONFIRMADO (status 08). A aprovação do dono é etapa interna.
    if (perfil === "comprador") {
      if (r.status >= 8)
        return `<div class="card"><div class="form-top"><h2>✅ VISITA CONFIRMADA</h2>${UI.selo("Status 08 · V09 enviada", "verde")}</div>
          <p class="mp">Dia: <strong>${esc(r.dia)}</strong> · Hora: <strong>${esc(r.hora)}</strong></p>
          <p class="mp">Sua visita está confirmada. Até logo!</p></div>`;
      return "";
    }

    if (r.status >= 5 && r.aprovadoProprietario)
      return `<div class="card"><div class="form-top"><h2>✅ VISITA APROVADA PELO PROPRIETÁRIO</h2>${UI.selo("Status 05 · V08 enviada ao corretor", "verde")}</div>
        <p class="mp">Dia: <strong>${esc(r.dia)}</strong> · Hora: <strong>${esc(r.hora)}</strong></p>
        <p class="mp">${perfil === "corretor"
          ? "A visita foi aprovada: use CONFIRMADO na área de serviço para fechar o agendamento."
          : "Sua aprovação foi registrada e enviada ao corretor captador."}</p></div>`;
    return "";
  };

  P.detalhes = function detalhes(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Detalhes do pedido · " + esc(id)) + comum.barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>🔎 Detalhes do pedido · ${esc(id)}</h2>${UI.selo("Somente o necessário · LGPD", "azul")}</div>
      <p class="mp">Este pedido não está salvo neste navegador. Os pedidos de exemplo ficam no Grid P2.</p>
      <div class="rodape tut-bts"><button type="button" class="btn contorno" data-act="fluxo-ir" data-v="pedidos">◀ VER GRID P2</button></div>
    </div></main>`;
    return comum.topo("Detalhes do pedido · " + r.id) + comum.barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>🔎 Detalhes do pedido · ${esc(r.id)}</h2>${UI.selo("Somente o necessário · LGPD", "azul")}</div>
      <div class="campos">
        ${[["Comprador", r.comprador], ["Imóvel", r.imovel], ["Dia", r.dia], ["Hora", r.hora],
           ["Pessoas", r.pessoas], ["Acompanhantes", r.acompanhantes || "—"], ["Motivo", r.motivo]]
          .map(([l, v]) => `<div class="campo"><span class="rot">${esc(l)}</span><span>${esc(v ?? "—")}</span></div>`).join("")}
      </div>
      <div class="rodape tut-bts">
        <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
        ${podeResponder(r) ? botoesResposta(r.id) : ""}
      </div>
    </div>${resultado(r, window.FluxoApp.perfil)}</main>`;
  };
})();
