/* Love Sale · Visita ao Imóvel · visão de administrador (padrão dashboard-adm/modulos/<modulo>.js).
   Grid P2 e tela de visitação C02 desenhados com ADM.grade / ADM.ficha / ADM.gbGrade. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const ADM = LS.adm;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const Views = window.FluxoTelas;
  const esc = LS.esc;

  function grid() {
    const a = window.FluxoApp;
    const linhas = API.lista().map(r => {
      const pode = a.perfil === "corretor" || a.perfil === "adm";
      const motivo = pode ? "" : "Somente o corretor captador opera a visita (Regra 1).";
      const acoes = [
        ADM.gbGrade({ ico: "📂", txt: "Abrir", act: "fluxo-abrir-visita", id: r.id, prim: true }),
        ADM.gbGrade({ ico: "✅", txt: "Confirmar", act: "fluxo-confirmar", id: r.id, motivo, feito: r.status >= 2 }),
        ADM.gbGrade({ ico: "🏠", txt: "Autorizar", act: "fluxo-autorizar", id: r.id, motivo, feito: r.status >= 4 }),
        ADM.gbGrade({ ico: "💳", txt: "Análise", act: "fluxo-credito", id: r.id, motivo, feito: !!r.analiseCredito }),
        ADM.gbGrade({ ico: "📍", txt: "Maps", act: "fluxo-modal-maps", id: r.id, motivo, feito: !!r.maps }),
        ADM.gbGrade({ ico: "💬", txt: "Quero falar", act: "fluxo-modal-falar", id: r.id, motivo })
      ].join("");
      return `<tr>${ADM.codNome({ cod: r.id, nome: r.comprador, detalhe: r.imovel })}
        ${UI.cel(r.dia)}
        ${UI.cel(r.hora)}
        ${UI.cel(r.motivo)}
        ${UI.cel(r.credito)}
        <td class="acoes">${acoes}</td></tr>`;
    });
    return Views.topo("ADM · Grid P2 · Pedidos de visita") + Views.barra() + `<main class="conteudo">${ADM.grade({
      titulo: "GRID P2 · Pedidos de visita",
      desc: `${FD.GRIDS.P2.nome} — ${FD.GRIDS.P2.para}. O proprietário só recebe o pedido após a autorização do captador.`,
      gpadT: "PEDIDOS DE VISITA · " + FD.GRIDS.P2.para,
      colunas: ["Visita", "Nome comprador", "Dia visita", "Hora visita", "Motivo", "Crédito", "Ações"],
      linhas
    })}</main>`;
  }

  function telaCorretor(id) {
    const r = API.achar(id);
    if (!r) return Views.topo("Visita não encontrada") + Views.barra() + '<main class="conteudo"><div class="card"><p>Visita não encontrada.</p></div></main>';
    const a = window.FluxoApp;
    const pode = a.perfil === "corretor" || a.perfil === "adm";
    const motivo = pode ? "" : "Somente o corretor captador opera a visita (Regra 1).";
    const modais = ["maps", "falar", "recusado", "resultado", "similares"];
    const botoes = FD.BOTOES_CORRETOR.map(b => ADM.gbGrade({
      ico: b.icone, txt: b.nome,
      act: modais.includes(b.acao) ? "fluxo-modal-" + b.acao : "fluxo-" + b.acao,
      id: r.id,
      prim: b.acao === "confirmar", feito: b.acao === "maps" && !!r.maps,
      motivo: b.acao === "resultado" && r.status < 8 ? "O relatório é liberado depois da visita." : motivo
    })).join("");
    const campos = [
      { l: "Visita", v: `<span class="cod">${esc(r.id)}</span>` }, { l: "Comprador", v: esc(r.comprador) },
      { l: "Imóvel", v: `<span class="cod">${esc(r.imovel)}</span>` }, { l: "Data", v: esc(r.dia) },
      { l: "Hora", v: esc(r.hora) }, { l: "Pessoas", v: esc(r.pessoas) },
      { l: "Acompanhantes", v: esc(r.acompanhantes || "—") }, { l: "Motivo", v: esc(r.motivo) },
      { l: "Crédito", v: esc(r.credito) }, { l: "Vender antes", v: esc(r.venderAntes) },
      { l: "Maps", v: r.maps ? "Enviado" : "Não enviado" }, { l: "Observação", v: esc(r.observacao || "—") }
    ];
    const st = FD.status(r.status);
    const etapas = [{ titulo: "Pedido de visita", tag: UI.selo(st.nome, st.cor.replace("s-", "")),
      secoes: [{ t: "Dados do pedido (C01)", campos }] }];
    if (r.relatorio) etapas.push({ titulo: "Resultado corretor (C07)", secoes: [{ t: "Relatório da visita", campos: [
      { l: "Nota do imóvel", v: esc(r.relatorio.nota) }, { l: "Interesse", v: esc(r.relatorio.interesse) },
      { l: "Preço", v: esc(r.relatorio.preco) }, { l: "Decisor presente", v: esc(r.relatorio.decisor) },
      { l: "Limpeza", v: esc(r.relatorio.limpeza) }
    ] }] });
    return Views.topo("C02 · Tela de visitação do corretor") + Views.barra() + `<main class="conteudo">${ADM.ficha({
      nome: r.comprador,
      linha: `${r.id} · ${r.imovel} · ${r.dia} ${r.hora}`,
      selo: UI.selo(st.nome, st.cor.replace("s-", "")),
      acoes: botoes + `<button type="button" class="btn azul" data-act="fluxo-enviar-comprador" data-id="${esc(r.id)}">📨 ENVIAR PARA COMPRADOR</button>`,
      prog: { pct: Math.min(100, Math.round(r.status / 11 * 100)), passos: [{ nome: "Pedido", estado: "ok" }, { nome: "Operação", estado: "ok" }, { nome: "Visita", estado: r.status >= 8 ? "ok" : "falta" }] },
      etapas,
      historico: (r.historico || []).map(h => [h[0], h[1]])
    })}</main>`;
  }

  window.AdminVisitas = { grid, telaCorretor };
})();
