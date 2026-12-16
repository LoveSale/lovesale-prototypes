/* Configurações dos modais de ação (C03 Maps, C06 cancelamento, C07 relatório etc.). */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const V = window.ValidacaoVisitas;

  P.modal = function modal(tipo, id) {
    const r = id ? API.achar(id) : null;
    const a = window.FluxoApp;
    const dados = r ? API.dados(r) : {
      imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—", corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
      lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade, bairros: FD.IMOVEL.bairro,
      "dormitórios": FD.IMOVEL.quartos, valor: "R$ 900.000", tipo: "Apartamento", compra: "financiado"
    };
    if (tipo === "maps") {
      return {
        titulo: "C03 · MAPS AO COMPRADOR",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V03.texto, dados)}</p>` +
          C.html({ id: "envPara", l: "Enviar para", tipo: "multi", opcoes: ["Comprador", "Líder", "Vendedor"], req: false }, a.formState),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR", cls: "azul", fn: () => {
            const dest = (a.formState.envPara || []).slice();
            const ret = API.acoes.maps(id || "", dest);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V03", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "recusado") {
      return {
        titulo: "C06 · CANCELAMENTO DA VISITA",
        corpo: '<div class="campos">' +
          `<div class="campo"><span class="rot">20. Imóvel</span><span class="cod">${esc(dados.imovel)}</span></div>` +
          `<div class="campo"><span class="rot">21. Comprador</span><span>${esc(dados.comprador)}</span></div>` +
          "</div>" +
          C.html({ id: "cancelamentoMotivo", l: "22. Motivo do cancelamento (5 linhas)", tipo: "area", linhas: 5, req: true }, a.formState),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR CANCELAMENTO", cls: "verm", fn: () => {
            const ret = API.acoes.cancelamento(id, a.formState.cancelamentoMotivo);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V11", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "resultado") {
      return {
        titulo: "C07 · RESULTADO CORRETOR",
        classe: "modal-formulario",
        corpo:
          C.secao({ titulo: "O IMÓVEL", sub: "Notas e o que mais chamou atenção.", campos: V.CAMPOS_RELATORIO.slice(0, 3) }, a.formState, a.erros) +
          C.secao({ titulo: "INTERESSE E PREÇO", sub: "Dados para negociar.", campos: V.CAMPOS_RELATORIO.slice(3) }, a.formState, a.erros),
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR RELATÓRIO", cls: "azul", fn: () => {
            const f = a.formState;
            if (!f.notaImovel || !f.limpeza || !f.interesse || !f.preco || !f.decisor) {
              LS.toast("Preencha nota, limpeza, interesse, preço e decisor.");
              return false;
            }
            const ret = API.acoes.relatorio(id, {
              nota: Number(f.notaImovel), gostou: f.gostou || [], naoGostou: f.naoGostou || [],
              interesse: f.interesse, preco: f.preco, sugestaoPreco: f.sugestaoPreco || "",
              decisor: f.decisor, limpeza: Number(f.limpeza), objeto: f.objeto || ""
            });
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            a.mostrarMensagem("V12", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "falar") {
      const falar = nome => () => LS.toast("WhatsApp simulado com " + nome + " aberto.");
      return {
        titulo: "💬 QUERO FALAR",
        corpo: `<p class="mp">Escolha com quem falar sobre a visita ${esc(id)}:</p>`,
        botoes: [
          { txt: "Fechar", cls: "contorno" },
          { txt: "Falar com o corretor", cls: "verde", fn: falar(FD.IMOVEL.corretor) },
          { txt: "Falar com o vendedor", cls: "contorno", fn: falar(FD.IMOVEL.proprietario) }
        ]
      };
    }
    if (tipo === "similares") {
      return {
        titulo: "🏘️ IMÓVEIS SIMILARES · GRID 11",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V13.texto, dados)}</p>`,
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR AO COMPRADOR + V15", cls: "azul", fn: () => {
            const ret = API.acoes.similares(id);
            if (ret.erro) { LS.toast(ret.erro); return false; }
            LS.render();
            // Fluxo v9, passo 12: V13 vai ao comprador e V15 às áreas de todos os corretores.
            a.mostrarMensagem("V13", id, () => { a.mostrarMensagem("V15", id); return false; });
            return false;
          } }
        ]
      };
    }
    return null;
  };
})();
