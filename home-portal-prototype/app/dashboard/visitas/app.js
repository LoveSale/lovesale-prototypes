/* Love Sale · Módulo de Visita ao Imóvel — entrypoint/router (padrão LS.app do kit).
   Nenhuma tela aqui: cada página registra window.PaginasVisitas.<nome> = function(){ HTML }.
   Este arquivo só faz o que o kit manda: peças comuns, tabela rota → tela, checagem de
   permissão por tela, troca de perfil no mesmo endereço e LS.app = { render, tela }. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const API = window.ApiVisitas;
  const esc = LS.esc;

  const OPERADORES = ["corretor", "lider", "adm"];
  const TODOS = ["comprador", "corretor", "lider", "proprietario", "adm"];
  const RAIZ = LS.raiz;

  // Sem seletor de cargo: o acesso vem do caminho usado para entrar no módulo.
  // MENU SITE CLIENTES → usuário do site; MENU ADM INTERNA → ADM. O link da V06
  // abre como proprietário pelo próprio endereço. ?perfil= serve para testar o
  // corretor/líder sem nenhum controle visível na tela (script v2, B1).
  function perfilInicial() {
    // Detalhes são leitura para todos os perfis que acompanham: não trocar o
    // acesso só porque a rota começa com "detalhes/".
    if (/^(proprietario|recusa)\//.test(LS.rota())) return "proprietario";
    const q = new URLSearchParams(location.search);
    const explicito = String(q.get("perfil") || "").toLowerCase();
    if (TODOS.includes(explicito)) return explicito;
    const via = String(q.get("via") || "").toLowerCase();
    if (via === "adm" || /dashboard-adm\/index\.html/.test(document.referrer || "")) return "adm";
    return "comprador";
  }

  // `semVoltar` esconde o "Voltar" do cabeçalho nos cadastros que já têm o botão
  // na parte de baixo (C01/C02), como mostra o PDF. Quando aparece, segue o padrão
  // do kit: rótulo "Voltar" e destino LS.raiz + index.html.
  function topo(titulo, trilha, semVoltar) {
    return UI.topo({
      titulo,
      trilha: trilha || "Rede Love Sale · Visitas",
      tutorial: true,
      voltar: semVoltar ? "" : undefined
    });
  }

  function barra() {
    // Os dois primeiros botões são os caminhos de entrada do script v2: ao voltar
    // ao módulo por um deles, perfilInicial() usa a origem para definir o acesso.
    return `<div class="card"><div class="form-top"><h2>Módulo de Visita ao Imóvel ${UI.selo("v2 · fluxo v9", "azul")}</h2>
      <div class="linha">
        <a class="btn contorno" href="${esc(RAIZ)}index.html">☰ MENU SITE CLIENTES</a>
        <a class="btn contorno" href="${esc(RAIZ)}dashboard-adm/index.html">🔒 MENU ADM INTERNA</a>
        <a class="btn contorno" href="${esc(RAIZ)}app/kit/index.html">📘 DESIGN KIT</a>
      </div></div></div>`;
  }

  // Botão fixo ao lado do Botão de Testes do kit: abre o modal com os atalhos de teste.
  // Usa .pt-fab (kit) e só ajusta a posição em links.css, dentro deste módulo.
  const fabLinks = () =>
    `<button type="button" class="pt-fab testes-fab visitas-links-fab" data-act="visitas-links" title="Links de teste" aria-label="Abrir links de teste">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5h.01"></path></svg>
      <small>Links</small>
    </button>`;

  // Tabela das telas: uma linha por endereço. `perfis` é a permissão da tela;
  // `html(P, rota)` só devolve a página registrada em paginas/*.js.
  const TELAS = [
    // A raiz do módulo é sempre o formulário novo — sem ID na URL, sem detalhes
    // de pedido nenhum, qualquer que seja o perfil de entrada.
    { casar: r => r === "", id: "pedido", nome: "C01 · Pedido de visita", perfis: TODOS, html: P => P.pedido() },
    // Quem pode pedir é usuário da rede (comprador, corretor, líder); a ADM só acompanha.
    { casar: r => r === "pedido", id: "pedido", nome: "C01 · Pedido de visita", perfis: ["comprador", "corretor", "lider"], html: P => P.pedido() },
    // O grid é leitura para quem acompanha; só as ações dependem do perfil.
    { casar: r => r === "corretor", id: "grid-p2", nome: "Grid P2 · Pedidos de visita", perfis: TODOS, html: P => P.grid() },
    { casar: r => r === "mensagens", id: "mensagens", nome: "Mensagens V01 a V15", perfis: "*", html: P => P.mensagens() },
    {
      casar: r => r.startsWith("visita/"), id: "visita",
      nome: "C02 · Tela de visitação do corretor", perfis: OPERADORES,
      html: (P, r) => P.telaCorretor(r.slice(7))
    },
    {
      casar: r => r.startsWith("proprietario/"), id: "proprietario",
      nome: "V06 · Pedido de visita ao imóvel", perfis: ["proprietario"],
      html: (P, r) => P.proprietario(r.slice(13))
    },
    {
        // Detalhes são só leitura (LGPD): qualquer perfil pode abrir o resumo de
      // um pedido pelo ID, sem precisar trocar de perfil para "proprietário".
      casar: r => r.startsWith("detalhes/"), id: "detalhes",
      nome: "C04 · Detalhes do pedido", perfis: TODOS,
      html: (P, r) => P.detalhes(r.slice(9))
    },
    { casar: r => r.startsWith("recusa/"), id: "recusa", nome: "C05 · Recusa do proprietário", perfis: ["proprietario"], html: (P, r) => P.recusa(r.slice(7)) }
  ];

  // Tela inicial de cada cargo. É o que aparece quando o gestor troca o perfil
  // no mesmo endereço e também quando a rota pedida não é permitida ao cargo.
  function visaoDoPerfil(P, perfil) {
    const A = window.FluxoApp || {};
    if (perfil === "comprador")
      return { id: "pedido", nome: "C01 · Pedido de visita", html: P.pedido() };
    if (perfil === "proprietario") {
      const pendente = API.lista().find(r => [2, 3, 4].includes(r.status));
      const id = pendente ? pendente.id : (A.visitaAtual || API.lista()[0]?.id);
      const vazio = '<main class="conteudo"><div class="card"><p>Nenhum pedido de visita aguardando o proprietário.</p></div></main>';
      return {
        id: "proprietario",
        nome: "V06 · Pedido de visita ao imóvel",
        html: id ? P.proprietario(id) : vazio
      };
    }
    // O corretor captador opera: continua entrando na C02 do pedido corrente.
    if (perfil === "corretor") {
      const id = A.visitaAtual || API.lista()[0]?.id;
      return id
        ? { id: "visita", nome: "C02 · Tela de visitação do corretor", html: P.telaCorretor(id) }
        : { id: "grid-p2", nome: "Grid P2 · Pedidos de visita", html: P.grid() };
    }
    // ADM/líder não operam (Regra 1): a visão inicial é o Grid P2, com status
    // e sem botões de ação — nunca uma C02 específica (parece detalhes do pedido).
    return { id: "grid-p2", nome: "Grid P2 · Pedidos de visita", html: P.grid() };
  }

  const AppVisitas = {
    modulo: { codigo: "visitas", nome: "Visitas", sigla: "VIS" },
    comum: { OPERADORES, perfilInicial, topo, barra },
    _tela: null,

    render(rota) {
      const P = window.PaginasVisitas || {};
      const A = window.FluxoApp || {};
      const perfil = A.perfil || "comprador";
      const linha = TELAS.find(t => t.casar(rota));
      const permitido = linha && (linha.perfis === "*" || linha.perfis.includes(perfil));
      const tela = permitido
        ? { id: linha.id, nome: linha.nome, html: linha.html(P, rota) }
        : visaoDoPerfil(P, perfil);
      this._tela = { id: tela.id, nome: tela.nome };
      return '<div class="principal">' + tela.html + "</div>" + fabLinks();
    },

    // O kit usa tela().nome no título da página e no Botão de Testes (LS.testes.telaAtual).
    tela() {
      return this._tela || { id: "pedido", nome: "C01 · Pedido de visita" };
    }
  };

  window.AppVisitas = AppVisitas;
  LS.app = AppVisitas;
})();
