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

  // Ações que passam por executar(): cada confirmação tem o seu perfil dono;
  // crédito e enviar-comprador são só do corretor.
  const OPERAR = ["confirmarUsuario", "confirmarCaptador", "confirmarProprietario", "credito", "enviar-comprador"];
  const CONFIRMAR_POR_PERFIL = {
    comprador: "confirmarUsuario",
    corretor: "confirmarCaptador",
    proprietario: "confirmarProprietario"
  };
  const podeOperar = () => A.perfil === "corretor";
  const semPermissao = () => LS.mensagem({ ...aviso("so-corretor"), botao: "ok" });

  // Avisos de ação também usam a mensagem padrão do kit (carta .lsm-carta),
  // com o mesmo desenho das mensagens padrão.
  const aviso = (id, valores) => LS.mensagensPadrao.usar("visitas:" + id, valores);

  // Carta padrão do kit para ação de estado já executada ou não permitida.
  const erroEstado = motivo => LS.mensagem({ ...aviso("acao-nao-possivel", { motivo }), botao: "ok" });

  function executar(nome, id, extra) {
    const donoConfirmacao = Object.entries(CONFIRMAR_POR_PERFIL).find(([, acao]) => acao === nome)?.[0];
    const permitido = donoConfirmacao
      ? A.perfil === donoConfirmacao
      : !OPERAR.includes(nome) || podeOperar();
    if (!permitido) return semPermissao();
    const fn = API.acoes[nome];
    if (!fn) return LS.toast("Ação não encontrada: " + nome);
    const ret = fn(id, extra || A.perfil);
    // Ações de estado/única: clique repetido abre carta padrão com o motivo.
    if (ret.erro) {
      if (nome.startsWith("confirmar") || ["recusar", "cancelar", "enviar-comprador"].includes(nome))
        return erroEstado(ret.erro);
      return LS.toast(ret.erro);
    }
    LS.render();
    if (nome === "credito") return A.mostrarMensagem(ret.aviso.includes("V05") ? "V05" : "V04", id);
    if (donoConfirmacao) return LS.toast(FD.CONFIRMACOES.find(c => c.id === nome.replace("confirmar", "").toLowerCase())?.rotulo || "Confirmado.");
    if (nome === "enviar-comprador") {
      A.mostrarMensagem("parecer-comprador", id, undefined, { botao: "ok" });
      return;
    }
    const carta = "dados-enviados";
    const m = aviso(carta);
    LS.mensagem({ ...m, titulo: "✅ " + m.titulo, botao: "ok" });
  }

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

  // Depois de enviar o pedido (ou um cancelamento), volta à página de onde a
  // pessoa veio com history.back(). Se não houver página anterior de fora do
  // módulo, limpa os rascunhos e abre o grid sem empurrar entrada no histórico.
  function irGridSemHistorico() {
    const ref = document.referrer || "";
    const INDEX_MODULO = LS.raiz + "app/dashboard/visitas/index.html";
    const veioDoModulo = ref.startsWith(INDEX_MODULO) || ref.endsWith("app/dashboard/visitas/index.html");
    if (history.length > 1 && !veioDoModulo && !location.hash.startsWith("#/pedidos")) {
      return history.back();
    }
    A.limparRascunhos();
    history.replaceState(null, "", "#/pedidos");
    LS.render();
  }

  LS.acao("fluxo-abrir-visita", el => LS.ir("visita/" + el.dataset.id));
  // Cancelamento (01 e 02): o botão só navega para #/cancelamento, onde a
  // página decide se a ação é possível (carta + Voltar quando não for).
  const abrirCancelamento = el => LS.ir("cancelamento/" + el.dataset.id);
  LS.acao("fluxo-cancelar", abrirCancelamento);
  // Imóvel: abre a ficha/anúncio do imóvel em Lojas Comerciais (nova aba).
  LS.acao("fluxo-abrir-imovel", () =>
    window.open(LS.raiz + "app/dashboard/lojas/index.html#/imovel/LJ-0101/final", "_blank"));
  // Mensagem: escolhe com quem falar e abre o módulo de mensagens existente
  // (chat entre pessoas) já com a conversa da pessoa selecionada.
  const DESTINOS_MENSAGEM = [
    { txt: "Vendedor", papel: "corretores", reg: "CRT-0001", nome: () => FD.IMOVEL.vendedor },
    { txt: "Captador", papel: "corretores", reg: "CRT-0001", nome: r => FD.nomeCaptador(r) },
    { txt: "Proprietário", papel: "proprietario", reg: "PR-0001", nome: () => FD.IMOVEL.proprietario },
    { txt: "Líder de vendas", papel: "lideres", reg: "LID-0001", nome: () => FD.IMOVEL.lider }
  ];
  // Conta ativa no "Quem sou eu" (sem senha, dados fictícios) e a página da role.
  const contaAtiva = () => {
    const eu = LS.contasDemo?.atual?.();
    if (!eu) return null;
    const codigo = eu.papel?.codigo || "";
    const raizSite = new URL("/", location.href).href;
    const modulo = LS.modulos?.obter?.(codigo);
    const relativo = modulo?.caminho?.split("#")[0] || "app/dashboard/" + (codigo || "corretores") + "/index.html";
    const caminho = new URL(relativo, raizSite).href;
    const reg = eu.reg || eu.id || "";
    const prefixo = codigo === "compradores" ? "c/" + encodeURIComponent(reg) + "/" : "";
    return { papel: codigo, reg, nome: eu.nome || "", pagina: caminho, prefixo };
  };

  LS.acao("fluxo-mensagem", el => {
    const r = API.achar(el.dataset.id);
    if (!r) return erroEstado("Visita não encontrada.");
    const euAtual = contaAtiva();
    const mesmoUsuario = d => euAtual && euAtual.papel === d.papel && euAtual.reg === d.reg;
    const botoes = DESTINOS_MENSAGEM.map(d => ({
      txt: d.txt,
      cls: "azul",
      desligado: mesmoUsuario(d),
      fn: () => {
        const nome = d.nome(r);
        const pessoa = { papel: d.papel, reg: d.reg, nome };
        const abrir = eu => {
          if (eu.papel === pessoa.papel && eu.reg === pessoa.reg)
            return LS.toast("Você não pode mandar mensagem para si mesmo.");
          // Só registra a conversa (sem mandar mensagem automática) e abre o
          // chat existente da conta logada já nessa conversa.
          const chave = p => p.papel + "|" + p.reg;
          const id = [chave(eu), chave(pessoa)].sort().join("~");
          const lista = window.ApiMensagensChat?.st.ler("conversas", []) || [];
          if (!lista.some(c => c.id === id)) {
            const nomes = {};
            nomes[chave(eu)] = eu.nome;
            nomes[chave(pessoa)] = nome;
            window.ApiMensagensChat.st.gravar("conversas", [...lista,
              { id, pessoas: [chave(eu), chave(pessoa)], nomes, mensagens: [] }]);
          }
          window.location.href = eu.pagina + "#/" + (eu.prefixo || "") + "todas-mensagens?conversa=" + encodeURIComponent(id);
        };
        const eu = contaAtiva();
        if (eu) return abrir(eu);
        // Sem conta ativa: entra na conta demo de corretor (mesma do "Quem sou eu").
        Promise.resolve(LS.contasDemo?.entrar?.("corretores")).then(() => {
          const depois = contaAtiva();
          if (depois) abrir(depois);
          else window.location.href = LS.raiz + "app/dashboard/corretores/index.html#/todas-mensagens";
        });
      }
    }));
    const bloqueadas = DESTINOS_MENSAGEM.some(mesmoUsuario);
    LS.modal({
      titulo: "Com quem deseja mandar mensagens?",
      corpo: '<p class="mp">Escolha a pessoa para abrir a conversa no módulo de mensagens.</p>' +
        (bloqueadas ? '<p class="mp">Você é o vendedor/captador desta visita: não é possível abrir conversa consigo mesmo.</p>' : ''),
      botoes
    });
  });

  FD.CONFIRMACOES.forEach(c => {
    LS.acao("fluxo-confirmar-" + c.id, el => executar(CONFIRMAR_POR_PERFIL[c.perfil], el.dataset.id, A.perfil));
  });
  LS.acao("fluxo-credito", el => executar("credito", el.dataset.id));
  // Avaliar visita: ação da ADM no módulo de mensagens. Agenda o envio do link
  // para a área de serviço do corretor no horário marcado (ou no dia da visita).
  LS.acao("fluxo-avaliar-visita", el => {
    if (A.perfil !== "adm") return LS.toast("Somente a ADM envia o link de avaliação.");
    const ret = API.acoes.avaliarVisita(el.dataset.id, A.perfil);
    if (ret.erro) return erroEstado(ret.erro);
    LS.render();
    return LS.toast(ret.aviso);
  });
  // Volta para a tela de onde a pessoa veio (sem forçar o grid).
  const voltarDeOndeVeio = origem => () => LS.ir(origem == null ? "pedidos" : origem);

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
    A.mostrarMensagem(ret.reenvio ? "avaliacao-reenviada" : "avaliacao-enviada", el.dataset.id, voltarDeOndeVeio(A.rotaAnterior));
  });

  // Maps abre diretamente a localização do imóvel no Google Maps, sem carta.
  LS.acao("fluxo-abrir-maps", () => {
    const url = FD.IMOVEL.maps || ("https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(FD.IMOVEL.endereco));
    window.open(url, "_blank", "noopener,noreferrer");
  });

  LS.acao("fluxo-enviar-comprador", el => {
    if (!podeOperar()) return semPermissao();
    if (A.formStateVisita) {
      const ret = API.acoes.salvarCampos(el.dataset.id, A.formStateVisita);
      if (ret.erro) return erroEstado(ret.erro);
    }
    return executar("enviar-comprador", el.dataset.id);
  });

  ["similares"].forEach(tipo => {
    LS.acao("fluxo-modal-" + tipo, el => {
      // Contato é de todos; imóveis similares são do comprador.
      if (tipo === "similares" && A.perfil !== "comprador")
        return LS.toast("Somente o comprador usa esta ação.");
      const cfg = FT.modal(tipo, el.dataset.id || "");
      if (cfg) LS.modal({ titulo: cfg.titulo, corpo: cfg.corpo, botoes: cfg.botoes, classe: cfg.classe || "" });
    });
  });

  LS.acao("fluxo-enviar-pedido", () => {
    const erros = V.validar(A.formState);
    if (Object.keys(erros).length) {
      A.erros = erros;
      LS.render();
      return erroEstado("Confira os campos destacados no formulário antes de enviar o pedido.");
    }
    A.erros = {};
    // ENVIAR PEDIDO sempre cria um pedido NOVO, nunca reaproveita
    // um antigo: cada envio é um pedido distante com seu próprio código.
    const ret = window.RepoPedidos.criar(A.formState);
    if (ret.erro) return erroEstado(ret.erro);
    // Mensagem padrão do kit (carta .lsm-carta): só leva ao grid ao clicar em OK.
    A.mostrarMensagem("V01", ret.id, irGridSemHistorico, { botao: "ok" });
  });

  LS.acao("fluxo-enviar-cancelamento", el => {
    const motivo = [A.formCancelamento.motivoRecusa, A.formCancelamento.textoRecusa || ""].filter(Boolean).join(" — ");
    const quem = A.perfil === "proprietario" ? "Proprietário"
      : A.perfil === "comprador" ? "Comprador" : "Corretor captador";
    const r = API.achar(el.dataset.id);
    // Pedido pendente (01) ou já cancelado (04) → cancelarPedido;
    // visita confirmada (02) ou já cancelada (05) → cancelar.
    const pedidoPendente = r && FD.confirmacoes(r) &&
      !FD.CONFIRMACOES.every(c => FD.confirmacoes(r)[c.id]);
    const ret = pedidoPendente
      ? API.acoes.cancelarPedido(el.dataset.id, motivo, quem)
      : API.acoes.cancelar(el.dataset.id, motivo, quem);
    if (ret.erro) return erroEstado(ret.erro);
    const pedidoCancelado = pedidoPendente;
    // A carta fica na tela até a pessoa clicar em "ok"; só então volta de onde veio.
    A.mostrarMensagem(pedidoCancelado ? "pedido-cancelado" : "visita-cancelada", el.dataset.id, voltarDeOndeVeio(A.rotaAnterior));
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
  });
})();
