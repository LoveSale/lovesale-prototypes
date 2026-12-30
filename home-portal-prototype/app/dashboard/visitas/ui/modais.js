/* Configurações dos modais de ação (C03 Maps e imóveis similares). */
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
    if (tipo === "similares") {
      // Imóveis parecidos são sugestão para o comprador, não ação do corretor.
      return {
        titulo: "🏘️ IMÓVEIS SIMILARES",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V13.texto, dados)}</p>`,
        botoes: [{ txt: "ok", cls: "azul", fn: () => {
          API.acoes.similares(id);
          a.mostrarMensagem("V13", "");
          return false;
        } }]
      };
    }
    return null;
  };
})();
