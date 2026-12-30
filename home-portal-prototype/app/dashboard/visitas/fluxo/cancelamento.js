/* C05 · Cancelamento do pedido/visita (motivo obrigatório). */
(() => {
  "use strict";
  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const V = window.ValidacaoVisitas;
  const extra = id => V.EXTRAS.find(f => f.id === id);

  // Quem decide se o cancelamento é possível é a página, não o botão.
  // Pedidos já cancelados continuam abertos para editar as respostas.
  // Só visita com avaliação enviada (realizada) não pode mais ser cancelada.
  const motivoInvalido = r =>
    r.resultadoCorretorEnviado ? "A visita já foi realizada e não pode mais ser cancelada." : "";

  P.cancelamento = function cancelamento(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';

    const invalido = motivoInvalido(r);
    if (invalido) {
      return comum.topo("Cancelamento da visita") + comum.barra() +
        '<main class="bv mensagem-cadastro">' +
        LS.mensagemHTML({
          ...LS.mensagensPadrao.usar("visitas:acao-nao-possivel", { motivo: invalido }),
          tela: true,
          inerte: true,
          botao: ""
        }) + '</main>';
    }

    const a = window.FluxoApp;
    const f = a.usarCancelamento(r.id);
    // Já enviado: mostra o motivo registrado como ponto de partida para editar.
    if (r.cancelamentoMotivo && !f.textoRecusa) {
      const partes = String(r.cancelamentoMotivo).split(" — ");
      f.motivoRecusa = partes[0];
      f.textoRecusa = partes.slice(1).join(" — ");
      a.guardarCancelamento(r.id);
    }
    return comum.topo("Cancelamento da visita") + comum.barra() + `<main class="conteudo">
      <form class="card form" data-forma="cancelamento"><div class="form-top"><h2>Cancelamento da visita</h2>${LS.ui.selo(r.id, "azul")}</div>
        <p class="mp">${esc(FD.MENSAGENS.V07.texto.split("\n")[0])}</p>
        ${C.html({ ...extra("motivoRecusa"), l: "Motivo (clique em uma opção)" }, f)}
        ${C.html({ ...extra("textoRecusa"), l: "Favor explicar o cancelamento (3 linhas)", linhas: 3 }, f)}
        <div class="rodape tut-bts">
          <button type="button" class="btn verm" data-act="fluxo-enviar-cancelamento" data-id="${esc(r.id)}">📨 ENVIAR CANCELAMENTO</button>
        </div></form></main>`;
  };
})();
