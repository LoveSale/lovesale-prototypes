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

  // Controles que ficam logo abaixo do título "Visita de Imóveis" na barra do
  // módulo, presente em TODA tela: cargo de teste + atalhos de navegação.
  const barraControles = () => {
    const perfil = (window.FluxoApp && window.FluxoApp.perfil) || PERFIL.atual();
    return `<div class="info"><div class="form-top"><div class="linha">
      ${PERFIL.seletor(perfil)}
      <button type="button" class="btn contorno" data-act="visitas-ir-pedidos">Grid de pedidos</button>
      <button type="button" class="btn contorno" data-act="visitas-ir-formulario">Novo Pedido</button>
    </div></div></div>`;
  };

  const topo = (titulo, voltar) => {
    const destino = voltar === false ? "" : (voltar || "#/pedidos");
    // O kit gera o link de Voltar com href; ligamos o helper visitas-voltar
    // (history.back() ou grid, sem reter respostas) sem criar CSS local.
    const html = UI.topo({
      titulo,
      trilha: "Rede Love Sale · Visitas",
      tutorial: true,
      rotuloVoltar: "Voltar",
      voltar: destino
    }).replace('<a class="topo-voltar"', '<a data-act="visitas-voltar" class="topo-voltar"');
    return html;
  };

  // Faixa do módulo com o título "Visita de Imóveis", os controles (logo abaixo
  // do título) e os atalhos do portal. .info é a classe do kit, sem CSS local.
  const barra = () => `<div class="info"><div class="form-top"><h2>Visita de Imóveis</h2>
    ${barraControles()}
    <div class="linha">
      <a class="btn contorno" href="${esc(RAIZ)}index.html">☰ MENU SITE CLIENTES</a>
      <a class="btn contorno" href="${esc(RAIZ)}dashboard-adm/index.html">🔒 MENU ADM INTERNA</a>
      <a class="btn contorno" href="${esc(RAIZ)}app/kit/index.html">📘 DESIGN KIT</a>
    </div></div></div>`;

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
      return '<div class="principal">' + html + "</div>";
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
