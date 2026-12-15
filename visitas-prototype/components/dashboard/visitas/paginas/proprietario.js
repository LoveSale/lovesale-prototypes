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

  P.proprietario = function proprietario(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Visita não encontrada") + comum().barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const m = FD.mensagem("V06", API.dados(r));
    return comum().topo("V06 · Pedido de visita ao imóvel") + comum().barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>✉ ${esc(m.codigo)} · ${esc(m.titulo)}</h2>${UI.selo(m.para, "azul")}</div>
      <p class="mp">${FD.html(FD.MENSAGENS.V06.texto, API.dados(r), { "VER DETALHES": { act: "fluxo-ver-detalhes", id: r.id } }, ["SIM", "NÃO"])}</p>
      <div class="aviso">Termo 3 · ${esc(FD.TERMOS[2].texto)}</div>
      <div class="rodape">
        <button type="button" class="btn contorno" data-act="fluxo-ver-detalhes" data-id="${esc(r.id)}">VER DETALHES</button>
        <button type="button" class="btn verde" data-act="fluxo-resposta" data-id="${esc(r.id)}" data-v="sim">SIM</button>
        <button type="button" class="btn verm-cont" data-act="fluxo-ir" data-v="recusa/${esc(r.id)}">NÃO</button>
      </div></div></main>`;
  };

  P.detalhes = function detalhes(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Pedido não encontrado") + comum().barra() + '<main class="conteudo"><div class="card"><p>Pedido não encontrado.</p></div></main>';
    return comum().topo("Detalhes do pedido · " + r.id) + comum().barra() + `<main class="conteudo"><div class="card">
      <div class="form-top"><h2>🔎 Detalhes do pedido · ${esc(r.id)}</h2>${UI.selo("Somente o necessário · LGPD", "azul")}</div>
      <div class="campos">
        ${[["Comprador", r.comprador], ["Imóvel", r.imovel], ["Dia", r.dia], ["Hora", r.hora],
           ["Pessoas", r.pessoas], ["Acompanhantes", r.acompanhantes || "—"], ["Motivo", r.motivo]]
          .map(([l, v]) => `<div class="campo"><span class="rot">${esc(l)}</span><span>${esc(v ?? "—")}</span></div>`).join("")}
      </div>
      <div class="aviso">O proprietário vê só o necessário para confirmar a visita.</div>
      <div class="rodape">
        <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="proprietario/${esc(r.id)}">◀ VOLTAR AO PEDIDO</button>
        <button type="button" class="btn verde" data-act="fluxo-resposta" data-id="${esc(r.id)}" data-v="sim">SIM</button>
        <button type="button" class="btn verm-cont" data-act="fluxo-ir" data-v="recusa/${esc(r.id)}">NÃO</button>
      </div>
    </div></main>`;
  };

  P.recusa = function recusa(id) {
    const r = API.achar(id);
    if (!r) return comum().topo("Visita não encontrada") + comum().barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    return comum().topo("C05 · Recusa do proprietário") + comum().barra() + `<main class="conteudo">
      <form class="card form" data-forma="recusa"><div class="form-top"><h2>Cadastro C05 · Recusa do proprietário</h2>${UI.selo(r.id, "azul")}</div>
        <div class="aviso">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</div>
        ${C.html({ id: "motivoRecusa", l: "Motivo (clique em uma opção)", tipo: "chips", opcoes: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"], req: true }, a.formState)}
        ${C.html({ id: "textoRecusa", l: "19. Favor explicar a recusa (3 linhas)", tipo: "area", linhas: 3, req: true }, a.formState)}
        <div class="rodape">
          <button type="button" class="btn contorno" data-act="fluxo-ir" data-v="proprietario/${esc(r.id)}">◀ VOLTAR</button>
          <button type="button" class="btn verm" data-act="fluxo-enviar-recusa" data-id="${esc(r.id)}">📨 ENVIAR RECUSA</button>
        </div></form></main>`;
  };
})();
