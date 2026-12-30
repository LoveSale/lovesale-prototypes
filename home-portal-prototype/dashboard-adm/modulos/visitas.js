/* Visitas na ADM · GRID com as visitas e a conclusão da avaliação.
   A ADM aciona "Avaliar visita" no módulo de mensagens; aqui acompanha o
   agendamento, o envio do link e as respostas enviadas pelo corretor. */
(() => {
  "use strict";
  const ADM = LS.adm;
  const UI = LS.ui;
  const esc = LS.esc;
  const MOD = LS.modulos.obter("visitas") || { codigo: "visitas", nome: "Visitas", sigla: "VIS" };
  const API = () => window.ApiVisitas;
  const FD = () => window.FluxoDados;
  const E = () => ADM.estado("visitas");
  const BASE = LS.raiz + "app/dashboard/visitas/index.html";

  const ST = {
    1: { txt: "Pedido pendente", cor: "amarelo" },
    2: { txt: "Visita confirmada", cor: "azul" },
    3: { txt: "Visita realizada", cor: "verde" },
    4: { txt: "Pedido cancelado", cor: "cinza" },
    5: { txt: "Visita cancelada", cor: "vermelho" }
  };
  const filtros = [
    { v: "todos", txt: "Todas" },
    { v: "agendada", txt: "Avaliação agendada" },
    { v: "enviada", txt: "Link enviado" },
    { v: "concluida", txt: "Concluídas" }
  ];
  const grupo = r => r.resultadoCorretorEnviado ? "concluida"
    : r.avaliacaoEnviadaEm ? "enviada" : r.avaliacaoAgendada ? "agendada" : "";
  const situacao = r => {
    if (r.resultadoCorretorEnviado) return { txt: "Concluída", cor: "verde" };
    if (r.avaliacaoEnviadaEm) return { txt: "Link enviado ao corretor", cor: "azul" };
    if (r.avaliacaoAgendada) return { txt: "Agendada · " + (r.avaliacaoQuando || "—"), cor: "amarelo" };
    return { txt: "Avaliação não acionada", cor: "cinza" };
  };
  const resumo = r => r.resultadoCorretorEnviado
    ? API().resumoAvaliacao(r.relatorioCorretor || {}).replace(/\n/g, " · ")
    : r.avaliacaoAgendada
      ? "Zap ao captador: " + FD().nomeCaptador(r) + " · " + (r.avaliacaoQuando || "")
      : "Acione Avaliar visita no módulo de mensagens";

  function grade(rota) {
    const e = E();
    const chaveAba = rota || "visitas";
    const sel = filtros.find(f => f.v === (e.aba[chaveAba] || "todos")) || filtros[0];
    const todos = API() ? API().lista() : [];
    const busca = String(e.busca || "").trim().toLowerCase();
    const filtradas = todos.filter(r => (sel.v === "todos" || grupo(r) === sel.v) &&
      (!busca || [r.id, r.comprador, r.imovel, FD().nomeCaptador(r)].some(x => String(x || "").toLowerCase().includes(busca))));
    const abas = filtros.map(f => ({ ...f, on: f.v === sel.v,
      n: f.v === "todos" ? todos.length : todos.filter(r => grupo(r) === f.v).length }));
    const linhas = filtradas.map(r => {
      const st = ST[r.status] || ST[1];
      const sit = situacao(r);
      return "<tr>" +
        ADM.codNome({ cod: r.id, nome: r.comprador, detalhe: esc("Imóvel " + r.imovel + " · " + r.dia + " · " + (Array.isArray(r.hora) ? r.hora.join(" · ") : r.hora)) }) +
        UI.cel(esc(FD().nomeCaptador(r)), esc(r.dia + " · " + (r.avaliacaoQuando || ""))) +
        UI.cel(UI.selo(st.txt, st.cor)) +
        UI.cel(UI.selo(sit.txt, sit.cor), esc(resumo(r))) +
        '<td class="acoes">' +
        '<a class="btn contorno" href="' + esc(BASE + "#/visita/" + encodeURIComponent(r.id)) + '">📂 Abrir</a>' +
        (r.avaliacaoEnviadaEm ? '<a class="btn contorno" href="' + esc(API().linkAvaliacao(r.id)) + '">📝 Avaliação</a>' :
          '<a class="btn azul" href="' + esc(BASE + "#/mensagens") + '">📨 Mensagens</a>') +
        "</td></tr>";
    });
    return ADM.grade({
      titulo: "Visitas · avaliações",
      desc: "Avaliações acionadas pela ADM no módulo de mensagens e as respostas enviadas pelo corretor.",
      busca: e.busca,
      buscaPh: "Buscar por visita, comprador ou captador",
      abas,
      gpadT: "VISITAS · AVALIAÇÕES (ADM)",
      colunas: ["Visita", "Captador / horário", "Status", "Avaliação e conclusão", "Ações"],
      linhas,
      vazio: "Nenhuma visita com esses filtros."
    });
  }

  function rota(pagina) {
    if (pagina) {
      const f = filtros.find(x => x.v === pagina);
      if (f) {
        const r = grade(pagina);
        return ["adm-visitas-" + f.v, "ADM · Visitas · " + f.txt,
          ADM.shell({ trilha: ADM.trilha(MOD, { txt: "Avaliações" }), voltar: "visitas", miolo: r })];
      }
    }
    const r = grade("visitas");
    return ["adm-visitas", "ADM · Visitas",
      ADM.shell({ trilha: ADM.trilha(MOD), voltar: { act: "ir", v: "visitas" }, miolo: r })];
  }

  ADM.registrar({
    codigo: "visitas",
    nome: "Visitas",
    sigla: "VIS",
    rotas: rota
  });
})();
