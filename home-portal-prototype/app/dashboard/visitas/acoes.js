/* Love Sale · Visitas · ações (cliques do kit).
   Toda regra de negócio está em api.js; aqui só ligação tela ↔ API, mensagens
   e navegação. Nenhuma página define ações. */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const API = window.ApiVisitas;
  const FT = window.PaginasVisitas;
  const FD = window.FluxoDados;
  const V = window.ValidacaoVisitas;
  const A = window.FluxoApp;

  const OPERAR = ["confirmar", "credito", "finalizar", "maps",
    "recusado", "resultado", "similares", "salvarCampos", "enviar-comprador"];
  const podeOperar = () => A.perfil === "corretor";
  const semPermissao = () => LS.toast("Somente o corretor captador opera a visita (Regra 1).");

  // Avisos de ação também usam a mensagem padrão do kit (carta .lsm-carta),
  // com o mesmo desenho das mensagens V01 a V15.
  const NOTIFICACAO = {
    confirmar: { titulo: "PEDIDO DE VISITA ENVIADO AO PROPRIETÁRIO", texto: "Pedido de visita enviado ao proprietário. Aguarde a confirmação da visitação.", codigo: "V06" },
    sim: { titulo: "VISITA CONFIRMADA", texto: "O proprietário confirmou a visita. V08 enviada ao corretor e ao comprador; V09 a todos.", codigo: "V09" },
    finalizar: { titulo: "VISITA REALIZADA", texto: "A visita foi finalizada e registrada como realizada.", codigo: "V09" },
    "enviar-comprador": { titulo: "DADOS ENVIADOS AO COMPRADOR", texto: "Os dados da visita foram enviados ao comprador (V01).", codigo: "V01" }
  };

  function executar(nome, id, extra) {
    if (OPERAR.includes(nome) && !podeOperar()) return semPermissao();
    if ((nome === "sim" || nome === "nao") && A.perfil !== "proprietario")
      return LS.toast("Somente o proprietário responde ao pedido de visita.");
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra);
    if (ret.erro) return LS.toast(ret.erro);
    LS.render();
    if (NOTIFICACAO[nome]) {
      // O V06 é simulado: a carta abre a tela do proprietário para responder.
      const acoesHTML = nome === "confirmar" && id
        ? '<button type="button" class="btn contorno" data-act="fluxo-ver-proprietario" data-id="' + LS.esc(id) + '">Ver como proprietário</button>'
        : "";
      LS.mensagem({
        titulo: "✅ " + NOTIFICACAO[nome].titulo,
        texto: NOTIFICACAO[nome].texto +
          (acoesHTML ? "\nSimulação: no sistema real a V06 chega por WhatsApp. Aqui, abra a tela do proprietário para responder." : ""),
        codigo: NOTIFICACAO[nome].codigo,
        acoesHTML,
        botao: "Ok, entendi"
      });
    } else if (nome === "credito") A.mostrarMensagem(ret.aviso.includes("V05") ? "V05" : "V04", id);
    else if (nome === "finalizar") A.mostrarMensagem("V09", id);
    else LS.toast(ret.aviso);
  }

  // Seletor de cargos: altera o perfil corrente e redesenha a tela sem sair dela.
  LS.acao("visitas-perfil", (el) => {
    const p = String(el.value || "").toLowerCase();
    if (!window.PerfilVisitas.TODOS.includes(p)) return;
    window.PerfilVisitas.salvar(p);
    A.perfil = p;
    LS.render();
  });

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
      botoes: [{ txt: "Cancelar", cls: "contorno" }]
    });
  }

  LS.acao("fluxo-quero-visitar", el => {
    if (!LS.auth?.atual?.()) return abrirLogin();
    LS.ir(el.dataset.v);
  });

  LS.acao("fluxo-login", async () => {
    const email = document.getElementById("l_email")?.value.trim() || "";
    const senha = document.getElementById("l_senha")?.value || "";
    if (!email || !senha) {
      const erro = document.getElementById("l_erro");
      if (erro) erro.textContent = "Informe e-mail e senha.";
      return;
    }
    if (!(await LS.auth.entrar(email, senha))) {
      const erro = document.getElementById("l_erro");
      if (erro) erro.textContent = "E-mail ou senha incorretos.";
      return;
    }
    LS.fecharModal();
    LS.ir("pedido");
  });

  LS.acao("fluxo-ir", el => LS.ir(el.dataset.v));
  LS.acao("fluxo-voltar", () => {
    const rota = LS.rota();
    const raiz = LS.raiz + "index.html";
    if (rota === "" || rota === "pedido") return location.href = raiz;
    if (["corretor", "lider", "adm"].includes(A.perfil)) return LS.ir("pedidos");
    LS.toast("Em produção, este botão voltaria à página do anúncio do imóvel.");
    sessionStorage.setItem("ls-visitas-aviso-voltar", "1");
    setTimeout(() => { location.href = raiz; }, 1200);
  });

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

  // Navegação do menu da conta (padrão das outras páginas do portal).
  const sairPara = caminho => () => { location.href = LS.raiz + caminho; };
  LS.acao("visitas-home", sairPara("index.html"));
  LS.acao("visitas-adm", sairPara("dashboard-adm/index.html"));
  LS.acao("visitas-kit", sairPara("app/kit/index.html"));

  LS.acao("fluxo-abrir-visita", el => {
    A.visitaAtual = el.dataset.id;
    LS.ir("visita/" + el.dataset.id);
  });
  // Confirmação do proprietário: V08 ao corretor/comprador e V09 a todos.
  LS.acao("fluxo-confirmar-proprietario", el => executar("sim", el.dataset.id));
  // Recusa/cancelamento: abre a tela de recusa para registrar o motivo.
  LS.acao("fluxo-recusar", el => LS.ir("recusa/" + el.dataset.id));
  LS.acao("fluxo-cancelar", el => LS.ir("recusa/" + el.dataset.id));
  LS.acao("fluxo-ver-detalhes", el => LS.ir("visita/" + el.dataset.id));
  LS.acao("fluxo-abrir-imovel", () => LS.toast("A página do imóvel está em construção neste protótipo."));
  LS.acao("fluxo-cadastro", () => LS.toast("O cadastro completo do imóvel fica no módulo do imóvel."));
  LS.acao("fluxo-chaves", () => LS.modal({
    titulo: "🔑 Chaves do imóvel · IM-0345",
    corpo: '<p class="mp">Módulo chaves do imóvel (simulado neste protótipo).</p>',
    botoes: [{ txt: "Fechar", cls: "contorno" }]
  }));

  LS.acao("fluxo-ver-proprietario", el => {
    window.PerfilVisitas.salvar("proprietario");
    A.perfil = "proprietario";
    LS.fecharModal();
    LS.ir("visita/" + el.dataset.id);
  });

  LS.acao("fluxo-confirmar", el => {
    if (A.perfil === "proprietario") return executar("sim", el.dataset.id);
    return executar("confirmar", el.dataset.id);
  });
  ["credito", "finalizar"].forEach(nome =>
    LS.acao("fluxo-" + nome, el => executar(nome, el.dataset.id)));

  ["enviar", "cadastrar", "nao"].forEach(tipo => {
    LS.acao("fluxo-v15-" + tipo, el => {
      const ret = API.acoes.qualificado(el.dataset.id, tipo);
      if (ret.erro) return LS.toast(ret.erro);
      LS.toast(ret.aviso);
    });
  });

  LS.acao("fluxo-enviar-comprador", el => {
    if (!podeOperar()) return semPermissao();
    const ret = API.acoes.salvarCampos(el.dataset.id, A.formStateVisita);
    if (ret.erro) return LS.toast(ret.erro);
    return executar("enviar-comprador", el.dataset.id);
  });

  ["maps", "recusado", "resultado", "falar", "similares"].forEach(tipo => {
    LS.acao("fluxo-modal-" + tipo, el => {
      // QUERO FALAR é ação do comprador, não do captador (evita WhatsApp consigo).
      if (tipo === "falar") {
        if (A.perfil !== "comprador") return LS.toast("Somente o comprador usa QUERO FALAR.");
      } else if (!podeOperar()) return semPermissao();
      const cfg = FT.modal(tipo, el.dataset.id || "");
      if (cfg) LS.modal({ titulo: cfg.titulo, corpo: cfg.corpo, botoes: cfg.botoes, classe: cfg.classe || "" });
    });
  });

  LS.acao("fluxo-enviar-pedido", () => {
    const erros = V.validar(A.formState);
    if (Object.keys(erros).length) {
      A.erros = erros;
      LS.toast("Confira os campos destacados.");
      LS.render();
      return;
    }
    A.erros = {};
    // ENVIAR PEDIDO sempre cria um pedido NOVO (status 01), nunca reaproveita
    // um antigo: cada envio é um pedido distante com seu próprio código.
    const ret = window.RepoPedidos.criar(A.formState);
    if (ret.erro) return LS.toast(ret.erro);
    A.visitaAtual = ret.id;
    const dados = API.dados(API.achar(ret.id));
    LS.modal({
      titulo: "✅ PEDIDO DE VISITA ENVIADO",
      corpo: '<p class="mp">' + FD.html(FD.MENSAGENS.V01.texto, dados) + "</p>",
      botoes: [{ txt: "OK", cls: "azul", fn: () => LS.ir("visita/" + ret.id) }]
    });
  });

  LS.acao("fluxo-enviar-recusa", el => {
    const motivo = `${A.formState.motivoRecusa} — ${A.formState.textoRecusa || ""}`.trim();
    const perfil = A.perfil;
    const ret = perfil === "proprietario"
      ? API.acoes.nao(el.dataset.id, motivo)
      : API.acoes.cancelamento(el.dataset.id, motivo, perfil === "comprador" ? "Comprador" : "Corretor captador");
    if (ret.erro) return LS.toast(ret.erro);
    LS.ir("visita/" + el.dataset.id);
    A.mostrarMensagem("V07", el.dataset.id);
  });

  LS.acao("tutorial", () => UI.tutorial({
    subtitulo: "Visitas · primeira página do módulo",
    abas: ["Visitas · fluxo"],
    ativa: 0,
    secoes: [
      { titulo: "Para que serve", itens: ["Pedir a visita de um imóvel pelo botão QUERO VISITAR.", "Levar o pedido ao corretor captador, ao líder e à ADM.", "Registrar o resultado depois da visita."] },
      { titulo: "Vantagens", itens: ["Confirmação em duas pontas, análise de crédito antes da visita e lembrete 2 horas antes.", "Imóveis similares e relatório do corretor para negociar preço."] },
      { titulo: "Regras em resumo", itens: ["Só o corretor captador opera a visita.", "O dono responde SIM/NÃO depois da confirmação do captador.", "Cancelamento e recusa exigem motivo."] }
    ]
  }));

  document.addEventListener("DOMContentLoaded", () => {
    LS.render();
    if (A.perfil === "comprador" && !LS.auth?.atual?.()) abrirLogin();
  });
})();
