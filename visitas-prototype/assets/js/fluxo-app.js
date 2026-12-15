/* Love Sale · Módulo de Visita ao Imóvel — fio do protótipo.
   Só registra LS.app (render/tela), LS.acao (cliques) e LS.campos.ligar (campos).
   Rotas, render, pop-up, toast, foco e Botão de Testes vêm do kit e da cadeia prototipo/*.js. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const FT = window.FluxoTelas;
  const FD = window.FluxoDados;
  const PERFIS = FT.PERFIS;
  const V = window.ValidacaoVisitas;
  const ADMV = window.AdminVisitas;

  const formState = {
    perfil: "Comprador",
    dia: "",
    hora: "",
    pessoas: "",
    acompanhantes: "",
    motivo: "Ver para comprar",
    credito: "Não, estou precisando fazer uma análise de crédito rápida",
    venderAntes: "Não",
    maps: "Não",
    observacao: "",
    termo2: false,
    motivoRecusa: "Dia ocupado",
    textoRecusa: "",
    cancelamentoMotivo: "",
    envComprador: "Sim",
    envLider: "Não",
    envVendedor: "Não",
    notaImovel: "",
    gostou: [],
    naoGostou: [],
    interesse: "",
    preco: "",
    sugestaoPreco: "",
    decisor: "Sim",
    limpeza: "",
    objeto: "",
  };

  let erros = {};
  let perfil = "comprador";
  let ultimaVisitaId = "";

  window.FluxoApp = {
    formState,
    get erros() {
      return erros;
    },
    get perfil() {
      return perfil;
    },
    set perfil(v) {
      perfil = v;
    },
    mostrarMensagem(codigo, id) {
      const r = id ? API.achar(id) : null;
      const dados = r
        ? API.dados(r)
        : {
            imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—",
            corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
            lista: "IM-0346 · IM-0347 · IM-0351", cidade: FD.IMOVEL.cidade,
            bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
            quartos: FD.IMOVEL.quartos, compra: "financiado",
          };
      const m = FD.mensagem(codigo, dados);
      if (!m) return;
      const termo = codigo === "V09" ? '<div class="aviso">Termo 4 · ' + LS.esc(FD.TERMOS[3].texto) + "</div>" : "";
      LS.modal({
        titulo: "✅ " + m.titulo.replace(" (na tela)", ""),
        corpo: '<p class="mp">' + LS.esc(m.texto).replace(/\n/g, "<br>") + "</p>" + termo,
        botoes: [{ txt: "OK", cls: "azul" }],
      });
    },
  };

  // Definições e validação em lib/validation/visitas.js; só a ligação com a tela fica aqui.
  C.ligar(
    () => formState,
    (id, redesenhar) => {
      if (id === "perfil") {
        perfil = PERFIS[formState.perfil] || "comprador";
        LS.render();
      } else if (redesenhar) {
        LS.render();
      }
    },
  );

  // ---------- LS.app: a página é desenhada pelo kit ----------
  LS.app = {
    tela: () => ({ id: "visitas", nome: "Visitas" }),
    render(rota) {
      let pagina;
      if (rota.startsWith("visita/")) pagina = ADMV.telaCorretor(rota.slice(7));
      else if (rota.startsWith("proprietario/")) pagina = FT.proprietario(rota.slice(13));
      else if (rota.startsWith("recusa/")) pagina = FT.recusa(rota.slice(7));
      else {
        switch (rota) {
          case "imovel":
            pagina = FT.fichaImovel();
            break;
          case "pedido":
            pagina = FT.pedido();
            break;
          case "pedido-enviado":
            pagina = FT.pedidoEnviado(ultimaVisitaId);
            break;
          case "corretor":
            pagina = ADMV.grid();
            break;
          case "mensagens":
            pagina = FT.mensagens();
            break;
          default:
            pagina = FT.inicio();
        }
      }
      // #app é flex (base.css do kit): sem .principal os filhos encolhem para a largura do conteúdo.
      return '<div class="principal">' + pagina + "</div>";
    },
  };

  // ---------- ações ----------
  // Mensagem mostrada na tela ao final de cada ação, conforme o fluxo ( grids 1/2/3/6 ).
  const MENSAGEM_DA_ACAO = {
    confirmar: "V06",
    autorizar: "V06",
    confirmado: "V09",
    sim: "V08",
    "enviar-comprador": "V01",
  };

  function executar(nome, id, extra) {
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra);
    if (ret.erro) return LS.toast(ret.erro);
    LS.render();
    if (nome === "credito") window.FluxoApp.mostrarMensagem(ret.aviso.includes("V05") ? "V05" : "V04", id);
    else if (MENSAGEM_DA_ACAO[nome]) window.FluxoApp.mostrarMensagem(MENSAGEM_DA_ACAO[nome], id);
    else LS.toast(ret.aviso);
  }

  LS.acao("fluxo-ir", (el) => LS.ir(el.dataset.v));
  LS.acao("fluxo-abrir-visita", (el) => LS.ir("visita/" + el.dataset.id));
  LS.acao("fluxo-resposta", (el) => {
    if (el.dataset.v === "sim") return executar("sim", el.dataset.id);
    LS.ir("recusa/" + el.dataset.id);
  });
  LS.acao("fluxo-ver-detalhes", (el) => {
    const r = API.achar(el.dataset.id);
    LS.modal({
      titulo: "Ver detalhes · V06",
      corpo: r
        ? `<p class="mp">Comprador: ${LS.esc(r.comprador)}<br>Imóvel: ${LS.esc(r.imovel)}<br>Dia: ${LS.esc(r.dia)} · Hora: ${LS.esc(r.hora)}</p><div class="aviso">Somente o necessário, conforme LGPD.</div>`
        : '<p class="mp">Visita não encontrada.</p>',
      botoes: [{ txt: "Fechar", cls: "contorno" }],
    });
  });

  // Botões 8 e 9 da tela do corretor (não geram grid).
  LS.acao("fluxo-cadastro", () => LS.ir("imovel"));
  LS.acao("fluxo-chaves", () =>
    LS.modal({
      titulo: "🔑 Chaves do imóvel · IM-0345",
      corpo: '<p class="mp">Módulo chaves do imóvel (simulado neste protótipo).</p>',
      botoes: [{ txt: "Fechar", cls: "contorno" }],
    }),
  );

  [
    "confirmar",
    "autorizar",
    "credito",
    "confirmado",
    "enviar-comprador",
  ].forEach((nome) => {
    LS.acao("fluxo-" + nome, (el) => executar(nome, el.dataset.id));
  });

  ["maps", "recusado", "resultado", "falar", "similares"].forEach((tipo) => {
    LS.acao("fluxo-modal-" + tipo, (el) => {
      const cfg = FT.modal(tipo, el.dataset.id || "");
      if (cfg)
        LS.modal({
          titulo: cfg.titulo,
          corpo: cfg.corpo,
          botoes: cfg.botoes,
          classe: cfg.classe || "",
        });
    });
  });

  LS.acao("fluxo-enviar-pedido", () => {
    erros = V.validar(formState);
    if (Object.keys(erros).length) {
      LS.toast("Confira os campos destacados.");
      LS.render();
      return;
    }
    const ret = API.acoes.pedido(formState);
    if (ret.erro) return LS.toast(ret.erro);
    ultimaVisitaId = ret.id;
    // Mensagem V01 aparece sobre o cadastro, como no padrão do módulo (não é página separada).
    const m = FD.mensagem("V01", API.dados(API.achar(ret.id)));
    LS.modal({
      titulo: "✅ PEDIDO DE VISITA ENVIADO",
      corpo: '<p class="mp">' + LS.esc(m.texto).replace(/\n/g, "<br>") + "</p>",
      botoes: [{ txt: "OK", cls: "azul" }],
    });
  });

  LS.acao("fluxo-enviar-recusa", (el) => {
    const motivo =
      `${formState.motivoRecusa} — ${formState.textoRecusa || ""}`.trim();
    const ret = API.acoes.nao(el.dataset.id, motivo);
    if (ret.erro) return LS.toast(ret.erro);
    LS.ir("visita/" + el.dataset.id);
    window.FluxoApp.mostrarMensagem("V07", el.dataset.id);
  });

  LS.acao("tutorial", () =>
    UI.tutorial({
      subtitulo: "Visitas · primeira página do módulo",
      abas: ["Visitas · fluxo"],
      ativa: 0,
      secoes: [
        {
          titulo: "Para que serve",
          itens: [
            "Pedir a visita de um imóvel pelo botão QUERO VISITAR.",
            "Levar o pedido ao corretor captador, ao líder e à ADM.",
            "Registrar o resultado depois da visita.",
          ],
        },
        {
          titulo: "Vantagens",
          itens: [
            "Confirmação em duas pontas, análise de crédito antes da visita e lembrete 2 horas antes.",
            "Imóveis similares e relatório do corretor para negociar preço.",
          ],
        },
        {
          titulo: "Regras em resumo",
          itens: [
            "Só o corretor captador opera a visita.",
            "O proprietário só recebe o pedido depois da autorização do captador.",
            "Cancelamento e recusa exigem motivo.",
          ],
        },
      ],
    }),
  );

  document.addEventListener("DOMContentLoaded", LS.render);
})();
