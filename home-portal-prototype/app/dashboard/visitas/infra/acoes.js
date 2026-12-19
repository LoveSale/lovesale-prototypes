/* Love Sale · Visitas · ações (cliques do kit).
   Toda regra de negócio está em api.js; aqui só ligação tela ↔ API, mensagens
   e navegação. Nenhuma página define ações. */
(() => {
  "use strict";
  const LS = window.LS;
  const UI = LS.ui;
  const API = window.ApiVisitas;
  const FT = window.PaginasVisitas;
  const FD = window.FluxoDados;
  const V = window.ValidacaoVisitas;
  const A = window.FluxoApp;

  // Ações que passam por executar(): confirmar é de corretor e proprietário;
  // as demais, só do corretor. Maps/Zap/resultado/similares têm seus próprios
  // handlers e verificam o perfil lá.
  const OPERAR = ["confirmar", "credito", "finalizar", "enviar-comprador"];
  const podeOperar = () => A.perfil === "corretor";
  const semPermissao = () => LS.toast("Somente o corretor captador opera a visita (Regra 1).");

  // Avisos de ação também usam a mensagem padrão do kit (carta .lsm-carta),
  // com o mesmo desenho das mensagens V01 a V13.
  const NOTIFICACAO = {
    confirmar: { titulo: "CONFIRMAÇÃO REGISTRADA", texto: "Sua confirmação foi registrada.", codigo: "V08" },
    "enviar-comprador": { titulo: "DADOS ENVIADOS AO COMPRADOR", texto: "Os dados da visita foram enviados ao comprador (V01).", codigo: "V01" }
  };

  function executar(nome, id, extra) {
    // Confirmar é de corretor e proprietário; os demais são só do corretor.
    const permitido = nome === "confirmar"
      ? ["corretor", "proprietario"].includes(A.perfil)
      : !OPERAR.includes(nome) || podeOperar();
    if (!permitido) return semPermissao();
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra);
    if (ret.erro) return LS.toast(ret.erro);
    LS.render();
    if (NOTIFICACAO[nome]) {
      LS.mensagem({
        titulo: "✅ " + NOTIFICACAO[nome].titulo,
        texto: NOTIFICACAO[nome].texto + (ret.confirmada ? "\nCorretor e proprietário confirmaram: visita confirmada." : ""),
        codigo: NOTIFICACAO[nome].codigo,
        botao: "Ok, entendi"
      });
    } else if (nome === "confirmar") {
      // Confirmação parcial: aviso simples; a carta só quando os dois confirmam.
      LS.toast(ret.aviso);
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

  LS.acao("fluxo-abrir-visita", el => {
    A.visitaAtual = el.dataset.id;
    LS.ir("visita/" + el.dataset.id);
  });
  // Recusa/cancelamento: abre a tela de recusa para registrar o motivo.
  LS.acao("fluxo-recusar", el => LS.ir("recusa/" + el.dataset.id));
  LS.acao("fluxo-cancelar", el => LS.ir("recusa/" + el.dataset.id));
  LS.acao("fluxo-abrir-imovel", () => LS.toast("A página do imóvel está em construção neste protótipo."));
  LS.acao("fluxo-chaves", () => LS.modal({
    titulo: "🔑 Chaves do imóvel · IM-0345",
    corpo: '<p class="mp">Módulo chaves do imóvel (simulado neste protótipo).</p>',
    botoes: [{ txt: "Fechar", cls: "contorno" }]
  }));

  LS.acao("fluxo-confirmar", el => {
    const quem = A.perfil === "proprietario" ? "Proprietário" : "Corretor captador";
    executar("confirmar", el.dataset.id, quem);
  });
  ["credito", "finalizar"].forEach(nome =>
    LS.acao("fluxo-" + nome, el => executar(nome, el.dataset.id)));

  // Maps abre a localização do imóvel no Google Maps para qualquer perfil.
  LS.acao("fluxo-abrir-maps", () => {
    const url = FD.IMOVEL.maps || ("https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(FD.IMOVEL.endereco));
    window.open(url, "_blank", "noopener,noreferrer");
  });

  LS.acao("fluxo-enviar-comprador", el => {
    if (!podeOperar()) return semPermissao();
    const ret = API.acoes.salvarCampos(el.dataset.id, A.formStateVisita);
    if (ret.erro) return LS.toast(ret.erro);
    return executar("enviar-comprador", el.dataset.id);
  });

  ["resultado", "zap", "similares"].forEach(tipo => {
    LS.acao("fluxo-modal-" + tipo, el => {
      // ZAP é de todos; imóveis similares são do comprador; o relatório
      // "Como foi a visita" (C07) voltou a ser do corretor captador.
      if (tipo === "similares" && A.perfil !== "comprador")
        return LS.toast("Somente o comprador usa esta ação.");
      if (tipo === "resultado" && A.perfil !== "corretor")
        return semPermissao();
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
    // Mensagem padrão do kit (carta .lsm-carta), igual às demais V01–V13.
    A.mostrarMensagem("V01", ret.id, () => LS.ir("visita/" + ret.id));
  });

  LS.acao("fluxo-enviar-recusa", el => {
    const motivo = [A.formState.motivoRecusa, A.formState.textoRecusa || ""].filter(Boolean).join(" — ");
    const quem = A.perfil === "proprietario" ? "Proprietário"
      : A.perfil === "comprador" ? "Comprador" : "Corretor captador";
    const r = API.achar(el.dataset.id);
    // Pedido pendente (01) → recusado; visita confirmada (02) → cancelada.
    const ret = r && r.status === 1
      ? API.acoes.recusar(el.dataset.id, motivo, quem)
      : API.acoes.cancelar(el.dataset.id, motivo, quem);
    if (ret.erro) return LS.toast(ret.erro);
    LS.ir("visita/" + el.dataset.id);
    A.mostrarMensagem(r && r.status === 1 ? "V07" : "V11", el.dataset.id);
  });

  LS.acao("tutorial", () => UI.tutorial({
    subtitulo: "Visitas · primeira página do módulo",
    abas: ["Visitas · fluxo"],
    ativa: 0,
    secoes: [
      { titulo: "Para que serve", itens: ["Pedir a visita de um imóvel pelo botão QUERO VISITAR.", "Enviar o pedido ao corretor e ao proprietário ao mesmo tempo.", "Registrar o resultado depois da visita."] },
      { titulo: "Vantagens", itens: ["Confirmação em duas pontas: corretor e proprietário aprovam.", "Maps e Zap disponíveis para todos os perfis.", "O corretor registra como foi a visita (C07); o comprador vê imóveis similares."] },
      { titulo: "Regras em resumo", itens: ["Pedido pendente até os dois confirmarem.", "Recusar no pedido gera Pedido recusado; cancelar depois de confirmada gera Visita cancelada.", "Recusa e cancelamento registram motivo e quem enviou."] }
    ]
  }));

  document.addEventListener("DOMContentLoaded", () => {
    LS.render();
    if (A.perfil === "comprador" && !LS.auth?.atual?.()) abrirLogin();
  });
})();
