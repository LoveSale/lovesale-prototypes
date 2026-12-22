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
  const RAIZ = LS.raiz;

  const topo = (titulo, voltar) => {
    const perfil = (window.FluxoApp && window.FluxoApp.perfil) || PERFIL.atual();
    return UI.topo({
      titulo,
      trilha: "Rede Love Sale · Visitas",
      tutorial: true,
      // Padrão do kit: link Voltar junto ao cabeçalho. Cada página pode dar
      // seu destino; sem destino, volta ao grid do módulo.
      voltar: voltar === false ? "" : (voltar || "#/pedidos"),
      nav: PERFIL.seletor(perfil)
    });
  };

  // Faixa do módulo com os atalhos do portal. .info é a classe do kit para
  // bloco com fundo --ls-fundo (a cor da faixa do Voltar), sem CSS local.
  const barra = () => `<div class="info"><div class="form-top"><h2>Visita de Imóveis</h2>
    <div class="linha">
      <a class="btn contorno" href="${esc(RAIZ)}index.html">☰ MENU SITE CLIENTES</a>
      <a class="btn contorno" href="${esc(RAIZ)}dashboard-adm/index.html">🔒 MENU ADM INTERNA</a>
      <a class="btn contorno" href="${esc(RAIZ)}app/kit/index.html">📘 DESIGN KIT</a>
    </div></div></div>`;

  // Pilha padrão do kit, sem CSS local: dois atalhos de navegação no lugar do
  // antigo botão Links. Nenhum deles mexe no cargo ("Ver como"): servem só para
  // ir ao grid ou ao formulário e depois testar com o cargo escolhido.
  const fabNavegacao = () =>
    `<div class="pt-pilha">
      <button type="button" class="pt-fab" data-act="visitas-ir-pedidos" title="Ir para os pedidos de visita" aria-label="Ir para os pedidos de visita">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>
        <small>Pedidos</small>
      </button>
      <button type="button" class="pt-fab" data-act="visitas-ir-formulario" title="Ir para o formulário de pedido" aria-label="Ir para o formulário de pedido">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>
        <small>Pedido</small>
      </button>
    </div>`;

  // Roteiro público. O C01 é o formulário da raiz (sem hash): não há rota #/pedido.
  const idDe = rota => {
    if (rota === "") return "pedido";
    if (rota === "pedidos" || rota === "corretor") return "pedidos";
    if (rota === "mensagens") return "mensagens";
    // Alias antigo: #/detalhes/V-... abre a mesma tela de visitação (#/visita).
    if (rota.startsWith("detalhes/") || rota.startsWith("visita/") || rota.startsWith("proprietario/")) return "visita";
    if (rota.startsWith("recusa/")) return "recusa";
    if (rota.startsWith("avaliar/")) return "avaliar";
    return "";
  };

  const NOMES = {
    pedido: "Pedido de visita",
    pedidos: "Pedidos de visitas",
    visita: "Visita ao imóvel",
    recusa: "Recusa da visita",
    avaliar: "Avaliar visita",
    mensagens: "Mensagens"
  };

  function visaoDoPerfil(id, perfil) {
    // Nenhuma tela é bloqueada por cargo: quem não opera, só lê.
    return id || (perfil === "comprador" ? "pedido" : "pedidos");
  }

  const AppVisitas = {
    modulo: { codigo: "visitas", nome: "Visitas", sigla: "VIS" },
    comum: { topo, barra, RAIZ },
    _tela: null,

    render(rota) {
      const perfil = (window.FluxoApp && window.FluxoApp.perfil) || PERFIL.atual();
      const id = visaoDoPerfil(idDe(rota), perfil);
      const pagina = {
        pedido: () => P.pedido && P.pedido(),
        pedidos: () => P.pedidos && P.pedidos(),
        visita: () => P.visita && P.visita(rota.split("/")[1]),
        recusa: () => P.recusa && P.recusa(rota.split("/")[1]),
        avaliar: () => P.avaliar && P.avaliar(rota.split("/")[1]),
        mensagens: () => P.mensagens && P.mensagens()
      }[id];
      const html = (pagina && pagina()) || '<main class="conteudo"><div class="card"><p>Tela não encontrada.</p></div></main>';
      this._tela = {
        id,
        nome: ["visita", "recusa", "avaliar"].includes(id)
          ? NOMES[id] + " · " + rota.split("/")[1]
          : (NOMES[id] || NOMES.pedido)
      };
      return '<div class="principal">' + html + "</div>" + fabNavegacao();
    },

    tela() {
      return this._tela || { id: "pedido", nome: NOMES.pedido };
    }
  };

  // #/pedido não é uma tela: o C01 é o formulário da raiz. Links antigos
  // com esse hash voltam para a raiz, sem apresentação própria.
  const redirecionarPedido = () => {
    if (LS.rota() === "pedido") history.replaceState(null, "", location.pathname + location.search);
  };
  redirecionarPedido();
  window.addEventListener("hashchange", redirecionarPedido);

  window.AppVisitas = AppVisitas;
  LS.app = AppVisitas;
})();
