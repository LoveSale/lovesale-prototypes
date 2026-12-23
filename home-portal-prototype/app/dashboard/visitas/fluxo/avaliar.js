/* #/avaliar/V-XXXX · Avaliação da visita pelo corretor, após a data/hora.
   Mesmo padrão do formulário de pedido: coluna única, campos do kit. */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const V = window.ValidacaoVisitas;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});

  // Regra da página: só corretor e só depois da data/hora da visita.
  const motivoBloqueio = r => {
    if (window.FluxoApp.perfil !== "corretor")
      return "Somente o corretor avalia a visita.";
    if (r.status === 4 || r.status === 5)
      return r.status === 4 ? "Este pedido foi cancelado." : "Esta visita foi cancelada.";
    return V.visitaAindaNaoAconteceu(r);
  };

  P.avaliar = function avaliar(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';

    const bloqueio = motivoBloqueio(r);
    if (bloqueio) {
      return comum.topo("Avaliar visita") + comum.barra() +
        '<main class="bv mensagem-cadastro">' +
        LS.mensagemHTML({
          titulo: "Ação não possível",
          texto: bloqueio,
          codigo: "VISITA",
          tela: true,
          inerte: true,
          botao: "",
          acoesHTML: '<div class="rodape tut-bts"><a class="btn contorno" href="#/pedidos">← Voltar</a></div>'
        }) + '</main>';
    }

    const a = window.FluxoApp;
    const campo = key => {
      const f = V.CAMPOS_RELATORIO.find(x => x.id === key);
      return f ? C.html(f, a.formRelatorio, a.erros) : "";
    };
    const horas = Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora;
    return comum.topo("Avaliar visita · " + r.id) + comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="avaliar"><div class="form-top"><h2>📝 AVALIAR VISITA</h2>${LS.ui.selo(r.id, "azul")}</div>
        <p class="mp">${esc(r.comprador)} · ${esc(r.dia)} · ${esc(horas)}</p>
        <div class="campos">${V.CAMPOS_RELATORIO.map(f => campo(f.id)).join("")}</div>
        <div class="rodape tut-bts">
          <button type="button" class="btn azul" data-act="fluxo-enviar-avaliacao" data-id="${esc(r.id)}">📨 ENVIAR AVALIAÇÃO</button>
        </div>
      </form></main>`;
  };
})();
