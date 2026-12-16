/* C05 · Recusa do proprietário (motivo obrigatório). */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  P.recusa = function recusa(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada", true) + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    return comum.topo("C05 · Recusa do proprietário", true) + comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="recusa"><div class="form-top"><h2>Cadastro C05 · Recusa do proprietário</h2>${LS.ui.selo(r.id, "azul")}</div>
        <p class="mp">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</p>
        ${C.html({ id: "motivoRecusa", l: "Motivo (clique em uma opção)", tipo: "chips", opcoes: ["Dia ocupado", "Imóvel em reforma", "Proprietário ausente", "Outro motivo"], req: true }, a.formState)}
        ${C.html({ id: "textoRecusa", l: "19. Favor explicar a recusa (3 linhas)", tipo: "area", linhas: 3, req: true }, a.formState)}
        <div class="rodape tut-bts">
          <button type="button" class="btn contorno" data-act="fluxo-voltar">◀ VOLTAR</button>
          <button type="button" class="btn verm" data-act="fluxo-enviar-recusa" data-id="${esc(r.id)}">📨 ENVIAR RECUSA</button>
        </div></form></main>`;
  };
})();
