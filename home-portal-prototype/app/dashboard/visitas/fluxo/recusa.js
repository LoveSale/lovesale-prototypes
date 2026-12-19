/* C05 · Recusa do proprietário (motivo obrigatório). */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const V = window.ValidacaoVisitas;
  const extra = id => V.EXTRAS.find(f => f.id === id);

  P.recusa = function recusa(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    return comum.topo("Recusa da visita") + comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="recusa"><div class="form-top"><h2>Recusa da visita</h2>${LS.ui.selo(r.id, "azul")}</div>
        <p class="mp">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</p>
        ${C.html({ ...extra("motivoRecusa"), l: "Motivo (clique em uma opção)" }, a.formState)}
        ${C.html({ ...extra("textoRecusa"), l: "19. Favor explicar a recusa (3 linhas)", linhas: 3 }, a.formState)}
        <div class="rodape tut-bts">
          <button type="button" class="btn verm" data-act="fluxo-enviar-recusa" data-id="${esc(r.id)}">📨 ENVIAR RECUSA</button>
        </div></form></main>`;
  };
})();
