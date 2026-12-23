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
  const OPERAR = ["confirmar", "credito", "enviar-comprador"];
  const podeOperar = () => A.perfil === "corretor";
  const semPermissao = () => LS.mensagem({
    titulo: "AÇÃO NÃO POSSÍVEL",
    texto: "Somente o corretor captador executa esta ação. Troque o cargo em \"Ver como\" para testar.",
    codigo: "VISITA",
    botao: "Ok, entendi"
  });

  // Avisos de ação também usam a mensagem padrão do kit (carta .lsm-carta),
  // com o mesmo desenho das mensagens padrão.
  const NOTIFICACAO = {
    confirmar: { titulo: "CONFIRMAÇÃO REGISTRADA", texto: "Sua confirmação foi registrada. A outra parte ainda precisa confirmar; quando as duas confirmarem, a visita fica confirmada (V08 e V09 a todos).", codigo: "V08" },
    "enviar-comprador": { titulo: "DADOS ENVIADOS AO COMPRADOR", texto: "Os dados da visita foram enviados ao comprador (V01).", codigo: "V01" }
  };

  // Carta padrão do kit para ação de estado já executada ou não permitida.
  const erroEstado = motivo => LS.mensagem({
    titulo: "AÇÃO NÃO POSSÍVEL",
    texto: motivo,
    codigo: "VISITA",
    botao: "Ok, entendi"
  });

  function executar(nome, id, extra) {
    // Confirmar é de corretor e proprietário; os demais são só do corretor.
    const permitido = nome === "confirmar"
      ? ["corretor", "proprietario"].includes(A.perfil)
      : !OPERAR.includes(nome) || podeOperar();
    if (!permitido) return semPermissao();
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra);
    // Ações de estado/única: clique repetido abre carta padrão com o motivo.
    if (ret.erro) {
      if (["confirmar", "recusar", "cancelar", "enviar-comprador"].includes(nome))
        return erroEstado(ret.erro);
      return LS.toast(ret.erro);
    }
    LS.render();
    if (NOTIFICACAO[nome]) {
      LS.mensagem({
        titulo: "✅ " + NOTIFICACAO[nome].titulo,
        texto: NOTIFICACAO[nome].texto +
          (ret.confirmada ? "\nCorretor e proprietário confirmaram: a visita está confirmada (status 02). V08 ao corretor e ao comprador, V09 a todos." : ""),
        codigo: NOTIFICACAO[nome].codigo,
        botao: "Ok, entendi"
      });
    } else if (nome === "credito") A.mostrarMensagem(ret.aviso.includes("V05") ? "V05" : "V04", id);
    else LS.mensagem({ titulo: "AÇÃO CONCLUÍDA", texto: ret.aviso, codigo: "VISITA", botao: "Ok, entendi" });
  }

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

  // Helper do "Voltar": history.back() quando há página anterior de fora do
  // próprio módulo; caso contrário (ou se voltaria para o index.html do módulo,
  // que reteria as últimas respostas), limpa os rascunhos e abre o grid.
  const INDEX_MODULO = LS.raiz + "app/dashboard/visitas/index.html";
  function voltar() {
    const ref = document.referrer || "";
    const veioDoModulo = ref.startsWith(INDEX_MODULO) || ref.endsWith("app/dashboard/visitas/index.html");
    if (history.length > 1 && !veioDoModulo) return history.back();
    A.limparRascunhos();
    LS.ir("pedidos");
  }
  LS.acao("visitas-voltar", voltar);

  // Atalhos da barra de controles: só navegam. O cargo vem do seletor "Ver como"
  // e não é alterado por eles — o teste troca o cargo depois, se quiser.
  LS.acao("visitas-ir-pedidos", () => LS.ir("pedidos"));
  LS.acao("visitas-ir-formulario", () => {
    A.limparRascunhos();
    LS.ir("");
  });

  LS.acao("fluxo-abrir-visita", el => LS.ir("visita/" + el.dataset.id));
  // Cancelamento (01 e 02): o botão só navega para #/cancelamento, onde a
  // página decide se a ação é possível (carta + Voltar quando não for).
  const abrirCancelamento = el => LS.ir("cancelamento/" + el.dataset.id);
  LS.acao("fluxo-cancelar", abrirCancelamento);
  // Imóvel: abre a ficha/anúncio do imóvel em Lojas Comerciais (nova aba).
  LS.acao("fluxo-abrir-imovel", () =>
    window.open(LS.raiz + "app/dashboard/lojas/index.html#/imovel/LJ-0101/final", "_blank"));
  // Mensagem nova (V14): local das chaves no módulo do imóvel (simulado).
  LS.acao("fluxo-chaves", () => LS.mensagem({
    titulo: "CHAVES DO IMÓVEL · IM-0345",
    texto: "Neste protótipo o módulo de chaves é simulado. No sistema, o corretor consulta aqui o local das chaves cadastrado no imóvel e combina a retirada com o comprador.",
    codigo: "V14",
    botao: "Ok, entendi"
  }));

  LS.acao("fluxo-confirmar", el => {
    const quem = A.perfil === "proprietario" ? "Proprietário" : "Corretor captador";
    executar("confirmar", el.dataset.id, quem);
  });
  LS.acao("fluxo-credito", el => executar("credito", el.dataset.id));
  // Avaliar visita: navega para a página #/avaliar/V-XXXX (só corretor).
  LS.acao("fluxo-avaliar-visita", el => {
    const r = API.achar(el.dataset.id);
    if (!r) return erroEstado("Visita não encontrada.");
    if (r.status === 2) {
      const ret = API.acoes.realizar(el.dataset.id);
      if (ret.erro) return erroEstado(ret.erro);
      LS.render();
      return LS.mensagem({
        titulo: "VISITA REALIZADA",
        texto: ret.aviso + "\nAgora você já pode avaliar a visita.",
        codigo: "V09",
        botao: "Avaliar visita",
        depois: () => LS.ir("avaliar/" + el.dataset.id)
      });
    }
    LS.ir("avaliar/" + el.dataset.id);
  });
  LS.acao("fluxo-enviar-avaliacao", el => {
    if (A.perfil !== "corretor") return semPermissao();
    const f = A.formRelatorio;
    if (!f.notaImovel || !f.limpeza || !f.interesse || !f.preco || !f.decisor) {
      return erroEstado("Preencha nota, aparência, interesse, preço e se o comprador esteve na visita.");
    }
    const conflito = V.validarRelatorio(f);
    if (conflito) return erroEstado(conflito);
    const ret = API.acoes.relatorio(el.dataset.id, {
      nota: Number(f.notaImovel), gostou: f.gostou || [], naoGostou: f.naoGostou || [],
      interesse: f.interesse, preco: f.preco, sugestaoPreco: f.sugestaoPreco || "",
      decisor: f.decisor, limpeza: Number(f.limpeza), objeto: f.objeto || ""
    });
    if (ret.erro) return erroEstado(ret.erro);
    A.mostrarMensagem("V12", el.dataset.id, () => LS.ir("pedidos"),
      { texto: ret.aviso + "\nAtt. Equipe Love Sale." });
  });

  // Maps abre a localização do imóvel e mostra a carta padrão V03.
  LS.acao("fluxo-abrir-maps", () => {
    const url = FD.IMOVEL.maps || ("https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(FD.IMOVEL.endereco));
    window.open(url, "_blank", "noopener,noreferrer");
    A.mostrarMensagem("V03", "");
  });

  LS.acao("fluxo-enviar-comprador", el => {
    if (!podeOperar()) return semPermissao();
    if (A.formStateVisita) {
      const ret = API.acoes.salvarCampos(el.dataset.id, A.formStateVisita);
      if (ret.erro) return erroEstado(ret.erro);
    }
    return executar("enviar-comprador", el.dataset.id);
  });

  ["zap", "similares"].forEach(tipo => {
    LS.acao("fluxo-modal-" + tipo, el => {
      // Contato é de todos; imóveis similares são do comprador.
      if (tipo === "similares" && A.perfil !== "comprador")
        return LS.toast("Somente o comprador usa esta ação.");
      const cfg = FT.modal(tipo, el.dataset.id || "");
      if (cfg) LS.modal({ titulo: cfg.titulo, corpo: cfg.corpo, botoes: cfg.botoes, classe: cfg.classe || "" });
    });
  });

  LS.acao("fluxo-enviar-pedido", () => {
    // Se "Outro" foi marcado no multi, substitui pelo horário digitado no
    // campo livre (hh:mm) antes de validar e gravar.
    if (Array.isArray(A.formState.hora) && A.formState.hora.includes("Outro")) {
      if (!A.formState.horaOutro) {
        A.erros = { horaOutro: "Informe o outro horário quando marcar Outro." };
        LS.render();
        return erroEstado(A.erros.horaOutro);
      }
      A.formState.hora = A.formState.hora.map(h => h === "Outro" ? A.formState.horaOutro.trim() : h);
    }
    const erros = V.validar(A.formState);
    if (Object.keys(erros).length) {
      A.erros = erros;
      LS.render();
      return erroEstado("Confira os campos destacados no formulário antes de enviar o pedido.");
    }
    A.erros = {};
    // ENVIAR PEDIDO sempre cria um pedido NOVO (status 01), nunca reaproveita
    // um antigo: cada envio é um pedido distante com seu próprio código.
    const ret = window.RepoPedidos.criar(A.formState);
    if (ret.erro) return erroEstado(ret.erro);
    // Mensagem padrão do kit (carta .lsm-carta): só leva ao grid ao clicar em OK.
    A.mostrarMensagem("V01", ret.id, () => LS.ir("pedidos"), { botao: "OK" });
  });

  LS.acao("fluxo-enviar-cancelamento", el => {
    const motivo = [A.formCancelamento.motivoRecusa, A.formCancelamento.textoRecusa || ""].filter(Boolean).join(" — ");
    const quem = A.perfil === "proprietario" ? "Proprietário"
      : A.perfil === "comprador" ? "Comprador" : "Corretor captador";
    const r = API.achar(el.dataset.id);
    // Pedido pendente (01) → cancelado (04); visita confirmada (02) → cancelada (05).
    const ret = r && r.status === 1
      ? API.acoes.cancelarPedido(el.dataset.id, motivo, quem)
      : API.acoes.cancelar(el.dataset.id, motivo, quem);
    if (ret.erro) return erroEstado(ret.erro);
    LS.ir("visita/" + el.dataset.id);
    A.mostrarMensagem(r && r.status === 1 ? "V07" : "V11", el.dataset.id);
  });

  LS.acao("tutorial", () => UI.tutorial({
    subtitulo: "Visitas · primeira página do módulo",
    abas: ["Visitas · fluxo"],
    ativa: 0,
    secoes: [
      { titulo: "Para que serve", itens: ["Pedir a visita de um imóvel pelo botão QUERO VISITAR.", "Enviar o pedido ao corretor e ao proprietário ao mesmo tempo.", "Registrar o resultado depois da visita."] },
      { titulo: "Vantagens", itens: ["Confirmação em duas pontas: corretor e proprietário aprovam.", "Maps e Zap disponíveis para todos os perfis.", "O comprador avalia a visita (C07) e vê imóveis similares."] },
      { titulo: "Regras em resumo", itens: ["Pedido pendente até os dois confirmarem.", "Cancelar no pedido gera Pedido cancelado; cancelar depois de confirmada gera Visita cancelada.", "O cancelamento registra motivo e quem enviou."] }
    ]
  }));

  document.addEventListener("DOMContentLoaded", () => {
    LS.render();
    if (A.perfil === "comprador" && !LS.contasDemo?.atual?.()) abrirLogin();
  });
})();
