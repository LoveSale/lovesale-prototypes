/* Love Sale · Módulo de Visita ao Imóvel — entrypoint/router (padrão LS.app do kit).
   Nenhuma tela aqui: cada página registra window.PaginasVisitas.<nome> = function(){ HTML }.
   Este arquivo só faz o que o kit manda: peças comuns, tabela rota → tela, checagem de
   permissão por tela, troca de perfil no mesmo endereço e LS.app = { render, tela }. */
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
  const OPERADORES = ["corretor", "lider", "adm"];
  const RAIZ = LS.raiz;

  // Toda navegação por endereço volta a usar a rota: a "visão por perfil" só vale
  // enquanto o gestor está trocando de cargo no mesmo endereço.
  const irKit = LS.ir;
  LS.ir = (r, depois) => {
    const A = window.FluxoApp;
    if (A) A.porPerfil = false;
    return irKit(r, depois);
  };

  function topo(titulo, trilha) {
    // Voltar segue o padrão do kit: rótulo "Voltar" e destino LS.raiz + index.html.
    return UI.topo({ titulo, trilha: trilha || "Rede Love Sale · Visitas", tutorial: true });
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

  // Tabela das telas: uma linha por endereço. `perfis` é a permissão da tela;
  // `html(P, rota)` só devolve a página registrada em paginas/*.js.
  const TELAS = [
    { casar: r => r === "", id: "pedido", nome: "C01 · Pedido de visita", perfis: ["comprador"], html: P => P.pedido() },
    { casar: r => r === "pedido", id: "pedido", nome: "C01 · Pedido de visita", perfis: "*", html: P => P.pedido() },
    { casar: r => r === "imovel", id: "imovel", nome: "Ficha do imóvel", perfis: "*", html: P => P.fichaImovel() },
    { casar: r => r === "corretor", id: "grid-p2", nome: "Grid P2 · Pedidos de visita", perfis: OPERADORES, html: P => P.grid() },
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
      casar: r => r.startsWith("detalhes/"), id: "detalhes",
      nome: "C04 · Detalhes do pedido", perfis: ["proprietario"],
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
    const id = A.visitaAtual || API.lista()[0]?.id;
    return id
      ? { id: "visita", nome: "C02 · Tela de visitação do corretor", html: P.telaCorretor(id) }
      : { id: "grid-p2", nome: "Grid P2 · Pedidos de visita", html: P.grid() };
  }

  const AppVisitas = {
    modulo: { codigo: "visitas", nome: "Visitas", sigla: "VIS" },
    comum: { PERFIS, OPERADORES, topo, barra, queroVisitar },
    _tela: null,

    render(rota) {
      const P = window.PaginasVisitas || {};
      const A = window.FluxoApp || {};
      const perfil = A.perfil || "comprador";
      // A visão por perfil tem prioridade: trocar o cargo não muda o endereço.
      const linha = A.porPerfil ? null : TELAS.find(t => t.casar(rota));
      const permitido = linha && (linha.perfis === "*" || linha.perfis.includes(perfil));
      const tela = permitido
        ? { id: linha.id, nome: linha.nome, html: linha.html(P, rota) }
        : visaoDoPerfil(P, perfil);
      this._tela = { id: tela.id, nome: tela.nome };
      return '<div class="principal">' + tela.html + "</div>";
    },

    // O kit usa tela().nome no título da página e no Botão de Testes (LS.testes.telaAtual).
    tela() {
      return this._tela || { id: "pedido", nome: "C01 · Pedido de visita" };
    }
  };

  window.AppVisitas = AppVisitas;
  LS.app = AppVisitas;
})();
