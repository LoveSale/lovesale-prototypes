/* Love Sale · Visitas · roteador (padrão LS.app do kit).
   Só decide qual página registrar, qual cargo a vê e onde o seletor aparece.
   Toda HTML e toda lógica de tela vivem em paginas/*.js. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const esc = LS.esc;
  const P = (window.PaginasVisitas = window.PaginasVisitas || {});
  const PERFIL = window.PerfilVisitas;
  const OPERADORES = ["corretor", "lider", "adm"];
  const TODOS = PERFIL.TODOS;
  const RAIZ = LS.raiz;

  // Padrão das outras páginas: título no UI.topo e navegação no menu da conta
  // (UI.menuConta), sem faixa extra de botões.
  const topo = (titulo, voltar) => {
    const perfil = (window.FluxoApp && window.FluxoApp.perfil) || PERFIL.atual();
    const conta = UI.menuConta({
      nome: PERFIL.ROTULO[perfil] || "Visitante",
      papel: "Visitas · Rede Love Sale",
      itens: [
        { act: "visitas-home", icone: "ficha", rotulo: "Menu site clientes" },
        { act: "ir", extra: 'data-v="pedidos"', icone: "cadastrados", rotulo: "Pedidos de visita" },
        { act: "ir", extra: 'data-v="mensagens"', icone: "sino", rotulo: "Mensagens padrão" },
        { act: "visitas-adm", icone: "documento", rotulo: "Dashboard ADM" },
        { act: "visitas-kit", icone: "pessoa", rotulo: "Design Kit" }
      ]
    });
    return UI.topo({
      titulo,
      trilha: "Rede Love Sale · Visitas",
      conta,
      tutorial: true,
      // Padrão do kit: link Voltar junto ao cabeçalho. Cada página pode dar
      // seu destino; sem destino, volta ao grid do módulo.
      voltar: voltar === false ? "" : (voltar || "#/pedidos"),
      nav: PERFIL.seletor(perfil)
    });
  };

  // Pilha padrão do kit: mantém Links acima do botão de Testes, sem CSS local.
  const fabLinks = () =>
    `<div class="pt-pilha"><button type="button" class="pt-fab" data-act="visitas-links" title="Links de teste" aria-label="Abrir links de teste">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5h.01"></path></svg>
      <small>Links</small>
    </button></div>`;

  // Roteiro público. Alias antigos continuam funcionando para não quebrar links.
  const idDe = rota => {
    if (rota === "" || rota === "pedido") return "pedido";
    if (rota === "pedidos" || rota === "corretor") return "pedidos";
    if (rota === "mensagens") return "mensagens";
    // Alias antigo: #/detalhes/V-... abre a mesma tela de visitação (#/visita).
    if (rota.startsWith("detalhes/") || rota.startsWith("visita/") || rota.startsWith("proprietario/")) return "visita";
    if (rota.startsWith("recusa/")) return "recusa";
    return "";
  };

  const NOMES = {
    pedido: "C01 · Pedido de visita",
    pedidos: "Grid P2 · Pedidos de visita",
    visita: "C02 · Tela de visitação",
    recusa: "C05 · Recusa do proprietário",
    mensagens: "Mensagens V01 a V15"
  };

  function visaoDoPerfil(id, perfil) {
    // Nenhuma tela é bloqueada por cargo: quem não opera, só lê.
    return id || (perfil === "comprador" ? "pedido" : "pedidos");
  }

  const AppVisitas = {
    modulo: { codigo: "visitas", nome: "Visitas", sigla: "VIS" },
    comum: { OPERADORES, TODOS, topo, RAIZ },
    _tela: null,

    render(rota) {
      const perfil = (window.FluxoApp && window.FluxoApp.perfil) || PERFIL.atual();
      const id = visaoDoPerfil(idDe(rota), perfil);
      const pagina = {
        pedido: () => P.pedido && P.pedido(),
        pedidos: () => P.pedidos && P.pedidos(),
        visita: () => P.visita && P.visita(rota.split("/")[1]),
        recusa: () => P.recusa && P.recusa(rota.split("/")[1]),
        mensagens: () => P.mensagens && P.mensagens()
      }[id];
      const html = (pagina && pagina()) || '<main class="conteudo"><div class="card"><p>Tela não encontrada.</p></div></main>';
      this._tela = {
        id,
        nome: id === "visita" || id === "recusa"
          ? NOMES[id] + " · " + rota.split("/")[1]
          : (NOMES[id] || NOMES.pedido)
      };
      return '<div class="principal">' + html + "</div>" + fabLinks();
    },

    tela() {
      return this._tela || { id: "pedido", nome: NOMES.pedido };
    }
  };

  window.AppVisitas = AppVisitas;
  LS.app = AppVisitas;
})();
