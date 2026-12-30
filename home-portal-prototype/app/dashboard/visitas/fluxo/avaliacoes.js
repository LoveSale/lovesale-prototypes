/* #/avaliacoes · Avaliações no próprio módulo, em formato adapter:
   só passa dados e botões de ação para ADM.grade / ADM.gbGrade. */
(() => {
  "use strict";
  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const A = (window.FluxoApp = window.FluxoApp || {});

  const FILTROS = [
    { v: "todos", txt: "Todas" },
    { v: "agendada", txt: "Avaliação agendada" },
    { v: "enviada", txt: "Link enviado" },
    { v: "concluida", txt: "Concluídas" }
  ];
  const grupo = r => r.resultadoCorretorEnviado ? "concluida"
    : r.avaliacaoEnviadaEm ? "enviada" : r.avaliacaoAgendada ? "agendada" : "";
  // Situação derivada dos dados, nunca gravada como estado.
  const situacao = r => {
    if (r.cancelamentoMotivo) return { txt: "Cancelada", cor: "vermelho" };
    if (r.resultadoCorretorEnviado) return { txt: "Realizada", cor: "verde" };
    const conf = FD.confirmacoes(r);
    return FD.CONFIRMACOES.every(c => conf[c.id])
      ? { txt: "Confirmada", cor: "azul" }
      : { txt: "Pendente", cor: "amarelo" };
  };
  const resumo = r => r.resultadoCorretorEnviado
    ? API.resumoAvaliacao(r.relatorioCorretor || {}).replace(/\n/g, " · ")
    : r.avaliacaoEnviadaEm
      ? "Link enviado ao corretor · zap ao captador " + FD.nomeCaptador(r)
      : r.avaliacaoAgendada
        ? "Agendada para " + (r.avaliacaoQuando || "—") + " · zap ao captador " + FD.nomeCaptador(r)
        : "Avaliação ainda não acionada";

  // Adapter de linha: dados + ações padrão (.gb / ADM.gbGrade).
  const linha = r => {
    const sit = situacao(r);
    const g = grupo(r);
    return "<tr>" +
      ADM.codNome({ cod: r.id, nome: r.comprador,
        detalhe: esc("Imóvel " + r.imovel + " · " + r.dia + " · " + (Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)) }) +
      UI.cel(esc(FD.nomeCaptador(r)), esc(r.dia + " · " + (r.avaliacaoQuando || ""))) +
      UI.cel(UI.selo(sit.txt, sit.cor)) +
      UI.cel(UI.selo(g === "concluida" ? "Concluída" : g === "enviada" ? "Link enviado" :
        g === "agendada" ? "Agendada" : "Não acionada",
        g === "concluida" ? "verde" : g ? "azul" : "cinza"), esc(resumo(r))) +
      '<td class="acoes">' +
      ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true }) +
      ADM.gbGrade({ ico: "📝", txt: "Avaliar visita", act: "fluxo-avaliar-visita", id: r.id,
        feito: Boolean(r.resultadoCorretorEnviado),
        motivo: r.resultadoCorretorEnviado ? "A avaliação já foi concluída." :
          r.cancelamentoMotivo ? "Visita cancelada." : "" }) +
      "</td></tr>";
  };

  P.avaliacoes = function avaliacoes() {
    const comum = window.AppVisitas.comum;
    const todos = API.lista();
    const sel = FILTROS.find(f => f.v === (A.filtroResultados || "todos")) || FILTROS[0];
    const busca = String(A.buscaResultados || "").trim().toLowerCase();
    const filtradas = todos.filter(r => (sel.v === "todos" || grupo(r) === sel.v) &&
      (!busca || [r.id, r.comprador, r.imovel, FD.nomeCaptador(r)].some(x => String(x || "").toLowerCase().includes(busca))));
    return comum.topo("Avaliações") + comum.barra() + `<main class="conteudo">
      ${ADM.grade({
        titulo: "Avaliações",
        desc: "Avaliações e respostas enviadas pelo corretor.",
        busca: A.buscaResultados,
        buscaPh: "Buscar por visita, comprador ou captador",
        abas: FILTROS.map(f => ({ ...f, on: f.v === sel.v,
          n: f.v === "todos" ? todos.length : todos.filter(r => grupo(r) === f.v).length })),
        gpadT: "AVALIAÇÕES",
        colunas: ["Visita", "Captador / horário", "Situação", "Avaliação e conclusão", "Ações"],
        linhas: filtradas.map(linha),
        vazio: "Nenhuma visita com esses filtros."
      })}
    </main>`;
  };
  LS.acao("aba", el => {
    A.filtroResultados = el.dataset.v || "todos";
    LS.render();
  });
})();
