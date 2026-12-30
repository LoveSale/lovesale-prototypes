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
    if (r.cancelamentoMotivo) return "Esta visita foi cancelada.";
    return V.visitaAindaNaoAconteceu(r);
  };

  P.avaliar = function avaliar(id) {
    const comum = window.AppVisitas.comum;
    const r = window.ApiVisitas.achar(id);
    if (!r) return comum.topo("Visita não encontrada") + comum.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';

    // ADM abre em modo leitura: vê as respostas do corretor, sem formulário.
    if (window.FluxoApp.perfil === "adm" && r.resultadoCorretorEnviado) {
      const d = r.relatorioCorretor || {};
      const horas = Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora;
      const item = (rot, val) => `<div class="campo"><span class="rot">${esc(rot)}</span><div class="inp-trav">${esc(Array.isArray(val) ? val.join(", ") : (val || "—"))}</div></div>`;
      return comum.topo("Visualizar Avaliação · " + r.id) + comum.barra() + `<main class="conteudo">
        <div class="card form"><div class="form-top"><h2>👁 AVALIAÇÃO DA VISITA</h2>${LS.ui.selo(r.id, "azul")}</div>
          <p class="mp">${esc(r.comprador)} · ${esc(r.dia)} · ${esc(horas)}</p>
          <div class="campos">
            ${item("Nota do imóvel", d.nota)}
            ${item("Aparência / limpeza", d.limpeza)}
            ${item("Gostou", d.gostou)}
            ${item("Não gostou", d.naoGostou)}
            ${item("Interesse", d.interesse)}
            ${item("Preço", d.preco)}
            ${item("Sugestão de preço", d.sugestaoPreco)}
            ${item("Comprador esteve na visita", d.decisor)}
            ${item("Objetos / observações", d.objeto)}
          </div>
        </div></main>`;
    }

    const bloqueio = motivoBloqueio(r);
    if (bloqueio) {
      return comum.topo("Avaliar visita") + comum.barra() +
        '<main class="bv mensagem-cadastro">' +
        LS.mensagemHTML({
          ...LS.mensagensPadrao.usar("visitas:acao-nao-possivel", { motivo: bloqueio }),
          tela: true,
          inerte: true,
          botao: ""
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
