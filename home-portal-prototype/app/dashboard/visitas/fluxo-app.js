/* Love Sale · Módulo de Visita ao Imóvel — fio do protótipo.
   Só registra LS.app (render/tela), LS.acao (cliques) e LS.campos.ligar (campos).
   Rotas, render, pop-up, toast, foco e Botão de Testes vêm do kit e da cadeia prototipo/*.js. */
(() => {
  "use strict";

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const FT = window.PaginasVisitas;
  const FD = window.FluxoDados;
  const V = window.ValidacaoVisitas;

  // C01 começa em branco: dia/hora, motivo, crédito e "vender antes" são
  // escolhas do comprador. Os textos de exemplo vivem só no SEED e nas mensagens.
  const formState = {
    perfil: "Comprador",
    dia: "",
    hora: "",
    pessoas: "",
    acompanhantes: "",
    motivo: "",
    credito: "",
    venderAntes: "",
    maps: "",
    observacao: "",
    termo2: false,
    motivoRecusa: "Dia ocupado",
    textoRecusa: "",
    cancelamentoMotivo: "",
    envPara: [],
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
  // O cargo vem do caminho de entrada (site/ADM/V06), não de um seletor na tela.
  let perfil = window.AppVisitas.comum.perfilInicial();
  let ultimaVisitaId = "";
  let visitaAtual = "";

  window.FluxoApp = {
    formState,
    // Estado separado para os campos 1 a 9 da C02: o corretor pode corrigi-los,
    // mas isso não pode mexer no rascunho do C01 (formState).
    formStateVisita: null,
    formStateVisitaId: "",
    get erros() {
      return erros;
    },
    get perfil() {
      return perfil;
    },
    set perfil(v) {
      perfil = v;
    },
    get visitaAtual() {
      return visitaAtual;
    },
    set visitaAtual(v) {
      visitaAtual = v;
    },
    mostrarMensagem(codigo, id, depois) {
      const r = id ? API.achar(id) : null;
      const dados = r
        ? API.dados(r)
        : {
            imovel: FD.IMOVEL.codigo, dia: "—", hora: "—", comprador: "—",
            corretor: FD.IMOVEL.corretor, maps: FD.IMOVEL.maps,
            lista: FD.similares().join("\n"), cidade: FD.IMOVEL.cidade,
            bairros: FD.IMOVEL.bairro, valor: "R$ 900.000", tipo: "Apartamento",
            quartos: FD.IMOVEL.quartos, "dormitórios": FD.IMOVEL.quartos, compra: "financiado",
          };
      const m = FD.mensagem(codigo, dados);
      if (!m) return;
      // Botões 22/23/24 da V15: respostas que alimentam o grid 11-Q.
      const acoesV15 = codigo === "V15" && id ? {
        "Sim, tenho imóvel compatível na rede Love · vou enviar": { act: "fluxo-v15-enviar", id },
        "Sim, tenho imóvel compatível e irei cadastrar urgente na rede": { act: "fluxo-v15-cadastrar", id },
        "Não tenho esse tipo de imóvel": { act: "fluxo-v15-nao", id },
      } : {};
      LS.modal({
        titulo: "✅ " + m.titulo.replace(" (na tela)", ""),
        corpo: '<p class="mp">' + FD.html(FD.MENSAGENS[codigo].texto, dados, acoesV15) + "</p>",
        botoes: [{ txt: "OK", cls: "azul", fn: depois }],
      });
    },
  };

  // Definições e validação em validacao.js; só a ligação com a tela fica aqui.
  const camposAtuais = () => {
    const a = window.FluxoApp;
    // Com um modal aberto, os campos editados são os dele (formState), não os da C02.
    const modalAberto = !document.getElementById("modal")?.hidden;
    return LS.rota().startsWith("visita/") && a.formStateVisita && !modalAberto ? a.formStateVisita : formState;
  };
  C.ligar(camposAtuais, (id, redesenhar) => {
    if (redesenhar) LS.render();
  });

  // O kit grava o valor, mas o modal é HTML estático: espelhar a seleção nas
  // chips (Comprador/Líder/Vendedor, gostou/não gostou etc.) após cada clique.
  document.addEventListener("click", ev => {
    if (!ev.target.closest?.('#modal [data-act="chip"], #modal [data-act="chip-todas"]')) return;
    document.querySelectorAll("#modal .chips").forEach(grupo => {
      const chips = [...grupo.querySelectorAll(".chip[data-f]")];
      const id = chips[0]?.dataset.f;
      if (!id) return;
      const valor = formState[id];
      const on = Array.isArray(valor) ? valor : [valor];
      chips.forEach(b => b.classList.toggle("on", on.includes(b.dataset.v)));
    });
  });

  // ---------- ações ----------
  // Regra 1 (script v2 §9): só o corretor captador opera a visita. A tela já
  // bloqueia os botões para outros perfis; a checagem também vale por ação.
  const ACOES_CORRETOR = ["confirmar", "autorizar", "credito", "confirmado", "maps",
    "recusado", "resultado", "similares", "salvarCampos", "enviar-comprador"];
  const podeOperar = () => perfil === "corretor";
  const semPermissao = () => LS.toast("Somente o corretor captador opera a visita (Regra 1).");

  // CONFIRMAR e AUTORIZAR enviam a V06 ao proprietário: quem opera é o captador,
  // então a tela dele mostra a confirmação do envio, não a mensagem do dono.
  // Notificações da própria ação — nunca a mensagem destinada a outro perfil.
  const NOTIFICACAO = {
    confirmar: { titulo: "PEDIDO DE VISITA ENVIADO AO PROPRIETÁRIO", texto: "Pedido de visita enviado ao proprietário. Aguarde a confirmação do dia e da hora." },
    autorizar: { titulo: "PEDIDO DE VISITA ENVIADO AO PROPRIETÁRIO", texto: "Pedido de visita reenviado ao proprietário. Aguarde a confirmação do dia e da hora." },
    sim: { titulo: "RESPOSTA DO PROPRIETÁRIO REGISTRADA", texto: "A resposta foi registrada e a V08 enviada ao corretor captador." },
    "enviar-comprador": { titulo: "DADOS ENVIADOS AO COMPRADOR", texto: "Os dados da visita foram enviados ao comprador (V01)." },
  };
  // Mensagem mostrada na tela ao final de cada ação, conforme o fluxo ( grids 1/2/3/6 ).
  const MENSAGEM_DA_ACAO = {
    confirmado: "V09",
  };

  function executar(nome, id, extra) {
    if (ACOES_CORRETOR.includes(nome) && !podeOperar()) return semPermissao();
    if ((nome === "sim" || nome === "nao") && perfil !== "proprietario")
      return LS.toast("Somente o proprietário responde ao pedido de visita.");
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra);
    if (ret.erro) return LS.toast(ret.erro);
    LS.render();
    if (NOTIFICACAO[nome]) {
      // A V06 é destinada ao proprietário. No protótipo não há WhatsApp de verdade:
      // este botão abre a tela dele para responder SIM/NÃO.
      const verV06 = (nome === "confirmar" || nome === "autorizar") && id
        ? { txt: "Ver como proprietário", cls: "contorno", fn: () => {
            perfil = "proprietario";
            LS.ir("proprietario/" + id);
          } }
        : null;
      LS.modal({
        titulo: "✅ " + NOTIFICACAO[nome].titulo,
        corpo: '<p class="mp">' + LS.esc(NOTIFICACAO[nome].texto) + "</p>" +
          (verV06 ? '<p class="mp">Simulação: no sistema real a V06 chega por WhatsApp. Aqui, abra a tela do proprietário para responder.</p>' : ""),
        botoes: verV06 ? [{ txt: "OK", cls: "azul" }, verV06] : [{ txt: "OK", cls: "azul" }],
      });
    }
    else if (nome === "credito") window.FluxoApp.mostrarMensagem(ret.aviso.includes("V05") ? "V05" : "V04", id);
    else if (MENSAGEM_DA_ACAO[nome]) window.FluxoApp.mostrarMensagem(MENSAGEM_DA_ACAO[nome], id);
    else LS.toast(ret.aviso);
  }

  // Script v2, passo 1.3: sem login, abre o login padrão e volta ao imóvel.
  // Usa a API de sessão do portal (LS.auth), carregada por sessao.js no index.html.
  function abrirLogin() {
    const demo = LS.auth?.demo || {};
    LS.modal({
      titulo: "🔒 Entrar para pedir a visita",
      corpo: `<p class="mp">Entre com sua conta Love Sale para pedir a visita e voltar ao imóvel.</p>
        <div class="campos">
          <label class="campo"><span class="rot">E-mail</span><input id="l_email" class="inp" type="email" value="${LS.esc(demo.usuario || "")}"></label>
          <label class="campo"><span class="rot">Senha</span><input id="l_senha" class="inp" type="password" value="${LS.esc(demo.senha || "")}"></label>
        </div>
        <p class="erro" id="l_erro" role="alert"></p>
        <button type="button" class="btn verm" data-act="fluxo-login">Entrar</button>`,
      botoes: [{ txt: "Cancelar", cls: "contorno" }],
    });
  }

  LS.acao("fluxo-quero-visitar", (el) => {
    if (!LS.auth?.atual?.()) return abrirLogin();
    LS.ir(el.dataset.v);
  });

  LS.acao("fluxo-login", async () => {
    const email = document.getElementById("l_email")?.value.trim() || "";
    const senha = document.getElementById("l_senha")?.value || "";
    const erro = document.getElementById("l_erro");
    if (!email || !senha) {
      if (erro) erro.textContent = "Informe e-mail e senha.";
      return;
    }
    if (!(await LS.auth.entrar(email, senha))) {
      if (erro) erro.textContent = "E-mail ou senha incorretos.";
      return;
    }
    LS.fecharModal();
    LS.ir("pedido");
  });

  LS.acao("fluxo-ir", (el) => LS.ir(el.dataset.v));
  // VOLTAR por perfil: o Grid P2 é área interna do corretor — comprador e
  // proprietário voltam à Home, com o aviso de que em produção voltariam ao
  // anúncio do imóvel. Nunca history.back() (reenviaria o C01).
  LS.acao("fluxo-voltar", () => {
    const rota = LS.rota();
    const raiz = LS.raiz + "index.html";
    if (rota === "" || rota === "pedido") return location.href = raiz;
    if (["corretor", "lider", "adm"].includes(perfil)) return LS.ir("corretor");
    // Aviso na própria tela (a Home não carrega os scripts deste módulo) e
    // sinal para a Home mostrar o mesmo texto ao abrir.
    LS.toast("Em produção, este botão voltaria à página do anúncio do imóvel.");
    sessionStorage.setItem("ls-visitas-aviso-voltar", "1");
    setTimeout(() => { location.href = raiz; }, 1200);
  });

  // Botão "Links" ao lado do Botão de Testes: atalhos com uma linha de descrição.
  LS.acao("visitas-links", () => {
    const itens = FD.LINKS.map(l =>
      `<li><a href="${LS.esc(LS.raiz + l.caminho)}" target="_blank" rel="noopener noreferrer">${LS.esc(l.nome)}</a> — ${LS.esc(l.desc)}</li>`
    ).join("");
    LS.modal({
      titulo: "🔗 Links de teste",
      corpo: '<p class="mp">Atalhos para as telas do módulo. Cada link abre em outra aba.</p><ul class="hist">' + itens + "</ul>",
      botoes: [{ txt: "Fechar", cls: "contorno" }]
    });
  });
  LS.acao("fluxo-abrir-visita", (el) => {
    visitaAtual = el.dataset.id;
    LS.ir("visita/" + el.dataset.id);
  });
  LS.acao("fluxo-resposta", (el) => {
    if (el.dataset.v === "sim") return executar("sim", el.dataset.id);
    LS.ir("recusa/" + el.dataset.id);
  });
  // C04 / botão 15: VER DETALHES abre a página do pedido (só o necessário, LGPD).
  LS.acao("fluxo-ver-detalhes", (el) => LS.ir("detalhes/" + el.dataset.id));

  // Botões 8 e 9 da tela do corretor (não geram grid).
  // O cadastro completo da ficha do imóvel é do módulo do imóvel, não deste.
  LS.acao("fluxo-cadastro", () => LS.toast("O cadastro completo do imóvel fica no módulo do imóvel."));
  LS.acao("fluxo-chaves", () =>
    LS.modal({
      titulo: "🔑 Chaves do imóvel · IM-0345",
      corpo: '<p class="mp">Módulo chaves do imóvel (simulado neste protótipo).</p>',
      botoes: [{ txt: "Fechar", cls: "contorno" }],
    }),
  );

  ["confirmar", "autorizar", "credito", "confirmado"].forEach((nome) => {
    LS.acao("fluxo-" + nome, (el) => executar(nome, el.dataset.id));
  });

  // Botões 22/23/24: respostas à V15 que alimentam o grid 11-Q.
  ["enviar", "cadastrar", "nao"].forEach((tipo) => {
    LS.acao("fluxo-v15-" + tipo, (el) => {
      const ret = API.acoes.qualificado(el.dataset.id, tipo);
      if (ret.erro) return LS.toast(ret.erro);
      LS.toast(ret.aviso);
    });
  });

  // O ENVIA PARA COMPRADOR também grava as correções feitas nos campos 1 a 9 da C02.
  LS.acao("fluxo-enviar-comprador", (el) => {
    const a = window.FluxoApp;
    if (perfil !== "corretor") return LS.toast("Somente o corretor captador opera a visita (Regra 1).");
    const ret = API.acoes.salvarCampos(el.dataset.id, a.formStateVisita);
    if (ret.erro) return LS.toast(ret.erro);
    return executar("enviar-comprador", el.dataset.id);
  });

  ["maps", "recusado", "resultado", "falar", "similares"].forEach((tipo) => {
    LS.acao("fluxo-modal-" + tipo, (el) => {
      if (!podeOperar()) return semPermissao();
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
    // Regra de duplicado (script v2 §22): em vez de travar, mostra o pedido
    // que o comprador já tem em aberto (o ID fica na rota: #/detalhes/V-...).
    const comprador = LS.auth?.atual?.()?.nome || "Visitante Love Sale";
    const aberto = API.lista().find(x =>
      x.imovel === FD.IMOVEL.codigo && x.comprador === comprador &&
      [1, 2, 3, 4, 5, 7, 8].includes(x.status));
    const id = aberto ? aberto.id : null;
    // Criação passa pelo repositório (regra de negócio + gravação no localStorage).
    const ret = aberto ? { ok: true, id: aberto.id, aviso: "Pedido já enviado." } : window.RepoPedidos.criar(formState);
    if (ret.erro) return LS.toast(ret.erro);
    ultimaVisitaId = ret.id;
    visitaAtual = ret.id;
    // Mensagem V01 sobre o cadastro, com atalho para os detalhes do pedido.
    const dados = API.dados(API.achar(ret.id));
    LS.modal({
      titulo: "✅ PEDIDO DE VISITA ENVIADO",
      corpo: '<p class="mp">' + FD.html(FD.MENSAGENS.V01.texto, dados) + "</p>",
      botoes: [{ txt: "OK", cls: "azul", fn: () => LS.ir("detalhes/" + ret.id) }],
    });
  });

  LS.acao("fluxo-enviar-recusa", (el) => {
    const motivo =
      `${formState.motivoRecusa} — ${formState.textoRecusa || ""}`.trim();
    const ret = API.acoes.nao(el.dataset.id, motivo);
    if (ret.erro) return LS.toast(ret.erro);
    LS.ir("proprietario/" + el.dataset.id);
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

  document.addEventListener("DOMContentLoaded", () => {
    LS.render();
    // O comprador chega do site de imóveis já no C01; se não houver sessão,
    // abre o login padrão aqui (script v2, passo 1.3).
    if (perfil === "comprador" && !LS.auth?.atual?.()) abrirLogin();
  });
})();
