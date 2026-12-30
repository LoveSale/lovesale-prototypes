/* #/avaliacoes · Avaliações no próprio módulo, em formato adapter:
   só passa dados e botões de ação padrão (ADM.grade / ADM.gbGrade).
   "Enviar link" manda o link ao corretor na hora; a situação diz se respondeu. */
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
  const dataPassou = dia => {
    const [d, m, a] = String(dia || "").split("/").map(Number);
    if (!d || !m || !a) return false;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return new Date(a, m - 1, d) <= hoje;
  };
  const grupo = r => r.resultadoCorretorEnviado ? "concluida" : r.avaliacaoEnviadaEm ? "enviada" : "";
  const situacao = r => {
    if (r.cancelamentoMotivo) return { txt: "Cancelada", cor: "vermelho" };
    if (r.resultadoCorretorEnviado) return { txt: "Realizada", cor: "verde" };
    const conf = FD.confirmacoes(r);
    if (!FD.CONFIRMACOES.every(c => conf[c.id])) return { txt: "Pendente", cor: "amarelo" };
    return r.avaliacaoEnviadaEm ? { txt: "Link enviado", cor: "azul" } : { txt: "Confirmada", cor: "azul" };
  };
  const horas = r => Array.isArray(r.hora) ? r.hora.join(" · ") : (r.hora || "—");
  // Resposta do corretor, curta, para conferir sem sair da tela.
  const resposta = r => r.resultadoCorretorEnviado
    ? API.resumoAvaliacao(r.relatorioCorretor || {}).replace(/\n/g, " · ")
    : "";

  const linha = r => {
    const sit = situacao(r);
    const enviado = Boolean(r.avaliacaoEnviadaEm);
    return "<tr>" +
      ADM.codNome({ cod: r.id, nome: r.comprador,
        detalhe: esc(resposta(r) || "Imóvel " + r.imovel) }) +
      UI.cel(esc(FD.nomeCaptador(r))) +
      UI.cel(esc(r.dia)) +
      UI.cel(esc(horas(r))) +
      UI.cel(UI.selo(sit.txt, sit.cor)) +
      '<td class="acoes">' +
      ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true }) +
      (r.resultadoCorretorEnviado
        ? ADM.gbGrade({ ico: "👁", txt: "Visualizar Avaliação", act: "fluxo-ver-avaliacao", id: r.id })
        : ADM.gbGrade({ ico: "📝", txt: "Enviar link", act: "fluxo-avaliar-visita", id: r.id,
          feito: enviado,
          motivo: r.cancelamentoMotivo ? "Visita cancelada." : "" })) +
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
        colunas: ["Visita", "Captador", "Data", "Hora", "Situação", "Ações"],
        linhas: filtradas.map(linha),
        vazio: "Nenhuma visita com esses filtros."
      })}
    </main>`;
  };
  LS.acao("aba", el => {
    A.filtroResultados = el.dataset.v || "todos";
    LS.render();
  });

  // Visualizar Avaliação: mostra as respostas do corretor num modal, dentro de #/avaliacoes.
  LS.acao("fluxo-ver-avaliacao", el => {
    const r = API.achar(el.dataset.id);
    if (!r || !r.resultadoCorretorEnviado) return;
    const d = r.relatorioCorretor || {};
    const item = (rot, val) => `<p class="mp"><b>${esc(rot)}:</b> ${esc(Array.isArray(val) ? val.join(", ") : (val || "—"))}</p>`;
    LS.modal({
      titulo: "Avaliação · " + r.id,
      corpo: '<p class="mp">' + esc(r.comprador) + ' · ' + esc(r.dia) + '</p>' +
        item("Nota do imóvel", d.nota) + item("Aparência / limpeza", d.limpeza) +
        item("Gostou", d.gostou) + item("Não gostou", d.naoGostou) +
        item("Interesse", d.interesse) + item("Preço", d.preco) +
        item("Sugestão de preço", d.sugestaoPreco) +
        item("Comprador esteve na visita", d.decisor) +
        item("Objetos / observações", d.objeto),
      botoes: [{ txt: "Fechar", cls: "contorno" }]
    });
  });
})();
