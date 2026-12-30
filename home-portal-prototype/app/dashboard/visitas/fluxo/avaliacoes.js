/* #/avaliacoes · Avaliações no próprio módulo, em formato adapter:
   só passa dados e botões de ação padrão (ADM.grade / ADM.gbGrade).
   Sem agendamento: "Enviar link" manda o link ao corretor na hora; o botão
   fica marcado (.feito) e a situação diz se ele respondeu (Realizada) ou não. */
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
    { v: "enviada", txt: "Link enviado" },
    { v: "concluida", txt: "Respondidas" }
  ];
  // Só visitas que já aconteceram (data da visita <= hoje).
  const dataPassou = dia => {
    const [d, m, a] = String(dia || "").split("/").map(Number);
    if (!d || !m || !a) return false;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return new Date(a, m - 1, d) <= hoje;
  };
  const grupo = r => r.resultadoCorretorEnviado ? "concluida" : r.avaliacaoEnviadaEm ? "enviada" : "";
  // Situação derivada dos dados, nunca gravada como estado.
  const situacao = r => {
    if (r.cancelamentoMotivo) return { txt: "Cancelada", cor: "vermelho" };
    if (r.resultadoCorretorEnviado) return { txt: "Realizada", cor: "verde" };
    const conf = FD.confirmacoes(r);
    if (!FD.CONFIRMACOES.every(c => conf[c.id])) return { txt: "Pendente", cor: "amarelo" };
    return r.avaliacaoEnviadaEm
      ? { txt: "Link enviado · aguardando resposta", cor: "azul" }
      : { txt: "Confirmada", cor: "azul" };
  };

  // Adapter de linha: dados + ações padrão (.gb / ADM.gbGrade).
  const linha = r => {
    const sit = situacao(r);
    const linkEnviado = Boolean(r.avaliacaoEnviadaEm);
    return "<tr>" +
      ADM.codNome({ cod: r.id, nome: r.comprador,
        detalhe: esc("Imóvel " + r.imovel + " · " + r.dia + " · " + (Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)) }) +
      UI.cel(esc(FD.nomeCaptador(r)), esc(r.dia)) +
      UI.cel(UI.selo(sit.txt, sit.cor)) +
      '<td class="acoes">' +
      ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true }) +
      ADM.gbGrade({ ico: "📝", txt: "Enviar link", act: "fluxo-avaliar-visita", id: r.id,
        feito: linkEnviado,
        motivo: r.resultadoCorretorEnviado ? "O corretor já respondeu." :
          r.cancelamentoMotivo ? "Visita cancelada." : "" }) +
      "</td></tr>";
  };

  P.avaliacoes = function avaliacoes() {
    const comum = window.AppVisitas.comum;
    const todos = API.lista().filter(r => dataPassou(r.dia));
    const sel = FILTROS.find(f => f.v === (A.filtroResultados || "todos")) || FILTROS[0];
    const busca = String(A.buscaResultados || "").trim().toLowerCase();
    const filtradas = todos.filter(r => (sel.v === "todos" || grupo(r) === sel.v) &&
      (!busca || [r.id, r.comprador, r.imovel, FD.nomeCaptador(r)].some(x => String(x || "").toLowerCase().includes(busca))));
    return comum.topo("Avaliações") + comum.barra() + `<main class="conteudo">
      ${ADM.grade({
        titulo: "Avaliações",
        desc: "Envie o link de avaliação ao corretor e acompanhe quem respondeu.",
        busca: A.buscaResultados,
        buscaPh: "Buscar por visita, comprador ou captador",
        abas: FILTROS.map(f => ({ ...f, on: f.v === sel.v,
          n: f.v === "todos" ? todos.length : todos.filter(r => grupo(r) === f.v).length })),
        gpadT: "AVALIAÇÕES",
        colunas: ["Visita", "Captador / data", "Situação", "Ações"],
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
