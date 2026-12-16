/* Páginas do proprietário: V06 (pedido), detalhes do pedido (C04) e recusa (C05). */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const comum = () => window.AppVisitas.comum;

  // Depois da resposta, a tela muda: não ficam os botões SIM/NÃO de antes.
  function resultado(id, r) {
    if (r.status === 6)
      return `<div class="card"><div class="sec-t">RECUSA REGISTRADA · GRID 2-N</div>
        <p class="mp">${esc(r.recusaMotivo || "Recusa do proprietário.")}</p></div>`;
    if (r.status >= 5)
      return `<div class="card"><div class="form-top"><h2>✅ VISITA APROVADA PELO PROPRIETÁRIO</h2>${UI.selo("Status 05 · V08 enviada ao corretor", "verde")}</div>
        <p class="mp">Dia: <strong>${esc(r.dia)}</strong> · Hora: <strong>${esc(r.hora)}</strong></p>
        <p class="mp">O corretor captador deve apertar CONFIRMADO na área de serviço.</p></div>`;
    return "";
  }

  // Só o proprietário vê SIM/NÃO — e só enquanto o pedido aguarda a resposta.
  const podeResponder = r => window.FluxoApp.perfil === "proprietario" && [2, 3, 4].includes(r.status);

  const botoesResposta = id =>
    `<button type="button" class="btn verde" data-act="fluxo-resposta" data-id="${esc(id)}" data-v="sim">SIM</button>
     <button type="button" class="btn verm-cont" data-act="fluxo-ir" data-v="recusa/${esc(id)}">NÃO</button>`;

  P.proprietario = function proprietario(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Visita não encontrada") + comum().barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const m = FD.mensagem("V06", API.dados(r));
    // VER DETALHES é o link dentro da mensagem; não repetir como botão.
    return comum().topo("V06 · Pedido de visita ao imóvel") + comum().barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>✉ ${esc(m.codigo)} · ${esc(m.titulo)}</h2>${UI.selo(m.para, "azul")}</div>
      <p class="mp">${FD.html(FD.MENSAGENS.V06.texto, API.dados(r), { "VER DETALHES": { act: "fluxo-ver-detalhes", id: r.id } }, ["SIM", "NÃO"])}</p>
      ${podeResponder(r) ? '<div class="rodape tut-bts">' + botoesResposta(r.id) + "</div>" : ""}
      </div>${resultado(r.id, r)}</main>`;
  };

  P.detalhes = function detalhes(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Detalhes do pedido · " + esc(id)) + comum().barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>🔎 Detalhes do pedido · ${esc(id)}</h2>${UI.selo("Somente o necessário · LGPD", "azul")}</div>
      <p class="mp">Este pedido não está salvo neste navegador. Os pedidos de exemplo ficam no Grid P2.</p>
      <div class="rodape tut-bts"><button type="button" class="btn contorno" data-act="fluxo-ir" data-v="corretor">◀ VER GRID P2</button></div>
    </div></main>`;
    return comum().topo("Detalhes do pedido · " + r.id, undefined, true) + comum().barra() + `<main class="conteudo"><div class="card">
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
    </div>${resultado(r.id, r)}</main>`;
  };

  P.recusa = function recusa(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Visita não encontrada") + comum().barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    return comum().topo("C05 · Recusa do proprietário", undefined, true) + comum().barra() + `<main class="conteudo">
      <form class="card form" data-forma="recusa"><div class="form-top"><h2>Cadastro C05 · Recusa do proprietário</h2>${UI.selo(r.id, "azul")}</div>
        <p class="mp">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</p>
        ${C.html({ id: "motivoRecusa", l: "Motivo (clique em uma opção)", tipo: "chips", opcoes: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"], req: true }, a.formState)}
        ${C.html({ id: "textoRecusa", l: "19. Favor explicar a recusa (3 linhas)", tipo: "area", linhas: 3, req: true }, a.formState)}
        <div class="rodape tut-bts">
          <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
          <button type="button" class="btn verm" data-act="fluxo-enviar-recusa" data-id="${esc(r.id)}">📨 ENVIAR RECUSA</button>
        </div></form></main>`;
  };
})();
