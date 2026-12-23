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
    if (tipo === "zap") {
      const perfil = a.perfil;
      // Leva ao perfil do colaborador dentro do site (em outra aba) e mostra
      // a carta padrão V15 explicando o que aconteceu.
      const abrirPerfil = (caminho, nome) => () => {
        window.open(LS.raiz + caminho, "_blank", "noopener,noreferrer");
        a.mostrarMensagem("V15", "", undefined, { nome });
        return false;
      };
      const botao = (quem, nome, caminho) => ({
        txt: nome,
        cls: perfil === quem ? "contorno" : "verde",
        // Quem já é o perfil logado mostra carta explicando.
        fn: perfil === quem
          ? () => { a.mostrarMensagem("V15", "", undefined, { nome: "Você já está neste perfil" }); return false; }
          : abrirPerfil(caminho, nome)
      });
      return {
        titulo: "💬 CONTATO",
        corpo: '<p class="mp">Escolha o perfil que você quer ver. Os contatos ficam no perfil do usuário:</p>',
        botoes: [
          botao("corretor", "Vendedor captador", "dashboard-adm/index.html#/corretores/ficha/CRT-0001"),
          botao("corretor", "Corretor Vendas", "dashboard-adm/index.html#/corretores/ficha/CRT-0001"),
          botao("lider", "Líder", "dashboard-adm/index.html#/lideres/ficha/LID-0001"),
          botao("proprietario", "Proprietário", "app/dashboard/lojas/index.html#/imovel/LJ-0101/proprietarios")
        ]
      };
    }
    if (tipo === "similares") {
      // Imóveis parecidos são sugestão para o comprador, não ação do corretor.
      return {
        titulo: "🏘️ IMÓVEIS SIMILARES",
        corpo: `<p class="mp">${FD.html(FD.MENSAGENS.V13.texto, dados)}</p>`,
        botoes: [{ txt: "Ok, entendi", cls: "azul", fn: () => {
          API.acoes.similares(id);
          a.mostrarMensagem("V13", "");
          return false;
        } }]
      };
    }
    return null;
  };
})();
