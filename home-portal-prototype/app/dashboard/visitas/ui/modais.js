/* Configurações dos modais de ação (C03 Maps, C07 relatório, Zap e similares). */
(() => {
  "use strict";

  const LS = window.LS;
  const C = LS.campos;
  const FD = window.FluxoDados;
  const API = window.ApiVisitas;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const V = window.ValidacaoVisitas;

  P.modal = function modal(tipo, id) {
    const r = id ? API.achar(id) : null;
    const a = window.FluxoApp;
    const dados = r ? API.dados(r) : FD.dadosPadrao();
    if (tipo === "maps") {
      return {
        titulo: "C03 · MAPS AO COMPRADOR",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V03.texto, dados)}</p>` +
          C.html(V.EXTRAS.find(f => f.id === "envPara"), a.formState),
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
    if (tipo === "resultado") {
      return {
        titulo: "C07 · COMO FOI A VISITA",
        classe: "modal-formulario",
        corpo: '<div data-forma="relatorio">' +
          C.secao({ titulo: "O IMÓVEL", sub: "Notas e o que mais chamou atenção.", campos: V.CAMPOS_RELATORIO.slice(0, 3) }, a.formRelatorio, a.erros) +
          C.secao({ titulo: "INTERESSE E PREÇO", sub: "Dados para negociar.", campos: V.CAMPOS_RELATORIO.slice(3) }, a.formRelatorio, a.erros) +
          "</div>",
        botoes: [
          { txt: "Cancelar", cls: "contorno" },
          { txt: "📨 ENVIAR RELATÓRIO", cls: "azul", fn: () => {
            const f = a.formRelatorio;
            if (!f.notaImovel || !f.limpeza || !f.interesse || !f.preco || !f.decisor) {
              LS.toast("Preencha nota, limpeza, interesse, preço e decisor.");
              return false;
            }
            const ret = API.acoes.relatorio(id, {
              nota: Number(f.notaImovel), gostou: f.gostou || [], naoGostou: f.naoGostou || [],
              interesse: f.interesse, preco: f.preco, sugestaoPreco: f.sugestaoPreco || "",
              decisor: f.decisor, limpeza: Number(f.limpeza), objeto: f.objeto || ""
            });
            if (ret.erro) {
              LS.mensagem({ titulo: "AÇÃO NÃO POSSÍVEL", texto: ret.erro, codigo: "VISITA", botao: "Ok, entendi" });
              return false;
            }
            LS.render();
            if (ret.finalizou) a.mostrarMensagem("V09", id);
            a.mostrarMensagem("V12", id);
            return false;
          } }
        ]
      };
    }
    if (tipo === "zap") {
      const perfil = a.perfil;
      const falar = nome => () => LS.toast("Abrindo o perfil de " + nome + " (simulado neste protótipo).");
      const botao = (quem, nome) => ({
        txt: nome,
        cls: perfil === quem ? "contorno" : "verde",
        // Quem já é o perfil logado não faz nada (não faz sentido falar consigo).
        fn: perfil === quem ? () => {} : falar(nome)
      });
      return {
        titulo: "💬 CONTATO",
        corpo: '<p class="mp">Escolha o perfil que você quer ver:</p>',
        botoes: [
          botao("corretor", "Corretor Vendas"),
          botao("lider", "Líder"),
          botao("proprietario", "Proprietário")
        ]
      };
    }
    if (tipo === "similares") {
      // Imóveis parecidos são sugestão para o comprador, não ação do corretor.
      return {
        titulo: "🏘️ IMÓVEIS SIMILARES",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V13.texto, dados)}</p>`,
        botoes: [{ txt: "Ok, entendi", cls: "azul", fn: () => { API.acoes.similares(id); return false; } }]
      };
    }
    return null;
  };
})();
