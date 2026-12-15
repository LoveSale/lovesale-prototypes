/* Love Sale · Módulo de Visita ao Imóvel — entrypoint/router.
   Nenhuma tela aqui: cada página registra window.PaginasVisitas.<nome> = function(ctx){ HTML }.
  Este arquivo só carrega os padrões do protótipo (topo, barra, tutorial, testes)
   e escolhe a página conforme o cargo e a rota. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const esc = LS.esc;

  // Rótulo → chave do perfil (Record, usado no <select> do kit).
  const PERFIS = {
    "Comprador": "comprador",
    "Corretor captador": "corretor",
    "Líder de vendas": "lider",
    "Proprietário": "proprietario",
    "ADM Love Sale": "adm"
  };
  const RAIZ = LS.raiz;

  function topo(titulo, trilha) {
    // Voltar segue o padrão do kit: rótulo "Voltar" e destino LS.raiz + index.html.
    return UI.topo({
      titulo,
      trilha: trilha || "Rede Love Sale · Visitas",
      tutorial: true
    });
  }

  function barra() {
    const a = window.FluxoApp;
    return `<div class="card"><div class="form-top"><h2>Módulo de Visita ao Imóvel ${UI.selo("v2 · fluxo v9", "azul")}</h2>
      <div class="linha">
        <a class="btn contorno" href="${esc(RAIZ)}index.html">☰ MENU SITE CLIENTES</a>
        <a class="btn contorno" href="${esc(RAIZ)}dashboard-adm/index.html">🔒 MENU ADM INTERNA</a>
        <a class="btn contorno" href="${esc(RAIZ)}app/kit/index.html">📘 DESIGN KIT</a>
      </div></div>
      <div class="linha">${C.html({ id: "perfil", l: "Ver como perfil", tipo: "select", opcoes: Object.keys(PERFIS) }, a.formState)}
      <span class="aviso">Protótipo: ações simulam o envio de WhatsApp/e-mail e gravam tudo no navegador.</span></div></div>`;
  }

  // QUERO VISITAR exige login (script v2, passo 1.3); a checagem fica em fluxo-app.js.
  const queroVisitar = (destino) =>
    `<button type="button" class="btn azul grande" data-act="fluxo-quero-visitar" data-v="${esc(destino)}">🏠 QUERO VISITAR</button>`;

  // Visão principal de cada cargo, carregada no lugar da tela atual (mesmo endereço).
  function paginaDoCargo(A, P) {
    if (A.perfil === "comprador") return P.pedido();
    if (A.perfil === "proprietario") {
      const pendente = API.lista().find(r => [2, 3, 4].includes(r.status));
      const id = pendente ? pendente.id : (A.visitaAtual || API.lista()[0]?.id);
      return id ? P.proprietario(id) : P.pedido();
    }
    const id = A.visitaAtual || API.lista()[0]?.id;
    return id ? P.telaCorretor(id) : P.grid();
  }

  const AppVisitas = {
    comum: { PERFIS, topo, barra, queroVisitar },
    render(rota) {
      const A = window.FluxoApp;
      const P = window.PaginasVisitas || {};
      const operador = ["corretor", "adm", "lider"].includes(A.perfil);
      const interna = rota === "corretor" || rota.startsWith("visita/");
      const doDono = rota.startsWith("proprietario/") || rota.startsWith("recusa/") || rota.startsWith("detalhes/");
      // Sem-prefixo: o comprador já vem do site de imóveis; a entrada é o C01.
      if (A.porPerfil || (!rota && A.perfil === "comprador") || (interna && !operador) || (doDono && A.perfil !== "proprietario"))
        return '<div class="principal">' + paginaDoCargo(A, P) + "</div>";

      let pagina;
      if (rota.startsWith("visita/")) pagina = P.telaCorretor(rota.slice(7));
      else if (rota.startsWith("detalhes/")) pagina = P.detalhes(rota.slice(9));
      else if (rota.startsWith("proprietario/")) pagina = P.proprietario(rota.slice(13));
      else if (rota.startsWith("recusa/")) pagina = P.recusa(rota.slice(7));
      else {
        switch (rota) {
          case "imovel": pagina = P.fichaImovel(); break;
          case "pedido": pagina = P.pedido(); break;
          case "corretor": pagina = P.grid(); break;
          case "mensagens": pagina = P.mensagens(); break;
          default: pagina = P.pedido();
        }
      }
      return '<div class="principal">' + pagina + "</div>";
    },
  };

  window.AppVisitas = AppVisitas;
  LS.app = AppVisitas;
})();
