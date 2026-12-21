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

  // Quem decide se a recusa/cancelamento é possível é a página, não o botão.
  // O botão só navega até aqui; aqui a regra é aplicada.
  const motivoInvalido = r => {
    if (r.status === 1 || r.status === 2) return "";
    return r.status === 3 ? "A visita já foi realizada e não pode mais ser cancelada."
      : r.status === 4 ? "Este pedido já foi recusado."
        : "Esta visita já foi cancelada.";
  };

  P.recusa = function recusa(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';

    const invalido = motivoInvalido(r);
    if (invalido) {
      // Carta padrão do kit, no mesmo desenho das mensagens V01–V13, com o
      // botão Voltar no rodapé. Padrão de "mensagem em tela" do ls-cadastro.
      return comum.topo("Recusa da visita") + comum.barra() +
        '<main class="bv mensagem-cadastro">' +
        LS.mensagemHTML({
          titulo: "Ação não possível",
          texto: invalido,
          codigo: "VISITA",
          tela: true,
          inerte: true,
          botao: "",
          acoesHTML: '<div class="rodape tut-bts"><a class="btn contorno" href="#/pedidos">← Voltar</a></div>'
        }) + '</main>';
    }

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
